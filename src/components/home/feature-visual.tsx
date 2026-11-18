/** Small pieces of real product UI, one per feature card. Sample data from Northbank Coffee. */
export type FeatureId = "grounded" | "lead" | "booking" | "product" | "missed" | "report" | "resync";

export function FeatureVisual({ id }: { id: FeatureId }) {
  switch (id) {
    case "grounded":
      return (
        <div className="fv fv-chat">
          <p className="fv-msg is-me">Do you ship to Canada?</p>
          <p className="fv-msg">
            Yes. We ship across the United Kingdom and to Canada, 7 to 10 working days.
            <span className="fv-src">Source: /shipping</span>
          </p>
          <p className="fv-msg is-me">Do you price match?</p>
          <p className="fv-msg">I don’t know, the site doesn’t say. Want the team to email you?</p>
        </div>
      );
    case "lead":
      return (
        <div className="fv fv-lead">
          <label className="fv-field">
            <span>Your email</span>
            <strong>sam@example.com</strong>
          </label>
          <div className="fv-toast">
            <i aria-hidden="true" />
            Sent to the owner with the question
          </div>
        </div>
      );
    case "booking":
      return (
        <div className="fv fv-slots">
          <p className="fv-k">Saturday, 22 November</p>
          <div>
            {["9:00", "10:00", "11:30", "13:00", "14:30", "15:30"].map((t, i) => (
              <span key={t} className={i === 1 ? "is-on" : i === 3 ? "is-off" : undefined}>
                {t}
              </span>
            ))}
          </div>
        </div>
      );
    case "product":
      return (
        <div className="fv fv-product">
          <div className="fv-img" aria-hidden="true">
            <i />
          </div>
          <div>
            <strong>House espresso</strong>
            <span>250g, whole bean</span>
            <b>£9.50</b>
          </div>
        </div>
      );
    case "missed":
      return (
        <ul className="fv fv-missed">
          <li>
            <span>Do you sell gift cards?</span>
            <b>4</b>
          </li>
          <li>
            <span>Is there parking nearby?</span>
            <b>3</b>
          </li>
          <li>
            <span>Can I bring my laptop?</span>
            <b>2</b>
          </li>
        </ul>
      );
    case "report":
      return (
        <div className="fv fv-report">
          <div className="fv-bars" aria-hidden="true">
            {[38, 52, 44, 70, 61, 84, 76].map((h, i) => (
              <i key={i} style={{ height: `${h}%` }} />
            ))}
          </div>
          <dl>
            <div>
              <dt>Chats</dt>
              <dd>148</dd>
            </div>
            <div>
              <dt>Leads</dt>
              <dd>12</dd>
            </div>
            <div>
              <dt>Bookings</dt>
              <dd>5</dd>
            </div>
          </dl>
        </div>
      );
    case "resync":
      return (
        <div className="fv fv-resync">
          <div className="fv-bar" aria-hidden="true">
            <i />
          </div>
          <p>
            <strong>14 pages read</strong>
            <span>2 changed since last week: /shipping, /hours</span>
          </p>
        </div>
      );
  }
}
