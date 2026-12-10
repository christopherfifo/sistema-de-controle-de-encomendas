CREATE TABLE "Sessao" (
    "id_sessao" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "id_usuario" TEXT NOT NULL,
    "expira_em" TIMESTAMP(3) NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Sessao_pkey" PRIMARY KEY ("id_sessao")
);

CREATE UNIQUE INDEX "Sessao_token_hash_key" ON "Sessao"("token_hash");
CREATE INDEX "Sessao_id_usuario_idx" ON "Sessao"("id_usuario");
CREATE INDEX "Sessao_expira_em_idx" ON "Sessao"("expira_em");
ALTER TABLE "Sessao" ADD CONSTRAINT "Sessao_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "Usuario"("id_usuario") ON DELETE CASCADE ON UPDATE CASCADE;
