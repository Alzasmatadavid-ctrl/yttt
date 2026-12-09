/**
 * Controles básicos reutilizables. Los campos numéricos trabajan en SI y muestran
 * el valor en las unidades elegidas por el usuario (aceptan coma o punto decimal).
 */
import { useEffect, useId, useRef, useState, type ReactNode, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { useStore } from '../state/store';
import type { UnitSystem } from '../core/units';
import {
  angleFrom,
  angleTo,
  fmtInput,
  forceFrom,
  forceTo,
  lengthFrom,
  lengthTo,
  massFrom,
  massTo,
  parseNum,
  torqueFrom,
  torqueTo,
} from '../core/units';

export type QtyKind = 'length' | 'force' | 'torque' | 'mass' | 'angle' | 'plain' | 'percent' | 'seconds';

interface Conv {
  to: (si: number) => number;
  from: (v: number) => number;
  unit: string;
  digits: number;
  step: number;
}

export function qtyConv(kind: QtyKind, u: UnitSystem): Conv {
  switch (kind) {
    case 'length':
      return { to: (v) => lengthTo(v, u.length), from: (v) => lengthFrom(v, u.length), unit: u.length, digits: u.length === 'm' ? 4 : u.length === 'mm' ? 1 : 2, step: u.length === 'm' ? 0.01 : u.length === 'in' ? 0.25 : 1 };
    case 'force':
      return { to: (v) => forceTo(v, u.force), from: (v) => forceFrom(v, u.force), unit: u.force, digits: 2, step: u.force === 'kgf' ? 0.5 : 1 };
    case 'torque':
      return { to: (v) => torqueTo(v, u.torque), from: (v) => torqueFrom(v, u.torque), unit: u.torque, digits: 3, step: 1 };
    case 'mass':
      return { to: (v) => massTo(v, u.mass), from: (v) => massFrom(v, u.mass), unit: u.mass, digits: 2, step: u.mass === 'kg' ? 0.5 : 1 };
    case 'angle':
      return { to: (v) => angleTo(v, u.angle), from: (v) => angleFrom(v, u.angle), unit: u.angle === 'deg' ? '°' : 'rad', digits: u.angle === 'deg' ? 2 : 4, step: u.angle === 'deg' ? 1 : 0.01 };
    case 'percent':
      return { to: (v) => v * 100, from: (v) => v / 100, unit: '%', digits: 1, step: 1 };
    case 'seconds':
      return { to: (v) => v, from: (v) => v, unit: 's', digits: 2, step: 0.1 };
    default:
      return { to: (v) => v, from: (v) => v, unit: '', digits: 4, step: 0.1 };
  }
}

export interface NumFieldProps {
  label?: ReactNode;
  /** Valor en SI (m, N, N·m, kg, rad); `percent` en fracción 0..1. */
  value: number;
  kind?: QtyKind;
  onCommit: (si: number) => void;
  /** Límites en SI. */
  min?: number;
  max?: number;
  /** Paso en unidades mostradas (flechas ↑ ↓). */
  step?: number;
  digits?: number;
  unit?: string;
  disabled?: boolean;
  title?: string;
  id?: string;
}

export function NumField({ label, value, kind = 'plain', onCommit, min, max, step, digits, unit, disabled, title, id }: NumFieldProps) {
  const units = useStore((s) => s.project.units);
  const c = qtyConv(kind, units);
  const d = digits ?? c.digits;
  const shown = fmtInput(c.to(value), d, units.decimalComma);
  const [text, setText] = useState(shown);
  const [editing, setEditing] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const autoId = useId();
  const inputId = id ?? autoId;
  useEffect(() => {
    if (!editing) {
      setText(shown);
      setInvalid(false);
    }
  }, [shown, editing]);

  const clamp = (si: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, si));
  const commit = (t: string) => {
    const v = parseNum(t);
    if (v === null) {
      setInvalid(true);
      return false;
    }
    const si = clamp(c.from(v));
    setInvalid(false);
    if (Math.abs(si - value) > 1e-12 || !Number.isFinite(value)) onCommit(si);
    setText(fmtInput(c.to(si), d, units.decimalComma));
    return true;
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      if (commit(text)) (e.target as HTMLInputElement).blur();
    } else if (e.key === 'Escape') {
      setText(shown);
      setInvalid(false);
      setEditing(false);
      (e.target as HTMLInputElement).blur();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const cur = parseNum(text) ?? c.to(value);
      const st = (step ?? c.step) * (e.shiftKey ? 10 : 1) * (e.key === 'ArrowUp' ? 1 : -1);
      const next = clamp(c.from(cur + st));
      onCommit(next);
      setText(fmtInput(c.to(next), d, units.decimalComma));
    }
  };
  const input = (
    <div className="numbox" title={title}>
      <input
        id={inputId}
        className={`input${invalid ? ' invalid' : ''}`}
        inputMode="decimal"
        value={text}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        onFocus={(e) => {
          setEditing(true);
          e.target.select();
        }}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          if (!commit(text)) setText(shown);
          setInvalid(false);
          setEditing(false);
        }}
        onKeyDown={onKey}
      />
      <span className="unit">{unit ?? c.unit}</span>
    </div>
  );
  if (!label) return input;
  return (
    <label className="field" htmlFor={inputId}>
      <span>{label}</span>
      {input}
    </label>
  );
}

export function TextField({ label, value, onCommit, placeholder, multiline }: { label?: ReactNode; value: string; onCommit: (v: string) => void; placeholder?: string; multiline?: boolean }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const common = {
    value: text,
    placeholder,
    onChange: (e: { target: { value: string } }) => setText(e.target.value),
    onBlur: () => {
      if (text !== value) onCommit(text);
    },
  };
  const el = multiline ? (
    <textarea className="textarea" {...common} />
  ) : (
    <input
      className="input"
      {...common}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        if (e.key === 'Escape') {
          setText(value);
          (e.target as HTMLInputElement).blur();
        }
      }}
    />
  );
  if (!label) return el;
  return (
    <label className="field">
      <span>{label}</span>
      {el}
    </label>
  );
}

export interface Option<T extends string | number> {
  value: T;
  label: string;
  disabled?: boolean;
}

export function SelectField<T extends string | number>({ label, value, options, onChange, disabled }: { label?: ReactNode; value: T; options: Option<T>[]; onChange: (v: T) => void; disabled?: boolean }) {
  const el = (
    <select
      className="select"
      value={String(value)}
      disabled={disabled}
      onChange={(e) => {
        const o = options.find((x) => String(x.value) === e.target.value);
        if (o) onChange(o.value);
      }}
    >
      {options.map((o) => (
        <option key={String(o.value)} value={String(o.value)} disabled={o.disabled}>
          {o.label}
        </option>
      ))}
    </select>
  );
  if (!label) return el;
  return (
    <label className="field">
      <span>{label}</span>
      {el}
    </label>
  );
}

export function Check({ label, checked, onChange, disabled, title }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; title?: string }) {
  return (
    <label className="check" title={title}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

export function Segmented<T extends string>({ options, value, onChange, label }: { options: Option<T>[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} disabled={o.disabled} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Section({ title, aside, children }: { title?: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="section">
      {(title || aside) && (
        <div className="section-title">
          <span>{title}</span>
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

/** Diálogo modal construido en la página (alert/confirm/prompt no están disponibles). */
export function Dialog({
  title,
  onClose,
  size,
  footer,
  children,
  headExtra,
}: {
  title: ReactNode;
  onClose: () => void;
  size?: 'wide' | 'mid';
  footer?: ReactNode;
  children: ReactNode;
  headExtra?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const el = ref.current;
    const first = el?.querySelector<HTMLElement>('input, select, textarea, button:not(.dialog-close)');
    (first ?? el)?.focus();
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      prev?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return createPortal(
    <div
      className="backdrop"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={ref} className={`dialog${size ? ` ${size}` : ''}`} role="dialog" aria-modal="true" tabIndex={-1}>
        <div className="dialog-head">
          <h2>{title}</h2>
          {headExtra}
          <button type="button" className="icon-btn dialog-close" aria-label="Cerrar" onClick={onClose}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <div className="dialog-body">{children}</div>
        {footer && <div className="dialog-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Kv({ rows }: { rows: [ReactNode, ReactNode][] }) {
  return (
    <dl className="kv">
      {rows.map(([k, v], i) => (
        <div key={i} style={{ display: 'contents' }}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
