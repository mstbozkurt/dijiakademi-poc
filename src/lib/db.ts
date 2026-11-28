import "server-only";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@/generated/prisma/client";
import { env } from "./env";

const g = globalThis as unknown as { __pocDb?: PrismaClient };

function make(): PrismaClient {
  const u = new URL(env.databaseUrl);
  const adapter = new PrismaMariaDb({
    host: u.hostname, // Hostinger'da 127.0.0.1 olmalı (localhost IPv6'ya çözülüp reddediliyor)
    port: Number(u.port || 3306),
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
    database: u.pathname.replace(/^\//, ""),
    connectionLimit: 5,
  });
  return new PrismaClient({ adapter });
}

/**
 * Çıplak istemci. Aile verisine erişen kod bunu DOĞRUDAN kullanmaz;
 * `forFamily()` (scope.ts) üzerinden erişir. Yalnız platform kodu (auth, cron, tanılama) kullanır.
 */
export const db: PrismaClient = g.__pocDb ?? (g.__pocDb = make());
