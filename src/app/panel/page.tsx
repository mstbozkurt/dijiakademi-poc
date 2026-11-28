import { redirect } from "next/navigation";
import { forFamily } from "@/lib/scope";
import { getActor } from "@/lib/session";
import { notEkle, ogrenciEkle } from "./actions";

export const dynamic = "force-dynamic";

// Test 7: sunucu bileşeni veritabanından doğrudan okur; veritabanı kodu istemci paketine girmez.
export default async function Panel() {
  const actor = await getActor();
  if (!actor) redirect("/giris");
  if (actor.role !== "parent") redirect("/ogrenci");
  const repo = forFamily(actor);
  const [students, notes] = await Promise.all([repo.students.list(), repo.notes.list()]);

  return (
    <main>
      <h1>Veli paneli</h1>
      <p data-testid="hosgeldin">Hoş geldiniz, {actor.name}</p>

      <h2>Öğrenciler</h2>
      <ul data-testid="ogrenci-listesi">
        {students.map((s) => <li key={s.id}>{s.name} ({s.username})</li>)}
      </ul>
      <form action={ogrenciEkle}>
        <input name="name" placeholder="Ad" data-testid="ogr-ad" required />{" "}
        <input name="username" placeholder="Kullanıcı adı" data-testid="ogr-kullanici" required />{" "}
        <input name="password" type="password" placeholder="Parola" data-testid="ogr-parola" required />{" "}
        <button type="submit" data-testid="ogr-ekle">Öğrenci ekle</button>
      </form>

      <h2>Notlar</h2>
      <form action={notEkle}>
        <select name="studentId" data-testid="not-ogrenci" required>
          {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>{" "}
        <input name="body" placeholder="Not" data-testid="not-metin" required />{" "}
        <button type="submit" data-testid="not-ekle">Not ekle</button>
      </form>
      <ul data-testid="not-listesi">
        {notes.map((n) => <li key={n.id}>{n.body}</li>)}
      </ul>
    </main>
  );
}
