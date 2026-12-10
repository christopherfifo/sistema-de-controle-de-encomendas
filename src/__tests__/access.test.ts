import { getSessionUser } from "@/lib/session";
import { validateAndGetCondominioData } from "@/features/condominium/queries/access";
import { db } from "@/lib/prisma";

jest.mock("@/lib/session", () => ({ getSessionUser: jest.fn() }));
jest.mock("@/lib/prisma", () => ({ db: { usuario: { findUnique: jest.fn() } } }));
jest.mock("next/navigation", () => ({ redirect: jest.fn(() => { throw new Error("REDIRECT"); }) }));

const mockSession = getSessionUser as jest.Mock;

beforeEach(() => jest.clearAllMocks());

it("bloqueia acesso sem cookie antes de consultar dados", async () => {
  mockSession.mockResolvedValue(null);
  await expect(validateAndGetCondominioData("condo-1", "usuario-1")).rejects.toThrow("REDIRECT");
  expect(db.usuario.findUnique).not.toHaveBeenCalled();
});

it("não aceita ID de usuário ou condomínio diferente da sessão", async () => {
  mockSession.mockResolvedValue({ id_usuario: "usuario-1", id_condominio: "condo-1", perfil: "MORADOR" });
  await expect(validateAndGetCondominioData("condo-2", "usuario-1")).rejects.toThrow("REDIRECT");
  await expect(validateAndGetCondominioData("condo-1", "usuario-2")).rejects.toThrow("REDIRECT");
  expect(db.usuario.findUnique).not.toHaveBeenCalled();
});
