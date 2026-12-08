-- Ninho dos Quatro Cloud 3.2 | Estornos administrativos.
BEGIN;

CREATE TABLE public.ninho_estornos (
    modulo text NOT NULL,
    registro_id bigint NOT NULL,
    motivo text NOT NULL,
    registrado_por uuid NOT NULL,
    registrado_em timestamptz NOT NULL DEFAULT now(),
    dados jsonb,
    vinculados jsonb,
    PRIMARY KEY (modulo,registro_id)
);
ALTER TABLE public.ninho_estornos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ninho_estornos FROM PUBLIC, anon, authenticated;
GRANT SELECT (modulo,registro_id,motivo,registrado_em) ON public.ninho_estornos TO authenticated;
CREATE POLICY ninho_estornos_admin ON public.ninho_estornos FOR SELECT TO authenticated
    USING (public.tem_perfil(ARRAY['administrador']));

ALTER TABLE public.estoque ADD COLUMN linha_estornavel text, ADD COLUMN ovos_estornaveis bigint;


CREATE OR REPLACE FUNCTION public.gerar_comissao_venda()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    taxa numeric;
    cargo text;
    total_comissao numeric;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF OLD.status IN ('aprovado', 'entregue')
        AND (
            NEW.vendedor_id IS DISTINCT FROM OLD.vendedor_id
            OR NEW.quantidade IS DISTINCT FROM OLD.quantidade
            OR NEW.preco_unitario IS DISTINCT FROM OLD.preco_unitario
            OR NEW.produto_id IS DISTINCT FROM OLD.produto_id
        ) THEN
            RAISE EXCEPTION
            'Venda aprovada nao pode ser alterada.';
        END IF;

        IF OLD.status = 'entregue'
        AND NEW.status <> 'entregue'
        AND NOT (NEW.status='cancelado' AND EXISTS (SELECT 1 FROM public.ninho_estornos WHERE modulo='vendas' AND registro_id=OLD.id)) THEN
            RAISE EXCEPTION
            'Venda entregue exige processo de devolucao.';
        END IF;

        IF OLD.status = 'aprovado'
        AND NEW.status = 'pendente' THEN
            RAISE EXCEPTION
            'Venda aprovada nao pode retornar a pendente.';
        END IF;
    END IF;

    IF NEW.status = 'aprovado' AND OLD.status = 'pendente' THEN

        SELECT perfil, comissao_percentual
        INTO STRICT cargo, taxa
        FROM public.perfis
        WHERE id = NEW.vendedor_id;

        IF cargo = 'comercial' THEN
            taxa := public.ninho_comissao_com_desconto(taxa, NEW.preco_tabela, NEW.preco_unitario);

            total_comissao := round(
                NEW.quantidade
                * NEW.preco_unitario
                * taxa / 100, 2
            );

            INSERT INTO public.comissoes (
                venda_id,
                vendedor_id,
                percentual,
                valor,
                status
            )
            VALUES (
                NEW.id,
                NEW.vendedor_id,
                taxa,
                total_comissao,
                'prevista'
            )
            ON CONFLICT (venda_id) DO NOTHING;

            PERFORM public.recalcular_comissao_recebimento(NEW.id);

        END IF;

    ELSIF NEW.status = 'cancelado' AND OLD.status IS DISTINCT FROM NEW.status THEN

        IF EXISTS (SELECT 1 FROM public.recebimentos WHERE venda_id = NEW.id AND confirmado) THEN
            RAISE EXCEPTION 'Concilie os recebimentos confirmados antes de cancelar.';
        END IF;

        IF EXISTS (
            SELECT 1
            FROM public.comissoes
            WHERE venda_id = NEW.id
            AND (
                valor_pago > 0
                OR valor_liberado > 0
                OR status = 'paga'
            )
        ) THEN
            RAISE EXCEPTION
            'Comissao liberada exige conciliacao.';
        END IF;

        UPDATE public.comissoes
        SET status = 'cancelada',
            valor_liberado = 0
        WHERE venda_id = NEW.id;

    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF OLD.status = 'cancelado'
        AND NEW.status <> 'cancelado' THEN
            RAISE EXCEPTION
            'Venda cancelada nao pode ser reativada.';
        END IF;
    END IF;

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sincronizar_venda_ovos() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    chave text;
    ovos bigint;
BEGIN
    IF TG_OP <> 'UPDATE' OR OLD.status = NEW.status THEN RETURN NULL; END IF;
    IF OLD.status = 'pendente' AND NEW.status = 'aprovado' THEN
        chave := NEW.linha_movimentada;
        ovos := -NEW.ovos_movimentados;
    ELSIF OLD.status = 'aprovado' AND NEW.status = 'cancelado' THEN
        IF EXISTS (SELECT 1 FROM public.ninho_estornos WHERE modulo='vendas' AND registro_id=OLD.id) THEN RETURN NULL; END IF;
        chave := OLD.linha_movimentada;
        ovos := OLD.ovos_movimentados;
        IF chave IS NULL OR ovos IS NULL THEN
            SELECT public.ninho_linha_estoque(linha), ovos_por_embalagem::bigint * OLD.quantidade
            INTO STRICT chave, ovos FROM public.produtos WHERE id = OLD.produto_id;
        END IF;
    ELSE
        RETURN NULL;
    END IF;

    UPDATE public.estoque_ovos SET quantidade = quantidade + ovos, atualizado_em = now()
    WHERE linha = chave AND quantidade + ovos >= 0;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Saldo de ovos insuficiente ou linha de estoque indisponível.';
    END IF;
    RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.ninho_validar_mortalidade() FROM PUBLIC, anon, authenticated, service_role;

-- Cloud 3.2 | Cadastro de usuários por administradores do ERP.
-- Aplicar no Supabase de teste da Cloud 3.2.

CREATE OR REPLACE FUNCTION public.ninho_validar_mortalidade() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    inicial integer;
    perdas bigint;
BEGIN
    IF TG_OP <> 'INSERT' AND OLD.aprovado THEN
        IF TG_OP = 'DELETE' THEN
            IF EXISTS (SELECT 1 FROM public.ninho_estornos WHERE modulo='mortalidade' AND registro_id=OLD.id) THEN RETURN OLD; END IF;
            RAISE EXCEPTION 'Um lançamento aprovado deve permanecer no histórico.';
        END IF;
        IF ROW(NEW.id,NEW.aprovado,NEW.lote_id,NEW.quantidade,NEW.data,NEW.usuario_id)
           IS DISTINCT FROM ROW(OLD.id,OLD.aprovado,OLD.lote_id,OLD.quantidade,OLD.data,OLD.usuario_id) THEN
            RAISE EXCEPTION 'Um lançamento aprovado deve permanecer no histórico.';
        END IF;
        IF NEW.motivo IS DISTINCT FROM OLD.motivo THEN
            IF NOT public.tem_perfil(ARRAY['administrador'])
               OR nullif(btrim(OLD.motivo), '') IS NOT NULL
               OR nullif(btrim(NEW.motivo), '') IS NULL THEN
                RAISE EXCEPTION 'Somente o administrador pode preencher um motivo em branco após a aprovação.';
            END IF;
            NEW.motivo := btrim(NEW.motivo);
        END IF;
        RETURN NEW;
    END IF;
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    IF NOT NEW.aprovado THEN RETURN NEW; END IF;

    SELECT quantidade_inicial INTO STRICT inicial FROM public.lotes
    WHERE id = NEW.lote_id FOR NO KEY UPDATE;
    SELECT coalesce(sum(quantidade),0) INTO perdas FROM public.mortalidade
    WHERE lote_id = NEW.lote_id AND aprovado;
    IF NEW.quantidade::bigint + perdas > inicial THEN
        RAISE EXCEPTION 'A mortalidade informada supera o plantel atual do lote.';
    END IF;
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.ninho_movimento_manual() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    chave text;
    ovos bigint;
BEGIN
    IF TG_OP <> 'INSERT' THEN
        IF TG_OP='DELETE' AND EXISTS (SELECT 1 FROM public.ninho_estornos WHERE modulo='estoque' AND registro_id=OLD.id) THEN RETURN OLD; END IF;
        IF OLD.integrado_3_2 THEN
            RAISE EXCEPTION 'Para corrigir uma movimentação integrada, registre uma compensação.';
        END IF;
        IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
        NEW.integrado_3_2 := false;
        NEW.linha_estornavel := NULL;
        NEW.ovos_estornaveis := NULL;
        RETURN NEW;
    END IF;
    IF NEW.tipo NOT IN ('entrada','saida','perda') OR NEW.venda_id IS NOT NULL
       OR nullif(btrim(NEW.observacoes),'') IS NULL THEN
        RAISE EXCEPTION 'Informe entrada, saída ou perda manual e o motivo da movimentação.';
    END IF;
    SELECT public.ninho_linha_estoque(linha), ovos_por_embalagem::bigint * NEW.quantidade
    INTO STRICT chave, ovos FROM public.produtos WHERE id = NEW.produto_id FOR SHARE;
    IF NEW.tipo <> 'entrada' THEN ovos := -ovos; END IF;
    UPDATE public.estoque_ovos SET quantidade = quantidade + ovos, atualizado_em = now()
    WHERE linha = chave AND quantidade + ovos >= 0;
    IF NOT FOUND THEN RAISE EXCEPTION 'Saldo insuficiente ou linha de estoque indisponível.'; END IF;
    NEW.integrado_3_2 := true;
    NEW.linha_estornavel := chave;
    NEW.ovos_estornaveis := -ovos;
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.recalcular_comissao_recebimento(p_venda_id bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    venda_total numeric;
    venda_status text;
    recebido numeric;
    comissao_total numeric;
    comissao_paga numeric;
    nova_liberacao numeric;
BEGIN
    IF p_venda_id IS NULL THEN
        RETURN;
    END IF;

    SELECT quantidade * preco_unitario,
           status
    INTO venda_total, venda_status
    FROM public.vendas
    WHERE id = p_venda_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN;
    END IF;

    SELECT valor, valor_pago
    INTO comissao_total, comissao_paga
    FROM public.comissoes
    WHERE venda_id = p_venda_id AND status IS DISTINCT FROM 'cancelada'
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN;
    END IF;

    SELECT COALESCE(SUM(valor), 0)
    INTO recebido
    FROM public.recebimentos
    WHERE venda_id = p_venda_id
    AND confirmado IS TRUE;

    IF venda_status IN ('aprovado', 'entregue')
    AND venda_total > 0 THEN

        nova_liberacao := round(
            comissao_total *
            LEAST(
                1,
                GREATEST(0, recebido / venda_total)
            ),
            2
        );

    ELSE
        nova_liberacao := 0;
    END IF;

    IF nova_liberacao < comissao_paga THEN
        RAISE EXCEPTION
        'Estorno exige conciliacao da comissao paga.';
    END IF;

    UPDATE public.comissoes
    SET valor_liberado = nova_liberacao
    WHERE venda_id = p_venda_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.registrar_pagamento_comissao(p_comissao_id bigint, p_valor numeric, p_forma_pagamento text, p_chave_operacao uuid, p_observacao text DEFAULT NULL::text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    v_usuario uuid := auth.uid();
    v_liberado numeric;
    v_pago numeric;
    v_status text;
    v_pagamento_id bigint;
    v_existente public.pagamentos_comissoes%ROWTYPE;
BEGIN

    IF NOT EXISTS (
        SELECT 1
        FROM public.perfis
        WHERE id = v_usuario
        AND perfil = 'administrador'
        AND ativo IS TRUE
    ) THEN
        RAISE EXCEPTION
        'Acesso exclusivo do administrador';
    END IF;

    IF p_chave_operacao IS NULL THEN
        RAISE EXCEPTION
        'Informe a chave unica da operacao';
    END IF;

    IF p_valor IS NULL
       OR p_valor <= 0
       OR p_valor::text IN (
           'NaN', 'Infinity', '-Infinity'
       )
       OR p_valor <> round(p_valor, 2)
    THEN
        RAISE EXCEPTION
        'Valor de pagamento invalido';
    END IF;

    IF p_forma_pagamento IS NULL
       OR trim(p_forma_pagamento) = ''
    THEN
        RAISE EXCEPTION
        'Informe a forma de pagamento';
    END IF;

    SELECT
        COALESCE(valor_liberado, 0),
        COALESCE(valor_pago, 0),
        status
    INTO
        v_liberado,
        v_pago,
        v_status
    FROM public.comissoes
    WHERE id = p_comissao_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION
        'Comissao nao encontrada';
    END IF;

    SELECT *
    INTO v_existente
    FROM public.pagamentos_comissoes
    WHERE chave_operacao = p_chave_operacao;

    IF FOUND THEN

        IF v_existente.comissao_id
               IS DISTINCT FROM p_comissao_id
           OR v_existente.valor
               IS DISTINCT FROM p_valor
           OR v_existente.forma_pagamento
               IS DISTINCT FROM trim(p_forma_pagamento)
           OR v_existente.observacao
               IS DISTINCT FROM p_observacao
           OR v_existente.registrado_por
               IS DISTINCT FROM v_usuario
        THEN
            RAISE EXCEPTION
            'Chave utilizada em outra operacao';
        END IF;

        RETURN v_existente.id;

    END IF;

    IF EXISTS (
        SELECT 1 FROM public.ninho_estornos e
        WHERE (e.modulo IN ('recebimentos','comissoes')
               AND e.vinculados @> jsonb_build_array(jsonb_build_object('chave_operacao',p_chave_operacao)))
           OR (e.modulo='vendas'
               AND e.vinculados->'pagamentos_comissao' @> jsonb_build_array(jsonb_build_object('chave_operacao',p_chave_operacao)))
    ) THEN
        RAISE EXCEPTION 'Este pagamento já foi estornado. Use uma nova operação para outro pagamento.';
    END IF;

    IF v_status IS NULL
       OR v_status NOT IN ('prevista', 'liberada')
    THEN
        RAISE EXCEPTION
        'Status da comissao nao permite pagamento';
    END IF;

    IF p_valor > v_liberado - v_pago THEN
        RAISE EXCEPTION
        'Pagamento superior ao saldo liberado';
    END IF;

    INSERT INTO public.pagamentos_comissoes (
        comissao_id,
        valor,
        forma_pagamento,
        observacao,
        registrado_por,
        chave_operacao
    )
    VALUES (
        p_comissao_id,
        p_valor,
        trim(p_forma_pagamento),
        p_observacao,
        v_usuario,
        p_chave_operacao
    )
    RETURNING id INTO v_pagamento_id;

    UPDATE public.comissoes
    SET
        valor_pago = v_pago + p_valor,
        data_pagamento = CURRENT_DATE
    WHERE id = p_comissao_id;

    RETURN v_pagamento_id;

END;
$function$;

CREATE FUNCTION public.ninho_previa_estorno(p_modulo text, p_id bigint)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    original jsonb;
    venda public.vendas%ROWTYPE;
    comissao public.comissoes%ROWTYPE;
    recebimentos jsonb := '[]';
    pagamentos jsonb := '[]';
    recebido numeric := 0;
    pago numeric := 0;
    linha text;
    ovos bigint := 0;
    caipira bigint := 0;
    cage_free bigint := 0;
    total_remanescente numeric;
BEGIN
    IF NOT public.tem_perfil(ARRAY['administrador']) THEN
        RAISE EXCEPTION 'Somente administradores podem estornar lançamentos.';
    END IF;
    IF p_modulo IS NULL OR p_modulo NOT IN
       ('vendas','recebimentos','comissoes','estoque','producao','mortalidade','racao','despesas','investimentos') THEN
        RAISE EXCEPTION 'Módulo sem opção de estorno.';
    END IF;
    EXECUTE format('SELECT to_jsonb(t) FROM public.%I t WHERE id = $1', p_modulo)
        INTO original USING p_id;
    IF original IS NULL OR EXISTS (
        SELECT 1 FROM public.ninho_estornos WHERE modulo=p_modulo AND registro_id=p_id
    ) OR (p_modulo IN ('vendas','comissoes') AND original->>'status' IN ('cancelado','cancelada')) THEN
        RAISE EXCEPTION 'Lançamento inexistente ou já cancelado.';
    END IF;

    CASE p_modulo
    WHEN 'vendas' THEN
        SELECT * INTO STRICT venda FROM public.vendas WHERE id=p_id;
        IF venda.status IN ('aprovado','entregue') THEN
            linha := venda.linha_movimentada;
            ovos := venda.ovos_movimentados;
            IF linha IS NULL OR ovos IS NULL THEN
                SELECT public.ninho_linha_estoque(linha_produto.linha),
                       linha_produto.ovos_por_embalagem::bigint * venda.quantidade
                INTO STRICT linha, ovos FROM public.produtos linha_produto WHERE id=venda.produto_id;
            END IF;
        END IF;
        SELECT * INTO comissao FROM public.comissoes WHERE venda_id=p_id;
        SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.id),'[]'),
               coalesce(sum(r.valor) FILTER (WHERE r.confirmado),0)
        INTO recebimentos, recebido FROM public.recebimentos r WHERE r.venda_id=p_id;
    WHEN 'recebimentos' THEN
        IF (original->>'confirmado')::boolean IS TRUE THEN
            recebido := (original->>'valor')::numeric;
            SELECT * INTO venda FROM public.vendas WHERE id=(original->>'venda_id')::bigint;
            SELECT * INTO comissao FROM public.comissoes WHERE venda_id=venda.id;
            SELECT coalesce(sum(valor),0) INTO total_remanescente FROM public.recebimentos
            WHERE venda_id=venda.id AND confirmado AND id<>p_id;
            -- Pagamentos de comissão não são associados a uma parcela específica.
            IF coalesce(comissao.valor_pago,0) <= (CASE
                WHEN venda.status IN ('aprovado','entregue') AND venda.valor_total > 0
                THEN round(comissao.valor * least(1,total_remanescente/venda.valor_total),2)
                ELSE 0::numeric END) THEN
                comissao := NULL;
            END IF;
        END IF;
    WHEN 'comissoes' THEN
        SELECT * INTO STRICT comissao FROM public.comissoes WHERE id=p_id;
    WHEN 'estoque' THEN
        IF (original->>'integrado_3_2')::boolean IS TRUE THEN
            linha := original->>'linha_estornavel';
            ovos := (original->>'ovos_estornaveis')::bigint;
            IF linha IS NULL OR ovos IS NULL THEN
                IF EXISTS (
                    SELECT 1 FROM public.auditoria a
                    WHERE a.tabela='produtos' AND a.operacao='UPDATE'
                    AND a.dados_novos->>'id'=original->>'produto_id'
                    AND a.criado_em >= (original->>'criado_em')::timestamptz
                    AND (a.dados_anteriores->>'linha' IS DISTINCT FROM a.dados_novos->>'linha'
                         OR a.dados_anteriores->>'ovos_por_embalagem' IS DISTINCT FROM a.dados_novos->>'ovos_por_embalagem')
                ) THEN
                    RAISE EXCEPTION 'A embalagem deste movimento antigo mudou. Confira a quantidade original para fazer um ajuste de estoque.';
                END IF;
                SELECT public.ninho_linha_estoque(p.linha),
                       p.ovos_por_embalagem::bigint * (original->>'quantidade')::bigint *
                       CASE WHEN original->>'tipo'='entrada' THEN -1 ELSE 1 END
                INTO STRICT linha, ovos FROM public.produtos p WHERE p.id=(original->>'produto_id')::bigint;
            END IF;
        END IF;
    WHEN 'producao' THEN
        IF (original->>'aprovado')::boolean THEN
            cage_free := -coalesce((original->>'ovos_premium')::bigint,0);
            caipira := -coalesce((original->>'ovos_coletados')::bigint,0)
                + coalesce((original->>'ovos_descartados')::bigint,0) - cage_free;
        END IF;
    WHEN 'despesas' THEN
        SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY p.id),'[]'),
               greatest(coalesce(sum(valor),0),
                   CASE WHEN (original->>'pago')::boolean THEN (original->>'valor')::numeric ELSE 0 END)
        INTO pagamentos,pago FROM public.pagamentos_despesas p WHERE despesa_id=p_id;
    WHEN 'investimentos' THEN
        SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY p.id),'[]'),
               greatest(coalesce(sum(valor),0),
                   CASE WHEN original->>'status'='pago' OR original->>'data_pagamento' IS NOT NULL
                       THEN (original->>'valor')::numeric ELSE 0 END)
        INTO pagamentos,pago FROM public.pagamentos_investimentos p WHERE investimento_id=p_id;
    ELSE
        NULL;
    END CASE;

    IF comissao.id IS NOT NULL THEN
        SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY p.id),'[]'),
               greatest(coalesce(sum(valor),0),coalesce(comissao.valor_pago,0))
        INTO pagamentos,pago FROM public.pagamentos_comissoes p WHERE comissao_id=comissao.id;
    END IF;
    IF ovos <> 0 AND linha IS NULL THEN
        RAISE EXCEPTION 'Não foi possível identificar a linha de estoque do registro.';
    END IF;
    caipira := caipira + CASE WHEN linha='tradicional' THEN ovos ELSE 0 END;
    cage_free := cage_free + CASE WHEN linha='premium' THEN ovos ELSE 0 END;

    RETURN jsonb_build_object(
        'versao', md5(jsonb_build_array(original,to_jsonb(venda),to_jsonb(comissao),
                     recebimentos,pagamentos,caipira,cage_free)::text),
        'caipira',caipira,'cage_free',cage_free,'recebido',recebido,'pago',pago,
        'comissao',coalesce(comissao.valor,0),'recebimentos',jsonb_array_length(recebimentos),
        'pagamentos',jsonb_array_length(pagamentos),
        'aves',CASE WHEN p_modulo='mortalidade' AND (original->>'aprovado')::boolean
                    THEN (original->>'quantidade')::bigint ELSE 0 END);
END;
$$;

CREATE FUNCTION public.ninho_estornar_lancamento(
    p_modulo text, p_id bigint, p_motivo text, p_versao text, p_conferido boolean
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
SET lock_timeout = '5s'
AS $$
DECLARE
    previa jsonb;
    original jsonb;
    alvo_comissao bigint;
    alvo_venda bigint;
    filhos jsonb;
    ajuste record;
BEGIN
    IF NOT public.tem_perfil(ARRAY['administrador']) THEN
        RAISE EXCEPTION 'Somente administradores podem estornar lançamentos.';
    END IF;
    IF p_conferido IS DISTINCT FROM true OR nullif(btrim(p_motivo),'') IS NULL
       OR length(btrim(p_motivo))>500 THEN
        RAISE EXCEPTION 'Confirme os efeitos e informe o motivo (até 500 caracteres).';
    END IF;

    -- Bloqueia alterações concorrentes da cadeia do lançamento enquanto a prévia é revalidada.
    CASE p_modulo
    WHEN 'vendas', 'recebimentos', 'comissoes' THEN
        LOCK TABLE public.vendas, public.recebimentos, public.comissoes,
                   public.pagamentos_comissoes IN SHARE ROW EXCLUSIVE MODE;
    WHEN 'despesas' THEN
        LOCK TABLE public.despesas, public.pagamentos_despesas IN SHARE ROW EXCLUSIVE MODE;
    WHEN 'investimentos' THEN
        LOCK TABLE public.investimentos, public.pagamentos_investimentos IN SHARE ROW EXCLUSIVE MODE;
    WHEN 'estoque','producao','mortalidade','racao' THEN
        EXECUTE format('LOCK TABLE public.%I IN SHARE ROW EXCLUSIVE MODE', p_modulo);
    ELSE
        RAISE EXCEPTION 'Módulo sem opção de estorno.';
    END CASE;
    IF p_modulo IN ('vendas','estoque') THEN
        LOCK TABLE public.produtos IN SHARE MODE;
    END IF;
    previa := public.ninho_previa_estorno(p_modulo,p_id);
    IF previa->>'versao' IS DISTINCT FROM p_versao THEN
        RAISE EXCEPTION 'O lançamento mudou. Abra novamente a prévia do estorno.';
    END IF;
    EXECUTE format('SELECT to_jsonb(t) FROM public.%I t WHERE id=$1',p_modulo)
        INTO original USING p_id;

    INSERT INTO public.ninho_estornos(modulo,registro_id,motivo,registrado_por)
    VALUES (p_modulo,p_id,btrim(p_motivo),auth.uid());

    IF p_modulo IN ('vendas','recebimentos','comissoes') THEN
        alvo_venda := CASE p_modulo WHEN 'vendas' THEN p_id ELSE (original->>'venda_id')::bigint END;
        SELECT id INTO alvo_comissao FROM public.comissoes
        WHERE (p_modulo='comissoes' AND id=p_id) OR
              (p_modulo<>'comissoes' AND venda_id=alvo_venda);
        IF p_modulo IN ('vendas','comissoes') OR (previa->>'pago')::numeric>0 THEN
            WITH removidos AS (
                DELETE FROM public.pagamentos_comissoes WHERE comissao_id=alvo_comissao
                RETURNING *
            ) SELECT jsonb_agg(to_jsonb(r)) INTO filhos FROM removidos r;
            UPDATE public.comissoes SET valor_pago=0,data_pagamento=NULL
            WHERE id=alvo_comissao AND (valor_pago<>0 OR data_pagamento IS NOT NULL);
        END IF;
        IF p_modulo='vendas' THEN
            WITH removidos AS (DELETE FROM public.recebimentos r WHERE r.venda_id=p_id RETURNING *)
            SELECT jsonb_build_object('pagamentos_comissao',filhos,'recebimentos',jsonb_agg(to_jsonb(r)))
            INTO filhos FROM removidos r;
            UPDATE public.vendas SET status='cancelado',pagamento='pendente',cancelamento_motivo=btrim(p_motivo)
            WHERE id=p_id;
        ELSIF p_modulo='comissoes' THEN
            UPDATE public.comissoes SET status='cancelada',valor_liberado=0 WHERE id=p_id;
        ELSE
            DELETE FROM public.recebimentos WHERE id=p_id;
        END IF;
    ELSIF p_modulo='despesas' THEN
        WITH removidos AS (DELETE FROM public.pagamentos_despesas WHERE despesa_id=p_id RETURNING *)
        SELECT jsonb_agg(to_jsonb(r)) INTO filhos FROM removidos r;
        DELETE FROM public.despesas WHERE id=p_id;
    ELSIF p_modulo='investimentos' THEN
        WITH removidos AS (DELETE FROM public.pagamentos_investimentos WHERE investimento_id=p_id RETURNING *)
        SELECT jsonb_agg(to_jsonb(r)) INTO filhos FROM removidos r;
        DELETE FROM public.investimentos WHERE id=p_id;
    ELSE
        EXECUTE format('DELETE FROM public.%I WHERE id=$1',p_modulo) USING p_id;
    END IF;
    -- O gatilho existente de produção já desfaz as entradas da produção aprovada.
    IF p_modulo IN ('vendas','estoque') THEN
        FOR ajuste IN SELECT * FROM (VALUES
            ('tradicional',(previa->>'caipira')::bigint),
            ('premium',(previa->>'cage_free')::bigint)
        ) AS saldo(linha,ovos) WHERE ovos<>0 ORDER BY linha
        LOOP
            UPDATE public.estoque_ovos SET quantidade=quantidade+ajuste.ovos,atualizado_em=now()
            WHERE linha=ajuste.linha AND quantidade+ajuste.ovos>=0;
            IF NOT FOUND THEN
                RAISE EXCEPTION 'Saldo insuficiente ou linha de estoque indisponível. O estorno inteiro foi desfeito.';
            END IF;
        END LOOP;
    END IF;

    UPDATE public.ninho_estornos SET dados=original, vinculados=filhos
    WHERE modulo=p_modulo AND registro_id=p_id;
    INSERT INTO public.auditoria(tabela,operacao,usuario_id,dados_anteriores,dados_novos)
    VALUES (p_modulo,'ESTORNO',auth.uid(),original,
            jsonb_build_object('id',p_id,'status','cancelado','motivo',btrim(p_motivo),'efeitos',previa));
END;
$$;
REVOKE ALL ON FUNCTION public.ninho_previa_estorno(text,bigint) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ninho_estornar_lancamento(text,bigint,text,text,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ninho_previa_estorno(text,bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ninho_estornar_lancamento(text,bigint,text,text,boolean) TO authenticated;
COMMIT;
