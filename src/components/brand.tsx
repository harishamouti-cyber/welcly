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

/** The Welcly desk bell: tap it and someone answers. Unit paths in a 64 box, shared with the favicon motion. */
export const BELL = {
  button: "M27.6 17h8.8a1.6 1.6 0 0 1 0 3.2h-8.8a1.6 1.6 0 0 1 0-3.2Z",
  pin: "M30.9 19h2.2v9h-2.2Z",
  dome: "M14 42C14 33 22 27 32 27S50 33 50 42Z",
  base: "M13.3 44h37.4a2.3 2.3 0 0 1 0 4.6H13.3a2.3 2.3 0 0 1 0-4.6Z",
} as const;

export function LogoMark({
  size = 28,
  className,
}: {
  size?: number;
  className?: string;
}) {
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
        <path d={BELL.button} />
        <path d={BELL.pin} />
        <path d={BELL.dome} />
        <path d={BELL.base} />
      </g>
    </svg>
  );
}
