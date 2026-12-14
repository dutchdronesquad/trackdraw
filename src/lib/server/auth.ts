import "@tanstack/react-start/server-only";

import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { apiKey } from "@better-auth/api-key";
import { passkey } from "@better-auth/passkey";
import { magicLink } from "better-auth/plugins";
import { getSiteUrl } from "@/lib/seo";
import { getMcpOAuthPlugins } from "@/lib/server/mcp/oauth-provider";
import {
  recordAccountEmailChanged,
  recordPasskeyMutation,
} from "@/lib/server/auth-audit";
import { getDatabase } from "@/lib/server/db";
import { recordAuthenticatedAccountActivity } from "@/lib/server/account-activity";

async function loadAuthEmailModule() {
  return import("@/lib/server/auth-email");
}

async function loadPlunkModule() {
  return import("@/lib/server/plunk");
}

function getAuthSecret() {
  return process.env.BETTER_AUTH_SECRET ?? process.env.AUTH_SECRET ?? null;
}

export function isAuthConfigured() {
  return Boolean(getAuthSecret());
}

function isLocalAuthDeliveryFallbackAllowed() {
  return process.env.NEXT_PUBLIC_APP_ENV !== "production";
}

function getAllowedAuthHosts() {
  const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const additionalTrustedOrigins =
    process.env.BETTER_AUTH_TRUSTED_ORIGINS ?? "";

  const values = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:8787",
    "http://127.0.0.1:8787",
    "http://trackdraw.home.arpa",
    "https://trackdraw.home.arpa",
    configuredSiteUrl,
    ...additionalTrustedOrigins.split(",").map((value) => value.trim()),
  ].filter((value): value is string => Boolean(value));

  return Array.from(
    new Set(
      values.flatMap((value) => {
        try {
          const url = new URL(value);
          return [url.host, url.hostname].filter(Boolean);
        } catch {
          return [value];
        }
      })
    )
  );
}

function getTrustedOrigins() {
  const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const additionalTrustedOrigins = (
    process.env.BETTER_AUTH_TRUSTED_ORIGINS ?? ""
  )
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  return [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:8787",
    "http://127.0.0.1:8787",
    "http://trackdraw.home.arpa",
    "https://trackdraw.home.arpa",
    configuredSiteUrl,
    ...additionalTrustedOrigins,
  ].filter((value): value is string => Boolean(value));
}

// Reuse the initialized auth engine, never a session, token or permission result.
const authInstances = new WeakMap<
  object,
  { key: string; instance: ReturnType<typeof createAuth> }
>();

export async function getAuth({
  validateSchema = false,
}: { validateSchema?: boolean } = {}) {
  const database = await getDatabase();
  const key = JSON.stringify([
    getAuthSecret(),
    getSiteUrl(),
    process.env.BETTER_AUTH_TRUSTED_ORIGINS,
    process.env.NEXT_PUBLIC_APP_ENV,
  ]);
  const cached = authInstances.get(database);
  if (!validateSchema && cached?.key === key) return cached.instance;

  const instance = createAuth(database, validateSchema);
  if (!validateSchema) {
    authInstances.set(database, { key, instance });
    void instance.$context.catch(() => {
      if (authInstances.get(database)?.instance === instance)
        authInstances.delete(database);
    });
  }
  return instance;
}

function createAuth(
  database: Awaited<ReturnType<typeof getDatabase>>,
  validateSchema: boolean
) {
  return betterAuth({
    database,
    secret: getAuthSecret() ?? undefined,
    baseURL: {
      allowedHosts: getAllowedAuthHosts(),
      fallback: getSiteUrl(),
      protocol: "auto",
    },
    basePath: "/api/auth",
    trustedOrigins: getTrustedOrigins(),
    // OAuth endpoints need a durable per-IP limit across Worker instances.
    rateLimit: {
      enabled: true,
      storage: "database",
      modelName: "auth_rate_limit",
    },
    advanced: {
      // Validate migrations in CI and the target schema before deployment, not on every request.
      database: { validateSchema },
      useSecureCookies: new URL(getSiteUrl()).protocol === "https:",
      // trustedProxyHeaders and cf-connecting-ip are safe only behind Cloudflare.
      // Do not expose workers directly to the internet without Cloudflare in front.
      trustedProxyHeaders: true,
      ipAddress: {
        ipAddressHeaders: ["cf-connecting-ip", "x-forwarded-for", "x-real-ip"],
      },
    },
    user: {
      modelName: "users",
      additionalFields: {
        lastActiveAt: {
          type: "date",
          fieldName: "last_active_at",
          required: false,
          input: false,
          returned: false,
          defaultValue: () => new Date(),
        },
      },
      changeEmail: {
        enabled: true,
        sendChangeEmailConfirmation: async ({ user, newEmail, url, token }) => {
          const currentEmail = user.email;

          if (!currentEmail) {
            throw new Error(
              "Cannot send email change confirmation without a current email."
            );
          }

          const [
            { buildChangeEmailConfirmationEmail },
            { isPlunkConfigured, sendPlunkMail },
          ] = await Promise.all([loadAuthEmailModule(), loadPlunkModule()]);

          console.info("[TrackDraw auth] sendChangeEmailConfirmation", {
            recipient: currentEmail,
            newEmail,
            plunkConfigured: isPlunkConfigured(),
            nodeEnv: process.env.NODE_ENV,
            appEnv: process.env.NEXT_PUBLIC_APP_ENV,
          });

          if (isLocalAuthDeliveryFallbackAllowed() && !isPlunkConfigured()) {
            console.info(
              `[TrackDraw auth] Change email confirmation for ${currentEmail} to ${newEmail}: ${url} (token: ${token})`
            );
            return;
          }

          const emailContent = buildChangeEmailConfirmationEmail(
            url,
            currentEmail,
            newEmail
          );
          await sendPlunkMail({
            to: {
              address: currentEmail,
            },
            subject: emailContent.subject,
            htmlBody: emailContent.htmlBody,
            textBody: emailContent.textBody,
          });
        },
      },
      deleteUser: {
        enabled: true,
        beforeDelete: async (user) => {
          const ownsTeam = await database
            .prepare(
              "SELECT id FROM team_members WHERE userId=? AND role='owner' LIMIT 1"
            )
            .bind(user.id)
            .first();
          if (ownsTeam)
            throw new APIError("CONFLICT", {
              message:
                "Transfer team ownership or delete the team before deleting this account.",
            });
        },
        afterDelete: async () => {
          const { flushAccountDeletionMedia } =
            await import("@/lib/server/deletion-media");
          await flushAccountDeletionMedia();
        },
      },
    },
    session: {
      modelName: "sessions",
    },
    account: {
      modelName: "accounts",
    },
    verification: {
      modelName: "verifications",
    },
    databaseHooks: {
      user: {
        update: {
          after: async (user, context) => {
            const path = context?.path;
            if (
              !path ||
              (!path.includes("change-email") && !path.includes("verify-email"))
            ) {
              return;
            }

            const previousEmail = context.context.session?.user.email;
            if (!previousEmail || previousEmail === user.email) return;

            await recordAccountEmailChanged(user, previousEmail);
          },
        },
      },
    },
    emailVerification: {
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url, token }) => {
        const recipient = user.email;

        if (!recipient) {
          throw new Error(
            "Cannot send verification email without a recipient."
          );
        }

        const [
          { buildEmailVerificationEmail },
          { isPlunkConfigured, sendPlunkMail },
        ] = await Promise.all([loadAuthEmailModule(), loadPlunkModule()]);

        console.info("[TrackDraw auth] sendVerificationEmail", {
          recipient,
          plunkConfigured: isPlunkConfigured(),
          nodeEnv: process.env.NODE_ENV,
          appEnv: process.env.NEXT_PUBLIC_APP_ENV,
        });

        if (isPlunkConfigured()) {
          const emailContent = buildEmailVerificationEmail(url, recipient);
          await sendPlunkMail({
            to: {
              address: recipient,
            },
            subject: emailContent.subject,
            htmlBody: emailContent.htmlBody,
            textBody: emailContent.textBody,
          });
          return;
        }

        if (isLocalAuthDeliveryFallbackAllowed()) {
          console.info(
            `[TrackDraw auth] Verification email for ${recipient}: ${url} (token: ${token})`
          );
          return;
        }

        throw new Error(
          `Verification email delivery is not configured for production. Set PLUNK_API_KEY for ${recipient}.`
        );
      },
    },
    plugins: [
      ...getMcpOAuthPlugins(),
      magicLink({
        expiresIn: 600,
        rateLimit: {
          window: 900,
          max: 3,
        },
        sendMagicLink: async ({ email: recipient, url }) => {
          const [
            { buildMagicLinkConfirmationUrl, buildMagicLinkEmail },
            { isPlunkConfigured, sendPlunkMail },
          ] = await Promise.all([loadAuthEmailModule(), loadPlunkModule()]);

          console.info("[TrackDraw auth] sendMagicLink", {
            recipient,
            plunkConfigured: isPlunkConfigured(),
            nodeEnv: process.env.NODE_ENV,
            appEnv: process.env.NEXT_PUBLIC_APP_ENV,
          });

          if (isPlunkConfigured()) {
            const emailContent = buildMagicLinkEmail(url);
            await sendPlunkMail({
              to: {
                address: recipient,
              },
              subject: emailContent.subject,
              htmlBody: emailContent.htmlBody,
              textBody: emailContent.textBody,
            });
            return;
          }

          if (isLocalAuthDeliveryFallbackAllowed()) {
            const confirmationUrl = buildMagicLinkConfirmationUrl(url);
            console.info(
              `[TrackDraw auth] Magic link for ${recipient}: ${confirmationUrl}`
            );
            return;
          }

          throw new Error(
            `Magic link delivery is not configured for production. Set PLUNK_API_KEY for ${recipient}.`
          );
        },
      }),
      passkey({
        rpName: "TrackDraw",
      }),
      // Keys are stored hashed (Better Auth default). Never set disableKeyHashing: true.
      apiKey({
        defaultPrefix: "td_",
        enableMetadata: true,
        requireName: true,
        maximumNameLength: 64,
        keyExpiration: {
          defaultExpiresIn: 60 * 60 * 24 * 90,
          minExpiresIn: 7,
          maxExpiresIn: 365,
        },
        rateLimit: {
          enabled: true,
          timeWindow: 60 * 60 * 1000,
          maxRequests: 600,
        },
        permissions: {
          defaultPermissions: {
            tracks: ["read"],
          },
        },
      }),
    ],
    hooks: {
      after: createAuthMiddleware(async (context) => {
        const authenticatedSession =
          context.context.newSession ?? context.context.session;
        const now = new Date();
        if (
          authenticatedSession &&
          authenticatedSession.session.expiresAt.getTime() > now.getTime()
        ) {
          await recordAuthenticatedAccountActivity(
            database,
            authenticatedSession.user,
            now
          );
        }

        const returned = context.context.returned as
          | {
              user?: { id?: unknown };
              userId?: unknown;
            }
          | undefined;
        const userId =
          context.context.session?.user.id ??
          (typeof returned?.user?.id === "string"
            ? returned.user.id
            : typeof returned?.userId === "string"
              ? returned.userId
              : null);
        if (!userId) return;

        await recordPasskeyMutation({
          path: context.path,
          user: { id: userId },
          body: context.body,
          returned: context.context.returned,
        });
      }),
    },
  });
}
