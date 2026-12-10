import { createHash } from "node:crypto";
import nodemailer from "nodemailer";
import { db } from "@/lib/prisma";
import { findActiveUserByEmail } from "@/features/password-reset/queries/recovery";
import { sendPasswordResetEmail } from "@/features/password-reset/actions/request-reset";
import { isBlocked, recordAttempt } from "@/features/auth/actions/rate-limit";

jest.mock("nodemailer", () => ({ __esModule: true, default: { createTransport: jest.fn(() => ({ sendMail: jest.fn() })) } }));
jest.mock("@/lib/prisma", () => ({ db: { $transaction: jest.fn() } }));
jest.mock("@/features/password-reset/queries/recovery", () => ({ findActiveUserByEmail: jest.fn() }));
jest.mock("@/features/auth/actions/rate-limit", () => ({ isBlocked: jest.fn(), recordAttempt: jest.fn() }));

const sendMail = (nodemailer.createTransport as jest.Mock).mock.results[0].value.sendMail as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  (isBlocked as jest.Mock).mockResolvedValue(false);
});

it("não cria código nem envia email para conta inexistente e responde de forma neutra", async () => {
  (findActiveUserByEmail as jest.Mock).mockResolvedValue(null);
  const result = await sendPasswordResetEmail({ email: "ausente@example.com" });
  expect(result.success).toMatch(/Se o email estiver cadastrado/);
  expect(recordAttempt).toHaveBeenCalledWith("recovery", "ausente@example.com");
  expect(db.$transaction).not.toHaveBeenCalled();
  expect(sendMail).not.toHaveBeenCalled();
});

it("invalida códigos anteriores e salva somente o hash do novo código", async () => {
  (findActiveUserByEmail as jest.Mock).mockResolvedValue({ email: "pessoa@example.com", id_usuario: "u1" });
  const updateMany = jest.fn().mockResolvedValue({ count: 1 });
  const create = jest.fn().mockResolvedValue({ id: "r1" });
  (db.$transaction as jest.Mock).mockImplementation((fn: (tx: unknown) => Promise<unknown>) =>
    fn({ passwordResetToken: { updateMany, create } }));

  const result = await sendPasswordResetEmail({ email: "Pessoa@Example.com" });
  expect(result.success).toMatch(/Se o email estiver cadastrado/);
  expect(updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { email: "pessoa@example.com", used_at: null } }));
  const code = String(sendMail.mock.calls[0][0].text).match(/\b[A-Za-z0-9_-]{32}\b/)?.[0];
  expect(code).toBeDefined();
  expect(create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ token_hash: createHash("sha256").update(code!).digest("hex") }) }));
  expect(JSON.stringify(create.mock.calls)).not.toContain(code);
  expect(String(sendMail.mock.calls[0][0].text)).not.toContain("token=");
});
