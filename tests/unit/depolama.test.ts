import { mkdtemp, readdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { isSyntheticEmail } from "@/lib/env";
import { LocalDiskStorage, newStorageKey, sniffMime } from "@/lib/storage";

describe("içerik imzasıyla tür tespiti", () => {
  it("izinli türleri tanır", () => {
    expect(sniffMime(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]))).toBe("image/jpeg");
    expect(sniffMime(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe("image/png");
    expect(sniffMime(Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBP")]))).toBe("image/webp");
    expect(sniffMime(Buffer.from("%PDF-1.7\n"))).toBe("application/pdf");
  });
  it("betik, HTML, SVG, çalıştırılabilir ve boş içeriği reddeder", () => {
    for (const s of ["<?php echo 1;", "<html><script>", "<svg xmlns=", "MZ\x90\x00", "#!/bin/sh", "", "GIF89a"]) {
      expect(sniffMime(Buffer.from(s, "latin1")), s).toBeNull();
    }
  });
});

describe("yerel disk depolama", () => {
  it("yazar, okur, siler", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "poc-depo-"));
    const st = new LocalDiskStorage(root);
    const key = newStorageKey("11111111-2222-3333-4444-555555555555");
    await st.put(key, Buffer.from("veri"));
    expect(await st.exists(key)).toBe(true);
    expect((await st.get(key)).toString()).toBe("veri");
    await st.delete(key);
    expect(await st.exists(key)).toBe(false);
  });
  it("kök klasörün dışına çıkmaya izin vermez", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "poc-depo-"));
    const st = new LocalDiskStorage(root);
    for (const k of ["../kacis", "a/../../kacis", "/etc/passwd", "a\\..\\b", "a b", "..", ""]) {
      await expect(st.put(k, Buffer.from("x")), k).rejects.toThrow("GECERSIZ_ANAHTAR");
    }
    expect(await readdir(root)).toEqual([]);
  });
  it("anahtarda özgün dosya adı ve kişisel bilgi yoktur", () => {
    const k = newStorageKey("aile-kimligi-1234", new Date(2026, 10, 28));
    expect(k).toMatch(/^aile-kimligi-1234\/2026\/11\/[0-9a-f-]{36}$/);
  });
});

describe("yapay öğrenci adresi tespiti", () => {
  it("büyük/küçük harf ve boşluk oyunlarını yakalar", () => {
    for (const e of ["a@ogrenci.invalid", "A@OGRENCI.INVALID", "  x@Ogrenci.Invalid  "]) expect(isSyntheticEmail(e), e).toBe(true);
    for (const e of ["a@example.test", "a@ogrenci.invalid.example.test", "ogrenci.invalid@example.test", null, undefined, 5]) expect(isSyntheticEmail(e), String(e)).toBe(false);
  });
});
