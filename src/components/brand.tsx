import Image from "next/image";
import Link from "next/link";

export function Brand({ large = false }: { large?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="Welcly home"
      className={large ? "brand brand-large" : "brand"}
    >
      <Image
        src="/brand/welcly-wordmark.svg"
        width={731}
        height={242}
        alt="Welcly"
        priority={!large}
      />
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
