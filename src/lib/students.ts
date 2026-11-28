import "server-only";
import { randomUUID } from "node:crypto";
import { auth } from "./auth";
import { db } from "./db";
import { STUDENT_EMAIL_DOMAIN } from "./env";
import type { Actor } from "./session";

const USERNAME_RE = /^[a-z0-9_.]{4,30}$/;

/** Öğrenci hesabını yalnız veli, yalnız kendi ailesine açar. Aile kimliği oturumdan gelir. */
export async function createStudent(actor: Actor, input: { name: string; username: string; password: string }) {
  if (actor.role !== "parent") throw new Error("YETKI_YOK");
  const username = input.username.trim().toLowerCase();
  if (!USERNAME_RE.test(username)) throw new Error("GECERSIZ_KULLANICI_ADI");
  if (input.password.length < 10) throw new Error("PAROLA_KISA");
  if (await db.user.findFirst({ where: { username }, select: { id: true } })) throw new Error("KULLANICI_ADI_ALINMIS");

  const ctx = await auth.$context;
  const hash = await ctx.password.hash(input.password);
  // Better Auth her kullanıcıda e-posta ister. Öğrenciye posta gönderilmeyen, kimlik bilgisi taşımayan iç adres verilir.
  const email = `${randomUUID()}@${STUDENT_EMAIL_DOMAIN}`;
  const user = await ctx.internalAdapter.createUser({
    name: input.name.trim(),
    email,
    emailVerified: false,
    username,
    displayUsername: username,
    role: "student",
    familyId: actor.familyId,
  }, { method: "admin" });
  await ctx.internalAdapter.linkAccount({ userId: user.id, providerId: "credential", accountId: user.id, password: hash });
  return { id: user.id, name: user.name, username };
}

/** Öğrenci parolasını veli sıfırlar; öğrencinin tüm oturumları kapatılır. */
export async function resetStudentPassword(actor: Actor, studentId: string, newPassword: string): Promise<boolean> {
  if (actor.role !== "parent") throw new Error("YETKI_YOK");
  if (newPassword.length < 10) throw new Error("PAROLA_KISA");
  const student = await db.user.findFirst({ where: { id: studentId, familyId: actor.familyId, role: "student" }, select: { id: true } });
  if (!student) return false;
  const ctx = await auth.$context;
  await ctx.internalAdapter.updatePassword(student.id, await ctx.password.hash(newPassword));
  await db.session.deleteMany({ where: { userId: student.id } });
  return true;
}
