import { failure, HttpError, sameOrigin } from "@/lib/security";
import { authClient, adminDb } from "@/lib/supabase";
import { hasDatabase } from "@/lib/config";
import { logEvent } from "@/lib/log";

export const runtime = "nodejs";

/** Deletes the signed-in account and the shops they own. Cascades pages and chats. */
export async function DELETE(req: Request) {
  try {
    sameOrigin(req);
    const auth = await authClient();
    if (!auth) throw new HttpError(503, "Sign-in is not connected.");
    const {
      data: { user },
    } = await auth.auth.getUser();
    if (!user) throw new HttpError(401, "Sign in before deleting the account.");
    if (!hasDatabase) throw new HttpError(503, "Account deletion needs the database.");

    const db = adminDb();
    const shops = await db.from("shops").delete().eq("owner_id", user.id);
    if (shops.error) throw new Error(shops.error.message);
    const profile = await db.from("profiles").delete().eq("id", user.id);
    if (profile.error) throw new Error(profile.error.message);
    const removed = await db.auth.admin.deleteUser(user.id);
    if (removed.error) throw new Error(removed.error.message);
    await auth.auth.signOut({ scope: "local" });
    logEvent("account-delete", { ok: true });
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
