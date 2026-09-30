ALTER TABLE cliente
    ADD COLUMN IF NOT EXISTS codigo_verificacao_hash VARCHAR(255),
    ADD COLUMN IF NOT EXISTS codigo_verificacao_expira_em TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS codigo_verificacao_tentativas INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS codigo_verificacao_enviado_em TIMESTAMPTZ;
