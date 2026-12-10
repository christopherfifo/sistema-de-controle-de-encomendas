import { findPlanos } from "@/features/condominium/queries/records";
import { condominioHref } from "@/lib/encoding";
import { validateAndGetCondominioData } from "@/features/condominium/queries/access";
import { PerfilUsuario } from "@prisma/client";
import { redirect } from "next/navigation";
import { SimpleSidebar } from "@/features/condominium/components/sidebar";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Menu } from "lucide-react";
import { PlanosContent } from "@/features/condominium/components/planosContent";

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ user?: string; perfil?: PerfilUsuario }>;
}

export default async function PlanosPage({
  params,
  searchParams,
}: PageProps) {
  const { slug } = await params;
  const { user: requestedUser } = await searchParams;


  const data = await validateAndGetCondominioData(slug, requestedUser);
  const user = data.user.id_usuario;

  if (data.user.perfil !== PerfilUsuario.ADMINISTRADOR) {
    redirect(condominioHref(slug));
  }

  const availablePlanos = await findPlanos({ orderBy: { valor: "asc" } });
  const serializedPlanos = availablePlanos.map(p => ({
    id_plano: p.id_plano,
    nome_plano: p.nome_plano,
    valor: Number(p.valor),
    limite_unidades: p.limite_unidades
  }));

  const sidebarProps = {
    condominioId: slug,
    userId: user,
    perfil: data.user.perfil,
    userName: data.user.nome_completo,
    condominioName: data.condominio.nome_condominio,
  };

  return (
    <div className="flex min-h-screen">
      <div className="hidden md:block">
        <SimpleSidebar {...sidebarProps} />
      </div>

      <main className="flex-1">
        <header className="flex items-center p-4 border-b md:hidden sticky top-0 bg-background z-10">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon">
                <Menu className="h-5 w-5" />
                <span className="sr-only">Abrir menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="flex flex-col p-0 w-64">
              <SimpleSidebar {...sidebarProps} />
            </SheetContent>
          </Sheet>
          <h2 className="text-lg font-semibold ml-4">
            {data.condominio.nome_condominio}
          </h2>
        </header>

        <div className="p-4 md:p-8">
            <PlanosContent
              condominioId={slug}
              currentPlanoId={data.condominio.id_plano}
              availablePlanos={serializedPlanos}
            />
        </div>
      </main>
    </div>
  );
}
