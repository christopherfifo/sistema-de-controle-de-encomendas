"use server";

import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { db } from "@/lib/prisma";
import { findActiveUserByEmail, findRecoveryByHash } from "../queries/recovery";
import { isBlocked, recordAttempt } from "@/features/auth/actions/rate-limit";
import { resetarSenhaSchema, type ResetarSenhaFormValues } from "../schemas/reset";

const INVALID_CODE = "Código inválido ou expirado.";

export async function resetPassword(values: ResetarSenhaFormValues) {
  const parsed = resetarSenhaSchema.safeParse(values);
  if (!parsed.success) return { error: "Dados inválidos." };
  const { token, senha } = parsed.data;

  try {
    if (await isBlocked("reset", token)) return { error: INVALID_CODE };
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const recovery = await findRecoveryByHash(tokenHash);
    if (!recovery || recovery.used_at || recovery.expires <= new Date()) {
      await recordAttempt("reset", token);
      return { error: INVALID_CODE };
    }

    const user = await findActiveUserByEmail(recovery.email);
    if (!user) {
      await recordAttempt("reset", token);
      return { error: INVALID_CODE };
    }

    const passwordHash = await bcrypt.hash(senha, 12);
    const changed = await db.$transaction(async (tx) => {
      const claimed = await tx.passwordResetToken.updateMany({
        where: { id: recovery.id, used_at: null, expires: { gt: new Date() } },
        data: { used_at: new Date() },
      });
      if (claimed.count !== 1) return false;
      await tx.usuario.update({ where: { id_usuario: user.id_usuario }, data: { senha_hash: passwordHash } });
      await tx.sessao.deleteMany({ where: { id_usuario: user.id_usuario } });
      return true;
    });
    if (!changed) {
      await recordAttempt("reset", token);
      return { error: INVALID_CODE };
    }
    return { success: "Senha redefinida. Entre com a nova senha." };
  } catch {
    console.error("[PASSWORD_RESET_FAILED]");
    return { error: "Não foi possível redefinir a senha. Tente novamente." };
  }
}

export async function resetPasswordForm(formData: FormData): Promise<void> {
  const result = await resetPassword({
    token: String(formData.get("token") ?? ""),
    senha: String(formData.get("senha") ?? ""),
    confirmarSenha: String(formData.get("confirmarSenha") ?? ""),
  });
  redirect(result.success ? "/login?senhaRedefinida=1" : "/resetar-senha?erro=1");
}
