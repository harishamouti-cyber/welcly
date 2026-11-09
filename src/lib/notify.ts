import type { Lead, Shop } from "./types";
import { setLeadStatus } from "./store";
export async function notifyOwner(shop: Shop, lead: Lead) {
  if (
    !process.env.RESEND_API_KEY ||
    !process.env.EMAIL_FROM ||
    !shop.notify_email
  ) {
    await setLeadStatus(lead.id, "unconfigured");
    return;
  }
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(8000),
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": lead.id,
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [shop.notify_email],
        subject:
          lead.kind === "visit"
            ? `A visitor requested a visit at ${shop.name}`
            : `A visitor left an email for ${shop.name}`,
        text: `A visitor to ${shop.name} would like a reply.\n\nEmail: ${lead.email}\n${lead.kind === "visit" ? "This is a visit request. It is not a confirmed booking.\n" : ""}Note: ${lead.note || "No note provided."}\n\nThey agreed to be contacted about this question.`,
        reply_to: lead.email,
      }),
    });
    await setLeadStatus(lead.id, response.ok ? "sent" : "failed");
  } catch {
    await setLeadStatus(lead.id, "failed");
  }
}
