import { z } from "zod";
import { forFamily } from "@/lib/scope";
import { forbidden, getActor, json, notFound, unauthorized } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const actor = await getActor(req.headers);
  if (!actor) return unauthorized();
  return json({ notes: await forFamily(actor).notes.list() });
}

const Create = z.object({ studentId: z.string().min(1), body: z.string().trim().min(1).max(2000) }).strict();

export async function POST(req: Request) {
  const actor = await getActor(req.headers);
  if (!actor) return unauthorized();
  if (actor.role !== "parent") return forbidden();
  const p = Create.safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "gecersiz_istek" }, 400);
  const repo = forFamily(actor);
  // Öğrenci bu ailede değilse "bulunamadı": başka ailenin kaydının varlığı sızdırılmaz
  if (!(await repo.students.get(p.data.studentId))) return notFound();
  return json({ note: await repo.notes.create(p.data.studentId, p.data.body) }, 201);
}
