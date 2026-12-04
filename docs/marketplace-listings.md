# Wix and Squarespace listings: kit for the owner

Why: Shopify now gives every Shopify shop a free AI chat agent. Wix and Squarespace shops don't
get one, so that is where Welcly can win. Listing in their app stores puts Welcly in front of
those owners.

What Claude can't do for you: create the developer accounts, accept the marketplace terms,
upload screenshots and submit for review. Those need you. Check each store's current rules
before you start; the steps below are from general knowledge, not checked today.

## Today, with no listing (already works)
Welcly's Studio page **Put it on your site** has install steps for Wix and Squarespace (paste
the one-line script). Point Wix/Squarespace owners there in all marketing until a listing is live.

## Wix App Market
1. Create a Wix Developers account (dev.wix.com) with your Welcly email.
2. Create an app. The simplest listing type is an **embedded script** app: Wix adds Welcly's
   script tag to the owner's site when they install. Welcly's script is
   `https://welcly.vercel.app/embed.js` with `data-shop="<slug>"`.
3. Install flow to build (Claude can do this once the account exists): Wix sends the owner to a
   Welcly URL → they sign in or paste their site → Welcly returns the shop slug → Wix stores it as
   the script parameter.
4. Prepare: app name, short description, long description, 3–5 screenshots (1280×800 or what
   the form asks), an icon, privacy policy URL (/privacy), terms URL, support email, pricing.
5. Submit for review.

## Squarespace
Squarespace's Extensions marketplace is invite/partner based, so a listing may take longer.
Meanwhile:
1. Apply as a Squarespace Extensions partner (squarespace.com/extensions) with Welcly's site.
2. Keep the code-injection guide (Settings → Advanced → Code Injection → Footer) prominent on
   the /embed page and a public help page.
3. Consider the Squarespace Circle / designer community: designers install tools for clients.

## Listing copy (use for both)
- **Name:** Welcly
- **Tagline (≤ 80 chars):** A shop assistant that answers only from your own website.
- **Short description:** Paste your website and get a chat assistant that answers shoppers'
  questions about products, delivery and returns, using only your own pages. If your pages don't
  say it, it says so and takes their email for you.
- **Key points:**
  - Answers only from your pages, with the source shown under every answer
  - Never makes things up: public accuracy checks, "Checked" badge in the chat
  - Back-in-stock and abandoned-cart emails, gift finder, discount for shoppers about to leave
  - Slack/Discord alerts, saved replies, works in many languages
  - Free plan, no card
- **Category:** Customer support / Chat / Sales
- **Screenshots to take:** chat answering a delivery question with its source; gift finder chips;
  Studio dashboard with ratings; "Found by AI" score page; install step.

## After approval
- Add a "Wix" / "Squarespace" badge to the homepage and /embed page.
- Track installs from each store separately (utm or a `from=wix` parameter).
