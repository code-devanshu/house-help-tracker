const SWATCHES = ["#5b4bc4", "#0b766c", "#b4410c", "#a81f55", "#2459a0", "#6e5f0f", "#7a3fa0"];

function swatchFor(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return SWATCHES[h % SWATCHES.length]!;
}

export function initialsOf(name: string) {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((x) => x[0]!.toUpperCase())
      .join("") || "?"
  );
}

/** Flat payee disc, the way a payment app shows who you're paying. */
export function WorkerAvatar({ name, size = 44, muted = false }: { name: string; size?: number; muted?: boolean }) {
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${muted ? "opacity-45 grayscale" : ""}`}
      style={{ width: size, height: size, backgroundColor: swatchFor(name), fontSize: Math.round(size * 0.36) }}
    >
      {initialsOf(name)}
    </span>
  );
}
