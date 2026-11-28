import { expect, test } from "@playwright/test";
import { BASE_URL, SECRET, internal, newClient } from "./helpers";

test.describe("Platform", () => {
  test("T04 SSR: iki istek farklı içerik üretir", async ({ request }) => {
    const pick = (h: string) => /data-testid="rastgele">(?:<!-- -->)?([a-z0-9]+)/.exec(h)?.[1];
    const a = pick(await (await request.get("/")).text());
    const b = pick(await (await request.get("/")).text());
    expect(a).toBeTruthy();
    expect(a).not.toEqual(b);
  });

  test("T08 İstemci bileşeni: hidrasyon ve etkileşim", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    await page.goto("/");
    await page.getByTestId("sayac-dugme").click();
    await page.getByTestId("sayac-dugme").click();
    await expect(page.getByTestId("sayac-deger")).toHaveText("2");
    expect(errors, errors.join("\n")).toHaveLength(0);
  });

  test("T09-T10 Veritabanı bağlantısı ve sürümü (SELECT VERSION())", async ({ request }) => {
    test.skip(!SECRET, "INTERNAL_SECRET yok");
    const d = await (await request.get("/api/internal/diag", { headers: internal })).json();
    console.log(`[KANIT] node=${d.node} db.version=${d.db.version} comment=${d.db.comment} charset=${d.db.charset} rssMb=${d.memoryMb.rss} tz=${d.tz}`);
    expect(d.db.version).toMatch(/MariaDB/i);
    expect(d.db.charset).toBe("utf8mb4");
  });

  test("T03 Node sürümü Prisma 7.10.1 koşulunu sağlar (^22.12)", async ({ request }) => {
    test.skip(!SECRET, "INTERNAL_SECRET yok");
    const d = await (await request.get("/api/internal/diag", { headers: internal })).json();
    const m = /^v(\d+)\.(\d+)\./.exec(d.node)!;
    expect(Number(m[1])).toBe(22);
    expect(Number(m[2])).toBeGreaterThanOrEqual(12);
  });

  test("T18 Ortam değişkenleri sunucuda mevcut", async ({ request }) => {
    test.skip(!SECRET, "INTERNAL_SECRET yok");
    const d = await (await request.get("/api/internal/diag", { headers: internal })).json();
    for (const k of ["DATABASE_URL", "BETTER_AUTH_SECRET", "BETTER_AUTH_URL", "INTERNAL_SECRET", "DATA_DIR"]) expect(d.envPresent[k], k).toBe(true);
    expect(d.nodeEnv).toBe("production");
  });

  test("T19 Akışlı yanıt: parçalar aralıklı ulaşır", async () => {
    const t0 = Date.now();
    const res = await fetch(`${BASE_URL}/api/stream?n=5&ms=1000`);
    const reader = res.body!.getReader();
    const arrivals: number[] = [];
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value?.length) arrivals.push(Date.now() - t0);
    }
    console.log(`[KANIT] parça varış zamanları (ms): ${arrivals.join(", ")}`);
    expect(arrivals.length).toBeGreaterThanOrEqual(4);
    // Tamponlanıyorsa hepsi sonda birlikte gelir; akıyorsa ilk parça ile son parça arası ≥3 sn olur.
    expect(arrivals[arrivals.length - 1]! - arrivals[0]!).toBeGreaterThanOrEqual(3000);
    expect(arrivals[0]!).toBeLessThan(2000);
  });

  test("Cron ve tanılama uçları yetkisiz erişime kapalı", async () => {
    const anon = await newClient();
    for (const p of ["/api/internal/cron", "/api/internal/diag", "/api/internal/outbox", "/api/internal/slow", "/api/internal/fs-probe?path=/etc/hostname"]) {
      expect((await anon.get(p)).status(), p).toBe(404);
      expect((await anon.get(p, { headers: { Authorization: "Bearer yanlis-anahtar" } })).status(), p).toBe(404);
    }
    expect((await anon.post("/api/internal/cron")).status()).toBe(404);
    // Anahtar URL parametresiyle kabul edilmez
    if (SECRET) expect((await anon.get(`/api/internal/cron?secret=${SECRET}&k=${SECRET}`)).status()).toBe(404);
  });

  test("T20/T33 Cron: eşzamanlı iki çağrıdan yalnız biri çalışır", async ({ request }) => {
    test.skip(!SECRET, "INTERNAL_SECRET yok");
    const [a, b] = await Promise.all([
      request.post("/api/internal/cron?holdMs=3000", { headers: internal }),
      request.post("/api/internal/cron?holdMs=3000", { headers: internal }),
    ]);
    const ra = await a.json(), rb = await b.json();
    console.log(`[KANIT] eşzamanlı cron: ${JSON.stringify(ra)} ${JSON.stringify(rb)}`);
    expect([ra.acquired, rb.acquired].filter(Boolean)).toHaveLength(1);
    // Kilit bırakıldıktan sonra yeniden alınabilir
    expect((await (await request.post("/api/internal/cron", { headers: internal })).json()).acquired).toBe(true);
  });

  test("T32 Yavaş uç (yerelde kısa; hosting sınırı ayrıca ölçülür)", async ({ request }) => {
    test.skip(!SECRET, "INTERNAL_SECRET yok");
    const d = await (await request.get("/api/internal/slow?s=2", { headers: internal })).json();
    expect(d.elapsedMs).toBeGreaterThanOrEqual(2000);
  });
});
