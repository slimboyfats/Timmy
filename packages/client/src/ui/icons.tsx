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
export const RotateDeviceIcon = () => (
  <svg width="140" height="140" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
    <rect x="7" y="2.5" width="10" height="16" rx="2" />
    <rect x="3.5" y="13" width="16" height="9" rx="2" fill="currentColor" opacity="0.25" />
    <path d="M19.5 6.5a5 5 0 0 1 1.5 4" />
    <path d="M21.5 8.5 21 10.5l-2-.8" />
  </svg>
);
