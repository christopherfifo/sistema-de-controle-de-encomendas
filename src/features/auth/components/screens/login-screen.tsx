import { AuthCard } from "@/features/auth/components/AuthCard";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { LoginForm } from "@/features/auth/components/loginForm";
import { ThemeToggle } from "@/components/theme-toggle";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/40 p-4 relative">
      <div className="absolute top-4 right-4">
        <ThemeToggle variant="ghost" />
      </div>
      <AuthCard.Root className="w-full max-w-md">
        <AuthCard.Header title="Login" description="Acesse sua conta para gerenciar as encomendas." />

        <AuthCard.Body>
          <LoginForm />
        </AuthCard.Body>

        <AuthCard.Footer>
          <p className="text-center text-sm">Não tem uma conta? Cadastre-se</p>

          <div className="flex gap-2">
            <Button
              variant="outline"
              className="flex-1 border-solid outline-black"
              asChild
            >
              <Link href="/cadastroMorador">Morador</Link>
            </Button>
            <Button
              variant="outline"
              className="flex-1 border-solid outline-black"
              asChild
            >
              <Link href="/cadastro">Empresa</Link>
            </Button>
          </div>
          <Button variant="link" size="sm" asChild>
            <Link href="/">Voltar para a Home</Link>
          </Button>
        </AuthCard.Footer>
      </AuthCard.Root>
    </main>
  );
}
