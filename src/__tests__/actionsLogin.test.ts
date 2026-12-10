import bcrypt from "bcryptjs";
import { db } from "@/lib/prisma";
import { createSession, deleteSession } from "@/lib/session";
import { authenticate } from "@/features/auth/actions/actionsLogin";
import { isBlocked, recordAttempt, clearLoginAttempts } from "@/features/auth/actions/rate-limit";

jest.mock("@/lib/prisma", () => ({ db: { usuario: { findFirst: jest.fn() } } }));
jest.mock("@/lib/session", () => ({ createSession: jest.fn(), deleteSession: jest.fn() }));
jest.mock("@/features/auth/actions/rate-limit", () => ({
  isBlocked: jest.fn(), recordAttempt: jest.fn(), clearLoginAttempts: jest.fn(),
}));

const findFirst = db.usuario.findFirst as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  (isBlocked as jest.Mock).mockResolvedValue(false);
});

it("cria sessão só depois de validar a senha e o usuário ativo", async () => {
  const senha_hash = await bcrypt.hash("senha-valida", 4);
  findFirst.mockResolvedValue({
    id_usuario: "usuario-1",
    id_condominio: "condo-1",
    perfil: "MORADOR",
    ativo: true,
    senha_hash,
  });

  expect(await authenticate({ login: "teste@email.com", password: "senha-errada" }))
    .toEqual({ error: "Credenciais inválidas." });
  expect(createSession).not.toHaveBeenCalled();
  expect(recordAttempt).toHaveBeenCalledWith("login", "teste@email.com");

  const result = await authenticate({ login: "teste@email.com", password: "senha-valida" });
  expect(result.success).toBeDefined();
  expect(deleteSession).toHaveBeenCalledTimes(1);
  expect(createSession).toHaveBeenCalledWith("usuario-1");
  expect(clearLoginAttempts).toHaveBeenCalledWith("teste@email.com");

  findFirst.mockResolvedValue({ ativo: false, senha_hash });
  expect(await authenticate({ login: "teste@email.com", password: "senha-valida" }))
    .toEqual({ error: "Credenciais inválidas." });
  expect(createSession).toHaveBeenCalledTimes(1);
});
