export const appUrl = (
  process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
).replace(/\/$/, "");
export const hasDatabase = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY,
);
export const hasAuth = Boolean(
  hasDatabase && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);
export const localMode =
  process.env.WELCLY_LOCAL_MODE === "true" ||
  process.env.NODE_ENV === "development";
export const MESSAGE_CAP = 1000;
export function requireStorage() {
  if (!hasDatabase && !localMode)
    throw new Error(
      "The clerk service is not configured yet. Please try again later.",
    );
}
