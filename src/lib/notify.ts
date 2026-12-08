import type { Lead, Shop } from "./types";
import { setLeadStatus } from "./store";
import { appUrl } from "./config";
import { emailConfigured, sendEmail } from "./email";

export async function notifyInvite(shop: Shop, email: string) {
  if (!emailConfigured()) return;
  await sendEmail(
    {
      to: email,
      subject: `You’re invited to ${shop.name} on Welcly`,
      text: `You’ve been invited to help run the ${shop.name} chatbot on Welcly.\n\nSign in with this email to open the chatbot:\n${appUrl}/login?next=${encodeURIComponent(`/dashboard/${shop.slug}`)}\n`,
    },
    { kind: "transactional" },
  ).catch(() => undefined);
}

export async function notifyOwner(
  shop: Shop,
  lead: Lead,
  context?: { pageUrl?: string; transcript?: string },
) {
  if (!emailConfigured() || !shop.notify_email) {
    await setLeadStatus(lead.id, "unconfigured");
    return;
  }
  const extra = [
    context?.pageUrl ? `Page: ${context.pageUrl}` : "",
    context?.transcript ? `Recent conversation:\n${context.transcript}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
  const res = await sendEmail(
    {
      to: shop.notify_email,
      replyTo: lead.email,
      idempotencyKey: lead.id,
      subject:
        lead.kind === "visit"
          ? `A visitor requested a visit at ${shop.name}`
          : lead.kind === "handoff"
            ? `A visitor wants to talk to a person at ${shop.name}`
            : `A visitor left an email for ${shop.name}`,
      text: `A visitor to ${shop.name} would like a reply.\n\nEmail: ${lead.email}\n${lead.phone ? `Phone: ${lead.phone}\n` : ""}${lead.kind === "visit" ? "This is a visit or booking request.\n" : ""}${lead.kind === "handoff" ? "This conversation is marked as needing a reply.\n" : ""}Note: ${lead.note || "No note provided."}${extra ? `\n\n${extra}` : ""}\n\nThey agreed to be contacted about this question.`,
    },
    { kind: "transactional" },
  );
  await setLeadStatus(lead.id, res.ok ? "sent" : "failed");
}
