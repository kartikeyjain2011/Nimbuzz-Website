const short = (v: unknown, max = 120) => (typeof v === "string" ? v.replace(/[\r\n]+/g, " ").split(/[?#]/)[0].slice(0, max) : "");

/** Browsers tell us here what the page's policy stopped: an attack, or something of ours that isn't allowed yet. Only a line in the log. */
export async function POST(req: Request) {
  if (Number(req.headers.get("content-length") ?? 0) > 8192) return new Response(null, { status: 413 });
  const text = (await req.text().catch(() => "")).slice(0, 8192);
  try {
    const report = (JSON.parse(text) as { "csp-report"?: Record<string, unknown> })["csp-report"];
    if (report) console.warn("csp", short(report["effective-directive"] ?? report["violated-directive"], 40), "stopped", short(report["blocked-uri"]), "on", short(report["document-uri"]));
  } catch {
    // not a report
  }
  return new Response(null, { status: 204 });
}
