import { randomBytes } from "node:crypto";
import { request, type APIRequestContext } from "@playwright/test";
import { BASE_URL } from "../../playwright.config";

export { BASE_URL };
export const SECRET = process.env.INTERNAL_SECRET ?? "";
export const internal = { Authorization: `Bearer ${SECRET}` };
export const uniq = () => randomBytes(5).toString("hex");

/** Kendi çerez kavanozu olan yeni bir istemci (ayrı kullanıcı). */
export const newClient = () => request.newContext({ baseURL: BASE_URL, extraHTTPHeaders: { Origin: BASE_URL } });

export type Parent = { api: APIRequestContext; email: string; password: string; userId: string; familyId: string };
export type Student = { id: string; username: string; password: string };

// Tümü sentetik veridir; gerçek kişi adı kullanılmaz.
export async function signUpParent(label: string): Promise<Parent> {
  const api = await newClient();
  const email = `veli.${label}.${uniq()}@example.test`;
  const password = `Parola-${uniq()}-${uniq()}`;
  const r = await api.post("/api/auth/sign-up/email", { data: { name: `Sentetik Veli ${label}`, email, password } });
  if (!r.ok()) throw new Error(`kayıt başarısız ${r.status()} ${await r.text()}`);
  const j = await r.json();
  return { api, email, password, userId: j.user.id, familyId: j.user.familyId };
}

export async function addStudent(p: Parent, label: string): Promise<Student> {
  const username = `ogr_${label}_${uniq()}`.toLowerCase();
  const password = `Ogrenci-${uniq()}-${uniq()}`;
  const r = await p.api.post("/api/v1/students", { data: { name: `Sentetik Öğrenci ${label}`, username, password } });
  if (r.status() !== 201) throw new Error(`öğrenci oluşturulamadı ${r.status()} ${await r.text()}`);
  return { id: (await r.json()).student.id, username, password };
}

export async function loginStudent(s: Student): Promise<APIRequestContext> {
  const api = await newClient();
  const r = await api.post("/api/auth/sign-in/username", { data: { username: s.username, password: s.password } });
  if (!r.ok()) throw new Error(`öğrenci girişi başarısız ${r.status()} ${await r.text()}`);
  return api;
}

export async function sessionOf(api: APIRequestContext): Promise<{ user: { id: string; role: string; familyId: string; email: string } } | null> {
  const r = await api.get("/api/auth/get-session");
  const t = await r.text();
  return t && t !== "null" ? JSON.parse(t) : null;
}

/** 1x1 saydam PNG */
export const PNG_1PX = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
