import { z } from "zod";
import { forbidden, getActor, json, notFound, unauthorized } from "@/lib/session";
import { resetStudentPassword } from "@/lib/students";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getActor(req.headers);
  if (!actor) return unauthorized();
  if (actor.role !== "parent") return forbidden();
  const p = z.object({ newPassword: z.string().min(10).max(200) }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "gecersiz_istek" }, 400);
  return (await resetStudentPassword(actor, (await params).id, p.data.newPassword)) ? json({ ok: true }) : notFound();
}
