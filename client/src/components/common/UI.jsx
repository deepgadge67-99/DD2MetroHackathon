import { forwardRef, useEffect, useRef } from 'react';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  Loader2,
  X,
  ShieldCheck,
  Info,
} from 'lucide-react';
import { humanizeEnum } from '../../utils/format.js';

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  type = 'button',
  className = '',
  ...props
}) {
  const base =
    'inline-flex items-center justify-center gap-2 font-semibold rounded-xl transition-colors disabled:opacity-60 disabled:cursor-not-allowed';
  const variants = {
    primary: 'bg-brand-700 text-white hover:bg-brand-800 shadow-sm',
    secondary: 'bg-brand-100 text-brand-900 hover:bg-brand-200',
    outline: 'border-2 border-brand-700 text-brand-800 bg-white hover:bg-brand-50',
    ghost: 'text-brand-900 hover:bg-brand-100/70',
    danger: 'bg-red-700 text-white hover:bg-red-800 shadow-sm',
    success: 'bg-emerald-700 text-white hover:bg-emerald-800 shadow-sm',
  };
  const sizes = {
    sm: 'px-3.5 py-2 text-sm min-h-[40px]',
    md: 'px-5 py-3 text-base min-h-[48px]',
    lg: 'px-7 py-3.5 text-lg min-h-[54px]',
  };
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`${base} ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function Card({ children, className = '', as: Component = 'div', ...props }) {
  return (
    <Component
      className={`bg-white rounded-2xl border border-brand-100 shadow-card p-5 sm:p-6 ${className}`}
      {...props}
    >
      {children}
    </Component>
  );
}

export function StatusPill({ status, label }) {
  const s = String(status || '').toUpperCase();
  let tone = 'bg-slate-100 text-slate-800 border-slate-300';
  let Icon = Info;

  if (['VERIFIED', 'APPROVED', 'COMPLETED', 'CAPTURED', 'OUTBOUND_COMPLETED', 'RESOLVED', 'CLOSED', 'ONLINE'].includes(s)) {
    tone = 'bg-verified-bg text-verified-text border-verified-border';
    Icon = CheckCircle2;
  } else if (['PENDING', 'UNDER_REVIEW', 'PENDING_PAYMENT', 'SEARCHING_CAPTAIN', 'ASSIGNED', 'RETURN_REQUESTED', 'RETURN_ASSIGNED', 'HANDOVER_PENDING', 'INVESTIGATING', 'MEDIUM'].includes(s)) {
    tone = 'bg-pending-bg text-pending-text border-pending-border';
    Icon = Clock;
  } else if (['CRITICAL', 'HIGH', 'ESCALATED', 'REJECTED', 'SUSPENDED', 'FAILED', 'HANDOVER_FAILED', 'CANCELLED', 'EXPIRED'].includes(s)) {
    tone = 'bg-critical-bg text-critical-text border-critical-border';
    Icon = s === 'CANCELLED' || s === 'REJECTED' ? XCircle : AlertTriangle;
  } else if (['CAPTAIN_ACCEPTED', 'IN_PROGRESS', 'RETURN_IN_PROGRESS', 'ESCORTING', 'ARRIVED', 'MET_PASSENGER', 'CONSENT_RECORDED'].includes(s)) {
    tone = 'bg-brand-100 text-brand-900 border-brand-300';
    Icon = ShieldCheck;
  }

  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border whitespace-nowrap ${tone}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label || humanizeEnum(status)}</span>
    </span>
  );
}

export const InputField = forwardRef(function InputField(
  { id, label, error, hint, required, className = '', ...props },
  ref
) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-warm-900">
        {label}
        {required && <span className="text-red-700 ml-1" aria-hidden="true">*</span>}
      </label>
      <input
        ref={ref}
        id={id}
        required={required}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy}
        className={`w-full min-h-[48px] rounded-xl border px-4 py-2.5 text-base bg-white text-warm-900 placeholder:text-stone-500 transition-colors ${
          error ? 'border-red-600 ring-1 ring-red-600' : 'border-stone-400 hover:border-brand-700'
        } ${className}`}
        {...props}
      />
      {hint && !error && (
        <span id={hintId} className="text-xs text-stone-600">
          {hint}
        </span>
      )}
      {error && (
        <span id={errId} role="alert" className="text-xs font-semibold text-red-700 flex items-center gap-1">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {error}
        </span>
      )}
    </div>
  );
});

export function SelectField({ id, label, error, hint, required, children, className = '', ...props }) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-warm-900">
        {label}
        {required && <span className="text-red-700 ml-1" aria-hidden="true">*</span>}
      </label>
      <select
        id={id}
        required={required}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy}
        className={`w-full min-h-[48px] rounded-xl border px-4 py-2.5 text-base bg-white text-warm-900 ${
          error ? 'border-red-600' : 'border-stone-400 hover:border-brand-700'
        } ${className}`}
        {...props}
      >
        {children}
      </select>
      {hint && !error && <span id={hintId} className="text-xs text-stone-600">{hint}</span>}
      {error && (
        <span id={errId} role="alert" className="text-xs font-semibold text-red-700">
          {error}
        </span>
      )}
    </div>
  );
}

export function TextareaField({ id, label, error, hint, required, rows = 3, className = '', ...props }) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-warm-900">
        {label}
        {required && <span className="text-red-700 ml-1" aria-hidden="true">*</span>}
      </label>
      <textarea
        id={id}
        rows={rows}
        required={required}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy}
        className={`w-full rounded-xl border px-4 py-2.5 text-base bg-white text-warm-900 ${
          error ? 'border-red-600' : 'border-stone-400 hover:border-brand-700'
        } ${className}`}
        {...props}
      />
      {hint && !error && <span id={hintId} className="text-xs text-stone-600">{hint}</span>}
      {error && (
        <span id={errId} role="alert" className="text-xs font-semibold text-red-700">
          {error}
        </span>
      )}
    </div>
  );
}

export function Alert({ variant = 'info', title, children, className = '' }) {
  const map = {
    info: { cls: 'bg-brand-50 border-brand-200 text-brand-950', Icon: Info, role: 'status' },
    success: { cls: 'bg-verified-bg border-verified-border text-verified-text', Icon: CheckCircle2, role: 'status' },
    warning: { cls: 'bg-pending-bg border-pending-border text-pending-text', Icon: AlertTriangle, role: 'status' },
    error: { cls: 'bg-critical-bg border-critical-border text-critical-text', Icon: XCircle, role: 'alert' },
  };
  const cfg = map[variant] || map.info;
  const Icon = cfg.Icon;
  return (
    <div role={cfg.role} className={`rounded-xl border p-4 flex items-start gap-3 ${cfg.cls} ${className}`}>
      <Icon className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
      <div className="text-sm flex-1">
        {title && <p className="font-bold mb-0.5">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}

export function StatCard({ label, value, subtext, icon: Icon, tone = 'teal' }) {
  const tones = {
    teal: 'bg-brand-100 text-brand-800',
    green: 'bg-emerald-100 text-emerald-800',
    orange: 'bg-orange-100 text-orange-800',
    red: 'bg-red-100 text-red-800',
  };
  return (
    <Card className="flex items-start justify-between gap-4">
      <div>
        <p className="text-sm font-medium text-stone-600">{label}</p>
        <p className="text-2xl sm:text-3xl font-extrabold text-warm-900 mt-1">{value}</p>
        {subtext && <p className="text-xs text-stone-500 mt-1">{subtext}</p>}
      </div>
      {Icon && (
        <div className={`p-3 rounded-xl shrink-0 ${tones[tone] || tones.teal}`}>
          <Icon className="h-6 w-6" aria-hidden="true" />
        </div>
      )}
    </Card>
  );
}

export function PageHeader({ title, subtitle, action, id = 'page-heading' }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
      <div>
        <h1 id={id} tabIndex={-1} className="text-2xl sm:text-3xl font-extrabold text-brand-950 tracking-tight outline-none">
          {title}
        </h1>
        {subtitle && <p className="text-stone-600 mt-1 text-base">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 gap-3" role="status" aria-live="polite">
      <Loader2 className="h-8 w-8 text-brand-700 animate-spin" aria-hidden="true" />
      <p className="text-sm font-medium text-stone-600">{label}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="text-center py-12 px-6 bg-white rounded-2xl border border-dashed border-brand-200">
      {Icon && (
        <div className="mx-auto mb-3 h-12 w-12 rounded-full bg-brand-50 text-brand-700 flex items-center justify-center">
          <Icon className="h-6 w-6" aria-hidden="true" />
        </div>
      )}
      <h2 className="text-lg font-bold text-warm-900">{title}</h2>
      {description && <p className="text-sm text-stone-600 mt-1 max-w-md mx-auto">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/**
 * Accessible native <dialog> Modal (uses browser top-layer + inert background + Esc close).
 */
export function Modal({ open, onClose, title, children }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={ref}
      className="ddd-dialog"
      aria-labelledby="ddd-modal-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-4 mb-4">
          <h2 id="ddd-modal-title" className="text-xl font-bold text-brand-950">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-2 text-stone-600 hover:bg-brand-50"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div>{children}</div>
      </div>
    </dialog>
  );
}
