import { z } from "zod";
import { forFamily } from "@/lib/scope";
import { forbidden, getActor, json, notFound, unauthorized } from "@/lib/session";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Ctx) {
  const actor = await getActor(req.headers);
  if (!actor) return unauthorized();
  const note = await forFamily(actor).notes.get((await params).id);
  return note ? json({ note }) : notFound();
}

export async function PUT(req: Request, { params }: Ctx) {
  const actor = await getActor(req.headers);
  if (!actor) return unauthorized();
  if (actor.role !== "parent") return forbidden();
  const p = z.object({ body: z.string().trim().min(1).max(2000) }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "gecersiz_istek" }, 400);
  const repo = forFamily(actor);
  const id = (await params).id;
  if (!(await repo.notes.update(id, p.data.body))) return notFound();
  return json({ note: await repo.notes.get(id) });
}

export async function DELETE(req: Request, { params }: Ctx) {
  const actor = await getActor(req.headers);
  if (!actor) return unauthorized();
  if (actor.role !== "parent") return forbidden();
  return (await forFamily(actor).notes.remove((await params).id)) ? json({ ok: true }) : notFound();
}
