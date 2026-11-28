// Yerelde .env dosyası varsa yüklenir (Node 22 yerleşik işlevi; ek paket gerekmez).
// Hostinger'da .env yoktur; değişkenler panelden gelir.
try { process.loadEnvFile(); } catch { /* .env yok: ortam değişkenleri dışarıdan sağlanır */ }
import { defineConfig } from "prisma/config";

// Göç komutları için. `migrate dev` yalnız VPS'te (gölge veritabanı ister);
// yayında yalnız `migrate deploy` çalıştırılır.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    url: process.env["DATABASE_URL"],
    shadowDatabaseUrl: process.env["SHADOW_DATABASE_URL"],
  },
});
