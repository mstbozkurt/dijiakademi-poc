import { expect, test } from "@playwright/test";
import { PNG_1PX, addStudent, loginStudent, newClient, signUpParent } from "./helpers";

test.describe("Veri, izolasyon, dosya", () => {
  test("T06/T12 Route Handlers + CRUD + Türkçe karakter ve emoji", async () => {
    const p = await signUpParent("crud");
    const st = await addStudent(p, "a");
    const text = "Çalışkan öğrenci: ç ğ ı İ ö ş ü Ç Ğ I Ö Ş Ü — 🎓📚";
    const c = await p.api.post("/api/v1/notes", { data: { studentId: st.id, body: text } });
    expect(c.status()).toBe(201);
    const id = (await c.json()).note.id;
    expect((await (await p.api.get(`/api/v1/notes/${id}`)).json()).note.body).toBe(text);
    const u = await p.api.put(`/api/v1/notes/${id}`, { data: { body: text + " (güncellendi)" } });
    expect(u.status()).toBe(200);
    expect((await u.json()).note.body).toBe(text + " (güncellendi)");
    expect((await p.api.post("/api/v1/notes", { data: { studentId: st.id } })).status()).toBe(400);
    expect((await p.api.delete(`/api/v1/notes/${id}`)).status()).toBe(200);
    expect((await p.api.get(`/api/v1/notes/${id}`)).status()).toBe(404);
    expect((await p.api.delete(`/api/v1/notes/${id}`)).status()).toBe(404);
  });

  test("T29 Aile bazlı yetkilendirme: çapraz erişimlerin tamamı reddedilir", async () => {
    const a = await signUpParent("a");
    const b = await signUpParent("b");
    const sa1 = await addStudent(a, "a1");
    const sa2 = await addStudent(a, "a2");
    const sb = await addStudent(b, "b1");
    const noteA1 = (await (await a.api.post("/api/v1/notes", { data: { studentId: sa1.id, body: "A1 notu" } })).json()).note.id;
    const noteA2 = (await (await a.api.post("/api/v1/notes", { data: { studentId: sa2.id, body: "A2 notu" } })).json()).note.id;
    const sbApi = await loginStudent(sb);
    const sa2Api = await loginStudent(sa2);
    const anon = await newClient();

    const results: string[] = [];
    const check = async (who: string, what: string, status: number, expected: number) => {
      results.push(`${who} ${what} → ${status}`);
      expect(status, `${who} ${what}`).toBe(expected);
    };
    // B velisi → A'nın kayıtları
    await check("B velisi", "GET A notu", (await b.api.get(`/api/v1/notes/${noteA1}`)).status(), 404);
    await check("B velisi", "PUT A notu", (await b.api.put(`/api/v1/notes/${noteA1}`, { data: { body: "ele geçirildi" } })).status(), 404);
    await check("B velisi", "DELETE A notu", (await b.api.delete(`/api/v1/notes/${noteA1}`)).status(), 404);
    await check("B velisi", "POST not (A öğrencisine)", (await b.api.post("/api/v1/notes", { data: { studentId: sa1.id, body: "sızma" } })).status(), 404);
    await check("B velisi", "A öğrencisinin parolasını sıfırla", (await b.api.post(`/api/v1/students/${sa1.id}/password`, { data: { newPassword: "sizma-parola-12345" } })).status(), 404);
    // B öğrencisi → A'nın kayıtları
    await check("B öğrencisi", "GET A notu", (await sbApi.get(`/api/v1/notes/${noteA1}`)).status(), 404);
    // Kardeş (aynı aile, başka öğrenci) → A1'in notu
    await check("A2 öğrencisi (kardeş)", "GET A1 notu", (await sa2Api.get(`/api/v1/notes/${noteA1}`)).status(), 404);
    await check("A2 öğrencisi", "GET kendi notu", (await sa2Api.get(`/api/v1/notes/${noteA2}`)).status(), 200);
    await check("A2 öğrencisi", "PUT kendi notu (veli yetkisi)", (await sa2Api.put(`/api/v1/notes/${noteA2}`, { data: { body: "x" } })).status(), 403);
    // Oturumsuz
    await check("Oturumsuz", "GET A notu", (await anon.get(`/api/v1/notes/${noteA1}`)).status(), 401);
    await check("Oturumsuz", "GET not listesi", (await anon.get("/api/v1/notes")).status(), 401);
    console.log("[KANIT] " + results.join(" | "));

    // Listeler yalnız kendi kayıtlarını içerir
    const ids = async (api: typeof a.api) => (await (await api.get("/api/v1/notes")).json()).notes.map((n: { id: string }) => n.id);
    expect(await ids(b.api)).toEqual([]);
    expect(await ids(sbApi)).toEqual([]);
    expect(await ids(sa2Api)).toEqual([noteA2]);
    expect((await ids(a.api)).sort()).toEqual([noteA1, noteA2].sort());
    // A'nın notu hâlâ değişmemiş
    expect((await (await a.api.get(`/api/v1/notes/${noteA1}`)).json()).note.body).toBe("A1 notu");
  });

  test("T21 Dosya: tür ve boyut denetimi, yetkili erişim, aileler arası kapalı", async () => {
    const a = await signUpParent("a");
    const b = await signUpParent("b");
    const up = (api: typeof a.api, name: string, mimeType: string, buffer: Buffer) => api.post("/api/v1/files", { multipart: { file: { name, mimeType, buffer } } });

    const ok = await up(a.api, "odev.png", "image/png", PNG_1PX);
    expect(ok.status()).toBe(201);
    const id = (await ok.json()).file.id;
    const got = await a.api.get(`/api/v1/files/${id}`);
    expect(got.status()).toBe(200);
    expect(got.headers()["content-type"]).toBe("image/png");
    expect(got.headers()["x-content-type-options"]).toBe("nosniff");
    expect(Buffer.from(await got.body()).equals(PNG_1PX)).toBe(true);

    // Uzantı ve beyan PNG, içerik betik → reddedilir
    expect((await up(a.api, "zararli.png", "image/png", Buffer.from("<?php echo 1; ?>"))).status()).toBe(415);
    expect((await up(a.api, "sayfa.html", "text/html", Buffer.from("<script>alert(1)</script>"))).status()).toBe(415);
    // Boyut sınırı (5 MB): geçerli imzalı ama büyük dosya
    const big = Buffer.concat([PNG_1PX, Buffer.alloc(5 * 1024 * 1024)]);
    expect((await up(a.api, "buyuk.png", "image/png", big)).status()).toBe(413);
    // Boş dosya
    expect((await up(a.api, "bos.png", "image/png", Buffer.alloc(0))).status()).toBe(400);
    // Başka aile ve oturumsuz erişim
    expect((await b.api.get(`/api/v1/files/${id}`)).status()).toBe(404);
    expect((await (await newClient()).get(`/api/v1/files/${id}`)).status()).toBe(401);
    expect((await (await newClient()).post("/api/v1/files", { multipart: { file: { name: "a.png", mimeType: "image/png", buffer: PNG_1PX } } })).status()).toBe(401);
    // Doğrudan URL ile erişilemez
    for (const p of ["/uploads/", `/uploads/${a.familyId}/`, "/dijiakademi-data/", "/.env", "/prisma/schema.prisma", "/package.json"]) {
      // 404 (uygulama) ya da 403 (Hostinger web sunucusu nokta-dosyaları kendisi engelliyor): ikisi de erişim yok demektir.
      expect([403, 404], p).toContain((await a.api.get(p)).status());
    }
  });

  test("Oturumlu sayfalar ve API yanıtları önbelleğe alınmaz (CDN dahil)", async () => {
    const a = await signUpParent("cdn");
    for (const p of ["/panel", "/api/v1/notes", "/api/v1/students", "/api/auth/get-session"]) {
      const r = await a.api.get(p);
      const h = r.headers();
      const cc = h["cache-control"] ?? "";
      const cdn = Object.entries(h).filter(([k]) => /cache|cdn|age|^via$|^x-served|^server$/i.test(k)).map(([k, v]) => `${k}=${v}`).join("; ");
      console.log(`[KANIT] ${p} → ${r.status()} ${cdn}`);
      expect(r.status()).toBe(200);
      expect(cc, p).toMatch(/no-store/);
      expect(cc, p).not.toMatch(/public/);
      // CDN "HIT" bildiren hiçbir başlık olmamalı
      expect(Object.entries(h).some(([k, v]) => /cache/i.test(k) && /\bHIT\b/i.test(v)), p).toBe(false);
    }
    // Aynı adres, başka kullanıcı: içerik karışmaz
    const b = await signUpParent("cdn2");
    const ha = await (await a.api.get("/panel")).text();
    const hb = await (await b.api.get("/panel")).text();
    expect(ha).toContain("Sentetik Veli cdn<");
    expect(hb).toContain("Sentetik Veli cdn2<");
    expect(hb).not.toContain("Sentetik Veli cdn<");
    // Oturumsuz kullanıcıya panel verilmez
    const anon = await (await newClient()).get("/panel", { maxRedirects: 0 });
    expect([302, 303, 307, 308]).toContain(anon.status());
  });

  test("T05/T07 Server Actions ve sunucu bileşeni (tarayıcıda uçtan uca)", async ({ page, context }) => {
    const p = await signUpParent("ui");
    await page.goto("/giris");
    await page.getByTestId("kimlik").fill(p.email);
    await page.getByTestId("parola").fill(p.password);
    await page.getByTestId("giris-dugme").click();
    await page.waitForURL("**/panel");
    await expect(page.getByTestId("hosgeldin")).toContainText("Sentetik Veli ui");
    const uname = `ui_${Date.now().toString(36)}`;
    await page.getByTestId("ogr-ad").fill("Sentetik Öğrenci UI");
    await page.getByTestId("ogr-kullanici").fill(uname);
    await page.getByTestId("ogr-parola").fill("ogrenci-parola-ui-1");
    await page.getByTestId("ogr-ekle").click();
    await expect(page.getByTestId("ogrenci-listesi")).toContainText(uname);
    await page.getByTestId("not-metin").fill("Server Action ile eklenen not — şğüöçı");
    await page.getByTestId("not-ekle").click();
    await expect(page.getByTestId("not-listesi")).toContainText("Server Action ile eklenen not — şğüöçı");
    // Öğrenci kendi sayfasında notu görür
    await context.clearCookies();
    await page.goto("/giris");
    await page.getByTestId("kimlik").fill(uname);
    await page.getByTestId("parola").fill("ogrenci-parola-ui-1");
    await page.getByTestId("giris-dugme").click();
    await page.waitForURL("**/ogrenci");
    await expect(page.getByTestId("not-listesi")).toContainText("Server Action ile eklenen not");
    // Öğrenci veli paneline giremez
    await page.goto("/panel");
    await page.waitForURL("**/ogrenci");
  });
});
