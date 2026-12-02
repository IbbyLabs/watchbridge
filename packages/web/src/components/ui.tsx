import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';
import { IconChev, IconClose, IconDown, IconInfo, IconTick, IconUp, IconWarn } from './icons.tsx';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

const VARIANTS: Record<Variant, string> = {
  primary: 'btn-ink',
  secondary: 'btn-tint',
  ghost: 'btn-plain',
  danger: 'btn-danger',
};

export function Button({
  variant = 'primary',
  loading,
  children,
  className = '',
  ...props
}: { variant?: Variant; loading?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      disabled={props.disabled || loading}
      aria-busy={loading || undefined}
      className={`btn ${VARIANTS[variant]} ${className}`.trim()}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`card ${className}`.trim()}>{children}</div>;
}

/**
 * Lets `Input`/`Select` pick up the surrounding field's hint or error without
 * every caller having to thread ids through by hand. The `<label>` wrapper
 * already associates the label itself; this covers the description.
 */
const FieldContext = createContext<{ describedBy?: string; invalid: boolean }>({ invalid: false });

export function Field({
  label,
  hint,
  error,
  group,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  /** For a set of controls (chips, check rows) that each carry their own label. */
  group?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const helpId = `${id}-help`;
  const labelId = `${id}-label`;
  const described = error || hint ? helpId : undefined;
  const help = error ? (
    <span id={helpId} role="alert" className="hint field-error">
      {error}
    </span>
  ) : hint ? (
    <span id={helpId} className="hint">
      {hint}
    </span>
  ) : null;

  if (group) {
    return (
      <FieldContext.Provider value={{ describedBy: described, invalid: Boolean(error) }}>
        <div className="field" role="group" aria-labelledby={labelId} aria-describedby={described}>
          <span id={labelId} className="label">
            {label}
          </span>
          {children}
          {help}
        </div>
      </FieldContext.Provider>
    );
  }

  return (
    <FieldContext.Provider value={{ describedBy: described, invalid: Boolean(error) }}>
      <label className="field">
        <span className="label">{label}</span>
        {children}
        {help}
      </label>
    </FieldContext.Provider>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  const field = useContext(FieldContext);
  return (
    <input
      aria-describedby={field.describedBy}
      aria-invalid={field.invalid || undefined}
      {...props}
      className={`input ${props.className ?? ''}`.trim()}
    />
  );
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  const field = useContext(FieldContext);
  return (
    <span className="select boxed">
      <select aria-describedby={field.describedBy} aria-invalid={field.invalid || undefined} {...props} />
      <IconChev />
    </span>
  );
}

/** One checkbox drawn as a kit check row. */
export function Check({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className="check">
      <input className="sr" type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="box">
        <IconTick />
      </span>
      <span className="check-text">{children}</span>
      <span />
    </label>
  );
}

type Tone = 'success' | 'danger' | 'neutral' | 'brand';
const PILL: Record<Tone, string> = {
  success: 'tag up',
  danger: 'tag down',
  neutral: 'tag',
  brand: 'tag strong',
};

export function Pill({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={PILL[tone]}>{children}</span>;
}

type NoticeTone = 'up' | 'down' | 'warn' | 'info';
const NOTICE_ICON = { up: IconUp, down: IconDown, warn: IconWarn, info: IconInfo };

/** A kit notice. `role` carries the live-region semantics the caller asks for. */
export function Notice({
  tone,
  role,
  actions,
  className = '',
  children,
}: {
  tone: NoticeTone;
  role?: 'status' | 'alert';
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const Icon = NOTICE_ICON[tone];
  return (
    <div className={`notice ${tone} ${className}`.trim()} role={role}>
      <span className="ico">
        <Icon />
      </span>
      <div>
        {children}
        {actions && <div className="acts">{actions}</div>}
      </div>
    </div>
  );
}

export function Spinner({ className = '' }: { className?: string }) {
  return (
    <svg className={`spinner ${className}`.trim()} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" opacity=".25" />
      <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** Placeholder rows shaped like the list that is loading. */
export function Skeleton({ rows = 3, label }: { rows?: number; label: string }) {
  return (
    <div className="skeleton-list" aria-busy="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="card skeleton-card">
          <span className="sk-block" style={{ height: 16, width: '40%' }} />
          <span className="sk-block" style={{ height: 12, width: '70%' }} />
        </div>
      ))}
      <span className="sr">{label}</span>
    </div>
  );
}

/** The app shell while the session loads: nav bar, page heading and a few cards. */
export function ShellSkeleton() {
  return (
    <div className="app" role="status" aria-busy="true">
      <div className="nav-shell wrap" aria-hidden="true">
        <nav className="bar glass sk-bar">
          <span className="sk-block sk-logo" />
          <span className="sk-block" style={{ height: 14, width: 104 }} />
        </nav>
      </div>
      <div className="wrap app-main" aria-hidden="true">
        <div className="page-head">
          <span className="sk-block" style={{ height: 32, width: 180 }} />
        </div>
        <div className="skeleton-list sk-shell-list">
          {[0, 1, 2].map((i) => (
            <div key={i} className="card skeleton-card">
              <span className="sk-block" style={{ height: 16, width: '40%' }} />
              <span className="sk-block" style={{ height: 12, width: '70%' }} />
            </div>
          ))}
        </div>
      </div>
      <span className="sr">Loading</span>
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <p className="empty-title">{title}</p>
      {children && <div className="empty-body">{children}</div>}
    </div>
  );
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function openedByKeyboard(el: HTMLElement | null): boolean {
  try {
    return Boolean(el?.matches(':focus-visible'));
  } catch {
    return false;
  }
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  // Read during render, before any autofocused child inside the sheet takes focus.
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  const [keyboard] = useState(() => openedByKeyboard(opener));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key !== 'Tab') return;
      // Keep Tab inside the dialog; otherwise it walks into the page behind the
      // overlay, which is still there and still clickable-looking.
      const items = [...(dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
      if (items.length === 0) return;
      const first = items[0]!;
      const last = items[items.length - 1]!;
      const active = document.activeElement;
      if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && (active === first || active === dialogRef.current)) {
        e.preventDefault();
        last.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    root.style.overflow = 'hidden';
    if (!dialogRef.current?.contains(document.activeElement)) {
      (keyboard ? closeRef.current : dialogRef.current)?.focus();
    }
    return () => {
      root.style.overflow = previousOverflow;
      opener?.focus?.();
    };
  }, [keyboard, opener]);

  return (
    <>
      <div className="scrim" onClick={onClose} role="presentation" />
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className="sheet app-sheet">
        <div className="sheet-head">
          <div>
            <h2>{title}</h2>
          </div>
          <button ref={closeRef} type="button" className="icon-btn tint" aria-label="Close" onClick={onClose}>
            <IconClose />
          </button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </>
  );
}
