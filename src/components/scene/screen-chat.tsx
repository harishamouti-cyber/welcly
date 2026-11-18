"use client";

import { ChatPanel } from "@/components/chat-panel";
import { demoShop } from "@/lib/demo";
import { publicShop } from "@/lib/types";

/** What the laptop shows at the end of the story: the sample shop's site with its real chatbot. */
export function ScreenChat() {
  return (
    <div className="screen-chat">
      <div className="screen-site" aria-hidden="true">
        <p className="screen-brand">The Stillroom</p>
        <div className="screen-hero" />
        <p className="screen-h">Good things. For everyday.</p>
        <p className="screen-p">Open Tuesday to Saturday, 10 to 6. We ship to the UK and Canada.</p>
      </div>
      <div className="screen-panel">
        <ChatPanel
          shop={publicShop(demoShop)}
          example
          prompts={["Do you ship to Canada?", "Are your mugs dishwasher safe?", "When are you open?"]}
        />
      </div>
    </div>
  );
}
