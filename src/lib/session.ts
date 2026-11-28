import "server-only";
import { headers } from "next/headers";
import { auth } from "./auth";

export type Actor = { userId: string; familyId: string; role: "parent" | "student"; name: string };

/** Oturumdaki kullanıcı. Aile kimliği YALNIZ buradan gelir; istek gövdesinden asla alınmaz. */
export async function getActor(h?: Headers): Promise<Actor | null> {
  const s = await auth.api.getSession({ headers: h ?? (await headers()) });
  if (!s) return null;
  const u = s.user as typeof s.user & { familyId?: string | null; role?: string | null };
  if (!u.familyId || (u.role !== "parent" && u.role !== "student")) return null;
  return { userId: u.id, familyId: u.familyId, role: u.role, name: u.name };
}

export const json = (body: unknown, status = 200) => Response.json(body, { status });
export const unauthorized = () => json({ error: "oturum_gerekli" }, 401);
export const forbidden = () => json({ error: "yetki_yok" }, 403);
export const notFound = () => json({ error: "bulunamadi" }, 404);
