import { db } from "@/lib/db";
import { internalAuthorized, internalDenied } from "@/lib/internal";

export const dynamic = "force-dynamic";

// POC'ta e-posta gönderilmez; testler sıfırlama bağlantısını buradan okur.
export async function GET(req: Request) {
  if (!internalAuthorized(req)) return internalDenied();
  const to = new URL(req.url).searchParams.get("to") ?? "";
  const [last, count, cronRuns] = await Promise.all([
    db.mailOutbox.findFirst({ where: { toAddress: to }, orderBy: { createdAt: "desc" } }),
    db.mailOutbox.count({ where: { toAddress: to } }),
    db.cronRun.findMany({ orderBy: { startedAt: "desc" }, take: 20 }),
  ]);
  return Response.json({ count, last, cronRuns });
}
