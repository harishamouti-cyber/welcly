/**
 * Where to paste the one line on each website builder. Menu names move now and then, so each
 * guide names the setting by what it's called in the builder's own help, plus a fallback.
 */
export type InstallGuide = {
  id: string;
  name: string;
  /** Plan or access the builder asks for before it allows custom code. */
  needs?: string;
  steps: string[];
  tip?: string;
};

export const INSTALL_GUIDES: InstallGuide[] = [
  {
    id: "shopify",
    name: "Shopify",
    steps: [
      "In Shopify admin, go to Online Store, then Themes.",
      "Next to your current theme, open the ••• menu and choose Edit code.",
      "Under Layout, open theme.liquid.",
      "Find </body> near the end of the file and paste the line just above it.",
      "Click Save. Open your store in a new tab and the chat bubble is there.",
    ],
    tip: "When you change or update your theme later, paste the line into the new theme too.",
  },
  {
    id: "woocommerce",
    name: "WooCommerce and WordPress",
    steps: [
      "In WordPress, go to Plugins, then Add New, and search for “WPCode”.",
      "Install and activate WPCode (Insert Headers and Footers).",
      "Go to Code Snippets, then Header & Footer.",
      "Paste the line into the Footer box and click Save Changes.",
    ],
    tip: "A plugin is safer than editing footer.php: theme updates don't remove it.",
  },
  {
    id: "wix",
    name: "Wix",
    needs: "A connected domain (Wix only allows custom code on sites that have one).",
    steps: [
      "In your site's dashboard, go to Settings, then Custom Code (under Development & integrations, or Advanced Settings in some editors).",
      "Click + Add Custom Code and paste the line.",
      "Give it a name, choose All pages and Load code once.",
      "Under Place Code in, choose Body - end, then click Apply.",
    ],
  },
  {
    id: "squarespace",
    name: "Squarespace",
    needs: "The Core, Plus or Advanced plan (code injection isn't on Basic).",
    steps: [
      "Open Code Injection. It's in Settings under Advanced, or Website Tools on newer dashboards; searching “code injection” in the dashboard finds it too.",
      "Paste the line into the Footer box.",
      "Click Save.",
    ],
  },
  {
    id: "webflow",
    name: "Webflow",
    needs: "A paid site plan (Webflow's rule for custom code).",
    steps: [
      "Open your site's Site settings, then Custom code.",
      "Paste the line into Footer code.",
      "Click Save, then Publish the site.",
    ],
  },
  {
    id: "bigcommerce",
    name: "BigCommerce",
    steps: [
      "Go to Storefront, then Script Manager, and click Create a Script.",
      "Location: Footer. Select pages: All pages. Script category: Essential.",
      "Script type: Script. Paste the line and click Save.",
    ],
  },
  {
    id: "other",
    name: "Any other website",
    steps: [
      "Open the HTML of your site's shared footer or layout file (the part every page uses).",
      "Paste the line just above </body>.",
      "Save and publish. One paste covers every page.",
    ],
    tip: "Not sure where that is? In your Studio, Put it on your site has a button that emails these steps to whoever edits your site.",
  },
];
