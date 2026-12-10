import { AuthCard } from "@/features/auth/components/AuthCard";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { RecuperarSenhaForm } from "@/features/password-reset/components/recuperarSenhaForm";

export default function RecuperarSenhaPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/40 p-4 py-8">
      <AuthCard.Root>
        <AuthCard.Header title="Recuperar Senha" description="Insira seu email para receber um código de recuperação de senha." />

        <AuthCard.Body>
          <RecuperarSenhaForm />
        </AuthCard.Body>

        <AuthCard.Footer>
          <Button variant="outline" className="w-full" asChild>
            <Link href="/login">Voltar para o Login</Link>
          </Button>
        </AuthCard.Footer>
      </AuthCard.Root>
    </main>
  );
}
