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

/**
 * The Welcly mark: a speech bubble that is also a page (folded corner, two lines of text).
 * "Answers that come from your own pages." Paths in a 64 box, shared with the favicon motion.
 */
export const LOGO = {
  bubble:
    "M22 13H37L49 25V37Q49 45 41 45H30L20 53V45H22Q15 45 15 38V20Q15 13 22 13Z",
  fold: "M37 13V21Q37 25 41 25H49Z",
  lines: [
    [21, 27, 16],
    [21, 34, 21],
  ],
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
      <defs>
        <linearGradient id="welcly-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2f8bff" />
          <stop offset="1" stopColor="#0060df" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="15" fill="url(#welcly-g)" />
      <path fill="#fff" d={LOGO.bubble} />
      <path fill="#fff" fillOpacity={0.55} d={LOGO.fold} />
      {LOGO.lines.map(([x, y, w]) => (
        <rect
          key={y}
          x={x}
          y={y}
          width={w}
          height="3.4"
          rx="1.7"
          fill="#0a6cf0"
        />
      ))}
    </svg>
  );
}
