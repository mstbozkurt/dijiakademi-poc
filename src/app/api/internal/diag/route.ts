import os from "node:os";
import * as mariadb from "mariadb";
import { db } from "@/lib/db";
import { internalAuthorized, internalDenied } from "@/lib/internal";

export const dynamic = "force-dynamic";

/** DATABASE_URL'in PAROLA DIŞINDAKİ parçaları. Parola için yalnız uzunluk ve biçim bilgisi verilir. */
function describeUrl() {
  const raw = process.env.DATABASE_URL ?? "";
  try {
    const u = new URL(raw);
    const pw = u.password;
    let decoded = pw;
    let decodeOk = true;
    try { decoded = decodeURIComponent(pw); } catch { decodeOk = false; }
    return {
      parseOk: true, protocol: u.protocol, host: u.hostname, port: u.port || "(boş)", user: decodeURIComponent(u.username),
      database: u.pathname.replace(/^\//, ""), query: u.search ? "(var)" : "(yok)",
      passwordLength: decoded.length, passwordDecodeOk: decodeOk,
      passwordHasPercentEscapes: /%[0-9a-fA-F]{2}/.test(pw),
      passwordOnlyLettersDigits: /^[A-Za-z0-9]*$/.test(decoded),
      rawHasWhitespace: /\s/.test(raw), rawHasQuotes: /["']/.test(raw), rawLength: raw.length,
    };
  } catch {
    return { parseOk: false, rawLength: raw.length, startsWithMysql: raw.startsWith("mysql://"), rawHasWhitespace: /\s/.test(raw), rawHasQuotes: /["']/.test(raw) };
  }
}

/** Havuzu atlayıp tek bağlantı dener; sürücünün gerçek hata kodunu döndürür (parola içermez). */
async function directProbe() {
  try {
    const u = new URL(process.env.DATABASE_URL ?? "");
    const conn = await mariadb.createConnection({
      host: u.hostname, port: Number(u.port || 3306), user: decodeURIComponent(u.username),
      password: decodeURIComponent(u.password), database: u.pathname.replace(/^\//, ""), connectTimeout: 5000,
    });
    const rows = await conn.query("SELECT VERSION() AS v");
    await conn.end();
    return { ok: true, version: rows[0]?.v ?? null };
  } catch (e) {
    const x = e as { code?: string; errno?: number; sqlState?: string; message?: string };
    return { ok: false, code: x.code ?? null, errno: x.errno ?? null, sqlState: x.sqlState ?? null, message: String(x.message ?? "").slice(0, 200) };
  }
}

// Tanılama: sürümler, bellek, veritabanı sürümü. Gizli değer DÖNDÜRMEZ; yalnız var/yok bilgisi.
export async function GET(req: Request) {
  if (!internalAuthorized(req)) return internalDenied();
  // Veritabanı çalışmasa da tanılama yanıt vermeli; hata nedeni burada raporlanır.
  let v: { version: string; comment: string; charset: string; collation: string } | undefined;
  let dbError: string | null = null;
  try {
    [v] = await db.$queryRaw<Array<{ version: string; comment: string; charset: string; collation: string }>>`
      SELECT VERSION() AS version, @@version_comment AS comment, @@character_set_database AS charset, @@collation_database AS collation`;
  } catch (e) {
    dbError = String((e as Error).message ?? e).split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 4).join(" | ").slice(0, 300);
  }
  const direct = dbError ? await directProbe() : null;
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
    dbError,
    dbUrl: describeUrl(),
    dbDirectProbe: direct,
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
