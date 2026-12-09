/** Iconos de trazo (24 × 24), dibujados para esta aplicación. */
import type { SVGProps } from 'react';

const P: Record<string, string> = {
  select: 'M5 3l13 8.5-6 1.4 3.6 6.4-2.4 1.4-3.6-6.4L5 18.5z',
  pan: 'M8 13V5.5a1.5 1.5 0 013 0V11m0-1V4.5a1.5 1.5 0 013 0V11m0-5.5a1.5 1.5 0 013 0V12m0-4.5a1.5 1.5 0 013 0V15a6 6 0 01-6 6h-1.5a6 6 0 01-4.9-2.5L4.2 14a1.6 1.6 0 012.5-2l1.3 1.6',
  joint: 'M12 7a5 5 0 110 10 5 5 0 010-10zM12 3v3M12 18v3M3 12h3M18 12h3',
  point: 'M12 9a3 3 0 110 6 3 3 0 010-6z',
  segment: 'M5 19L19 5M5 16.5a2.5 2.5 0 110 5 2.5 2.5 0 010-5zM19 2.5a2.5 2.5 0 110 5 2.5 2.5 0 010-5z',
  force: 'M4 20L19 5M19 5h-7M19 5v7',
  angle: 'M4 20h16M4 20L15 5M10 20a6 6 0 00-2.6-4.9',
  distance: 'M4 12h16M4 8v8M20 8v8M7 12l2-2M7 12l2 2M17 12l-2-2M17 12l-2 2',
  ref: 'M3 15h18M6 15l-2 4M10 15l-2 4M14 15l-2 4M18 15l-2 4',
  calibrate: 'M3 17L17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3',
  redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3',
  library: 'M4 4h6v16H4zM14 4h6v7h-6zM14 15h6v5h-6z',
  compare: 'M4 19V9M10 19V5M14 19v-6M20 19V8M2 19h20',
  cube: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5',
  person: 'M12 3a2.5 2.5 0 110 5 2.5 2.5 0 010-5zM12 8v7M8 21l4-6 4 6M6 11l6-1.5 6 1.5',
  units: 'M4 7h16M4 7v4M8 7v2M12 7v4M16 7v2M20 7v4M6 17h12M9 14l-3 3 3 3M15 14l3 3-3 3',
  help: 'M12 21a9 9 0 110-18 9 9 0 010 18zM9.5 9a2.5 2.5 0 114 2c-1 .7-1.5 1.2-1.5 2.5M12 17h.01',
  save: 'M12 3v12M7 10l5 5 5-5M4 21h16',
  open: 'M12 15V3M7 8l5-5 5 5M4 21h16',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9.5a1 1 0 110-2 1 1 0 010 2z',
  table: 'M4 5h16v14H4zM4 10h16M4 15h16M10 5v14',
  reset: 'M4 12a8 8 0 108-8H8M8 4L5 7l3 3',
  fit: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  play: 'M7 4.5v15l12-7.5z',
  pause: 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  copy: 'M8 8h12v12H8zM16 8V4H4v12h4',
  close: 'M6 6l12 12M18 6L6 18',
  camera: 'M3 8h4l2-3h6l2 3h4v11H3zM12 17a4 4 0 110-8 4 4 0 010 8z',
  sidebar: 'M3 4h18v16H3zM15 4v16',
  grid: 'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18',
  magnet: 'M6 4v8a6 6 0 0012 0V4h-4v8a2 2 0 01-4 0V4zM6 8h4M14 8h4',
  loop: 'M17 2l3 3-3 3M4 11V9a4 4 0 014-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 01-4 4H4',
  file: 'M6 3h8l4 4v14H6zM14 3v4h4',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  chevron: 'M9 6l6 6-6 6',
  layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
  media: 'M3 6h18v12H3zM10 9.5v5l4.5-2.5z',
  target: 'M12 3v4M12 17v4M3 12h4M17 12h4M12 9a3 3 0 110 6 3 3 0 010-6z',
};

export type IconName = keyof typeof P;

export function Icon({ name, ...rest }: { name: IconName } & SVGProps<SVGSVGElement>) {
  const filled = name === 'play' || name === 'pause' || name === 'more';
  return (
    <svg
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={name === 'more' ? 3.2 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      <path d={P[name]} />
    </svg>
  );
}
