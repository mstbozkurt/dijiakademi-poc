import { expect, test } from "@playwright/test";
import { BASE_URL, SECRET, addStudent, internal, loginStudent, newClient, sessionOf, signUpParent, uniq } from "./helpers";

test.describe("Kimlik doğrulama", () => {
  test("T13 Veli: kayıt, oturum, çıkış, yeniden giriş", async () => {
    const p = await signUpParent("kimlik");
    const s = await sessionOf(p.api);
    expect(s?.user.role).toBe("parent");
    expect(s?.user.familyId).toBeTruthy();
    expect((await p.api.post("/api/auth/sign-out", { data: {} })).ok()).toBe(true);
    expect(await sessionOf(p.api)).toBeNull();
    const again = await newClient();
    expect((await again.post("/api/auth/sign-in/email", { data: { email: p.email, password: p.password } })).ok()).toBe(true);
    expect((await again.post("/api/auth/sign-in/email", { data: { email: p.email, password: "yanlis-parola-123" } })).ok()).toBe(false);
  });

  test("T17 Oturum çerezi: HttpOnly, SameSite (HTTPS'te Secure)", async () => {
    const api = await newClient();
    const r = await api.post("/api/auth/sign-up/email", { data: { name: "Sentetik Veli Çerez", email: `cerez.${uniq()}@example.test`, password: `Parola-${uniq()}-x1` } });
    const cookies = r.headersArray().filter((h) => h.name.toLowerCase() === "set-cookie").map((h) => h.value);
    const sess = cookies.find((c) => /session_token/.test(c));
    console.log(`[KANIT] Set-Cookie: ${sess?.replace(/=[^;]+/, "=***")}`);
    expect(sess).toBeTruthy();
    expect(sess!).toMatch(/HttpOnly/i);
    expect(sess!).toMatch(/SameSite=(Lax|Strict)/i);
    if (BASE_URL.startsWith("https://")) {
      expect(sess!).toMatch(/Secure/i);
      expect(sess!).toMatch(/^__Secure-/);
    }
  });

  test("T14 Öğrenci: kullanıcı adı + parola ile giriş; iç e-posta adresiyle giriş YAPILAMAZ", async () => {
    const p = await signUpParent("ogr");
    const st = await addStudent(p, "a");
    const api = await loginStudent(st);
    const s = await sessionOf(api);
    expect(s?.user.role).toBe("student");
    expect(s?.user.familyId).toBe(p.familyId);
    expect(s?.user.email).toMatch(/@ogrenci\.invalid$/);
    // İç adres + doğru parola ile e-posta girişi reddedilir
    const viaEmail = await (await newClient()).post("/api/auth/sign-in/email", { data: { email: s!.user.email, password: st.password } });
    expect(viaEmail.status()).toBe(400);
    // Yanlış parola ile kullanıcı adı girişi reddedilir
    expect((await (await newClient()).post("/api/auth/sign-in/username", { data: { username: st.username, password: "yanlis-parola-123" } })).ok()).toBe(false);
  });

  test("T15 Veli yalnız kendi ailesine öğrenci açar; öğrenci hesap açamaz; açık kayıtla öğrenci olunamaz", async () => {
    const a = await signUpParent("a");
    const b = await signUpParent("b");
    // Gövdede başka ailenin kimliğini göndermek: fazladan alan → 400
    const inject = await a.api.post("/api/v1/students", { data: { name: "Sentetik", username: `inj_${uniq()}`, password: "parola-parola-1", familyId: b.familyId, role: "parent" } });
    expect(inject.status()).toBe(400);
    // Normal oluşturma: öğrenci A ailesinde
    const st = await addStudent(a, "a");
    const listA = (await (await a.api.get("/api/v1/students")).json()).students.map((x: { id: string }) => x.id);
    const listB = (await (await b.api.get("/api/v1/students")).json()).students.map((x: { id: string }) => x.id);
    expect(listA).toContain(st.id);
    expect(listB).not.toContain(st.id);
    // Öğrenci başka öğrenci açamaz
    const sApi = await loginStudent(st);
    expect((await sApi.post("/api/v1/students", { data: { name: "Sentetik", username: `x_${uniq()}`, password: "parola-parola-1" } })).status()).toBe(403);
    // Oturumsuz
    expect((await (await newClient()).post("/api/v1/students", { data: { name: "S", username: `y_${uniq()}`, password: "parola-parola-1" } })).status()).toBe(401);
    // Açık kayıtta role/familyId gönderilse de öğrenci ya da başka aile üyesi olunamaz
    const sneaky = await newClient();
    const r = await sneaky.post("/api/auth/sign-up/email", { data: { name: "Sentetik Sinsi", email: `sinsi.${uniq()}@example.test`, password: `Parola-${uniq()}-x1`, role: "student", familyId: a.familyId } });
    if (r.ok()) {
      const s = await sessionOf(sneaky);
      expect(s?.user.role).toBe("parent");
      expect(s?.user.familyId).not.toBe(a.familyId);
    } else {
      expect(r.status()).toBeGreaterThanOrEqual(400);
    }
    console.log(`[KANIT] role/familyId içeren açık kayıt yanıtı: ${r.status()}`);
  });

  test("Öğrenci yetkisini yükseltemez (role, familyId, e-posta)", async () => {
    const a = await signUpParent("a");
    const b = await signUpParent("b");
    const st = await addStudent(a, "a");
    const api = await loginStudent(st);
    const r1 = await api.post("/api/auth/update-user", { data: { role: "parent" } });
    const r2 = await api.post("/api/auth/update-user", { data: { familyId: b.familyId } });
    const r3 = await api.post("/api/auth/change-email", { data: { newEmail: `ele.gecir.${uniq()}@example.test` } });
    console.log(`[KANIT] update-user role→${r1.status()} familyId→${r2.status()} change-email→${r3.status()}`);
    const s = await sessionOf(api);
    expect(s?.user.role).toBe("student");
    expect(s?.user.familyId).toBe(a.familyId);
    expect(s?.user.email).toMatch(/@ogrenci\.invalid$/);
    // Veli uçları öğrenciye kapalı
    expect((await api.post("/api/v1/notes", { data: { studentId: st.id, body: "x" } })).status()).toBe(403);
    expect((await api.post(`/api/v1/students/${st.id}/password`, { data: { newPassword: "yeni-parola-12345" } })).status()).toBe(403);
    // Veli de rolünü/ailesini değiştiremez
    await a.api.post("/api/auth/update-user", { data: { familyId: b.familyId, role: "student" } });
    const sa = await sessionOf(a.api);
    expect(sa?.user.familyId).toBe(a.familyId);
    expect(sa?.user.role).toBe("parent");
  });

  test("T16 Veli parola sıfırlama: bağlantı üretilir, eski parola ve ESKİ OTURUMLAR geçersiz olur", async ({ request }) => {
    test.skip(!SECRET, "INTERNAL_SECRET yok");
    const p = await signUpParent("sifirla");
    const second = await newClient(); // ikinci cihaz
    expect((await second.post("/api/auth/sign-in/email", { data: { email: p.email, password: p.password } })).ok()).toBe(true);
    const req = await (await newClient()).post("/api/auth/request-password-reset", { data: { email: p.email, redirectTo: "/giris" } });
    expect(req.ok(), await req.text()).toBe(true);
    const box = await (await request.get(`/api/internal/outbox?to=${encodeURIComponent(p.email)}`, { headers: internal })).json();
    expect(box.count).toBe(1);
    const token = /reset-password\/([^?/]+)/.exec(box.last.body)?.[1];
    expect(token, box.last.body).toBeTruthy();
    const newPassword = `Yeni-${uniq()}-${uniq()}`;
    const done = await (await newClient()).post("/api/auth/reset-password", { data: { newPassword, token } });
    expect(done.ok(), await done.text()).toBe(true);
    // Eski oturumlar (iki cihaz) kapanmış olmalı
    expect(await sessionOf(p.api)).toBeNull();
    expect(await sessionOf(second)).toBeNull();
    expect((await (await newClient()).post("/api/auth/sign-in/email", { data: { email: p.email, password: p.password } })).ok()).toBe(false);
    expect((await (await newClient()).post("/api/auth/sign-in/email", { data: { email: p.email, password: newPassword } })).ok()).toBe(true);
    // Aynı bağlantı ikinci kez kullanılamaz
    expect((await (await newClient()).post("/api/auth/reset-password", { data: { newPassword: `Baska-${uniq()}-${uniq()}`, token } })).ok()).toBe(false);
  });

  test("Yapay öğrenci e-postasıyla parola sıfırlama YAPILAMAZ", async ({ request }) => {
    test.skip(!SECRET, "INTERNAL_SECRET yok");
    const p = await signUpParent("yapay");
    const st = await addStudent(p, "a");
    const email = (await sessionOf(await loginStudent(st)))!.user.email;
    for (const path of ["/api/auth/request-password-reset", "/api/auth/forget-password"]) {
      const r = await (await newClient()).post(path, { data: { email, redirectTo: "/giris" } });
      console.log(`[KANIT] ${path} (yapay adres) → ${r.status()}`);
    }
    const box = await (await request.get(`/api/internal/outbox?to=${encodeURIComponent(email)}`, { headers: internal })).json();
    expect(box.count).toBe(0); // hiçbir ileti/bağlantı üretilmedi
    // Parola değişmedi
    expect((await (await newClient()).post("/api/auth/sign-in/username", { data: { username: st.username, password: st.password } })).ok()).toBe(true);
  });

  test("T16 Öğrenci parolasını veli sıfırlar; öğrencinin eski oturumu kapanır; başka veli sıfırlayamaz", async () => {
    const a = await signUpParent("a");
    const b = await signUpParent("b");
    const st = await addStudent(a, "a");
    const sApi = await loginStudent(st);
    expect(await sessionOf(sApi)).not.toBeNull();
    expect((await b.api.post(`/api/v1/students/${st.id}/password`, { data: { newPassword: "baska-veli-parola-1" } })).status()).toBe(404);
    expect((await (await newClient()).post("/api/auth/sign-in/username", { data: { username: st.username, password: st.password } })).ok()).toBe(true);
    const np = `Yeni-${uniq()}-${uniq()}`;
    expect((await a.api.post(`/api/v1/students/${st.id}/password`, { data: { newPassword: np } })).status()).toBe(200);
    expect(await sessionOf(sApi)).toBeNull();
    expect((await (await newClient()).post("/api/auth/sign-in/username", { data: { username: st.username, password: st.password } })).ok()).toBe(false);
    expect((await (await newClient()).post("/api/auth/sign-in/username", { data: { username: st.username, password: np } })).ok()).toBe(true);
  });
});
