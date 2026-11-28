import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "./db";
import type { Actor } from "./session";

/**
 * Aile kapsamlı veri erişimi. Aile tablolarına giden HER sorgu aile filtresini burada alır.
 * Kapsam verilmeden çağrılırsa hata fırlatır (kapalı varsayılan).
 * Öğrenci rolünde ek kısıt: yalnız kendi kayıtları.
 */
export function forFamily(actor: Pick<Actor, "familyId" | "role" | "userId">) {
  const familyId = actor.familyId;
  if (typeof familyId !== "string" || familyId.length < 8) throw new Error("KAPSAM_YOK: aile kimliği olmadan veri erişimi yapılamaz");
  const own = actor.role === "student" ? { studentId: actor.userId } : {};

  return {
    students: {
      list: () =>
        db.user.findMany({
          where: { familyId, role: "student", ...(actor.role === "student" ? { id: actor.userId } : {}) },
          select: { id: true, name: true, username: true, createdAt: true },
          orderBy: { createdAt: "asc" },
        }),
      get: (id: string) =>
        db.user.findFirst({ where: { id, familyId, role: "student" }, select: { id: true, name: true, username: true } }),
    },
    notes: {
      list: () => db.note.findMany({ where: { familyId, ...own }, orderBy: { createdAt: "desc" } }),
      get: (id: string) => db.note.findFirst({ where: { id, familyId, ...own } }),
      create: (studentId: string, body: string) => {
        if (actor.role === "student" && studentId !== actor.userId) throw new Error("YETKI_YOK");
        return db.note.create({ data: { id: randomUUID(), familyId, studentId, body } });
      },
      update: async (id: string, body: string) => (await db.note.updateMany({ where: { id, familyId, ...own }, data: { body } })).count,
      remove: async (id: string) => (await db.note.deleteMany({ where: { id, familyId, ...own } })).count,
    },
    files: {
      get: (id: string) =>
        db.fileRecord.findFirst({ where: { id, familyId, ...(actor.role === "student" ? { ownerId: actor.userId } : {}) } }),
      create: (data: { mime: string; size: number; sha256: string; originalName: string; storageKey: string }) =>
        db.fileRecord.create({ data: { id: randomUUID(), familyId, ownerId: actor.userId, ...data } }),
    },
  };
}
