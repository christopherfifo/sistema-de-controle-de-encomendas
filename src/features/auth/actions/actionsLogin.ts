"use server";

import * as z from "zod";
import { findUserForLogin } from "@/features/auth/queries/user";
import { loginSchema } from "@/features/auth/schemas/schemaLogin";
import bcrypt from "bcryptjs";
import { removeCpfPunctuation, isValideCPF } from "@/helpers/cpf";
import { createSession, deleteSession } from "@/lib/session";
import { clearLoginAttempts, isBlocked, recordAttempt } from "@/features/auth/actions/rate-limit";
import type { AuthResult } from "@/features/auth/types";

function isValidEmail(value: string): boolean {
  return z.string().email().safeParse(value).success;
}

export async function authenticate(
  values: z.infer<typeof loginSchema>,
): Promise<AuthResult> {
  const validatedFields = loginSchema.safeParse(values);

  if (!validatedFields.success) {
    return { error: "Campos inválidos." };
  }

  const { login: rawLogin, password } = validatedFields.data;
  const login = rawLogin.trim();

  try {
    if (await isBlocked("login", login)) {
      return { error: "Não foi possível entrar. Tente novamente mais tarde." };
    }
    const isEmail = login.includes("@");

    if (isEmail) {
      if (!isValidEmail(login)) {
        await recordAttempt("login", login);
        return { error: "Credenciais inválidas." };
      }
    } else {
      const cpfLimpo = removeCpfPunctuation(login);
      const cpfValido = await isValideCPF(cpfLimpo);
      if (!cpfValido) {
        await recordAttempt("login", login);
        return { error: "Credenciais inválidas." };
      }
    }

    const cpfSearch = !isEmail
      ? removeCpfPunctuation(login).replace(/\D/g, "")
      : undefined;

    const user = await findUserForLogin(login, cpfSearch);

    if (!user || !user.ativo || !user.senha_hash) {
      await recordAttempt("login", login);
      return { error: "Credenciais inválidas." };
    }

    const passwordsMatch = await bcrypt.compare(password, user.senha_hash);

    if (!passwordsMatch) {
      await recordAttempt("login", login);
      return { error: "Credenciais inválidas." };
    }

    await clearLoginAttempts(login);
    await deleteSession();
    await createSession(user.id_usuario);

    return {
      success: "Login efetuado com sucesso!",
      condominioId: user.id_condominio || undefined,
    };
  } catch {
    console.error("[AUTH_ERROR]");
    return { error: "Ocorreu um erro interno no servidor." };
  }
}

export async function logout(): Promise<void> {
  await deleteSession();
}
