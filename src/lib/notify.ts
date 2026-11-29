import type { Lead, Shop } from "./types";
import { setLeadStatus } from "./store";
import { appUrl } from "./config";

export async function notifyInvite(shop: Shop, email: string) {
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) return;
  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(8000),
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [email],
        subject: `You’re invited to ${shop.name} on Welcly`,
        text: `You’ve been invited to help run the ${shop.name} chatbot on Welcly.\n\nSign in with this email to open the chatbot:\n${appUrl}/login?next=${encodeURIComponent(`/dashboard/${shop.slug}`)}\n`,
      }),
    });
  } catch {
    /* invite email is best-effort */
  }
}

export async function notifyOwner(
  shop: Shop,
  lead: Lead,
  context?: { pageUrl?: string; transcript?: string },
) {
  if (
    !process.env.RESEND_API_KEY ||
    !process.env.EMAIL_FROM ||
    !shop.notify_email
  ) {
    await setLeadStatus(lead.id, "unconfigured");
    return;
  }
  const extra = [
    context?.pageUrl ? `Page: ${context.pageUrl}` : "",
    context?.transcript ? `Recent conversation:\n${context.transcript}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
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
            : lead.kind === "handoff"
              ? `A visitor wants to talk to a person at ${shop.name}`
              : `A visitor left an email for ${shop.name}`,
        text: `A visitor to ${shop.name} would like a reply.\n\nEmail: ${lead.email}\n${lead.phone ? `Phone: ${lead.phone}\n` : ""}${lead.kind === "visit" ? "This is a visit or booking request.\n" : ""}${lead.kind === "handoff" ? "This conversation is marked as needing a reply.\n" : ""}Note: ${lead.note || "No note provided."}${extra ? `\n\n${extra}` : ""}\n\nThey agreed to be contacted about this question.`,
        reply_to: lead.email,
      }),
    });
    await setLeadStatus(lead.id, response.ok ? "sent" : "failed");
  } catch {
    await setLeadStatus(lead.id, "failed");
  }
}
