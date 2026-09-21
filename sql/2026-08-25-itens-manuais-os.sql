-- Executar uma vez no PostgreSQL antes de usar a nova versão do backend.
-- Permite peças e serviços avulsos diretamente na OS, sem criar item no estoque/catálogo.

BEGIN;

ALTER TABLE public.peca_os
    ALTER COLUMN peca_id DROP NOT NULL,
    ADD COLUMN IF NOT EXISTS descricao_manual varchar(255),
    ADD COLUMN IF NOT EXISTS manual boolean NOT NULL DEFAULT false;

ALTER TABLE public.servico_os
    ALTER COLUMN servico_id DROP NOT NULL,
    ADD COLUMN IF NOT EXISTS descricao_manual varchar(255),
    ADD COLUMN IF NOT EXISTS manual boolean NOT NULL DEFAULT false;

ALTER TABLE public.peca_os
    DROP CONSTRAINT IF EXISTS ck_peca_os_origem;

ALTER TABLE public.peca_os
    ADD CONSTRAINT ck_peca_os_origem CHECK (
        (manual = false AND peca_id IS NOT NULL)
        OR
        (manual = true AND peca_id IS NULL AND descricao_manual IS NOT NULL AND btrim(descricao_manual) <> '')
    );

ALTER TABLE public.servico_os
    DROP CONSTRAINT IF EXISTS ck_servico_os_origem;

ALTER TABLE public.servico_os
    ADD CONSTRAINT ck_servico_os_origem CHECK (
        (manual = false AND servico_id IS NOT NULL)
        OR
        (manual = true AND servico_id IS NULL AND descricao_manual IS NOT NULL AND btrim(descricao_manual) <> '')
    );

COMMIT;
