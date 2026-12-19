/** Inline SVG icons: chunky, rounded, no text, so they read before words do. */
const common = {
  width: '60%',
  height: '60%',
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 3,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

export const PlayIcon = () => (
  <svg {...common} strokeWidth={2.5}>
    <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />
  </svg>
);
export const StopIcon = () => (
  <svg {...common}>
    <rect x="6.5" y="6.5" width="11" height="11" rx="2.5" fill="currentColor" />
  </svg>
);
export const RotateLeftIcon = () => (
  <svg {...common}>
    <path d="M5 9a8 8 0 1 1 1.5 8" />
    <path d="M4 4v5h5" />
  </svg>
);
export const RotateRightIcon = () => (
  <svg {...common}>
    <path d="M19 9a8 8 0 1 0-1.5 8" />
    <path d="M20 4v5h-5" />
  </svg>
);
export const FlipIcon = () => (
  <svg {...common}>
    <path d="M12 3v18" strokeDasharray="2 3" />
    <path d="M9 7 4 17h5z" fill="currentColor" />
    <path d="M15 7l5 10h-5z" />
  </svg>
);
export const TrashIcon = () => (
  <svg {...common}>
    <path d="M4 7h16" />
    <path d="M9 7V4.5h6V7" />
    <path d="M6.5 7l1 13h9l1-13" />
  </svg>
);
export const UndoIcon = () => (
  <svg {...common}>
    <path d="M9 14 4 9l5-5" />
    <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
  </svg>
);
export const ClearIcon = () => (
  <svg {...common}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);
