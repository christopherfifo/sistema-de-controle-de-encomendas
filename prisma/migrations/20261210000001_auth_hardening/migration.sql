-- Invalidate all legacy recovery links before removing their raw tokens.
DELETE FROM "PasswordResetToken";
ALTER TABLE "PasswordResetToken" DROP COLUMN "token";
ALTER TABLE "PasswordResetToken" ADD COLUMN "token_hash" TEXT NOT NULL;
ALTER TABLE "PasswordResetToken" ADD COLUMN "used_at" TIMESTAMP(3);
CREATE UNIQUE INDEX "PasswordResetToken_token_hash_key" ON "PasswordResetToken"("token_hash");
CREATE INDEX "PasswordResetToken_email_idx" ON "PasswordResetToken"("email");

CREATE TABLE "AuthRateLimit" (
    "key_hash" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "window_start" TIMESTAMP(3) NOT NULL,
    "blocked_until" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AuthRateLimit_pkey" PRIMARY KEY ("key_hash")
);

CREATE TABLE "AuthAudit" (
    "id" TEXT NOT NULL,
    "event" TEXT NOT NULL,
    "identifier_hash" TEXT,
    "ip_hash" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuthAudit_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AuthAudit_created_at_idx" ON "AuthAudit"("created_at");

-- Older databases have no card table or invoice/card relation even though the Prisma schema has both.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'TipoCartao') THEN
    CREATE TYPE "TipoCartao" AS ENUM ('CREDITO', 'DEBITO');
  END IF;
END $$;
CREATE TABLE IF NOT EXISTS "Cartao" (
  "id_cartao" TEXT NOT NULL PRIMARY KEY,
  "id_condominio" TEXT NOT NULL,
  "titular" TEXT NOT NULL,
  "ultimos_digitos" CHAR(4) NOT NULL,
  "bandeira" TEXT NOT NULL,
  "mes_expiracao" INTEGER NOT NULL,
  "ano_expiracao" INTEGER NOT NULL,
  "tipo" "TipoCartao" NOT NULL,
  "gateway_token" TEXT NOT NULL,
  "data_cadastro" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "ativo" BOOLEAN NOT NULL DEFAULT true
);
ALTER TABLE "Fatura" ADD COLUMN IF NOT EXISTS "id_cartao" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "Cartao_gateway_token_key" ON "Cartao"("gateway_token");
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Cartao_id_condominio_fkey') THEN
    ALTER TABLE "Cartao" ADD CONSTRAINT "Cartao_id_condominio_fkey"
      FOREIGN KEY ("id_condominio") REFERENCES "Condominio"("id_condominio") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Fatura_id_cartao_fkey') THEN
    ALTER TABLE "Fatura" ADD CONSTRAINT "Fatura_id_cartao_fkey"
      FOREIGN KEY ("id_cartao") REFERENCES "Cartao"("id_cartao") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- Hash any gateway tokens stored by older versions. The column name stays for compatibility.
UPDATE "Cartao" SET "gateway_token" = encode(sha256(convert_to("gateway_token", 'UTF8')), 'hex');
