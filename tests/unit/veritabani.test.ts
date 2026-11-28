// Veritabanı düzeyindeki savunmalar: uygulama katmanı atlansa bile geçerli olmalı.
import "dotenv/config";
import { randomUUID } from "node:crypto";
import * as mariadb from "mariadb";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const u = new URL(process.env.DATABASE_URL!);
let conn: mariadb.Connection;
const fam = { a: randomUUID(), b: randomUUID() };
const usr = { a: randomUUID(), b: randomUUID() };

beforeAll(async () => {
  conn = await mariadb.createConnection({ host: u.hostname, port: Number(u.port || 3306), user: decodeURIComponent(u.username), password: decodeURIComponent(u.password), database: u.pathname.slice(1) });
  for (const k of ["a", "b"] as const) {
    await conn.query("INSERT INTO family (id, name, createdAt) VALUES (?, ?, NOW(3))", [fam[k], `Sentetik aile ${k}`]);
    await conn.query("INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt, role, familyId) VALUES (?, ?, ?, 0, NOW(3), NOW(3), 'student', ?)", [usr[k], `Sentetik ${k}`, `${randomUUID()}@ogrenci.invalid`, fam[k]]);
  }
});
afterAll(async () => {
  await conn.query("DELETE FROM note WHERE familyId IN (?, ?)", [fam.a, fam.b]);
  await conn.query("DELETE FROM user WHERE id IN (?, ?)", [usr.a, usr.b]);
  await conn.query("DELETE FROM family WHERE id IN (?, ?)", [fam.a, fam.b]);
  await conn.end();
});

describe("bileşik yabancı anahtar", () => {
  it("sürüm bilgisi", async () => {
    const [r] = await conn.query("SELECT VERSION() AS v");
    console.log(`[KANIT] SELECT VERSION() = ${r.v}`);
    expect(r.v).toMatch(/MariaDB/);
  });
  it("not, kendi ailesinin öğrencisine bağlanabilir", async () => {
    await conn.query("INSERT INTO note (id, familyId, studentId, body, createdAt, updatedAt) VALUES (?, ?, ?, 'tamam', NOW(3), NOW(3))", [randomUUID(), fam.a, usr.a]);
  });
  it("not, BAŞKA ailenin öğrencisine bağlanamaz (veritabanı reddeder)", async () => {
    await expect(
      conn.query("INSERT INTO note (id, familyId, studentId, body, createdAt, updatedAt) VALUES (?, ?, ?, 'sızma', NOW(3), NOW(3))", [randomUUID(), fam.b, usr.a]),
    ).rejects.toMatchObject({ errno: 1452 });
  });
  it("öğrencinin ailesi, notu varken değiştirilemez", async () => {
    await expect(conn.query("UPDATE user SET familyId = ? WHERE id = ?", [fam.b, usr.a])).rejects.toMatchObject({ errno: 1451 });
  });
  it("Türkçe karakter ve emoji bozulmadan saklanır (utf8mb4)", async () => {
    const id = randomUUID();
    const text = "İıŞşĞğÜüÖöÇç 🎓";
    await conn.query("INSERT INTO note (id, familyId, studentId, body, createdAt, updatedAt) VALUES (?, ?, ?, ?, NOW(3), NOW(3))", [id, fam.a, usr.a, text]);
    const [r] = await conn.query("SELECT body FROM note WHERE id = ?", [id]);
    expect(r.body).toBe(text);
  });
});
