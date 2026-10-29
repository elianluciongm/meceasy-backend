-- Executar UMA vez no PostgreSQL antes de atualizar o backend.
-- Fazer backup do banco antes de iniciar. Mantém os valores inteiros existentes.
BEGIN;
ALTER TABLE peca ALTER COLUMN quantidade TYPE NUMERIC(12,3) USING quantidade::numeric(12,3);
ALTER TABLE peca_os ALTER COLUMN quantidade TYPE NUMERIC(12,3) USING quantidade::numeric(12,3);
ALTER TABLE log_peca ALTER COLUMN quantidade TYPE NUMERIC(12,3) USING quantidade::numeric(12,3);
ALTER TABLE ordem_servico ADD COLUMN IF NOT EXISTS km_entrada INTEGER;
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ordem_servico_km_entrada_valida') THEN
        ALTER TABLE ordem_servico ADD CONSTRAINT ordem_servico_km_entrada_valida CHECK (km_entrada IS NULL OR km_entrada BETWEEN 0 AND 9999999);
    END IF;
END $$;
COMMIT;
