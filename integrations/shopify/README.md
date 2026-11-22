# Welcly for Shopify

A theme app extension that adds the Welcly chat button to a Shopify store with no code. The merchant turns it on in **Online Store > Themes > Customize > App embeds**, pastes their chatbot ID, and saves.

It asks for no Admin API scopes and has no backend of its own: it only renders the same `embed.js` line the install page gives, inside the theme.

## Publish it (needs your Shopify Partner account)
1. In the Partner dashboard, create an app and copy its client ID into `shopify.app.toml`.
2. Install the Shopify CLI, then from this folder run `shopify app deploy`.
3. Test on a development store: install the app, turn on the "Welcly chatbot" app embed, paste a chatbot ID.
4. To list it in the Shopify App Store, submit it for review from the Partner dashboard.

## Domains
The widget only loads on domains the chatbot allows. A store's own domain is allowed when it is the website the chatbot was built from. If the store also uses its `*.myshopify.com` address or a second domain, add it in the Studio under Settings > embed domains.
