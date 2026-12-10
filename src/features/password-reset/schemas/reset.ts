import { z } from "zod";

export const resetarSenhaSchema = z.object({
  token: z.string().trim().regex(/^[A-Za-z0-9_-]{32}$/, "Código inválido."),
  senha: z.string().min(12, "A senha deve ter ao menos 12 caracteres.")
    .refine((value) => Buffer.byteLength(value, "utf8") <= 72, "Senha muito longa."),
  confirmarSenha: z.string(),
}).refine((data) => data.senha === data.confirmarSenha, {
  message: "As senhas não coincidem.",
  path: ["confirmarSenha"],
});

export type ResetarSenhaFormValues = z.infer<typeof resetarSenhaSchema>;
