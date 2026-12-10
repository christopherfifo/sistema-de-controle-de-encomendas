import { db } from "@/lib/prisma";

export function findUserForLogin(login: string, cpf?: string) {
  return db.usuario.findFirst({
    where: { OR: [{ email: login.includes("@") ? login : undefined }, { cpf }] },
  });
}
