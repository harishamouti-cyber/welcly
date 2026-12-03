import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { adminDb } from "./supabase";
import { hasDatabase, requireStorage } from "./config";
import { HttpError } from "./security";

/**
 * Owner secrets (a Shopify Admin token) encrypted with AES-256-GCM.
 * Key: WELCLY_SECRET_KEY. Development has a fixed local key so the feature can be tried
 * on one machine; production refuses to store a secret without a real key.
 */
function key() {
  const raw = process.env.WELCLY_SECRET_KEY?.trim();
  if (raw) return createHash("sha256").update(raw).digest();
  if (process.env.NODE_ENV === "development")
    return createHash("sha256").update("welcly-local-development-only").digest();
  throw new HttpError(503, "Order lookup is not set up on this server yet.");
}

export function encryptSecret(plain: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64"), cipher.getAuthTag().toString("base64"), data.toString("base64")].join(".");
}

export function decryptSecret(packed: string) {
  const [v, iv, tag, data] = packed.split(".");
  if (v !== "v1" || !iv || !tag || !data) throw new Error("Unreadable secret.");
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8");
}

const file = path.join(process.cwd(), ".data", "welcly-secrets.json");
let queue: Promise<unknown> = Promise.resolve();

async function local<T>(fn: (rows: Record<string, string>) => T, write = false): Promise<T> {
  requireStorage();
  const job = queue.then(async () => {
    let rows: Record<string, string> = {};
    try {
      rows = JSON.parse(await readFile(file, "utf8"));
    } catch {
      rows = {};
    }
    const result = fn(rows);
    if (write) {
      await mkdir(path.dirname(file), { recursive: true });
      const temp = `${file}.${randomUUID()}.tmp`;
      await writeFile(temp, JSON.stringify(rows), { mode: 0o600 });
      await rename(temp, file);
    }
    return result;
  });
  queue = job.catch(() => undefined);
  return job;
}

export async function setShopifyToken(shopId: string, token: string | null) {
  const enc = token ? encryptSecret(token) : null;
  if (hasDatabase) {
    const { error } = await adminDb()
      .from("shop_secrets")
      .upsert({ shop_id: shopId, shopify_admin_token_enc: enc, updated_at: new Date().toISOString() });
    if (error) throw new Error("Could not save the Shopify connection.");
    return;
  }
  await local((rows) => {
    if (enc) rows[shopId] = enc;
    else delete rows[shopId];
  }, true);
}

export async function getShopifyToken(shopId: string): Promise<string | null> {
  let enc: string | null = null;
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("shop_secrets")
      .select("shopify_admin_token_enc")
      .eq("shop_id", shopId)
      .maybeSingle();
    if (error) throw new Error("Could not read the Shopify connection.");
    enc = data?.shopify_admin_token_enc ?? null;
  } else {
    enc = await local((rows) => rows[shopId] ?? null);
  }
  if (!enc) return null;
  try {
    return decryptSecret(enc);
  } catch {
    return null;
  }
}

/**
 * Other owner connections (WooCommerce keys, WhatsApp and Instagram tokens), stored together as
 * one encrypted JSON object per shop in `shop_secrets.extra_enc`. Never sent to the browser.
 */
export type ShopSecrets = {
  woo?: { site: string; key: string; secret: string };
  whatsapp?: { phone_number_id: string; token: string };
  instagram?: { account_id: string; token: string };
  /** The owner's Meta app secret: proves webhook calls really come from Meta. */
  meta_app_secret?: string;
};

async function readExtra(shopId: string): Promise<ShopSecrets> {
  let enc: string | null = null;
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("shop_secrets")
      .select("extra_enc")
      .eq("shop_id", shopId)
      .maybeSingle();
    if (error) throw new Error("Could not read the shop's connections.");
    enc = (data as { extra_enc?: string | null } | null)?.extra_enc ?? null;
  } else {
    enc = await local((rows) => rows[`${shopId}:extra`] ?? null);
  }
  if (!enc) return {};
  try {
    return JSON.parse(decryptSecret(enc)) as ShopSecrets;
  } catch {
    return {};
  }
}

export async function getShopSecrets(shopId: string): Promise<ShopSecrets> {
  return readExtra(shopId);
}

/** Sets (or with null, removes) one connection, keeping the others. */
export async function setShopSecret<K extends keyof ShopSecrets>(
  shopId: string,
  name: K,
  value: ShopSecrets[K] | null,
) {
  const current = await readExtra(shopId);
  if (value) current[name] = value as ShopSecrets[K];
  else delete current[name];
  const enc = Object.keys(current).length ? encryptSecret(JSON.stringify(current)) : null;
  if (hasDatabase) {
    const { error } = await adminDb()
      .from("shop_secrets")
      .upsert({ shop_id: shopId, extra_enc: enc, updated_at: new Date().toISOString() });
    if (error) throw new Error("Could not save the connection.");
    return;
  }
  await local((rows) => {
    if (enc) rows[`${shopId}:extra`] = enc;
    else delete rows[`${shopId}:extra`];
  }, true);
}
