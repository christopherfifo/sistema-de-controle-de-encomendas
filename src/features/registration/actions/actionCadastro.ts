"use server";

import { z } from "zod";
import { cadastroSchema } from "@/features/registration/schemas/schemaCadastro";
import { db } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { StatusPagamento, TipoCartao } from "@prisma/client";
import { createSession } from "@/lib/session";
import { createHash } from "node:crypto";
import type { CadastroResult } from "@/features/registration/types";

const dadosCartaoSchema = z.object({
  titular: z.string(),
  ultimos_digitos: z.string().length(4),
  bandeira: z.string(),
  mes_expiracao: z.number().int().min(1).max(12),
  ano_expiracao: z.number().int(),
  tipo: z.nativeEnum(TipoCartao),
  gateway_token: z.string(),
});

const dadosFaturaSchema = z.object({
  status_pagamento: z.nativeEnum(StatusPagamento),
});

const pagamentoSchema = z.object({
  dados_cartao_para_salvar: dadosCartaoSchema,
  dados_fatura_para_salvar: dadosFaturaSchema,
});

const validacaoCartaoSchema = z.object({
  numero_valido: z.boolean(),
  data_valida: z.boolean(),
  mensagem_erro: z.string().optional(),
});

const bandeiraSchema = z.object({ bandeira: z.string() });

type DadosCartao = z.infer<typeof dadosCartaoSchema>;
type DadosFatura = z.infer<typeof dadosFaturaSchema>;
type ValidarPagamentoPayload = {
  numero: string;
  nome_titular: string;
  validade: string;
  cvv: string;
  tipoCartao: TipoCartao;
};

async function registerCondominioAndAdmin(
  values: z.infer<typeof cadastroSchema>,
  dadosCartao: DadosCartao,
  dadosFatura: DadosFatura
): Promise<CadastroResult> {
  const validatedFields = await cadastroSchema.safeParseAsync(values);
  if (!validatedFields.success) {
    console.error("[ZOD_VALIDATION_ERROR]");
    return { error: "Dados inválidos. Verifique os campos e tente novamente." };
  }

  const {
    nomeCompleto,
    email: rawEmail,
    cpf: rawCpf,
    senha,
    telefone,
    nomeCondominio,
    cnpj,
    planoId,
  } = validatedFields.data;

  const email = rawEmail.trim();
  const cpf = rawCpf.trim();

  const hashedPassword = await bcrypt.hash(senha, 10);
  try {
    const existingUser = await db.usuario.findFirst({
      where: {
        OR: [{ email: email }, { cpf: cpf }],
      },
    });

    if (existingUser) {
      return { error: "Email ou CPF já cadastrados." };
    }

    const existingCondominio = await db.condominio.findUnique({
      where: { cnpj: cnpj },
    });

    if (existingCondominio) {
      return { error: "CNPJ do condomínio já cadastrado." };
    }

    
    const planoSelecionado = await db.plano.findUnique({ where: { id_plano: planoId } });
    const valorPlano = planoSelecionado ? planoSelecionado.valor : 0;

    const result = await db.$transaction(async (tx) => {
      const newCondominio = await tx.condominio.create({
        data: {
          nome_condominio: nomeCondominio,
          cnpj: cnpj,
          id_plano: planoId,
        },
      });

      const newAdmin = await tx.usuario.create({
        data: {
          nome_completo: nomeCompleto,
          email: email,
          cpf: cpf,
          senha_hash: hashedPassword,
          telefone: telefone,
          perfil: "ADMINISTRADOR",
          termo_aceite: true,
          condominio: {
            connect: { id_condominio: newCondominio.id_condominio },
          },
        },
      });

        const newCartao = await tx.cartao.create({
          data: {
            id_condominio: newCondominio.id_condominio,
            titular: dadosCartao.titular,
            ultimos_digitos: dadosCartao.ultimos_digitos,
            bandeira: dadosCartao.bandeira,
            mes_expiracao: dadosCartao.mes_expiracao,
            ano_expiracao: dadosCartao.ano_expiracao,
            tipo: dadosCartao.tipo,
            gateway_token_hash: createHash("sha256").update(dadosCartao.gateway_token).digest("hex"),
          }
        });

        await tx.fatura.create({
          data: {
            id_condominio: newCondominio.id_condominio,
            id_plano: planoId,
            id_cartao: newCartao.id_cartao,
            valor_cobrado: valorPlano,
            data_vencimento: new Date(),
            data_pagamento: new Date(),
            status_pagamento: dadosFatura.status_pagamento,
            inadimplente: false,
            forma_pagamento: "CARTAO",
          }
        });

      return { newCondominio, newAdmin };
    });

    let sessionCreated = true;
    try {
      await createSession(result.newAdmin.id_usuario);
    } catch {
      sessionCreated = false;
      console.error("[REGISTER_SESSION_ERROR]");
    }
    return {
      success: true,
      sessionCreated,
      userId: String(result.newAdmin.id_usuario),
      condominioId: String(result.newCondominio.id_condominio),
      perfil: String(result.newAdmin.perfil),
    };
  } catch {
    console.error("[REGISTER_ACTION_ERROR]");
    return { error: "Ocorreu um erro no cadastro. Tente novamente." };
  }
}

export async function consultarBandeiraCartao(bin: string) {
  const parsedBin = z.string().regex(/^\d{6}$/).safeParse(bin);
  if (!parsedBin.success) return null;
  try {
    const res = await fetch(
      `https://mock-pagamento-api.vercel.app/api/cartoes/bandeira/${encodeURIComponent(parsedBin.data)}`,
    );
    if (res.ok) {
      return bandeiraSchema.safeParse(await res.json()).data ?? null;
    }
    return null;
  } catch {
    return null;
  }
}

export async function verificarCadastroExistente(email: string, cpf: string, cnpj: string) {
  const parsed = z.object({
    email: z.email().max(254).transform((value) => value.trim().toLowerCase()),
    cpf: z.string().transform((value) => value.replace(/\D/g, "")).pipe(z.string().regex(/^\d{11}$/)),
    cnpj: z.string().transform((value) => value.replace(/\D/g, "")).pipe(z.string().regex(/^\d{14}$/)),
  }).safeParse({ email, cpf, cnpj });
  if (!parsed.success) return { exists: true, error: "Dados inválidos." };
  try {
    const existingUser = await db.usuario.findFirst({
      where: {
        OR: [{ email: parsed.data.email }, { cpf: parsed.data.cpf }],
      },
    });

    if (existingUser) {
      return { exists: true, error: "Email ou CPF já cadastrados." };
    }

    const existingCondominio = await db.condominio.findUnique({
      where: { cnpj: parsed.data.cnpj },
    });

    if (existingCondominio) {
      return { exists: true, error: "CNPJ do condomínio já cadastrado." };
    }

    return { exists: false };
  } catch {
    return { exists: true, error: "Erro ao verificar dados. Tente novamente." };
  }
}

export async function validarCartaoServidor(
  validatePayload: Record<string, unknown>,
): Promise<{ error?: string; numero_valido?: boolean; data_valida?: boolean; mensagem_erro?: string }> {
  const parsed = z.object({
    numero: z.string().regex(/^\d{13,19}$/),
    nome_titular: z.string().min(3).max(120),
    validade: z.string().regex(/^(0[1-9]|1[0-2])\/[0-9]{2,4}$/),
    cvv: z.string().regex(/^\d{3,4}$/),
    tipoCartao: z.nativeEnum(TipoCartao),
  }).safeParse(validatePayload);
  if (!parsed.success) return { error: "Dados do cartão inválidos." };
  try {
    const validateRes = await fetch(
      "https://mock-pagamento-api.vercel.app/api/cartoes/validar",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      },
    );

    if (validateRes.ok) {
      const result = validacaoCartaoSchema.safeParse(await validateRes.json());
      return result.success ? result.data : { error: "Resposta inválida ao validar cartão." };
    } else {
      return { error: "Erro ao validar cartão." };
    }
  } catch {
    return { error: "Ocorreu um erro de conexão ao validar o cartão." };
  }
}

async function validarEProcessarPagamento(
  validatePayload: ValidarPagamentoPayload,
  valor: number,
  descricao: string,
  bandeira: string,
) {
  try {
    const validateRes = await fetch(
      "https://mock-pagamento-api.vercel.app/api/cartoes/validar",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validatePayload),
      },
    );

    if (validateRes.ok) {
      const validateData = validacaoCartaoSchema.safeParse(await validateRes.json());
      if (!validateData.success) {
        return { error: "Resposta inválida ao validar cartão." };
      }
      if (!validateData.data.numero_valido || !validateData.data.data_valida) {
        return {
          error: validateData.data.mensagem_erro || "Dados do cartão inválidos.",
        };
      }
    } else {
      return { error: "Erro ao validar cartão." };
    }

    
    const partesData = validatePayload.validade.split('/');
    const mes = parseInt(partesData[0], 10);
    const anoRaw = parseInt(partesData[1], 10);
    const ano = anoRaw < 100 ? anoRaw + 2000 : anoRaw;

    const paymentPayload = {
      valor_cobranca: valor,
      cartao: {
        numero_cartao: validatePayload.numero,
        titular: validatePayload.nome_titular,
        mes_expiracao: mes,
        ano_expiracao: ano,
        cvv: validatePayload.cvv,
        bandeira: bandeira,
        tipo: validatePayload.tipoCartao
      }
    };

    const paymentRes = await fetch(
      "https://mock-pagamento-api.vercel.app/api/pagamentos/processar",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(paymentPayload),
      },
    );

    if (!paymentRes.ok) {
      return { error: "Não foi possível processar o pagamento." };
    }

    const paymentData = pagamentoSchema.safeParse(await paymentRes.json());
    if (!paymentData.success) {
      return { error: "Resposta inválida ao processar pagamento." };
    }

    return { 
      success: true,
      dadosCartao: paymentData.data.dados_cartao_para_salvar,
      dadosFatura: paymentData.data.dados_fatura_para_salvar
    };
  } catch {
    return {
      error: "Ocorreu um erro de conexão ao processar. Tente novamente.",
    };
  }
}

export async function completeRegistration(values: z.infer<typeof cadastroSchema>): Promise<CadastroResult> {
  const parsed = cadastroSchema.safeParse(values);
  if (!parsed.success) return { error: "Dados inválidos. Verifique o formulário." };
  const existing = await verificarCadastroExistente(parsed.data.email, parsed.data.cpf, parsed.data.cnpj);
  if (existing.exists) return { error: existing.error || "Cadastro já existente." };

  const plano = await db.plano.findUnique({ where: { id_plano: parsed.data.planoId } });
  if (!plano) return { error: "Plano inválido." };
  const brand = await consultarBandeiraCartao(parsed.data.numeroCartao.slice(0, 6));
  const payment = await validarEProcessarPagamento({
    numero: parsed.data.numeroCartao,
    nome_titular: parsed.data.nomeTitularCartao,
    validade: parsed.data.validadeCartao,
    cvv: parsed.data.cvvCartao,
    tipoCartao: parsed.data.tipoCartao,
  }, Number(plano.valor), `Assinatura ${plano.nome_plano}`, brand?.bandeira || "Desconhecida");
  if (payment.error || !payment.dadosCartao || !payment.dadosFatura) {
    return { error: payment.error || "Não foi possível processar o pagamento." };
  }
  return registerCondominioAndAdmin(parsed.data, payment.dadosCartao, payment.dadosFatura);
}
