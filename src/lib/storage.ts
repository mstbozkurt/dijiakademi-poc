import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "./env";

/** Depolama arayüzü. İlk uygulama yerel disk; ileride S3 uyumlu depolama aynı arayüzle eklenir. */
export interface StorageAdapter {
  put(key: string, data: Buffer): Promise<void>;
  get(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
}

export class LocalDiskStorage implements StorageAdapter {
  constructor(private readonly root: string) {}
  private resolve(key: string): string {
    if (!/^[a-zA-Z0-9/_.-]+$/.test(key) || key.includes("..")) throw new Error("GECERSIZ_ANAHTAR");
    const full = path.resolve(this.root, key);
    if (!full.startsWith(path.resolve(this.root) + path.sep)) throw new Error("GECERSIZ_ANAHTAR");
    return full;
  }
  async put(key: string, data: Buffer) {
    const p = this.resolve(key);
    await mkdir(path.dirname(p), { recursive: true, mode: 0o700 });
    await writeFile(p, data, { mode: 0o600 });
  }
  get(key: string) { return readFile(this.resolve(key)); }
  async delete(key: string) { await rm(this.resolve(key), { force: true }); }
  async exists(key: string) { try { await stat(this.resolve(key)); return true; } catch { return false; } }
}

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/** Dosya türü uzantıdan ya da istemcinin beyanından değil, içerik imzasından belirlenir. */
export function sniffMime(b: Buffer): "image/jpeg" | "image/png" | "image/webp" | "application/pdf" | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.length >= 12 && b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  if (b.length >= 5 && b.subarray(0, 5).toString("latin1") === "%PDF-") return "application/pdf";
  return null;
}

export function newStorageKey(familyId: string, now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${familyId}/${y}/${m}/${randomUUID()}`; // yolda özgün ad ve kişisel bilgi yok
}

export const sha256 = (b: Buffer) => createHash("sha256").update(b).digest("hex");

let _storage: StorageAdapter | undefined;
export const storage = (): StorageAdapter => (_storage ??= new LocalDiskStorage(path.join(env.dataDir, "uploads")));
