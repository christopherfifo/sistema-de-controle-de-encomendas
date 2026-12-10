import { cookies } from "next/headers";
import { db } from "@/lib/prisma";
import { createSession, deleteSession, getSessionUser, requireActor } from "@/lib/session";
import { PerfilUsuario } from "@prisma/client";

jest.mock("next/headers", () => ({ cookies: jest.fn() }));
jest.mock("@/lib/prisma", () => ({
  db: { sessao: { create: jest.fn(), findUnique: jest.fn(), deleteMany: jest.fn() } },
}));

const cookieStore = { get: jest.fn(), set: jest.fn(), delete: jest.fn() };
const sessao = db.sessao as jest.Mocked<typeof db.sessao>;

beforeEach(() => {
  jest.clearAllMocks();
  (cookies as jest.Mock).mockResolvedValue(cookieStore);
});

it("cria token aleatório no cookie e persiste apenas seu hash", async () => {
  await createSession("usuario-1");

  const cookie = cookieStore.set.mock.calls[0];
  expect(cookie[0]).toBe("condodrop_session");
  expect(cookie[1]).toHaveLength(43);
  expect(cookie[2]).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
  const saved = sessao.create.mock.calls[0][0].data;
  expect(saved.id_usuario).toBe("usuario-1");
  expect(saved.token_hash).toMatch(/^[a-f0-9]{64}$/);
  expect(saved.token_hash).not.toBe(cookie[1]);
});

it("recusa sessão expirada e usuário diferente do ator solicitado", async () => {
  cookieStore.get.mockReturnValue({ value: "a".repeat(43) });
  sessao.findUnique.mockResolvedValue({
    expira_em: new Date(Date.now() - 1000),
    usuario: { id_usuario: "usuario-1", id_condominio: "condo-1", perfil: PerfilUsuario.MORADOR, ativo: true },
  } as never);
  expect(await getSessionUser()).toBeNull();

  sessao.findUnique.mockResolvedValue({
    expira_em: new Date(Date.now() + 60_000),
    usuario: { id_usuario: "usuario-1", id_condominio: "condo-1", perfil: PerfilUsuario.MORADOR, ativo: true },
  } as never);
  await expect(requireActor("usuario-2", "condo-1")).rejects.toThrow("Acesso não autorizado.");
  await expect(requireActor("usuario-1", "condo-2")).rejects.toThrow("Acesso não autorizado.");
});

it("revoga a sessão no logout", async () => {
  cookieStore.get.mockReturnValue({ value: "token" });
  await deleteSession();
  expect(sessao.deleteMany).toHaveBeenCalledWith({ where: { token_hash: expect.stringMatching(/^[a-f0-9]{64}$/) } });
  expect(cookieStore.delete).toHaveBeenCalledWith("condodrop_session");
});
