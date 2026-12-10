import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "@/lib/prisma";
import { PerfilUsuario } from "@prisma/client";

const COOKIE_NAME = "condodrop_session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  await db.sessao.deleteMany({ where: { expira_em: { lt: new Date() } } });
  await db.sessao.create({
    data: {
      token_hash: hashToken(token),
      id_usuario: userId,
      expira_em: new Date(Date.now() + MAX_AGE_SECONDS * 1000),
    },
  });
  (await cookies()).set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function getSessionUser() {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const sessao = await db.sessao.findUnique({
    where: { token_hash: hashToken(token) },
    include: {
      usuario: {
        select: { id_usuario: true, id_condominio: true, perfil: true, ativo: true },
      },
    },
  });
  if (!sessao || sessao.expira_em <= new Date() || !sessao.usuario.ativo) return null;
  return sessao.usuario;
}

export async function requireSession(
  condominioId?: string,
  roles?: PerfilUsuario[],
) {
  const user = await getSessionUser();
  if (!user || (condominioId && user.id_condominio !== condominioId) ||
      (roles && !roles.includes(user.perfil))) {
    throw new Error("Acesso não autorizado.");
  }
  return user;
}

export async function requireActor(
  actorId: string,
  condominioId?: string,
  roles?: PerfilUsuario[],
) {
  const user = await requireSession(condominioId, roles);
  if (user.id_usuario !== actorId) throw new Error("Acesso não autorizado.");
  return user;
}

export async function deleteSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (token) {
    await db.sessao.deleteMany({ where: { token_hash: hashToken(token) } });
  }
  cookieStore.delete(COOKIE_NAME);
}
