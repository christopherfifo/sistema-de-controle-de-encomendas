import { findEncomendas } from "@/features/condominium/queries/records";
import { validateAndGetCondominioData } from "@/features/condominium/queries/access";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Menu } from "lucide-react";
import { SimpleSidebar } from "@/features/condominium/components/sidebar";
import { PerfilUsuario, Prisma, StatusEncomenda } from "@prisma/client";
import { HistoricoPageSassContent } from "@/features/packages/components/historicoPageSaas";

interface SlugPageProps {
  params: { slug: string };
  searchParams: {
    user?: string;
    perfil?: PerfilUsuario;
  };
}

export default async function HistoricoPage({
  params,
  searchParams = {},
}: SlugPageProps) {
  const { slug } = params;
  const { user: requestedUser } = searchParams;

  const data = await validateAndGetCondominioData(slug, requestedUser);
  const user = data.user.id_usuario;
  const userName = data.user.nome_completo || "Usuário";
  const condominioName = data.condominio.nome_condominio;

  const whereClause: Prisma.EncomendaWhereInput = {
    unidade: {
      id_condominio: slug,
    },
    status: {
      in: [StatusEncomenda.ENTREGUE, StatusEncomenda.CANCELADA],
    },
  };

  if (data.user.perfil === PerfilUsuario.MORADOR) {
    const unitIds = data.user.unidades_residenciais.map((u) => u.id_unidade);
    whereClause.id_unidade = {
      in: unitIds,
    };
  }

  const encomendasDoHistorico = await findEncomendas({
    where: whereClause,
    include: {
      unidade: {
        select: {
          id_unidade: true,
          bloco_torre: true,
          numero_unidade: true,
          moradores: {
            select: {
              usuario: {
                select: {
                  nome_completo: true,
                },
              },
            },
          },
        },
      },
      usuario_cadastro: {
        select: {
          id_usuario: true,
          nome_completo: true,
          telefone: true,
        },
      },
      retirada: {
        include: {
          usuario_retirada: {
            select: {
              id_usuario: true,
              nome_completo: true,
            },
          },
        },
      },
      porteiro_recebimento: {
        select: {
          id_usuario: true,
          nome_completo: true,
        },
      },
    },
    orderBy: {
      retirada: {
        data_retirada: "desc",
      },
    },
  });

  const sidebarProps = {
    condominioId: slug,
    userId: user,
    perfil: data.user.perfil,
    userName: userName,
    condominioName: condominioName,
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
              <SheetHeader className="p-4 border-b text-left">
                <SheetTitle>Histórico de Ações</SheetTitle>
              </SheetHeader>
              <SimpleSidebar {...sidebarProps} />
            </SheetContent>
          </Sheet>
          <h2 className="text-lg font-semibold ml-4">{condominioName}</h2>
        </header>

        <div className="p-4 md:p-8 pt-6">
          <HistoricoPageSassContent
            encomendasDoHistorico={encomendasDoHistorico}
            condominioName={condominioName}
            perfil={data.user.perfil}
          />
        </div>
      </main>
    </div>
  );
}
