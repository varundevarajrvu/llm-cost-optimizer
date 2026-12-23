import { z } from "zod";
import { MODEL_IDS, MODELS } from "@/data/pricing";
import { alertConfirmationEmail, sendEmail } from "@/server/email";
import { clientIp, LIMITS, withinLimits } from "@/server/guards";
import { getRateLimitStore, getStore } from "@/server/store";
import { unsubscribeUrl } from "@/server/unsubscribe";

const AlertSchema = z.object({
  email: z.email().max(254),
  modelIds: z.array(z.enum(MODEL_IDS)).max(20),
  website: z.string().optional(), // honeypot
});

/** "Tell me when prices drop for my stack" signups, offered when there's nothing to save. */
export async function POST(request: Request) {
  const parsed = AlertSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ ok: false, message: "Please enter a valid email." }, { status: 400 });
  }
  if (parsed.data.website) return Response.json({ ok: true });

  const store = getStore();
  if (!store) {
    return Response.json(
      { ok: false, message: "Sign-up isn’t available right now." },
      { status: 503 },
    );
  }
  if (
    !(await withinLimits(getRateLimitStore(), clientIp(request.headers), [LIMITS.alertPerHour]))
  ) {
    return Response.json(
      { ok: false, message: "Too many requests. Try again later." },
      { status: 429 },
    );
  }

  const email = parsed.data.email.trim().toLowerCase();
  const modelIds = [...new Set(parsed.data.modelIds)];
  const { duplicate } = await store.saveAlert(email, modelIds);

  // Confirm the signup, with a one-click unsubscribe. Without a signing key there's no safe
  // link to offer, so no email either.
  const unsubscribe = unsubscribeUrl(email);
  let emailed = false;
  if (!duplicate && unsubscribe) {
    const names = modelIds.map((id) => MODELS.find((m) => m.modelId === id)?.displayName ?? id);
    const sent = await sendEmail("alert", {
      to: email,
      ...alertConfirmationEmail(names, unsubscribe),
    });
    emailed = sent.sent;
  }
  return Response.json({ ok: true, duplicate, emailed });
}
