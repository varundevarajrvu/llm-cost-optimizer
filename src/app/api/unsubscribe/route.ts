import { BRAND } from "@/lib/brand";
import { getStore } from "@/server/store";
import { decodeUnsubscribeEmail, verifyUnsubscribe } from "@/server/unsubscribe";

function page(status: number, heading: string, body: string): Response {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${heading} · ${BRAND.name}</title></head>
<body style="font-family:system-ui,sans-serif;background:#f6f1e7;color:#10211d;max-width:520px;margin:15vh auto;padding:0 16px">
<p style="font-size:13px;color:#5e6b66">${BRAND.name}</p><h1 style="font-size:24px">${heading}</h1><p>${body}</p>
<p><a href="/" style="color:#0e7a56">Back to ${BRAND.name}</a></p></body></html>`;
  return new Response(html, { status, headers: { "content-type": "text/html; charset=utf-8" } });
}

async function unsubscribe(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const email = decodeUnsubscribeEmail(params.get("e") ?? "");
  const token = params.get("t") ?? "";
  if (!email || !verifyUnsubscribe(email, token)) {
    return page(
      400,
      "That link didn't work",
      "It may be incomplete. Copy the whole link from the email and try again.",
    );
  }
  const store = getStore();
  if (!store) return page(503, "Try again later", "Unsubscribing isn't available right now.");
  await store.deleteAlert(email);
  // Same answer whether or not the address was signed up, so the page can't be used to probe.
  return page(200, "You're unsubscribed", "You won't get any more price-drop emails from us.");
}

/** The link in the email. */
export const GET = unsubscribe;
/** Mail clients' one-click button (List-Unsubscribe-Post, RFC 8058). */
export const POST = unsubscribe;
