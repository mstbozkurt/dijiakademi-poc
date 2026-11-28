import { forFamily } from "@/lib/scope";
import { getActor, notFound, unauthorized } from "@/lib/session";
import { storage } from "@/lib/storage";

export const dynamic = "force-dynamic";

// Dosyalar yalnız bu yetkili uçtan verilir; doğrudan URL yoktur.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getActor(req.headers);
  if (!actor) return unauthorized();
  const rec = await forFamily(actor).files.get((await params).id);
  if (!rec) return notFound();
  const data = await storage().get(rec.storageKey);
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": rec.mime,
      "Content-Length": String(data.length),
      "Content-Disposition": `inline; filename="dosya-${rec.id}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
