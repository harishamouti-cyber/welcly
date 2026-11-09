import { cookies } from "next/headers";
import { authClient } from "@/lib/supabase";
import { failure, sameOrigin } from "@/lib/security";
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const auth = await authClient();
    if (auth) {
      const { error } = await auth.auth.signOut({ scope: "local" });
      if (error) throw error;
    }
    const jar = await cookies();
    for (const cookie of jar.getAll())
      if (cookie.name.startsWith("welcly-draft-")) jar.delete(cookie.name);
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
