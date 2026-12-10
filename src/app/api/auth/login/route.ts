import { z } from "zod";
import { body, failure, HttpError, limited, sameOrigin } from "@/lib/security";
import { authClient } from "@/lib/supabase";
import { authRedirectTo } from "@/lib/config";
import { sendOpsAlert } from "@/lib/log";

export async function POST(req: Request) {
  try {
    sameOrigin(req);
    await limited(req, "login", 5, 600);
    const { email, next } = await body(
      req,
      z.object({
        email: z.email().max(254),
        next: z
          .string()
          .regex(/^\/dashboard(?:\/[a-z0-9-]+)?$/)
          .default("/dashboard"),
      }),
    );
    const auth = await authClient();
    if (!auth)
      throw new HttpError(
        503,
        "Email sign-in is not connected in this preview. You can keep using the draft on this browser.",
      );
    const emailRedirectTo = authRedirectTo(req, next);
    const { error } = await auth.auth.signInWithOtp({
      email,
      options: { emailRedirectTo },
    });
    if (error) {
      console.error("Welcly magic link failed:", error.message, {
        emailRedirectTo,
      });
      // Nobody can sign in or claim a chatbot while this fails: tell the founder at once.
      await sendOpsAlert("magic_link_failed", "Sign-in emails are failing. Check Supabase > Authentication > SMTP.", {
        reason: error.message.slice(0, 120),
      }).catch(() => false);
      throw new HttpError(
        502,
        "We couldn't send your sign-in link just now. Your chatbot is safe in this browser for now. Please try again later.",
      );
    }
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
