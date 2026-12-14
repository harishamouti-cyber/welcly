import { recordAudit } from "@/lib/audit";
import { invalidateSharedCache } from "@/lib/rate-limit";
import { z } from "zod";
import { randomBytes } from "node:crypto";
import { getShop, updateShop } from "@/lib/store";
import { normalizeSite } from "@/lib/crawler";
import { alertTarget } from "@/lib/chat-alerts";
import {
  body,
  failure,
  HttpError,
  requireOwner,
  sameOrigin,
} from "@/lib/security";
import { CHATBOT_TONES, isPro, type Shop } from "@/lib/types";

const boolish = z
  .union([z.boolean(), z.enum(["true", "false"])])
  .transform((v) => v === true || v === "true");

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    sameOrigin(req);
    const { slug } = await params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await requireOwner(shop);
    const data = await body(
      req,
      z
        .object({
          name: z.string().trim().min(1).max(80).optional(),
          bot_name: z.string().trim().min(1).max(40).optional(),
          tone: z.enum(CHATBOT_TONES as [string, ...string[]]).optional(),
          leads_enabled: boolish.optional(),
          paused: boolish.optional(),
          booking_enabled: boolish.optional(),
          languages: z
            .union([z.array(z.string()), z.string().max(200)])
            .optional()
            .transform((value) => {
              if (value === undefined) return undefined;
              const list = Array.isArray(value) ? value : value.split(/[\n,]/);
              return [
                ...new Set(
                  list
                    .map((item) => item.trim())
                    .filter((item) => /^[\p{L} -]{2,30}$/u.test(item)),
                ),
              ].slice(0, 8);
            }),
          greeting: z.string().trim().min(1).max(300).optional(),
          unknown_reply: z.string().trim().min(1).max(300).optional(),
          brand_color: z
            .string()
            .regex(/^#[0-9a-fA-F]{6}$/)
            .optional(),
          notify_email: z.union([z.email().max(254), z.literal("")]).optional(),
          visits_enabled: boolish.optional(),
          brand_locked: boolish.optional(),
          logo_url: z
            .string()
            .trim()
            .max(2000)
            .optional()
            .transform((value) => (value === undefined ? undefined : value || null)),
          brand_font: z
            .string()
            .trim()
            .max(80)
            .optional()
            .transform((value) => (value === undefined ? undefined : value || null)),
          resync_interval: z.enum(["off", "daily", "weekly"]).optional(),
          starter_questions: z
            .union([
              z.array(z.string().trim().min(1).max(120)).max(6),
              z.string(),
            ])
            .optional()
            .transform((value) => {
              if (value === undefined) return undefined;
              if (Array.isArray(value)) return value;
              return value
                .split("\n")
                .map((s) => s.trim())
                .filter(Boolean)
                .slice(0, 6);
            }),
          launcher_position: z.enum(["left", "right"]).optional(),
          show_powered_by: boolish.optional(),
          auto_language: boolish.optional(),
          allowed_domains: z
            .string()
            .max(1000)
            .optional()
            .transform((value) => {
              if (value === undefined) return undefined;
              return value
                .split(/[\n,]/)
                .map((item) => item.trim().replace(/^https?:\/\//, "").replace(/\/.*$/, ""))
                .filter(Boolean)
                .slice(0, 12);
            }),
          instructions: z.string().trim().max(800).optional(),
          excluded_paths: z
            .string()
            .max(1000)
            .optional()
            .transform((value) => {
              if (value === undefined) return undefined;
              return value
                .split(/[\n,]/)
                .map((item) => item.trim())
                .filter((item) => item.length >= 2 && item !== "/")
                .slice(0, 20);
            }),
          webhook_url: z.string().trim().max(500).optional(),
          handoff_email: z.union([z.email().max(254), z.literal("")]).optional(),
          handoff_phone: z.string().trim().max(40).optional(),
          handoff_whatsapp: z.string().trim().max(200).optional(),
          proactive_enabled: boolish.optional(),
          cart_followup_enabled: boolish.optional(),
          remember_visitors: boolish.optional(),
          public_qa: boolish.optional(),
          proactive_message: z.string().trim().max(160).optional(),
          notice: z.string().trim().max(200).optional(),
          leave_offer_code: z.union([z.string().trim().regex(/^[A-Za-z0-9_-]{2,30}$/), z.literal("")]).optional(),
          leave_offer_text: z.string().trim().max(80).optional(),
          leave_offer_trigger: z.enum(["leaving", "idle", "cart"]).optional(),
          leave_offer_pages: z.enum(["all", "products"]).optional(),
          leave_offer_allow_checkout: boolish.optional(),
          alert_url: z
            .string()
            .trim()
            .max(300)
            .optional()
            .refine((v) => !v || alertTarget(v) !== null, {
              message: "Paste a Slack or Discord webhook link (https://hooks.slack.com/… or https://discord.com/api/webhooks/…).",
            }),
          saved_replies: z
            .string()
            .max(10000)
            .optional()
            .transform((v) =>
              v === undefined
                ? undefined
                : v.split("\n").map((s) => s.trim().slice(0, 500)).filter(Boolean).slice(0, 20),
            ),
          notice_until: z
            .union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal("")])
            .optional(),
          widget_theme: z.enum(["light", "dark", "auto"]).optional(),
          retention_days: z
            .union([z.number(), z.string()])
            .optional()
            .transform((v) => {
              if (v === undefined || v === "") return undefined;
              const n = Number(v);
              return ([0, 30, 90, 365] as const).includes(n as 0 | 30 | 90 | 365)
                ? (n as 0 | 30 | 90 | 365)
                : 0;
            }),
        })
        .refine((obj) => Object.keys(obj).length > 0, {
          message: "No changes submitted.",
        }),
    );

    const patch: Parameters<typeof updateShop>[1] = {};
    if (data.name !== undefined) patch.name = data.name;
    if (data.bot_name !== undefined) patch.bot_name = data.bot_name;
    if (data.tone !== undefined) patch.tone = data.tone as Shop["tone"];
    if (data.leads_enabled !== undefined) patch.leads_enabled = data.leads_enabled;
    if (data.paused !== undefined) patch.paused = data.paused;
    if (data.booking_enabled !== undefined)
      patch.booking_enabled = data.booking_enabled;
    if (data.languages !== undefined) patch.languages = data.languages;
    if (data.greeting !== undefined) patch.greeting = data.greeting;
    if (data.unknown_reply !== undefined) patch.unknown_reply = data.unknown_reply;
    if (data.brand_color !== undefined) patch.brand_color = data.brand_color;
    if (data.notify_email !== undefined)
      patch.notify_email = data.notify_email || null;
    if (data.visits_enabled !== undefined)
      patch.visits_enabled = data.visits_enabled;
    if (data.brand_locked !== undefined) patch.brand_locked = data.brand_locked;
    if (data.logo_url !== undefined) patch.logo_url = data.logo_url;
    if (data.brand_font !== undefined) patch.brand_font = data.brand_font;
    if (data.resync_interval !== undefined)
      patch.resync_interval = data.resync_interval;
    if (data.starter_questions !== undefined)
      patch.starter_questions = data.starter_questions;
    if (data.launcher_position !== undefined)
      patch.launcher_position = data.launcher_position;
    if (data.auto_language !== undefined)
      patch.auto_language = data.auto_language;
    if (data.allowed_domains !== undefined)
      patch.allowed_domains = data.allowed_domains;
    if (data.instructions !== undefined)
      patch.instructions = data.instructions || null;
    if (data.excluded_paths !== undefined)
      patch.excluded_paths = data.excluded_paths;
    let webhookSecret: string | undefined;
    if (data.webhook_url !== undefined) {
      if (!data.webhook_url) {
        patch.webhook_url = null;
        patch.webhook_secret = null;
      } else {
        try {
          const parsed = new URL(data.webhook_url);
          if (parsed.protocol !== "https:") throw new Error("https");
          normalizeSite(parsed.origin);
          patch.webhook_url = parsed.href;
        } catch {
          throw new HttpError(400, "Webhook address must be a public https URL.");
        }
        if (!shop.webhook_secret) {
          webhookSecret = randomBytes(24).toString("hex");
          patch.webhook_secret = webhookSecret;
        }
      }
    }
    const nextSetup = { ...(shop.setup || {}) };
    let setupChanged = false;
    if (
      ["name", "bot_name", "tone", "greeting", "brand_color", "logo_url", "starter_questions"].some(
        (k) => (data as Record<string, unknown>)[k] !== undefined,
      ) &&
      !nextSetup.customized_at
    ) {
      nextSetup.customized_at = new Date().toISOString();
      setupChanged = true;
    }
    if (data.handoff_email !== undefined) {
      if (data.handoff_email) nextSetup.handoff_email = data.handoff_email;
      else delete nextSetup.handoff_email;
      setupChanged = true;
    }
    if (data.handoff_phone !== undefined) {
      if (data.handoff_phone) nextSetup.handoff_phone = data.handoff_phone;
      else delete nextSetup.handoff_phone;
      setupChanged = true;
    }
    if (data.handoff_whatsapp !== undefined) {
      if (!data.handoff_whatsapp) {
        delete nextSetup.handoff_whatsapp;
      } else {
        const wa = data.handoff_whatsapp;
        if (!/^https:\/\/(wa\.me|api\.whatsapp\.com)\//i.test(wa)) {
          throw new HttpError(
            400,
            "WhatsApp link must start with https://wa.me/ or https://api.whatsapp.com/.",
          );
        }
        nextSetup.handoff_whatsapp = wa;
      }
      setupChanged = true;
    }
    if (data.proactive_enabled !== undefined) {
      nextSetup.proactive_enabled = data.proactive_enabled;
      setupChanged = true;
    }
    if (data.cart_followup_enabled !== undefined) {
      nextSetup.cart_followup_enabled = data.cart_followup_enabled;
      setupChanged = true;
    }
    if (data.remember_visitors !== undefined) {
      nextSetup.remember_visitors = data.remember_visitors;
      setupChanged = true;
    }
    if (data.public_qa !== undefined) {
      nextSetup.public_qa = data.public_qa;
      setupChanged = true;
    }
    if (data.saved_replies !== undefined) {
      if (data.saved_replies.length) nextSetup.saved_replies = data.saved_replies;
      else delete nextSetup.saved_replies;
      setupChanged = true;
    }
    for (const key of ["leave_offer_code", "leave_offer_text", "alert_url"] as const) {
      if (data[key] === undefined) continue;
      if (data[key]) nextSetup[key] = data[key];
      else delete nextSetup[key];
      setupChanged = true;
    }
    if (data.leave_offer_trigger !== undefined) {
      nextSetup.leave_offer_trigger = data.leave_offer_trigger;
      setupChanged = true;
    }
    if (data.leave_offer_pages !== undefined) {
      nextSetup.leave_offer_pages = data.leave_offer_pages;
      setupChanged = true;
    }
    if (data.leave_offer_allow_checkout !== undefined) {
      nextSetup.leave_offer_allow_checkout = data.leave_offer_allow_checkout;
      setupChanged = true;
    }
    if (data.notice !== undefined) {
      if (data.notice) nextSetup.notice = data.notice;
      else delete nextSetup.notice;
      setupChanged = true;
    }
    if (data.notice_until !== undefined) {
      if (data.notice_until) nextSetup.notice_until = data.notice_until;
      else delete nextSetup.notice_until;
      setupChanged = true;
    }
    if (data.proactive_message !== undefined) {
      if (data.proactive_message) nextSetup.proactive_message = data.proactive_message;
      else delete nextSetup.proactive_message;
      setupChanged = true;
    }
    if (data.widget_theme !== undefined) {
      nextSetup.widget_theme = data.widget_theme;
      setupChanged = true;
    }
    if (data.retention_days !== undefined) {
      nextSetup.retention_days = data.retention_days;
      setupChanged = true;
    }
    if (setupChanged) patch.setup = nextSetup;
    if (data.show_powered_by !== undefined) {
      // Paid plan can hide the badge; drafts always show it.
      patch.show_powered_by = isPro(shop) ? data.show_powered_by : true;
    }

    await updateShop(shop.id, patch);
    invalidateSharedCache(`embed:${shop.slug}`);
    invalidateSharedCache(`pqa-shop:${shop.slug}`);
    await recordAudit(shop, "settings.updated", { fields: Object.keys(data) });
    return Response.json({ ok: true, webhook_secret: webhookSecret });
  } catch (error) {
    return failure(error);
  }
}
