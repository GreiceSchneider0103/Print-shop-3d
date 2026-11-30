import { NextResponse } from "next/server";

import { db } from "@/lib/db";

/**
 * Rota TEMPORÁRIA — uso único, pra importar pra produção os valores que a
 * Grace já conferiu manualmente contra a planilha (aba "Fixos" e "Esteira").
 * Não é pra ficar no código: remover (ou reverter este arquivo) assim que a
 * importação for confirmada. Idempotente — pode rodar mais de uma vez sem
 * duplicar (upsert por mês / update só se o insumo já existir).
 */

const DESPESAS = [
  { mes: "2026-07-01", ads: 0, tiny: 0, mei: 0, parcela: 0, parcela2: 0 },
  { mes: "2026-08-01", ads: 373.2, tiny: 0, mei: 85, parcela: 0, parcela2: 0 },
  { mes: "2026-09-01", ads: 273.65, tiny: 66, mei: 85, parcela: 0, parcela2: 355 },
  { mes: "2026-10-01", ads: 1002.13, tiny: 66, mei: 85, parcela: 500, parcela2: 355 },
  { mes: "2026-11-01", ads: 775.33, tiny: 66, mei: 85, parcela: 500, parcela2: 355 },
  { mes: "2026-12-01", ads: 800, tiny: 66, mei: 85, parcela: 500, parcela2: 355 },
] as const;

const ESTOQUE_FILAMENTOS: Record<string, number> = {
  "PLA Rosa": 1000,
  "PLA Branco": 10000,
  "PLA Azul": 1000,
  "PLA Vermelho": 2000,
  "PLA Bege": 500,
  "PLA Roxo": 1000,
  "PLA Preto": 3000,
  "PLA Marrom": 1500,
  "PLA Dourado": 2000,
};

export async function POST() {
  const despesasResult: { mes: string; acao: "criado" | "atualizado" }[] = [];
  for (const d of DESPESAS) {
    const mes = new Date(`${d.mes}T00:00:00.000Z`);
    const outros = 0;
    const reembolso = 0;
    const total = d.ads + d.tiny + d.mei + outros + d.parcela + d.parcela2;
    const existing = await db.fixedCost.findUnique({ where: { mes } });
    await db.fixedCost.upsert({
      where: { mes },
      create: { mes, ads: d.ads, tiny: d.tiny, mei: d.mei, outros, parcela: d.parcela, parcela2: d.parcela2, total, reembolso },
      update: { ads: d.ads, tiny: d.tiny, mei: d.mei, outros, parcela: d.parcela, parcela2: d.parcela2, total, reembolso },
    });
    despesasResult.push({ mes: d.mes, acao: existing ? "atualizado" : "criado" });
  }

  const insumosResult: { insumo: string; acao: "atualizado" | "nao_encontrado" }[] = [];
  for (const [insumo, estoqueAtualG] of Object.entries(ESTOQUE_FILAMENTOS)) {
    const result = await db.inventoryItem.updateMany({ where: { insumo }, data: { estoqueAtualG } });
    insumosResult.push({ insumo, acao: result.count > 0 ? "atualizado" : "nao_encontrado" });
  }

  return NextResponse.json({ despesas: despesasResult, insumos: insumosResult });
}
