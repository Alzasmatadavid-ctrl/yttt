import { Link } from 'react-router';

/** Marca de Jarvis: una «J» de trazo redondeado sobre el color de acento. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect width="64" height="64" rx="16" fill="var(--accent)" />
      <path d="M30 15h14M40 15v20a11 11 0 0 1-22 0" fill="none" stroke="var(--accent-ink)" strokeWidth="7.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ to = '/', size = 28 }: { to?: string; size?: number }) {
  return (
    <Link to={to} className="logo" aria-label="Jarvis — inicio">
      <LogoMark size={size} />
      <span className="logo-word">Jarvis</span>
    </Link>
  );
}
