# dijiakademi-poc

DijiAkademi **DA-001-P01 teknik doğrulama** uygulaması. Geçicidir; ana uygulama değildir ve kodu ana uygulamaya taşınmaz. **Yalnız sentetik veri** içerir; gerçek kişi verisi girilmez.

Amaç: Hostinger Business Web Hosting'de Next.js + MariaDB + Prisma 7 + Better Auth + cron + dosya depolama + yedeklemenin birlikte çalıştığını gerçek testlerle kanıtlamak. Test planı ve sonuçlar ana depoda: `dijiakademi/docs/reports/DA-001-P01-*.md`.

## Sürümler (tam sürüme sabit; `package-lock.json` depoda)

Node 22 (≥22.12) · Next.js 16.4.6 · React 19.3.1 · TypeScript 7.0.2 (strict) · Prisma 7.10.1 + `@prisma/adapter-mariadb` 7.10.1 · Better Auth 1.7.28 · Zod 4.6.7 · Vitest 5.1.2 · Playwright 1.65.1

## Yerelde çalıştırma (VPS)

```bash
cp .env.example .env            # değerleri doldurun; .env depoya girmez (600)
docker compose --env-file .env -f docker/compose.yml up -d   # MariaDB 10.5 (3311) ve 11.8 (3312)
# ilk kez: her iki kapsayıcıda `poc_shadow` veritabanı açılmalı (prisma migrate dev için)
npm ci
npx prisma migrate deploy
npm run build
POC_RATE_LIMIT=off npx next start -p 3210 -H 127.0.0.1
npm run test:all                # tip denetimi + birim + uçtan uca
```

Aynı uçtan uca testler uzak adrese karşı da koşar:

```bash
POC_BASE_URL=https://ADRES.hostingersite.com INTERNAL_SECRET=... npx playwright test
```

## Hostinger'da (Node.js Web App)

| Ayar | Değer |
|---|---|
| Çerçeve | Next.js |
| Node sürümü | 22 |
| Derleme komutu | `npm run build:hostinger` (göç + derleme) — göç derleme adımında çalışmazsa `npm run build` ve göç ayrıca |
| Başlatma komutu | `npm start` |
| Ortam değişkenleri | `.env.example` içindeki adlar; değerler panelden. `DATABASE_URL` adresi `127.0.0.1` olmalı |

`POC_RATE_LIMIT=off` yalnız otomatik test koşusu sırasında tanımlanır; sonra kaldırılır.

## Yapı

- `prisma/` — şema ve göçler (MariaDB 10.5 uyumlu: JSON sütunu, `SKIP LOCKED`, yerel UUID tipi yok)
- `src/lib/scope.ts` — aile kapsamlı veri erişimi (kapsamsız çağrı hata verir)
- `src/lib/auth.ts`, `students.ts` — Better Auth; veli e-posta, öğrenci kullanıcı adı; öğrenciyi yalnız veli açar
- `src/lib/storage.ts` — depolama arayüzü + yerel disk (dağıtım klasörü dışında)
- `src/app/api/internal/*` — cron, tanılama, yavaş uç (gizli anahtarla; anahtar başlıkta)
- `tests/unit` (Vitest) · `tests/e2e` (Playwright) · `scripts/` (şifreli yedek, geri yükleme)

## Bilinen notlar

- `npm audit`: `effect` paketinde yüksek önemde bir uyarı (ReDoS), `prisma` komut satırı aracının bağımlılığı üzerinden geliyor; çalışan uygulamada kullanıcı girdisine açık değil. Önerilen "düzeltme" Prisma 6'ya inmek; uygulanmadı.
- Better Auth her kullanıcıda e-posta ister; öğrenciye posta gönderilmeyen `…@ogrenci.invalid` iç adresi atanır. Bu adresle e-posta girişi, parola sıfırlama ve e-posta değişikliği engellidir (testli).
- Bileşik yabancı anahtarda `onUpdate: Restrict` zorunlu (MariaDB errno 150).

## Temizlik

POC bitince: Hostinger'daki uygulama, veritabanı ve `DATA_DIR` klasörü, GitHub deposu ve bu klasör — proje sahibinin onayıyla kaldırılır.
