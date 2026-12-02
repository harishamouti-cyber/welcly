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
 * The Welcly mark, "Chat W": a bold W drawn in one stroke, with a blue dot under its middle
 * like the tail of a speech bubble. White on near-black. Paths in a 64 box, shared with the
 * favicon motion.
 */
export const LOGO = {
  w: "M14 19L22 45L32 27L42 45L50 19",
  dot: [32, 50, 4.5],
  ink: "#1d1d1f",
  blue: "#2d5bff",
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
      <rect x="2" y="2" width="60" height="60" rx="15" fill={LOGO.ink} />
      <rect
        x="2.5"
        y="2.5"
        width="59"
        height="59"
        rx="14.5"
        fill="none"
        stroke="#fff"
        strokeOpacity={0.12}
      />
      <path
        d={LOGO.w}
        fill="none"
        stroke="#fff"
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx={LOGO.dot[0]}
        cy={LOGO.dot[1]}
        r={LOGO.dot[2]}
        fill={LOGO.blue}
      />
    </svg>
  );
}
