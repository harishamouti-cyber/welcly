import { z } from "zod";
import { body, failure, HttpError, limited, sameOrigin } from "@/lib/security";
import { authClient } from "@/lib/supabase";
import { appUrl } from "@/lib/config";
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
    const { error } = await auth.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${appUrl}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    if (error)
      throw new HttpError(
        502,
        "We could not send your sign-in link. Please try again in a minute.",
      );
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
