-- Executar UMA vez antes de publicar o backend atualizado.
-- Não expira automaticamente: cliente sai apenas no botão Sair (ou ao revogar a sessão).
BEGIN;
CREATE TABLE IF NOT EXISTS cliente_sessao (
    id BIGSERIAL PRIMARY KEY,
    cliente_id INTEGER NOT NULL REFERENCES cliente(id) ON DELETE CASCADE,
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    criado_em TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    revogado_em TIMESTAMP WITH TIME ZONE NULL
);
CREATE INDEX IF NOT EXISTS idx_cliente_sessao_cliente_id ON cliente_sessao(cliente_id);
COMMIT;
