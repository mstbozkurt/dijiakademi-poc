import os from "node:os";
import { db } from "@/lib/db";
import { internalAuthorized, internalDenied } from "@/lib/internal";

export const dynamic = "force-dynamic";

// Tanılama: sürümler, bellek, veritabanı sürümü. Gizli değer DÖNDÜRMEZ; yalnız var/yok bilgisi.
export async function GET(req: Request) {
  if (!internalAuthorized(req)) return internalDenied();
  const [v] = await db.$queryRaw<Array<{ version: string; comment: string; charset: string; collation: string }>>`
    SELECT VERSION() AS version, @@version_comment AS comment, @@character_set_database AS charset, @@collation_database AS collation`;
  const m = process.memoryUsage();
  const mb = (n: number) => Math.round((n / 1048576) * 10) / 10;
  return Response.json({
    node: process.version,
    platform: `${process.platform} ${process.arch}`,
    pid: process.pid,
    uptimeSec: Math.round(process.uptime()),
    cwd: process.cwd(),
    memoryMb: { rss: mb(m.rss), heapUsed: mb(m.heapUsed), heapTotal: mb(m.heapTotal), external: mb(m.external) },
    host: { cpus: os.cpus().length, totalMemMb: mb(os.totalmem()), freeMemMb: mb(os.freemem()), loadavg: os.loadavg() },
    db: v ?? null,
    envPresent: Object.fromEntries(["DATABASE_URL", "BETTER_AUTH_SECRET", "BETTER_AUTH_URL", "INTERNAL_SECRET", "DATA_DIR", "NODE_ENV"].map((k) => [k, Boolean(process.env[k])])),
    nodeEnv: process.env.NODE_ENV ?? null,
    request: {
      forwardedProto: req.headers.get("x-forwarded-proto"),
      forwardedHost: req.headers.get("x-forwarded-host"),
      host: req.headers.get("host"),
      via: req.headers.get("via"),
    },
    now: new Date().toISOString(),
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
}
