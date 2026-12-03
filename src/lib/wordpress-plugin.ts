import { deflateRawSync } from "node:zlib";

/**
 * A ready-made WordPress plugin for one chatbot: the owner uploads the zip in WordPress
 * (Plugins › Add New › Upload Plugin), activates it, and the chat bubble is on every page.
 * The plugin only prints Welcly's script tag in the page footer; it stores nothing and adds no
 * settings. Every value written into the PHP is checked or escaped.
 */
export function wordpressPluginPhp(input: { baseUrl: string; slug: string; shopName: string }) {
  if (!/^[a-z0-9-]{1,90}$/.test(input.slug)) throw new Error("Invalid chatbot id.");
  const base = new URL(input.baseUrl);
  if (base.protocol !== "https:" && base.hostname !== "localhost") throw new Error("Welcly must be served over https.");
  const src = `${base.origin}/embed.js`;
  // Header comments end at "*/"; PHP strings end at "'". Neither can appear in what we write.
  const name =
    input.shopName
      .replace(/'/g, "’")
      .replace(/[\r\n*\/\\<>]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 80) || "your shop";
  return `<?php
/**
 * Plugin Name: Welcly chatbot
 * Plugin URI: ${base.origin}
 * Description: Adds the Welcly chatbot for ${name} to every page. It answers only from your own pages.
 * Version: 1.0.0
 * Requires at least: 5.0
 * Requires PHP: 7.0
 * Author: Welcly
 * License: GPLv2 or later
 */

if (!defined('ABSPATH')) {
    exit;
}

function welcly_chatbot_print_script() {
    if (is_admin()) {
        return;
    }
    echo '<script src="' . esc_url('${src}') . '" data-chatbot="' . esc_attr('${input.slug}') . '" defer></script>' . "\\n";
}
add_action('wp_footer', 'welcly_chatbot_print_script', 100);
`;
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** A standard zip (deflate) of a few small text files. */
export function zipFiles(files: Array<{ name: string; content: string }>, date = new Date()) {
  const dosTime = ((date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2)) & 0xffff;
  const dosDate = (((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()) & 0xffff;
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const f of files) {
    const name = Buffer.from(f.name, "utf8");
    const data = Buffer.from(f.content, "utf8");
    const packed = deflateRawSync(data);
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // version needed
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt16LE(dosTime, 10);
    local.writeUInt16LE(dosDate, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, name, packed);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4); // made by
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(dosTime, 12);
    central.writeUInt16LE(dosDate, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(packed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, name);
    offset += 30 + name.length + packed.length;
  }
  const centralSize = centrals.reduce((n, b) => n + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, ...centrals, end]);
}

export function wordpressPluginZip(input: { baseUrl: string; slug: string; shopName: string }) {
  const php = wordpressPluginPhp(input);
  const readme = `=== Welcly chatbot ===
Requires at least: 5.0
Requires PHP: 7.0
Stable tag: 1.0.0
License: GPLv2 or later

Adds your Welcly chatbot to every page of this site.

== Installation ==
1. In WordPress, open Plugins > Add New > Upload Plugin.
2. Choose this zip file and click Install Now, then Activate.
3. Open your site: the chat bubble is in the corner. Turn it off any time by deactivating the plugin.
`;
  return zipFiles([
    { name: "welcly-chatbot/welcly-chatbot.php", content: php },
    { name: "welcly-chatbot/readme.txt", content: readme },
  ]);
}
