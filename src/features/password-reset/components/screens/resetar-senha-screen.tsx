import { AuthCard } from "@/features/auth/components/AuthCard";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ResetarSenhaForm } from "@/features/password-reset/components/reset-form";

export default async function ResetarSenhaPage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/40 p-4 py-8">
      <AuthCard.Root>
        <AuthCard.Header title="Redefinir Senha" description="Crie uma nova senha para sua conta." />

        <AuthCard.Body>
          {erro && <p className="mb-4 text-sm text-destructive">Código inválido ou expirado, ou senha fora dos critérios.</p>}
          <ResetarSenhaForm />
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
