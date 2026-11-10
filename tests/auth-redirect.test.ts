import assert from "node:assert/strict";
import { describe, it, beforeEach, afterEach } from "node:test";

const ORIGINAL = { ...process.env };

async function loadConfig() {
  // Fresh module so env changes apply to exported helpers.
  const path = new URL("../src/lib/config.ts", import.meta.url).href;
  return import(`${path}?t=${Date.now()}`);
}

describe("publicOrigin / authRedirectTo", () => {
  beforeEach(() => {
    for (const key of Object.keys(process.env)) {
      if (!(key in ORIGINAL)) delete process.env[key];
    }
    Object.assign(process.env, ORIGINAL);
  });

  afterEach(() => {
    for (const key of Object.keys(process.env)) {
      if (!(key in ORIGINAL)) delete process.env[key];
    }
    Object.assign(process.env, ORIGINAL);
  });

  it("uses the preview request host and never localhost on Vercel", async () => {
    process.env.VERCEL = "1";
    process.env.VERCEL_URL = "welcly-fallback.vercel.app";
    delete process.env.NEXT_PUBLIC_SITE_URL;
    delete process.env.NEXT_PUBLIC_APP_URL;
    const { publicOrigin, authRedirectTo } = await loadConfig();
    const host =
      "https://welcly-abc-harisalfarees-6035s-projects.vercel.app";
    const req = new Request(`${host}/api/auth/login`, {
      headers: { origin: host },
    });
    assert.equal(publicOrigin(req), host);
    assert.equal(
      authRedirectTo(req, "/dashboard/demo"),
      `${host}/auth/callback?next=%2Fdashboard%2Fdemo`,
    );
    assert.doesNotMatch(authRedirectTo(req, "/dashboard"), /localhost/);
  });

  it("falls back to VERCEL_URL when no request host is available", async () => {
    process.env.VERCEL = "1";
    process.env.VERCEL_URL = "welcly-preview.vercel.app";
    delete process.env.NEXT_PUBLIC_SITE_URL;
    delete process.env.NEXT_PUBLIC_APP_URL;
    const { publicOrigin } = await loadConfig();
    assert.equal(publicOrigin(), "https://welcly-preview.vercel.app");
  });

  it("rejects unsafe next paths", async () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://welcly.vercel.app";
    const { authRedirectTo } = await loadConfig();
    const req = new Request("https://welcly.vercel.app/api/auth/login");
    assert.match(
      authRedirectTo(req, "https://evil.example/phish"),
      /next=%2Fdashboard$/,
    );
  });
});
