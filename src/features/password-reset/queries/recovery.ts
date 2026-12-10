import { db } from "@/lib/prisma";

export function findActiveUserByEmail(email: string) {
  return db.usuario.findFirst({
    where: { email: { equals: email, mode: "insensitive" }, ativo: true },
    select: { email: true, id_usuario: true },
  });
}

export function findRecoveryByHash(tokenHash: string) {
  return db.passwordResetToken.findUnique({ where: { token_hash: tokenHash } });
}
