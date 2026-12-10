import { findUsuarios, findUnidades } from "@/features/condominium/queries/records";
import { condominioHref } from "@/lib/encoding";
import { validateAndGetCondominioData } from "@/features/condominium/queries/access";
import { PerfilUsuario } from "@prisma/client";
import { redirect } from "next/navigation";
import { GerenciarFuncionariosContent } from "@/features/condominium/components/gerenciarFuncionariosContent";
import { SimpleSidebar } from "@/features/condominium/components/sidebar";
import { Sheet, SheetContent, SheetTrigger, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Menu } from "lucide-react";

export default async function GerenciarFuncionariosPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ user?: string }>;
}) {
  const { slug } = await params;
  const { user: requestedUser } = await searchParams;


  const data = await validateAndGetCondominioData(slug, requestedUser);
  const sindicoId = data.user.id_usuario;
  if (data.user.perfil !== PerfilUsuario.SINDICO && data.user.perfil !== PerfilUsuario.ADMINISTRADOR) {
    redirect(condominioHref(slug));
  }

  const porteiros = await findUsuarios({
    where: {
      id_condominio: data.condominio.id_condominio,
      perfil: PerfilUsuario.PORTEIRO,
    },
    select: {
      id_usuario: true,
      nome_completo: true,
      email: true,
      cpf: true,
      telefone: true,
      ativo: true,
      token_acesso: true,
      unidades_residenciais: { include: { unidade: true } },
    },
    orderBy: { nome_completo: "asc" },
  });

  const moradores = await findUsuarios({
    where: {
      id_condominio: data.condominio.id_condominio,
      perfil: PerfilUsuario.MORADOR,
    },
    select: { id_usuario: true, nome_completo: true, cpf: true, email: true },
    orderBy: { nome_completo: "asc" },
  });

  const unidades = await findUnidades({
    where: { id_condominio: data.condominio.id_condominio },
    orderBy: [{ bloco_torre: "asc" }, { numero_unidade: "asc" }],
  });

  const sidebarProps = {
    condominioId: slug,
    userId: sindicoId,
    perfil: data.user.perfil,
    userName: data.user.nome_completo,
    condominioName: data.condominio.nome_condominio,
  };

  return (
    <div className="flex min-h-screen">
      <div className="hidden md:block">
        <SimpleSidebar {...sidebarProps} />
      </div>

      <main className="flex-1 min-w-0 overflow-x-hidden">
        <header className="flex items-center p-4 border-b md:hidden sticky top-0 bg-background z-10">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon">
                <Menu className="h-5 w-5" />
                <span className="sr-only">Abrir menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="flex flex-col p-0 w-64">
              <SheetHeader className="p-4 border-b text-left">
                <SheetTitle>Gerenciar Funcionário</SheetTitle>
              </SheetHeader>
              <SimpleSidebar {...sidebarProps} />
            </SheetContent>
          </Sheet>
          <h2 className="text-lg font-semibold ml-4">
            {data.condominio.nome_condominio}
          </h2>
        </header>

        <div className="p-4 md:p-8">
          <GerenciarFuncionariosContent
            porteiros={porteiros}
            moradores={moradores}
            unidades={unidades}
            condominioId={data.condominio.id_condominio}
            sindicoId={sindicoId}
            nomeCondominio={data.condominio.nome_condominio}
          />
        </div>
      </main>
    </div>
  );
}
