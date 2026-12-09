import React from 'react';

const P = {
  logo: (
    <>
      <path d="M12 2 22 7v10l-10 5L2 17V7z" />
      <path d="M13.5 6.5 9 13h3l-1 4.5 5-7h-3z" />
    </>
  ),
  feed: (
    <>
      <path d="M3 5h18M3 12h12M3 19h15" />
      <path d="M18 10v4h4v-4zM20 17v4h2v-4z" />
    </>
  ),
  box: (
    <>
      <path d="M12 2.5 21 7v10l-9 4.5L3 17V7z" />
      <path d="M3 7l9 4.5L21 7M12 11.5v10" />
    </>
  ),
  bolt: <path d="M13.5 2 5 13.5h6L9.5 22 19 10h-6.5z" />,
  nodes: (
    <>
      <circle cx="5" cy="6" r="2.5" /><circle cx="19" cy="6" r="2.5" /><circle cx="12" cy="18" r="2.5" />
      <path d="M7.1 7.4 10.2 16M16.9 7.4 13.8 16M7.5 6h9" />
    </>
  ),
  search: (
    <>
      <path d="M10.5 3a7.5 7.5 0 1 0 4.3 13.6" />
      <path d="M16 16l5 5M3 10.5h4" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 4v6h-6M4 20v-6h6" />
      <path d="M19.2 10A7.5 7.5 0 0 0 6.3 7.1L4 10M4.8 14a7.5 7.5 0 0 0 12.9 2.9L20 14" />
    </>
  ),
  download: (
    <>
      <path d="M12 3v11M8 10l4 4 4-4" />
      <path d="M4 18v3h16v-3M4 15h3M17 15h3" />
    </>
  ),
  settings: (
    <>
      <path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1" />
    </>
  ),
  launch: (
    <>
      <path d="M4 3h5M3 4v5M20 21h-5M21 20v-5" />
      <path d="M8 6.5 19 12 8 17.5z" />
    </>
  ),
  close: <path d="M5 5l14 14M19 5 5 19" />,
  check: <path d="M4 12.5 9.5 18 20 6" />,
  copy: (
    <>
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
    </>
  ),
  warn: (
    <>
      <path d="M12 3 22 20H2z" />
      <path d="M12 9v5M12 17v1" />
    </>
  ),
  folder: <path d="M3 6h7l2 3h9v12H3z" />,
  link: (
    <>
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1.7 1.7" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1.7-1.7" />
    </>
  ),
  chevron: <path d="M8 5l7 7-7 7" />,
  off: (
    <>
      <path d="M4 4 20 20" />
      <circle cx="12" cy="12" r="8.5" />
    </>
  ),
  trash: (
    <>
      <path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14" />
      <path d="M10 11v6M14 11v6" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 6v6l4 3" />
    </>
  ),
  star: <path d="m12 3 2.7 6 6.3.7-4.7 4.3 1.3 6.3L12 17l-5.6 3.3 1.3-6.3L3 9.7 9.3 9z" />,
  terminal: (
    <>
      <path d="M3 4h18v16H3z" />
      <path d="m7 9 3 3-3 3M13 15h4" />
    </>
  ),
  pulse: <path d="M2 12h4l3-7 4 14 3-7h6" />,
  grid: (
    <>
      <path d="M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6M12 7v1" />
    </>
  ),
  plus: <path d="M12 4v16M4 12h16" />,
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
    </>
  ),
  spark: <path d="M12 2v6M12 16v6M2 12h6M16 12h6M5 5l4 4M15 15l4 4M19 5l-4 4M9 15l-4 4" />,
  heart: <path d="M12 20.5S3.5 15 2.1 9.6C1.2 6 4 3 7.2 3c2 0 3.8 1.1 4.8 2.7C13 4.1 14.8 3 16.8 3 20 3 22.8 6 21.9 9.6 20.5 15 12 20.5 12 20.5z" />,
};

export default function Icon({ name, size = 20, className = '', style }) {
  return (
    <svg
      className={'icon ' + className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      style={style}
    >
      {P[name] || P.info}
    </svg>
  );
}
