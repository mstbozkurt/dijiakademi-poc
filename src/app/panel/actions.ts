"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { forFamily } from "@/lib/scope";
import { getActor } from "@/lib/session";
import { createStudent } from "@/lib/students";

// Test 5: Server Actions. Aile kimliği formdan değil oturumdan gelir.
export async function notEkle(formData: FormData): Promise<void> {
  const actor = await getActor();
  if (!actor || actor.role !== "parent") throw new Error("YETKI_YOK");
  const p = z.object({ studentId: z.string().min(1), body: z.string().trim().min(1).max(2000) })
    .parse({ studentId: formData.get("studentId"), body: formData.get("body") });
  const repo = forFamily(actor);
  if (!(await repo.students.get(p.studentId))) throw new Error("OGRENCI_BULUNAMADI");
  await repo.notes.create(p.studentId, p.body);
  revalidatePath("/panel");
}

export async function ogrenciEkle(formData: FormData): Promise<void> {
  const actor = await getActor();
  if (!actor || actor.role !== "parent") throw new Error("YETKI_YOK");
  const p = z.object({ name: z.string().trim().min(1).max(80), username: z.string().min(4).max(30), password: z.string().min(10).max(200) })
    .parse({ name: formData.get("name"), username: formData.get("username"), password: formData.get("password") });
  await createStudent(actor, p);
  revalidatePath("/panel");
}
