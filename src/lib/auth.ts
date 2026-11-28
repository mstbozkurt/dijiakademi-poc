import "server-only";
import { randomUUID } from "node:crypto";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { username } from "better-auth/plugins";
import { db } from "./db";
import { env, isSyntheticEmail } from "./env";

/** İç (sentetik) e-posta adresiyle yapılması yasak olan uçlar. */
const EMAIL_PATHS = new Set(["/sign-in/email", "/sign-up/email", "/request-password-reset", "/forget-password", "/change-email"]);

export const auth = betterAuth({
  secret: env.authSecret,
  baseURL: env.authUrl,
  database: prismaAdapter(db, { provider: "mysql" }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    autoSignIn: true,
    revokeSessionsOnPasswordReset: true,
    resetPasswordTokenExpiresIn: 60 * 30,
    // POC'ta e-posta gönderilmez; ileti veritabanındaki kutuya yazılır.
    sendResetPassword: async ({ user, url }) => {
      if (isSyntheticEmail(user.email)) return; // ikinci savunma hattı
      await db.mailOutbox.create({
        data: { id: randomUUID(), toAddress: user.email, subject: "Parola sıfırlama", body: url },
      });
    },
  },
  user: {
    additionalFields: {
      // input:false → istemci bu alanları kayıt ya da güncellemede yazamaz (yetki yükseltme engeli)
      role: { type: "string", required: false, defaultValue: "parent", input: false },
      familyId: { type: "string", required: false, input: false },
    },
  },
  session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
  // Hız sınırı varsayılan olarak AÇIK (Better Auth giriş/kayıt uçlarına ayrıca sıkı kural uygular).
  // Yalnız otomatik test koşusunda POC_RATE_LIMIT=off ile kapatılır; yayında bu değişken tanımlanmaz.
  rateLimit: { enabled: process.env.POC_RATE_LIMIT !== "off", window: 60, max: 300 },
  plugins: [username({ minUsernameLength: 4, maxUsernameLength: 30 }), nextCookies()],
  databaseHooks: {
    user: {
      create: {
        // Açık kayıt = veli. Her yeni veli için bir aile oluşturulur.
        // Öğrenci hesapları bu yoldan değil, students.ts içinden (familyId dolu) oluşturulur.
        before: async (user) => {
          const u = user as typeof user & { familyId?: string | null; role?: string };
          if (u.familyId) return { data: user };
          const familyId = randomUUID();
          await db.family.create({ data: { id: familyId, name: `${user.name} ailesi` } });
          return { data: { ...user, familyId, role: "parent" } };
        },
      },
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (!EMAIL_PATHS.has(ctx.path)) return;
      const body = (ctx.body ?? {}) as { email?: unknown; newEmail?: unknown };
      if (isSyntheticEmail(body.email) || isSyntheticEmail(body.newEmail)) {
        // Parola sıfırlamada hesap var/yok bilgisini sızdırmamak için "başarılı" görünümlü yanıt; işlem yapılmaz.
        if (ctx.path === "/request-password-reset" || ctx.path === "/forget-password") {
          return ctx.json({ status: true });
        }
        throw new APIError("BAD_REQUEST", { message: "Bu adresle işlem yapılamaz." });
      }
    }),
  },
});

export type AuthSession = typeof auth.$Infer.Session;
