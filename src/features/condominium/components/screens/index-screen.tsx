import { findUnidades, findEncomendas, findCondominio } from "@/features/condominium/queries/records";
import { validateAndGetCondominioData } from "@/features/condominium/queries/access";

import { DashboardShell } from "@/features/condominium/components/DashboardShell";
import { DashboardHeading } from "@/features/condominium/components/DashboardHeading";
import { SimpleSidebar } from "@/features/condominium/components/sidebar";
import { HomePageSaasContent } from "@/features/packages/components/homePageSaas";
import { PerfilUsuario, StatusEncomenda } from "@prisma/client";
import { PorteiroDashboard } from "@/features/packages/components/porteiroDashboard";

import { getSindicoData } from "@/features/condominium/actions/actionSindico";
import { SindicoDashboard } from "@/features/condominium/components/sindicoDashboard";
import { AdminDashboard } from "@/features/condominium/components/adminDashboard";

interface SlugPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    user?: string;
    perfil?: PerfilUsuario;
  }>;
}

async function getMoradorData(unitIds: string[], idCondominio: string) {
  if (unitIds.length === 0) {
    return { encomendasPendentes: [] };
  }

  const encomendasPendentes = await findEncomendas({
    where: {
      id_unidade: { in: unitIds },
      status: StatusEncomenda.PENDENTE,
      unidade: {
        id_condominio: idCondominio,
      },
    },
    include: {
      unidade: {
        select: {
          bloco_torre: true,
          numero_unidade: true,
        },
      },
      porteiro_recebimento: {
        select: {
          nome_completo: true,
        },
      },
    },
    orderBy: {
      data_recebimento: "desc",
    },
  });

  return { encomendasPendentes };
}

async function getPorteiroData(idCondominio: string) {
  const encomendasPendentes = await findEncomendas({
    where: {
      status: StatusEncomenda.PENDENTE,
      unidade: {
        id_condominio: idCondominio,
      },
    },
    include: {
      usuario_cadastro: {
        select: { nome_completo: true },
      },
      unidade: {
        select: {
          bloco_torre: true,
          numero_unidade: true,
          moradores: {
            include: {
              usuario: {
                select: {
                  id_usuario: true,
                  nome_completo: true,
                },
              },
            },
          },
        },
      },
    },
    orderBy: {
      id_encomenda: "desc",
    },
  });

  const todasUnidades = await findUnidades({
    where: {
      id_condominio: idCondominio,
    },
    select: {
      id_unidade: true,
      bloco_torre: true,
      numero_unidade: true,
    },
    orderBy: [{ bloco_torre: "asc" }, { numero_unidade: "asc" }],
  });

  return { encomendasPendentes, todasUnidades };
}

export default async function SlugPage({
  params,
  searchParams,
}: SlugPageProps) {
  const { slug } = await params;
  const { user: requestedUser } = await searchParams;

  const data = await validateAndGetCondominioData(slug, requestedUser);
  const userName = data.user.nome_completo || "Usuário";
  const condominioName = data.condominio.nome_condominio;
  const idCondominioReal = data.condominio.id_condominio;

  let pageContent: React.ReactNode = (
    <p>Bem-vindo ao Painel. Selecione uma opção no menu.</p>
  );
  let pageTitle = "Painel";

  switch (data.user.perfil) {
    case PerfilUsuario.MORADOR:
      const userUnitIds = data.user.unidades_residenciais.map(
        (u) => u.unidade.id_unidade,
      );

      const { encomendasPendentes: mEncomendas } = await getMoradorData(
        userUnitIds,
        idCondominioReal,
      );

      pageContent = (
        <HomePageSaasContent
          informationsOfUserAndCondominio={data}
          slug={slug}
          user={data.user.id_usuario}
          perfil={data.user.perfil}
          encomendasPendentes={mEncomendas}
          userId={data.user.id_usuario}
        />
      );
      pageTitle = "Minhas Encomendas";
      break;

    case PerfilUsuario.PORTEIRO:
      const { encomendasPendentes: pEncomendas, todasUnidades } =
        await getPorteiroData(idCondominioReal);

      pageContent = (
        <PorteiroDashboard
          encomendasPendentes={pEncomendas}
          unidadesDoCondominio={todasUnidades}
          porteiroId={data.user.id_usuario}
          condominioId={slug}
        />
      );
      pageTitle = "Painel da Portaria";
      break;

    case PerfilUsuario.SINDICO:
      const sindicoData = await getSindicoData(idCondominioReal);
      pageContent = (
        <SindicoDashboard
          condominioData={{ ...sindicoData, id_condominio: idCondominioReal }}
          sindicoId={data.user.id_usuario}
        />
      );
      pageTitle = "Configuração do Condomínio";
      break;

    case PerfilUsuario.ADMINISTRADOR:
      const adminData = await findCondominio({
        where: { id_condominio: idCondominioReal },
        select: {
          qtd_unidades: true,
          qtd_blocos_torres: true,
          unidades: {
            include: {
              moradores: {
                select: {
                  principal: true,
                  usuario: {
                    select: { nome_completo: true, email: true, telefone: true, cpf: true }
                  }
                }
              }
            }
          },
          usuarios: {
            where: { perfil: { in: [PerfilUsuario.PORTEIRO, PerfilUsuario.SINDICO] } },
            select: {
              id_usuario: true,
              nome_completo: true,
              email: true,
              telefone: true,
              cpf: true,
              perfil: true,
              data_criacao: true,
              ativo: true
            }
          }
        }
      });

      const encomendasPendentesAdmin = await findEncomendas({
        where: {
          status: StatusEncomenda.PENDENTE,
          unidade: { id_condominio: idCondominioReal }
        },
        include: {
          unidade: {
            select: { bloco_torre: true, numero_unidade: true }
          },
          usuario_cadastro: {
            select: { nome_completo: true, telefone: true, email: true }
          },
          porteiro_recebimento: {
            select: { nome_completo: true }
          }
        },
        orderBy: { data_recebimento: "desc" }
      });

      const totalEncomendasPendentes = encomendasPendentesAdmin.length;
      const unidadesOcupadasCount = adminData?.unidades.filter(u => u.moradores.length > 0).length || 0;
      const totalFuncionarios = adminData?.usuarios.length || 0;

      pageContent = (
        <AdminDashboard
          stats={{
            totalUnidades: adminData?.qtd_unidades || 0,
            unidadesOcupadas: unidadesOcupadasCount,
            totalBlocos: adminData?.qtd_blocos_torres || 0,
            totalFuncionarios,
            totalEncomendasPendentes
          }}
          encomendasPendentes={encomendasPendentesAdmin}
          funcionarios={adminData?.usuarios || []}
          unidades={adminData?.unidades || []}
        />
      );
      pageTitle = "Painel Administrativo";
      break;

    default:
      pageContent = <p>Perfil de usuário não reconhecido.</p>;
  }

  const sidebarProps = {
    condominioId: slug,
    userId: data.user.id_usuario,
    perfil: data.user.perfil,
    userName: userName,
    condominioName: condominioName,
  };

  return (
    <DashboardShell
      sidebar={<SimpleSidebar {...sidebarProps} />}
      heading={<DashboardHeading title={pageTitle} />}
    >
      {pageContent}
    </DashboardShell>
  );
}
