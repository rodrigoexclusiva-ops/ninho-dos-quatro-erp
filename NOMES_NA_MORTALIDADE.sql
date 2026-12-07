-- Cloud 3.2 | Nomes de quem registrou os lançamentos de mortalidade.
-- Execute no Supabase de teste da Cloud 3.2.
BEGIN;

CREATE OR REPLACE FUNCTION public.ninho_nomes_mortalidade(p_ids bigint[])
RETURNS TABLE (lancamento_id bigint, nome text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
    SELECT m.id, nullif(btrim(p.nome), '')
    FROM public.mortalidade AS m
    JOIN public.perfis AS p ON p.id = m.usuario_id
    WHERE m.id = ANY (p_ids)
      AND public.tem_perfil(ARRAY['administrador', 'producao'])
$$;

REVOKE ALL ON FUNCTION public.ninho_nomes_mortalidade(bigint[]) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ninho_nomes_mortalidade(bigint[]) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
