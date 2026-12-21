import { auth } from "@clerk/nextjs/server";

/** Download one of the signed-in user's invoices as a PDF (streamed from the API with the Clerk token kept server-side). */
export async function GET(_req: Request, ctx: RouteContext<"/api/invoices/[id]">) {
  const { userId, getToken } = await auth();
  if (!userId) return new Response("Sign in required", { status: 401 });
  const api = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
  if (!api) return new Response("Nimbus API not configured", { status: 503 });
  const { id } = await ctx.params;
  const res = await fetch(`${api}/v1/subscription/invoices/${encodeURIComponent(id)}/pdf`, { headers: { Authorization: `Bearer ${await getToken()}` }, cache: "no-store" }).catch(() => null);
  if (!res?.ok || !res.body) return new Response("Invoice not found", { status: res?.status ?? 502 });
  return new Response(res.body, {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": res.headers.get("Content-Disposition") ?? `attachment; filename="Nimbus-Invoice.pdf"` },
  });
}
