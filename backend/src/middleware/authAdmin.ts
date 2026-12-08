import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, Response } from "express";

const tokenLifetimeMs = 12 * 60 * 60 * 1000;

interface AdminTokenPayload {
  role: "admin";
  exp: number;
}

function getAdminConfig() {
  const username = process.env.ADMIN_USER;
  const password = process.env.ADMIN_PASS;
  const secret = process.env.ADMIN_SECRET;

  if (
    !username ||
    !password ||
    password.startsWith("REPLACE_WITH_") ||
    !secret ||
    secret.length < 32 ||
    secret.startsWith("REPLACE_WITH_")
  ) {
    return null;
  }

  return { username, password, secret };
}

function safeEqual(actual: string, expected: string): boolean {
  const actualBytes = Buffer.from(actual);
  const expectedBytes = Buffer.from(expected);
  return (
    actualBytes.length === expectedBytes.length &&
    timingSafeEqual(actualBytes, expectedBytes)
  );
}

export function verifyAdminCredentials(username: string, password: string): boolean {
  const config = getAdminConfig();
  if (!config) return false;
  const usernameMatches = safeEqual(username, config.username);
  const passwordMatches = safeEqual(password, config.password);
  return usernameMatches && passwordMatches;
}

export function isAdminAuthConfigured(): boolean {
  return getAdminConfig() !== null;
}

export function generateAdminToken(): string {
  const config = getAdminConfig();
  if (!config) {
    throw new Error("La autenticación de administrador no está configurada");
  }

  const payload = Buffer.from(
    JSON.stringify({ role: "admin", exp: Date.now() + tokenLifetimeMs } satisfies AdminTokenPayload)
  ).toString("base64url");
  const signature = createHmac("sha256", config.secret).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function requireAdmin(request: Request, response: Response, next: NextFunction): void {
  const config = getAdminConfig();
  if (!config) {
    response.status(503).json({ error: "El acceso de administrador no está configurado" });
    return;
  }

  const authorization = request.headers.authorization;
  if (!authorization?.startsWith("Bearer ")) {
    response.status(401).json({ error: "No autorizado" });
    return;
  }

  const [payload, signature, extra] = authorization.slice(7).split(".");
  if (!payload || !signature || extra !== undefined) {
    response.status(401).json({ error: "Token inválido" });
    return;
  }

  const expectedSignature = createHmac("sha256", config.secret)
    .update(payload)
    .digest("base64url");
  if (!safeEqual(signature, expectedSignature)) {
    response.status(401).json({ error: "Token inválido" });
    return;
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as Partial<AdminTokenPayload>;
    if (decoded.role !== "admin" || typeof decoded.exp !== "number" || decoded.exp <= Date.now()) {
      response.status(401).json({ error: "Sesión inválida o expirada" });
      return;
    }
  } catch {
    response.status(401).json({ error: "Token inválido" });
    return;
  }

  next();
}
