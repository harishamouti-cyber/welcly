import { LogoMark } from "@/components/brand";

/**
 * A phone with the Welcly chatbot open on a shop's site. Pure markup, drawn in CSS.
 * Each message carries `data-step` so the scroll story can play the conversation in order.
 */
export function PhoneChat() {
  return (
    <div
      className="ap-phone"
      role="img"
      aria-label="A phone showing a shop's Welcly chatbot. A visitor asks whether the shop ships to Canada; it answers £12 and 7 to 10 working days and links the shipping page. Asked about gift cards, it says it doesn't know and asks for an email."
    >
      <div className="ap-phone-screen" aria-hidden="true">
        <span className="ap-island" />
        <div className="ap-chat-head">
          <LogoMark size={28} />
          <div>
            <p className="ap-chat-name">Northbank Coffee</p>
            <p className="ap-chat-meta">Answers from northbank.coffee</p>
          </div>
          <span className="ap-chat-time">11:04 pm</span>
        </div>
        <div className="ap-chat-log">
          <p className="ap-b is-me" data-step="1">
            Do you ship to Canada?
          </p>
          <div className="ap-slot">
            <p className="ap-typing" data-step="2">
              <i />
              <i />
              <i />
            </p>
            <div className="ap-b is-bot" data-step="3">
              <p>Yes. Canada is £12 and takes 7 to 10 working days.</p>
              <p className="ap-b-src" data-step="4">
                Shipping and returns
              </p>
            </div>
          </div>
          <p className="ap-b is-me" data-step="5">
            Do you sell gift cards?
          </p>
          <div className="ap-b is-bot" data-step="6">
            <p>
              I don’t know. It isn’t on Northbank’s pages, so I won’t guess. Leave your email and
              they’ll reply.
            </p>
          </div>
          <p className="ap-email" data-step="7">
            <span>you@email.com</span>
            <span className="ap-email-btn">Send</span>
          </p>
        </div>
        <p className="ap-input">Ask a question</p>
      </div>
    </div>
  );
}
