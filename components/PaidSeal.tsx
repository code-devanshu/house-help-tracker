/** A flat, drawn "paid" seal — the receipt's stamp. Sits at the top right of a `relative` receipt. */
export function PaidSeal({ date, stamp = false, label = "PAID" }: { date: string; stamp?: boolean; label?: string }) {
  return (
    <span className="absolute right-4 top-5 block -rotate-12 text-worked" aria-hidden>
      <span className={`block rounded-full ${stamp ? "glyph-stamp" : ""}`}>
        <svg width="88" height="88" viewBox="0 0 88 88" className="block">
          <circle cx="44" cy="44" r="41" fill="none" stroke="currentColor" strokeWidth="2.5" />
          <circle cx="44" cy="44" r="35" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="2.5 2.5" />
          <path className="glyph-check" d="m36 25.5 5.5 5.5 10.5-11" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <text x="44" y="53" textAnchor="middle" fill="currentColor" style={{ fontSize: 20, fontWeight: 800, letterSpacing: 2, fontStretch: "112%" }}>
            {label}
          </text>
          <text x="44" y="67" textAnchor="middle" fill="currentColor" style={{ fontSize: 9.5, fontWeight: 600, letterSpacing: 1 }}>
            {date}
          </text>
        </svg>
      </span>
    </span>
  );
}
