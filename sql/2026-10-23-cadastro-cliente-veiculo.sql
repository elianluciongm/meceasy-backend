-- Execute com a API parada, após um backup atualizado.
-- Migração aditiva: não apaga cadastros nem altera marcas/modelos antigos.
BEGIN;
ALTER TABLE public.cliente ADD COLUMN IF NOT EXISTS endereco VARCHAR(255);
ALTER TABLE public.cliente ADD COLUMN IF NOT EXISTS sem_email BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.cliente ALTER COLUMN email DROP NOT NULL;
UPDATE public.cliente SET sem_email = TRUE WHERE email IS NULL;
ALTER TABLE public.veiculo ADD COLUMN IF NOT EXISTS marca VARCHAR(80);
ALTER TABLE public.veiculo ADD COLUMN IF NOT EXISTS combustivel VARCHAR(30);
COMMIT;
