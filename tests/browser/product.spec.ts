import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
test("owner creates a clerk, visitor gets grounded answers, email reaches the owner list, and embed is restricted", async ({
  page,
  browser,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Just looking? Start with our sample shop" })
    .click();
  await expect(page).toHaveURL(/\/dashboard\/the-stillroom-/);
  const slug = new URL(page.url()).pathname.split("/")[2];
  await expect(
    page.getByRole("heading", { name: "Meet your new helping hand." }),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Ask the shop a question" })
    .fill("What mugs do you sell?");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(page.locator(".catalog-card").first()).toBeVisible();
  await expect(page.locator(".catalog-card").first()).toContainText(
    "Stoneware mug",
  );
  await expect(page.locator(".catalog-price").first()).toContainText("$28.00");
  await expect(page.locator(".catalog-price").first()).toContainText(
    "from the site",
  );
  await expect(
    page.getByRole("button", { name: "Show more", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Ask the shop a question" })
    .fill("Do you ship to Canada?");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(page.getByRole("log")).toContainText(
    "We ship across the United Kingdom and to Canada.",
  );
  await expect(
    page
      .getByRole("log")
      .getByRole("link", { name: /Shipping/ })
      .first(),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Ask the shop a question" })
    .fill("What is the price of the blue vase?");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(page.getByRole("log")).toContainText(
    "I don’t know from our website.",
  );
  await page
    .getByRole("textbox", { name: "Your email", exact: true })
    .fill("welcly-browser-test@example.com");
  await page
    .getByRole("textbox", { name: "Your question (optional)" })
    .fill("Browser test: please tell me the blue vase price.");
  await page
    .getByRole("checkbox", {
      name: "I agree to be contacted about my question.",
    })
    .check();
  await page
    .getByRole("button", { name: "Leave my email", exact: true })
    .click();
  await expect(page.getByRole("log")).toContainText("Your email is saved.");
  await page.getByRole("link", { name: "Visitor emails", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "welcly-browser-test@example.com" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await page.getByLabel("Welcome message").fill("Hello from our test counter.");
  await page
    .getByRole("checkbox", { name: "Let visitors request a visit" })
    .check();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Your changes are saved.",
  );
  await page.goto(`/a/${slug}`);
  await expect(page.getByRole("log")).toContainText(
    "Hello from our test counter.",
  );
  await page
    .getByRole("button", { name: "Request a visit", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Your email", exact: true })
    .fill("welcly-visit-test@example.com");
  await page
    .getByRole("textbox", { name: "Preferred day or time" })
    .fill("Tuesday afternoon");
  await page
    .getByRole("checkbox", {
      name: "I agree to be contacted about my question.",
    })
    .check();
  await page
    .getByRole("button", { name: "Request a visit", exact: true })
    .click();
  await expect(page.getByRole("log")).toContainText("Your request is saved.");
  await page.goto(`/dashboard/${slug}/leads`);
  await expect(page.getByText("Visit request", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "welcly-visit-test@example.com" }),
  ).toBeVisible();
  await expect(
    page.getByText("Preferred time: Tuesday afternoon"),
  ).toBeVisible();
  const visitor = await browser.newContext(),
    request = visitor.request;
  const privatePage = await request.get(`/dashboard/${slug}/leads`);
  expect(privatePage.url()).toContain("/login");
  const privateWrite = await request.patch(`/api/shops/${slug}/settings`, {
    headers: { Origin: "http://localhost:3000" },
    data: { name: "Stolen" },
  });
  expect(privateWrite.status()).toBe(403);
  const foreignOrigin = await request.post(`/api/shops/${slug}/chat`, {
    headers: { Origin: "https://evil.example" },
    data: { message: "Hello" },
  });
  expect(foreignOrigin.status()).toBe(403);
  const deniedEmbed = await request.get(
    `/api/embed/${slug}?origin=https://evil.example`,
  );
  expect(deniedEmbed.status()).toBe(403);
  const allowedEmbed = await request.get(
    `/api/embed/${slug}?origin=https://stillroom.example`,
  );
  expect(allowedEmbed.status()).toBe(200);
  expect(allowedEmbed.headers()["access-control-allow-origin"]).toBe(
    "https://stillroom.example",
  );
  const publicPage = await request.get(`/a/${slug}`);
  expect(publicPage.headers()["content-security-policy"]).toContain(
    "frame-ancestors 'self' https://stillroom.example",
  );
  await visitor.close();
  await page.goto("/demo-shop");
  await page.getByRole("button", { name: "Ask the shop", exact: true }).click();
  await expect(page.getByRole("button", { name: "Close clerk" })).toBeVisible();
  await expect(
    page
      .frameLocator("iframe")
      .getByRole("textbox", { name: "Ask the shop a question" }),
  ).toBeVisible();
});
test("public pages render on mobile and respect reduced motion", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  for (const path of [
    "/",
    "/how",
    "/pricing",
    "/example",
    "/privacy",
    "/terms",
    "/a/the-stillroom",
    "/missing-page",
  ]) {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const response = await page.goto(path);
    expect(response?.status()).toBe(path === "/missing-page" ? 404 : 200);
    await expect(page.locator("h1")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect(await page.locator("html").getAttribute("class")).not.toContain(
      "lenis",
    );
    expect(errors).toEqual([]);
  }
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to content" }),
  ).toBeFocused();
  await context.close();
});
test("sample sources stay paired with their exact answers and marketing navigation remains usable", async ({
  page,
}) => {
  mkdirSync(".shots/interaction", { recursive: true });
  await page.goto("/");
  const tabs = page.getByRole("navigation", {
    name: "Sample shop source pages",
  });
  await tabs.getByRole("button", { name: "About", exact: true }).click();
  await expect(page.getByRole("log")).toContainText(
    "Our stoneware mugs are dishwasher safe.",
  );
  await expect(page.locator(".quoted")).toContainText(
    "Our stoneware mugs are dishwasher safe.",
  );
  await page
    .locator(".counter")
    .screenshot({ path: ".shots/interaction/about.png" });
  await tabs.getByRole("button", { name: "Visit", exact: true }).click();
  await expect(page.getByRole("log")).toContainText("Tuesday to Saturday");
  await expect(page.locator(".quoted")).toContainText("Tuesday to Saturday");
  await page
    .locator(".counter")
    .screenshot({ path: ".shots/interaction/visit.png" });
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Pricing", exact: true })
    .click();
  await expect(page).toHaveURL(/\/pricing$/);
  await expect(
    page.getByRole("heading", { name: "A good welcome. A simple price." }),
  ).toBeVisible();
  await expect(page.locator("#page-curtain")).toBeHidden();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "How it works", exact: true })
    .click();
  await expect(page).toHaveURL(/\/how$/);
  await expect(page.locator("#page-curtain")).toBeHidden();
});
