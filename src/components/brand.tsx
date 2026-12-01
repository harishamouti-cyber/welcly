import Image from "next/image";
import Link from "next/link";

export function Brand({ large = false }: { large?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="Welcly home"
      className={large ? "brand brand-large ed-wordmark" : "brand ed-wordmark"}
    >
      <LogoMark className="ed-mark" size={large ? 56 : 28} />
      Welcly
    </Link>
  );
}
export function Mark({ inverse = false }: { inverse?: boolean }) {
  return (
    <Image
      src={`/brand/welcly-mark${inverse ? "-inverse" : ""}.svg`}
      width={40}
      height={40}
      alt=""
    />
  );
}
export function Arrow({ diagonal = false }: { diagonal?: boolean }) {
  return (
    <svg
      className="arrow"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d={diagonal ? "M6 18 18 6M6 6h12v12" : "M4 12h15m-6-6 6 6-6 6"}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The Welcly mark: the hub's enamel tile with its brass speech ring. Inline so it is crisp at any size. */
/** One comma of the closing quote mark (the same outline as the 3D marks), unit scale. */
export const QUOTE_COMMA =
  "M-0.5 0A0.5 0.5 0 1 1 0.474 0.157C0.56 0.62 0.22 1.08 -0.38 1.3C-0.02 1 0.1 0.7 -0.05 0.497A0.5 0.5 0 0 1 -0.5 0Z";

export function LogoMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="4" y="4" width="56" height="56" rx="17" fill="#2438A8" />
      <g fill="#D9A83B">
        <path transform="translate(22.5 26) scale(15)" d={QUOTE_COMMA} />
        <path transform="translate(40.5 26) scale(15)" d={QUOTE_COMMA} />
      </g>
    </svg>
  );
}
