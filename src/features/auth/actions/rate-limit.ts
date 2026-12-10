import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/prisma";

type Flow = "login" | "recovery" | "reset";
type AuditEvent = "LOGIN_FAILED" | "LOGIN_SUCCESS" | "LOGIN_BLOCKED" | "RECOVERY_REQUEST" | "RECOVERY_BLOCKED" | "RESET_FAILED" | "RESET_BLOCKED";
const WINDOW_MS = 15 * 60_000;

function digest(value: string): string {
  const secret = process.env.AUTH_RATE_SECRET;
  if (!secret || secret.length < 32) throw new Error("AUTH_RATE_SECRET não configurado.");
  return createHmac("sha256", secret).update(value).digest("hex");
}

function normalizeIdentifier(value: string): string {
  const trimmed = value.trim().toLowerCase();
  return trimmed.includes("@") ? trimmed : trimmed.replace(/\D/g, "");
}

async function requestKeys(flow: Flow, identifier: string) {
  const requestHeaders = await headers();
  // The identifier key still limits attempts if a client can change its forwarded IP.
  const ip = requestHeaders.get("x-real-ip") || requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  // Recovery codes are opaque base64url values; stripping letters would merge unrelated codes.
  const normalized = flow === "reset" ? identifier.trim() : normalizeIdentifier(identifier);
  return {
    keys: ip === "unknown"
      ? [digest(`${flow}:identifier:${normalized}`)]
      : [digest(`${flow}:ip:${ip}`), digest(`${flow}:identifier:${normalized}`)],
    ipHash: ip === "unknown" ? undefined : digest(`audit:ip:${ip}`),
    identifierHash: digest(`audit:identifier:${normalized}`),
  };
}

async function audit(event: AuditEvent, identifierHash: string, ipHash?: string) {
  await db.authAudit.create({ data: { event, identifier_hash: identifierHash, ip_hash: ipHash } });
}

export async function isBlocked(flow: Flow, identifier: string): Promise<boolean> {
  const { keys, identifierHash, ipHash } = await requestKeys(flow, identifier);
  const now = new Date();
  const records = await db.authRateLimit.findMany({ where: { key_hash: { in: keys } } });
  const blocked = records.some((record) => record.blocked_until && record.blocked_until > now);
  if (blocked) await audit(flow === "login" ? "LOGIN_BLOCKED" : flow === "reset" ? "RESET_BLOCKED" : "RECOVERY_BLOCKED", identifierHash, ipHash);
  return blocked;
}

async function transactionWithRetry<T>(operation: () => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try { return await operation(); }
    catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2034" || attempt === 2) throw error;
    }
  }
  throw new Error("Falha na transação de limite de tentativas.");
}

export async function recordAttempt(flow: Flow, identifier: string): Promise<void> {
  const { keys, identifierHash, ipHash } = await requestKeys(flow, identifier);
  const now = new Date();
  const threshold = flow === "recovery" ? 3 : 5;
  await transactionWithRetry(() => db.$transaction(async (tx) => {
    for (const key of keys) {
      const current = await tx.authRateLimit.findUnique({ where: { key_hash: key } });
      const inWindow = current && now.getTime() - current.window_start.getTime() < WINDOW_MS;
      const attempts = inWindow ? current.attempts + 1 : 1;
      const windowStart = inWindow ? current.window_start : now;
      const escalation = Math.max(0, Math.floor((attempts - threshold) / 2));
      const blockedUntil = attempts >= threshold
        ? new Date(now.getTime() + Math.min(30, 2 ** escalation) * 60_000)
        : null;
      await tx.authRateLimit.upsert({
        where: { key_hash: key },
        create: { key_hash: key, attempts, window_start: windowStart, blocked_until: blockedUntil },
        update: { attempts, window_start: windowStart, blocked_until: blockedUntil },
      });
    }
    await tx.authAudit.create({
      data: {
        event: flow === "login" ? "LOGIN_FAILED" : flow === "reset" ? "RESET_FAILED" : "RECOVERY_REQUEST",
        identifier_hash: identifierHash,
        ip_hash: ipHash,
      },
    });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));
}

export async function clearLoginAttempts(identifier: string): Promise<void> {
  const { keys, identifierHash, ipHash } = await requestKeys("login", identifier);
  await db.$transaction([
    db.authRateLimit.deleteMany({ where: { key_hash: { in: keys } } }),
    db.authAudit.create({ data: { event: "LOGIN_SUCCESS", identifier_hash: identifierHash, ip_hash: ipHash } }),
  ]);
}
