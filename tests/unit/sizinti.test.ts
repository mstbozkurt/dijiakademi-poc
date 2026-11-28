// Gizli anahtarların istemci paketine ve uygulama loglarına sızmadığının taranması.
import "dotenv/config";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const dbUrl = new URL(process.env.DATABASE_URL!);
const secrets: Record<string, string> = {
  BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET!,
  INTERNAL_SECRET: process.env.INTERNAL_SECRET!,
  "veritabanı parolası": decodeURIComponent(dbUrl.password),
  DATABASE_URL: process.env.DATABASE_URL!,
};

describe("gizli anahtar sızıntısı", () => {
  const staticFiles = walk(".next/static");

  it("istemci paketi derlenmiş (taranacak dosya var)", () => {
    console.log(`[KANIT] taranan istemci dosyası: ${staticFiles.length}`);
    expect(staticFiles.length).toBeGreaterThan(5);
  });

  it("istemci paketinde gizli değer yok", () => {
    for (const f of staticFiles) {
      const c = readFileSync(f, "latin1");
      for (const [name, v] of Object.entries(secrets)) expect(c.includes(v), `${name} → ${f}`).toBe(false);
    }
  });

  it("istemci paketinde sunucu kodu izi yok (veritabanı sürücüsü, ortam değişkeni adları)", () => {
    // Not: "BETTER_AUTH_SECRET" ADI istemci paketinde geçer; Better Auth'un istemci kitaplığı ortam değişkeni
    // adlarını içeren bir yardımcı taşır (tarayıcıda değeri yoktur). DEĞERİN geçmediği bir üstteki testte kanıtlanır.
    const markers = ["DATABASE_URL", "INTERNAL_SECRET", "PrismaMariaDb", "@prisma/adapter-mariadb", "mail_outbox", "KAPSAM_YOK", "ogrenci.invalid"];
    for (const f of staticFiles) {
      const c = readFileSync(f, "latin1");
      for (const m of markers) expect(c.includes(m), `${m} → ${f}`).toBe(false);
    }
  });

  it("sunucu logunda gizli değer ve parola yok", () => {
    const log = process.env.POC_SERVER_LOG;
    if (!log || !existsSync(log)) { console.log("[KANIT] POC_SERVER_LOG verilmedi; log taraması atlandı"); return; }
    const c = readFileSync(log, "latin1");
    console.log(`[KANIT] taranan log: ${c.length} bayt`);
    for (const [name, v] of Object.entries(secrets)) expect(c.includes(v), name).toBe(false);
    expect(/password["']?\s*[:=]\s*["'][^"']{6,}/i.test(c)).toBe(false);
  });

  it("depoya girecek dosyalarda gizli değer yok", () => {
    const skip = /^(node_modules|\.next|\.git|test-results|playwright-report|src\/generated)\//;
    const files = walk(".").map((f) => f.replace(/^\.\//, "")).filter((f) => !skip.test(f) && f !== ".env");
    for (const f of files) {
      const c = readFileSync(f, "latin1");
      for (const [name, v] of Object.entries(secrets)) expect(c.includes(v), `${name} → ${f}`).toBe(false);
    }
  });
});
