// Sunucu tarafı ortam değişkenleri. İstemci bileşenlerinden içe aktarılmaz.
import "server-only";

function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Eksik ortam değişkeni: ${name}`);
  return v;
}

export const env = {
  get databaseUrl() { return need("DATABASE_URL"); },
  get authSecret() { return need("BETTER_AUTH_SECRET"); },
  get authUrl() { return need("BETTER_AUTH_URL"); },
  get internalSecret() { return need("INTERNAL_SECRET"); },
  get dataDir() { return need("DATA_DIR"); },
};

/** Öğrenci hesaplarına atanan, posta gönderilmeyen iç adres alanı (RFC 2606: .invalid hiçbir zaman çözülmez). */
export const STUDENT_EMAIL_DOMAIN = "ogrenci.invalid";
export const isSyntheticEmail = (email: unknown): boolean =>
  typeof email === "string" && email.trim().toLowerCase().endsWith("@" + STUDENT_EMAIL_DOMAIN);
