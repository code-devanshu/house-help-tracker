import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 20, children, ...rest }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...rest}
    >
      {children}
    </svg>
  );
}

export const IconChevronLeft = (p: IconProps) => <Svg {...p}><path d="M12.5 4.5 7 10l5.5 5.5" /></Svg>;
export const IconChevronRight = (p: IconProps) => <Svg {...p}><path d="M7.5 4.5 13 10l-5.5 5.5" /></Svg>;
export const IconChevronDown = (p: IconProps) => <Svg {...p}><path d="M4.5 7.5 10 13l5.5-5.5" /></Svg>;
export const IconMinus = (p: IconProps) => <Svg {...p}><path d="M4 10h12" /></Svg>;
export const IconPlus = (p: IconProps) => <Svg {...p}><path d="M10 4v12M4 10h12" /></Svg>;
export const IconCheck = (p: IconProps) => <Svg {...p}><path d="m4.5 10.5 3.5 3.5 7.5-8" /></Svg>;
export const IconClose = (p: IconProps) => <Svg {...p}><path d="m5 5 10 10M15 5 5 15" /></Svg>;

export const IconShare = (p: IconProps) => (
  <Svg {...p}>
    <path d="M10 12.5V3.5M6.5 7 10 3.5 13.5 7" />
    <path d="M5 10.5v4.25c0 .97.78 1.75 1.75 1.75h6.5c.97 0 1.75-.78 1.75-1.75V10.5" />
  </Svg>
);

export const IconSliders = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 6h7M15 6h1M4 14h1M9 14h7" />
    <circle cx="13" cy="6" r="2" />
    <circle cx="7" cy="14" r="2" />
  </Svg>
);

export const IconLock = (p: IconProps) => (
  <Svg {...p}>
    <rect x="4.5" y="9" width="11" height="8" rx="2" />
    <path d="M7 9V6.75a3 3 0 0 1 6 0V9" />
  </Svg>
);

export const IconUnlock = (p: IconProps) => (
  <Svg {...p}>
    <rect x="4.5" y="9" width="11" height="8" rx="2" />
    <path d="M7 9V6.75a3 3 0 0 1 5.8-1.1" />
  </Svg>
);

export const IconLink = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8.5 11.5a3 3 0 0 0 4.24 0l2.5-2.5a3 3 0 0 0-4.24-4.24l-.75.75" />
    <path d="M11.5 8.5a3 3 0 0 0-4.24 0l-2.5 2.5a3 3 0 0 0 4.24 4.24l.75-.75" />
  </Svg>
);

export const IconArchive = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="4" width="14" height="3.5" rx="1" />
    <path d="M4.5 7.5v7.25c0 .97.78 1.75 1.75 1.75h7.5c.97 0 1.75-.78 1.75-1.75V7.5M8 11h4" />
  </Svg>
);

export const IconUsers = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="7.5" cy="7" r="2.75" />
    <path d="M2.75 16c.5-2.6 2.4-4.25 4.75-4.25S11.75 13.4 12.25 16" />
    <path d="M12.5 4.6a2.75 2.75 0 0 1 0 4.8M14.25 11.9c1.5.5 2.6 1.9 3 4.1" />
  </Svg>
);

export const IconChart = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3.5 16.5h13" />
    <path d="M6 13.5v-4M10 13.5V5.5M14 13.5v-6" />
  </Svg>
);

export const IconHome = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3.5 9 10 3.75 16.5 9" />
    <path d="M5 8v7.25c0 .69.56 1.25 1.25 1.25h7.5c.69 0 1.25-.56 1.25-1.25V8" />
    <path d="M8.25 16.5v-4h3.5v4" />
  </Svg>
);

export const IconSun = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="10" cy="10" r="3.25" />
    <path d="M10 2.5v1.5M10 16v1.5M2.5 10H4M16 10h1.5M4.7 4.7l1.06 1.06M14.24 14.24l1.06 1.06M4.7 15.3l1.06-1.06M14.24 5.76l1.06-1.06" />
  </Svg>
);

export const IconMoon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M16 11.75A6.5 6.5 0 0 1 8.25 4a6.5 6.5 0 1 0 7.75 7.75Z" />
  </Svg>
);

export const IconInfo = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="10" cy="10" r="7.25" />
    <path d="M10 9v4.5M10 6.5v.25" />
  </Svg>
);

export const IconAlert = (p: IconProps) => (
  <Svg {...p}>
    <path d="M10 3 2.75 16h14.5L10 3Z" />
    <path d="M10 8.25v3.5M10 13.75V14" />
  </Svg>
);

export const IconTrash = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 6h12M8 6V4.5h4V6M5.5 6l.75 10h7.5l.75-10" />
  </Svg>
);

export const IconRestore = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 10a6 6 0 1 0 1.76-4.24L4 7.5" />
    <path d="M4 3.75V7.5h3.75" />
  </Svg>
);

/** Brand mark: a receipt with a tick — the app in one glyph. */
export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden>
      <rect width="28" height="28" rx="8" fill="currentColor" opacity="0.14" />
      <path
        d="M8.5 6.5h11v14.25l-1.83-1.1-1.84 1.1-1.83-1.1-1.83 1.1-1.84-1.1-1.83 1.1V6.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="m11 12.75 2.25 2.25L17.25 11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** A door with an arrow leaving it: ending someone's employment. */
export const IconLeave = (p: IconProps) => (
  <Svg {...p}>
    <path d="M11 3.5H5.75c-.97 0-1.75.78-1.75 1.75v9.5c0 .97.78 1.75 1.75 1.75H11" />
    <path d="M8.5 10H17M14 7l3 3-3 3" />
  </Svg>
);
