import type { SVGProps } from "react";

export function LogoMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 40 40" fill="none" aria-hidden="true" {...props}>
      <defs>
        <linearGradient id="kestrel-mark" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#7C5CFF" />
                  <stop offset="1" stopColor="#A78BFA" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="12" fill="url(#kestrel-mark)" />
      <path
        d="M11.5 27.5V12.5h4.1l6.2 8.9 6.2-8.9h4.1v15h-3.9V19.9l-5.4 7.7-5.4-7.7v7.6z"
        fill="#fff"
      />
      <circle cx="29.5" cy="11.5" r="2.2" fill="#22C55E" />
    </svg>
  );
}

export function Logo({ className = "", wordmark = true }: { className?: string; wordmark?: boolean }) {
  return (
    <span className={className}>
      <svg viewBox="0 0 168 40" fill="none" className="h-8 w-auto" role="img" aria-label="Kestrel Markets">
        <LogoMark x="0" y="0" width="40" height="40" />
        {wordmark && (
          <text x="50" y="24" fill="#E8EDF5" className="text-[17px] font-semibold tracking-[0.18em]">
            KESTREL
          </text>
        )}
        {wordmark && (
          <text x="51" y="33" fill="#8B97AB" className="text-[8.5px] font-medium tracking-[0.32em]">
            M A R K E T S
          </text>
        )}
      </svg>
    </span>
  );
}