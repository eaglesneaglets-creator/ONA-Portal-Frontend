/**
 * Where browsers send Content-Security-Policy violation reports (proxy.ts
 * names this URL in `report-uri` and in the `csp` Reporting-Endpoints entry).
 *
 * Each one is something the live CSP blocked. Usually a browser extension
 * injecting its own fonts or scripts; a burst from real pages right after a
 * deploy means the policy broke something of ONA's. (A report-only policy
 * would arrive here too, marked "report"; none is set at present.)
 *
 * They go to the server log (Railway), one line each, URLs without query
 * strings. Anyone can POST here, so the body is capped and logging is
 * rate-limited per instance: a flood costs a few lines, not the log.
 */

import { parseCspReports } from "@/lib/security/csp-report";

export const dynamic = "force-dynamic";

const MAX_BYTES = 16 * 1024;
const PER_MINUTE = 60;
let windowStart = 0;
let logged = 0;

async function readBoundedText(request: Request, maxBytes: number): Promise<string | null> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) return null;
  if (!request.body) {
    const text = await request.text();
    return text.length > maxBytes ? null : text;
  }
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
}

export async function POST(request: Request) {
  const type = request.headers.get("content-type") ?? "";
  if (!/application\/(csp-report|reports\+json|json)/.test(type)) return new Response(null, { status: 415 });

  const text = await readBoundedText(request, MAX_BYTES);
  if (text === null) return new Response(null, { status: 413 });

  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400 });
  }

  const now = Date.now();
  if (now - windowStart > 60_000) {
    windowStart = now;
    logged = 0;
  }
  for (const v of parseCspReports(payload)) {
    if (logged >= PER_MINUTE) break;
    logged += 1;
    console.warn(
      `[csp] ${v.disposition} ${v.directive} blocked=${v.blocked || "-"} page=${v.page || "-"}` +
        (v.sample ? ` sample=${JSON.stringify(v.sample)}` : ""),
    );
  }
  return new Response(null, { status: 204 });
}
