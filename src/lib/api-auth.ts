import { shopByApiKey } from "./store";
import { HttpError } from "./security";
import type { Shop } from "./types";

export async function shopFromBearer(req: Request): Promise<Shop> {
  const header = req.headers.get("authorization") || "";
  const token = header.toLowerCase().startsWith("bearer ")
    ? header.slice(7).trim()
    : "";
  if (!token.startsWith("wlc_")) throw new HttpError(401, "Missing API key.");
  const shop = await shopByApiKey(token);
  if (!shop) throw new HttpError(401, "API key was not recognized.");
  return shop;
}
