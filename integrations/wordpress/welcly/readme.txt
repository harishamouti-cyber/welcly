=== Welcly Chatbot ===
Contributors: welcly
Tags: chatbot, chat, customer support, faq, small business
Requires at least: 6.0
Tested up to: 6.8
Requires PHP: 7.4
Stable tag: 1.0.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

A chatbot that answers visitors from your own website's pages, and says it doesn't know when your site doesn't say.

== Description ==

Welcly reads the public pages of your website and builds a chatbot from them. Visitors ask questions in their own words; the chatbot answers only from your pages, links the page each answer came from, and asks for an email when your site doesn't have the answer.

This plugin adds your Welcly chatbot to every page of your WordPress site. You need a free Welcly chatbot first: paste your website at https://welcly.vercel.app.

== Third-party service ==

This plugin loads a script from Welcly (https://welcly.vercel.app/embed.js) on the public pages of your site, and the chat window is served by Welcly. Questions visitors type are sent to Welcly to be answered. Nothing is loaded in the WordPress admin, and nothing is sent until a visitor opens the chat.

* Service: https://welcly.vercel.app
* Terms: https://welcly.vercel.app/terms
* Privacy: https://welcly.vercel.app/privacy

== Installation ==

1. Install and activate the plugin.
2. Go to Settings > Welcly Chatbot.
3. Paste your chatbot ID or public link from your Welcly Studio ("Put it on your site").
4. Save. The chat button appears in the corner of every page.

== Frequently Asked Questions ==

= Where do I find my chatbot ID? =
In your Welcly Studio, under "Put it on your site". The public link (ending in /a/your-id) works too.

= How do I remove the chatbot? =
Clear the chatbot ID and save, or deactivate the plugin.

== Changelog ==

= 1.0.0 =
* First release.
