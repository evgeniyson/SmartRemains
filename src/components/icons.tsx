// Контурные иконки набора Pulse UI (24×24, линия 1.75). Сгенерировано из icons/*.svg.

const PATHS = {
  "home": ["M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1Z"],
  "box": ["M3.5 7 12 3l8.5 4v10L12 21l-8.5-4Z M3.5 7l8.5 4 8.5-4 M12 11v10 M8 5l8.5 4"],
  "truck": ["M2 5h12v12H2z M14 9h4l4 4v4h-8 M7 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4 M18 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4"],
  "chart": ["M4 20h16 M6 16v-4 M12 16V4 M18 16V8"],
  "history": ["M3 11a9 9 0 1 1 2.8 7.4 M3 5v6h6 M12 7v5l3 2"],
  "search": ["M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 5 5"],
  "filter": ["M3 6h18 M6 12h12 M9 18h6"],
  "plus": ["M12 5v14 M5 12h14"],
  "minus": ["M5 12h14"],
  "close": ["m6 6 12 12 M18 6 6 18"],
  "check": ["m5 12 4 4L19 6"],
  "arrow-up-right": ["M6 18 18 6 M8 6h10v10"],
  "arrow-left": ["M20 12H4 M10 6l-6 6 6 6"],
  "chevron-right": ["m9 6 6 6-6 6"],
  "chevron-down": ["m6 9 6 6 6-6"],
  "bell": ["M6 9a6 6 0 1 1 12 0c0 3 1 4 3 6v2H3v-2c2-2 3-3 3-6ZM9 20a3 3 0 0 0 6 0"],
  "warning": ["M12 8v5 M12 17v.1 M10.3 4a2 2 0 0 1 3.4 0l8 13.5A2 2 0 0 1 20 20H4a2 2 0 0 1-1.7-2.5Z"],
  "info": ["M12 11v6 M12 7v.1 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"],
  "user": ["M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2 M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z"],
  "calendar": ["M4 6h16v15H4z M4 10h16 M8 3v5 M16 3v5 M8 14h2 M14 14h2 M8 17h2"],
  "edit": ["m4 15 11-11 5 5L9 20H4Z M13 6l5 5"],
  "download": ["M12 3v12 M7 10l5 5 5-5 M4 16v4h16v-4"],
  "upload": ["M12 16V4 M7 9l5-5 5 5 M4 16v4h16v-4"],
  "menu": ["M4 6h16 M4 12h16 M4 18h16"],
  "more": ["M5 12h.1 M12 12h.1 M19 12h.1"],
  "grid": ["M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z"],
  "list": ["M8 6h12 M8 12h12 M8 18h12 M4 6h.1 M4 12h.1 M4 18h.1"],
  "scan": ["M8 4H4v4 M16 4h4v4 M20 16v4h-4 M4 16v4h4 M4 12h16"],
  "copy": ["M8 8h12v12H8z M16 8V4H4v12h4"],
  "refresh": ["M20 10a8 8 0 0 0-13.6-4.1L4 8 M4 3v5h5 M4 14a8 8 0 0 0 13.6 4.1L20 16 M15 16h5v5"],
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({
  name,
  size = 20,
  className = "",
  strokeWidth = 1.75,
}: {
  name: IconName;
  size?: number;
  className?: string;
  strokeWidth?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
      aria-hidden
    >
      {PATHS[name].map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}

