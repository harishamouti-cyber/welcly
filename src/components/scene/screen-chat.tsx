"use client";

import { ChatPanel } from "@/components/chat-panel";
import { demoShop } from "@/lib/demo";
import { publicShop } from "@/lib/types";

/** What the laptop shows at the end of the story: the sample shop's site with its real chatbot. */
export function ScreenChat() {
  return (
    <div className="screen-chat">
      <div className="screen-site" aria-hidden="true">
        <p className="screen-brand">Northbank Coffee</p>
        <div className="screen-hero" />
        <p className="screen-h">Small-batch coffee. Roasted to order.</p>
        <p className="screen-p">Café open Tuesday to Sunday, 8 to 4. Beans shipped to the UK and Canada.</p>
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
