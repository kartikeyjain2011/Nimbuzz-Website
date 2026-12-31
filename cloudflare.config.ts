import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  accountId: "da0ddef35c593d8b2512f732b65de7a8",
  worker: defineWorker({
    name: "nimbuzz-website",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-10",
    workersDev: true,
    domains: ["playnimbuz.com", "www.playnimbuz.com"],
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      IMAGES: bindings.images(),
      VINEXT_KV_CACHE: bindings.kv(),
      // every setting made in the dashboard has to be named here, or Cloudflare refuses to publish
      ADMIN_USER_IDS: bindings.secret(),
      CLERK_SECRET_KEY: bindings.secret(),
      KINGUIN_API_KEY: bindings.secret(),
      RAWG_API_KEY: bindings.secret(),
      RAZORPAY_KEY_SECRET: bindings.secret(),
      NEXT_PUBLIC_API_URL: bindings.secret(),
      NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: bindings.secret(),
      NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL: bindings.secret(),
      NEXT_PUBLIC_CLERK_SIGN_IN_URL: bindings.secret(),
      NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL: bindings.secret(),
      NEXT_PUBLIC_CLERK_SIGN_UP_URL: bindings.secret(),
      NEXT_PUBLIC_RAZORPAY_KEY_ID: bindings.secret(),
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: bindings.secret(),
      NEXT_PUBLIC_WAITLIST_GATE: bindings.secret(),
    },
  }),
});
