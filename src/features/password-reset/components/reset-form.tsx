import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { resetPasswordForm } from "../actions/reset-password";

export function ResetarSenhaForm() {
  return (
    <form action={resetPasswordForm} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="token">Código recebido por email</Label>
        <Input id="token" name="token" autoComplete="one-time-code" required minLength={32} maxLength={32} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="senha">Nova senha</Label>
        <Input id="senha" name="senha" type="password" autoComplete="new-password" required minLength={12} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirmarSenha">Confirmar nova senha</Label>
        <Input id="confirmarSenha" name="confirmarSenha" type="password" autoComplete="new-password" required minLength={12} />
      </div>
      <Button type="submit" className="w-full">Redefinir senha</Button>
    </form>
  );
}
