"use server";

import { listPlanos } from "../queries/planos";

export async function getPlanos() {
  try {
    return await listPlanos();
  } catch {
    console.error("[PLANS_QUERY_FAILED]");
    return [];
  }
}
