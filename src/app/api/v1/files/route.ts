import { forFamily } from "@/lib/scope";
import { getActor, json, unauthorized } from "@/lib/session";
import { MAX_UPLOAD_BYTES, newStorageKey, sha256, sniffMime, storage } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const actor = await getActor(req.headers);
  if (!actor) return unauthorized();
  // Boyut, gövde okunmadan önce başlıktan da denetlenir
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_UPLOAD_BYTES + 64 * 1024) return json({ error: "dosya_cok_buyuk" }, 413);
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return json({ error: "gecersiz_istek" }, 400);
  if (file.size === 0) return json({ error: "gecersiz_istek" }, 400);
  if (file.size > MAX_UPLOAD_BYTES) return json({ error: "dosya_cok_buyuk" }, 413);
  const buf = Buffer.from(await file.arrayBuffer());
  const mime = sniffMime(buf);
  if (!mime) return json({ error: "desteklenmeyen_tur" }, 415);
  const key = newStorageKey(actor.familyId);
  await storage().put(key, buf);
  const rec = await forFamily(actor).files.create({
    mime, size: buf.length, sha256: sha256(buf), originalName: file.name.slice(0, 180), storageKey: key,
  });
  return json({ file: { id: rec.id, mime: rec.mime, size: rec.size, sha256: rec.sha256 } }, 201);
}
