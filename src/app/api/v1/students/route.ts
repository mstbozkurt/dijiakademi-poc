import { z } from "zod";
import { forFamily } from "@/lib/scope";
import { forbidden, getActor, json, unauthorized } from "@/lib/session";
import { createStudent } from "@/lib/students";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const actor = await getActor(req.headers);
  if (!actor) return unauthorized();
  return json({ students: await forFamily(actor).students.list() });
}

// .strict(): gövdede familyId, role gibi fazladan alan gönderilirse istek reddedilir.
const Create = z.object({ name: z.string().trim().min(1).max(80), username: z.string().min(4).max(30), password: z.string().min(10).max(200) }).strict();

export async function POST(req: Request) {
  const actor = await getActor(req.headers);
  if (!actor) return unauthorized();
  if (actor.role !== "parent") return forbidden();
  const p = Create.safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "gecersiz_istek" }, 400);
  try {
    return json({ student: await createStudent(actor, p.data) }, 201);
  } catch (e) {
    const code = e instanceof Error ? e.message : "";
    if (code === "KULLANICI_ADI_ALINMIS") return json({ error: "kullanici_adi_alinmis" }, 409);
    if (code === "GECERSIZ_KULLANICI_ADI" || code === "PAROLA_KISA") return json({ error: "gecersiz_istek" }, 400);
    throw e;
  }
}
