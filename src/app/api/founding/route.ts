import { z } from "zod";
import { hasDatabase } from "@/lib/config";
import { adminDb } from "@/lib/supabase";
import { body, failure, limited, sameOrigin } from "@/lib/security";
import { sendOpsAlert } from "@/lib/log";

export const runtime = "nodejs";

/**
 * Founding-shop application from the pricing page. Saved for the founder (service role only);
 * the phone alert names the shop's domain and never the applicant's email.
 */
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    await limited(req, "founding", 5, 3600);
    const data = await body(
      req,
      z.object({
        site: z
          .string()
          .trim()
          .min(4, "Add your shop's website.")
          .max(500)
          .transform((v) => (/^https?:\/\//i.test(v) ? v : `https://${v}`))
          .refine((v) => {
            try {
              return new URL(v).hostname.includes(".");
            } catch {
              return false;
            }
          }, "That website doesn't look right."),
        email: z.string().trim().toLowerCase().email("Add an email we can reply to.").max(254),
        note: z.string().trim().max(1000).optional().default(""),
        // Hidden field people never fill; bots often do.
        company: z.string().max(0).optional(),
      }),
    );
    const host = new URL(data.site).hostname.replace(/^www\./, "");
    if (hasDatabase) {
      const { error } = await adminDb()
        .from("founding_applications")
        .insert({ site_url: data.site, email: data.email, note: data.note || null });
      if (error) throw new Error("Could not save the application.");
    } else {
      console.info("[welcly] founding application (local mode):", host);
    }
    await sendOpsAlert(`founding:${host}`, `New founding shop: ${host}`).catch(() => false);
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
