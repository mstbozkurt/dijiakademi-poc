import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { internalAuthorized, internalDenied } from "@/lib/internal";

export const dynamic = "force-dynamic";
const LOCK = "poc-cron";
const LEASE_MS = 60_000;

// Test 20 ve 33: cron tetiklemesi + aynı anda tek çalıştırıcı.
// Kilit süreli bir satırdır; SKIP LOCKED ya da GET_LOCK kullanılmaz (MariaDB 10.5 ve bağlantı havuzuyla uyum).
async function run(req: Request) {
  if (!internalAuthorized(req)) return internalDenied();
  const holder = randomUUID();
  const now = new Date();
  const holdMs = Math.min(Math.max(Number(new URL(req.url).searchParams.get("holdMs") ?? 0), 0), 20_000);

  // Kilit satırı yoksa oluştur. İki çağrı aynı anda oluşturmaya çalışırsa biri "zaten var" hatası alır; bu beklenen durumdur.
  if (!(await db.jobLock.findUnique({ where: { name: LOCK }, select: { name: true } }))) {
    await db.jobLock.create({ data: { name: LOCK, lockedUntil: new Date(0) } }).catch((e: unknown) => {
      if ((e as { code?: string }).code !== "P2002") throw e;
    });
  }
  // Atomik koşullu güncelleme: yalnız süresi dolmuş kilit alınabilir.
  const got = await db.jobLock.updateMany({
    where: { name: LOCK, lockedUntil: { lt: now } },
    data: { holder, lockedUntil: new Date(now.getTime() + LEASE_MS) },
  });
  if (got.count !== 1) {
    await db.cronRun.create({ data: { id: randomUUID(), holder, status: "skipped", finishedAt: new Date() } });
    return Response.json({ acquired: false });
  }
  const id = randomUUID();
  await db.cronRun.create({ data: { id, holder, status: "ran" } });
  try {
    if (holdMs) await new Promise((r) => setTimeout(r, holdMs));
  } finally {
    await db.cronRun.update({ where: { id }, data: { finishedAt: new Date() } });
    // Yalnız kilidi alan bırakabilir
    await db.jobLock.updateMany({ where: { name: LOCK, holder }, data: { holder: null, lockedUntil: new Date(0) } });
  }
  return Response.json({ acquired: true, runId: id });
}

export const GET = run;
export const POST = run;
