import { hasDatabase } from "./config";
import { adminDb } from "./supabase";

/** Insert-once lock. A second run in the same bucket is a no-op. */
export async function claimCron(job: string, bucket: string) {
  if (!hasDatabase) return true;
  const { error } = await adminDb().from("cron_runs").insert({ job, bucket });
  if (!error) return true;
  if (/duplicate|23505/i.test(error.message)) return false;
  throw new Error("Could not record the cron run.");
}
