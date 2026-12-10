import { z } from "zod";

export const recuperarSenhaSchema = z.object({
  email: z.email("Insira um email válido.").max(254),
});

export type RecuperarSenhaFormValues = z.infer<typeof recuperarSenhaSchema>;
