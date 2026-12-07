BEGIN;
CREATE TABLE IF NOT EXISTS public.empresa_config (
 id integer PRIMARY KEY CHECK(id=1), nome text NOT NULL DEFAULT 'Ninho dos Quatro', razao_social text, cnpj text, inscricao_estadual text, endereco text, cidade text, uf text, cep text, telefone text, email text, site text, responsavel text, registro_sanitario text, slogan text, logo text CHECK(logo IS NULL OR (length(logo)<=1400000 AND logo ~ '^data:image/(png|jpeg|webp);base64,'))
);
ALTER TABLE public.empresa_config ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.empresa_config FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.empresa_config TO authenticated;
DROP POLICY IF EXISTS empresa_leitura ON public.empresa_config;
CREATE POLICY empresa_leitura ON public.empresa_config FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.perfis WHERE id=auth.uid() AND ativo=true));
DROP POLICY IF EXISTS empresa_admin ON public.empresa_config;
CREATE POLICY empresa_admin ON public.empresa_config FOR ALL TO authenticated USING (public.tem_perfil(ARRAY['administrador']::text[])) WITH CHECK (public.tem_perfil(ARRAY['administrador']::text[]));
INSERT INTO public.empresa_config(id) VALUES(1) ON CONFLICT DO NOTHING;
DROP TRIGGER IF EXISTS empresa_auditoria ON public.empresa_config;
CREATE TRIGGER empresa_auditoria AFTER INSERT OR UPDATE OR DELETE ON public.empresa_config FOR EACH ROW EXECUTE FUNCTION public.registrar_auditoria();
COMMIT;
