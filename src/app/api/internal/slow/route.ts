import { internalAuthorized, internalDenied } from "@/lib/internal";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Test 32: hosting'in istek zaman aşımını ölçmek için bilerek yavaş uç.
export async function GET(req: Request) {
  if (!internalAuthorized(req)) return internalDenied();
  const s = Math.min(Math.max(Number(new URL(req.url).searchParams.get("s") ?? 5), 1), 200);
  const t0 = Date.now();
  await new Promise((r) => setTimeout(r, s * 1000));
  return Response.json({ requestedSec: s, elapsedMs: Date.now() - t0 });
}
