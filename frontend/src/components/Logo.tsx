/**
 * VendorLens wordmark — rebuilt as scalable SVG from the supplied logo artwork:
 * orange-gradient lettering, magnifier replacing the "o" in Vendor, twin
 * swooshes and corner brackets. Decorative; the brand button carries the label.
 */
export default function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 700 220" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="vlgrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff8a3d" />
          <stop offset="0.45" stopColor="#f2631f" />
          <stop offset="1" stopColor="#d63f06" />
        </linearGradient>
      </defs>
      <path
        fill="url(#vlgrad)"
        d="M335 80 C430 8 562 4 614 58 C634 79 641 105 632 130 C628 142 620 151 611 153 C624 120 613 87 573 64 C502 24 406 44 335 80 Z"
      />
      <path
        fill="url(#vlgrad)"
        d="M152 148 C238 206 364 206 450 160 C460 154 467 148 470 141 C434 181 302 207 216 189 C176 181 149 168 152 148 Z"
      />
      <path d="M30 148 L30 180 Q30 192 42 192 L80 192" fill="none" stroke="url(#vlgrad)" strokeWidth="13" strokeLinecap="round" />
      <path d="M632 36 L664 36 Q676 36 676 48 L676 80" fill="none" stroke="url(#vlgrad)" strokeWidth="13" strokeLinecap="round" />
      <text
        x="76"
        y="144"
        fontSize="96"
        fontWeight="900"
        letterSpacing="-2"
        textLength="532"
        lengthAdjust="spacingAndGlyphs"
        fontFamily="'Arial Black','Archivo Black','Segoe UI',sans-serif"
        fill="url(#vlgrad)"
      >
        Vend<tspan fill="transparent">o</tspan>rLens
      </text>
      <line x1="346" y1="124" x2="378" y2="156" stroke="url(#vlgrad)" strokeWidth="17" strokeLinecap="round" />
      <circle cx="322" cy="102" r="35" fill="none" stroke="url(#vlgrad)" strokeWidth="13" />
      <ellipse cx="312" cy="95" rx="10" ry="7" fill="#14161a" transform="rotate(-24 312 95)" />
    </svg>
  );
}
