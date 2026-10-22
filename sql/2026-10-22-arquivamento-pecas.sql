-- MecEasy: remoção lógica de peças para preservar as movimentações no Histórico do sistema.
-- Executar UMA VEZ no PostgreSQL antes de iniciar o backend atualizado.
-- Idempotente: a adição da coluna e recriação da FK podem ser repetidas.
BEGIN;

ALTER TABLE public.peca
    ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITHOUT TIME ZONE;

-- Bloqueia também a exclusão física acidental de peças com histórico.
-- A aplicação usa o arquivamento (deleted_at) e nunca deve apagar esses registros.
ALTER TABLE public.log_peca
    DROP CONSTRAINT IF EXISTS fk_log_peca_peca;
ALTER TABLE public.log_peca
    ADD CONSTRAINT fk_log_peca_peca
    FOREIGN KEY (peca_id) REFERENCES public.peca(id) ON DELETE RESTRICT;

COMMIT;
