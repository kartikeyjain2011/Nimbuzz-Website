import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { contentSecurityPolicy, newNonce, zoneOf } from "@/lib/security";

const isProtectedRoute = createRouteMatcher(["/dashboard(.*)", "/play(.*)", "/plans(.*)", "/account(.*)"]);

export default clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) await auth.protect();
  // whoever may not see the dashboard is sent on with what they asked for: the plan, the game, Steam's answer (lib/planGate.ts)
  const headers = new Headers(req.headers);
  const zone = zoneOf(req.nextUrl.pathname);
  const nonce = zone === "app" ? newNonce() : "";
  const policy = contentSecurityPolicy(zone, nonce);
  headers.set("x-asked", req.nextUrl.pathname + req.nextUrl.search);
  headers.set("x-zone", zone);
  // the page's own scripts get the code from here; one that came with the request is never used
  headers.delete("x-nonce");
  headers.delete("content-security-policy");
  if (nonce) {
    headers.set("x-nonce", nonce);
    headers.set("content-security-policy", policy);
  }
  const answer = NextResponse.next({ request: { headers } });
  answer.headers.set("content-security-policy", policy);
  return answer;
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|mp4|webm)).*)",
    "/(api|trpc)(.*)",
  ],
};
