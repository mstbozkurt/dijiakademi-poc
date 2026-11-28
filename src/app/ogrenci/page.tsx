import { redirect } from "next/navigation";
import { forFamily } from "@/lib/scope";
import { getActor } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Ogrenci() {
  const actor = await getActor();
  if (!actor) redirect("/giris");
  if (actor.role !== "student") redirect("/panel");
  const notes = await forFamily(actor).notes.list();
  return (
    <main>
      <h1>Öğrenci sayfası</h1>
      <p data-testid="hosgeldin">Merhaba, {actor.name}</p>
      <ul data-testid="not-listesi">{notes.map((n) => <li key={n.id}>{n.body}</li>)}</ul>
    </main>
  );
}
