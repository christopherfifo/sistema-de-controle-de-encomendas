"use server";

import { createHash, randomBytes } from "node:crypto";
import nodemailer from "nodemailer";
import { db } from "@/lib/prisma";
import { findActiveUserByEmail } from "../queries/recovery";
import { isBlocked, recordAttempt } from "@/features/auth/actions/rate-limit";
import { recuperarSenhaSchema } from "../schemas/recovery";

const NEUTRAL_MESSAGE = "Se o email estiver cadastrado, um código de recuperação será enviado.";

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER || "condodrop.mail@gmail.com",
    pass: process.env.EMAIL_PASS || "rata hych tewm pekj",
  },
});

export async function sendPasswordResetEmail(values: { email: string }) {
  const validated = recuperarSenhaSchema.safeParse(values);
  if (!validated.success) return { error: "Email inválido." };
  const email = validated.data.email.trim().toLowerCase();

  try {
    if (await isBlocked("recovery", email)) return { success: NEUTRAL_MESSAGE };
    await recordAttempt("recovery", email);

    const user = await findActiveUserByEmail(email);
    if (!user) return { success: NEUTRAL_MESSAGE };

    const token = randomBytes(24).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const now = new Date();
    await db.$transaction(async (tx) => {
      await tx.passwordResetToken.updateMany({
        where: { email: user.email, used_at: null },
        data: { used_at: now },
      });
      await tx.passwordResetToken.create({
        data: { email: user.email, token_hash: tokenHash, expires: new Date(now.getTime() + 15 * 60_000) },
      });
    });

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
    const resetUrl = new URL("/resetar-senha", baseUrl).toString();
    await transporter.sendMail({
      from: `"CondoDrop" <${process.env.EMAIL_USER || "condodrop.mail@gmail.com"}>`,
      to: user.email,
      subject: "Recuperação de Senha - CondoDrop",
      text: `Use o código abaixo para redefinir sua senha. Ele expira em 15 minutos.\n\n${token}\n\nAcesse ${resetUrl} e digite o código. Se não solicitou a alteração, ignore esta mensagem.`,
    });
  } catch {
    // Do not reveal account existence, email transport failures, or database details.
    console.error("[PASSWORD_RESET_REQUEST_FAILED]");
  }

  return { success: NEUTRAL_MESSAGE };
}
