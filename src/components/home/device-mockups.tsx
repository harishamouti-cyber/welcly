import Image from "next/image";

export function DeviceMockups() {
  return (
    <section className="device-mockups wrap" aria-labelledby="devices-heading" data-reveal>
      <div>
        <p className="small muted">On the site they already visit</p>
        <h2 id="devices-heading">
          Mae on phone
          <br />
          and laptop.
        </h2>
        <p>
          Over a real-looking shop page — not a blank chatbot void. Product cards,
          grounded answers, handoff when needed.
        </p>
      </div>
      <div className="device-stage">
        <div className="device-laptop">
          <Image
            src="/photos/shopfront.jpg"
            alt="Shop page behind Mae on a laptop frame"
            width={1200}
            height={800}
            sizes="(max-width:700px) 100vw, 55vw"
          />
          <div className="device-widget device-widget-laptop">
            <p className="small">Mae</p>
            <p>“We ship across the UK. Free over £60.”</p>
          </div>
        </div>
        <div className="device-phone">
          <Image
            src="/photos/cafe.jpg"
            alt="Cafe page behind Mae on a phone frame"
            width={640}
            height={960}
            sizes="220px"
          />
          <div className="device-widget device-widget-phone">
            <p className="small">Mae</p>
            <p>Booked Tue 4pm</p>
          </div>
        </div>
      </div>
    </section>
  );
}
