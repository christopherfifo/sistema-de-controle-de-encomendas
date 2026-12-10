import { db } from "@/lib/prisma";

const descriptions: Record<string, string> = {
  "Plano Light": "Ideal para pequenos prédios e condomínios de poucas casas.",
  "Plano Profissional": "A solução completa para condomínios de médio porte.",
  "Plano Premium": "Gestão robusta para grandes condomínios com várias torres, com Suporte Prioritário.",
  "Plano Enterprise": "Poder total para grandes complexos e gestores de larga escala, com Suporte Prioritário.",
};

export async function listPlanos() {
  const plans = await db.plano.findMany({ orderBy: { valor: "asc" } });
  return plans.map((plan) => ({
    ...plan,
    valor: Number(plan.valor),
    data_inclusao: plan.data_inclusao.toISOString(),
    descricao: descriptions[plan.nome_plano] ?? "",
  }));
}
