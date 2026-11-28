import { access, constants, stat } from "node:fs/promises";
import { internalAuthorized, internalDenied } from "@/lib/internal";

export const dynamic = "force-dynamic";

// Test 30: uygulama sürecinin, verilen yolu OKUYABİLİP okuyamadığını bildirir. İçerik döndürmez.
export async function GET(req: Request) {
  if (!internalAuthorized(req)) return internalDenied();
  const p = new URL(req.url).searchParams.get("path") ?? "";
  if (!p.startsWith("/")) return Response.json({ error: "gecersiz_istek" }, { status: 400 });
  try {
    await access(p, constants.R_OK);
    const s = await stat(p);
    return Response.json({ path: p, readable: true, isFile: s.isFile(), size: s.size, uid: s.uid, processUid: process.getuid?.() ?? null });
  } catch (e) {
    return Response.json({ path: p, readable: false, code: (e as NodeJS.ErrnoException).code ?? null, processUid: process.getuid?.() ?? null });
  }
}
