import "server-only";
import { timingSafeEqual } from "node:crypto";
import { env } from "./env";

/** İç uçlar (cron, tanılama) yalnız gizli anahtarla çağrılır. Anahtar başlıkta taşınır, URL'de değil. */
export function internalAuthorized(req: Request): boolean {
  const h = req.headers.get("authorization");
  const given = h?.startsWith("Bearer ") ? h.slice(7) : req.headers.get("x-internal-secret");
  if (!given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(env.internalSecret);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Yetkisiz çağrıya uç yokmuş gibi yanıt verilir.
export const internalDenied = () => Response.json({ error: "bulunamadi" }, { status: 404 });
