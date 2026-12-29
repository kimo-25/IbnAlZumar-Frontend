import { X } from 'lucide-react'

export const inputClass = 'w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink outline-none focus:border-emerald-500 read-only:bg-canvas'
export const primaryButton = 'rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50'
export const secondaryButton = 'rounded-xl border border-border bg-surface px-3 py-2 text-xs font-bold text-ink-soft hover:bg-canvas disabled:opacity-50'

export function Alert({ error, success }) {
  if (!error && !success) return null
  return (
    <div role="alert" className={`rounded-xl border p-3 text-xs font-semibold ${error ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
      {error || success}
    </div>
  )
}

export default function IntakeModalShell({ title, onClose, children, layer = 'z-50' }) {
  return (
    <div className={`fixed inset-0 ${layer} flex items-center justify-center bg-slate-900/30 p-3`} dir="rtl">
      <div role="dialog" aria-modal="true" aria-label={title} className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-surface p-4 shadow-lg">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-black text-ink">{title}</h2>
          <button type="button" onClick={onClose} aria-label="إغلاق" className="text-ink-soft"><X size={18} /></button>
        </div>
        <div className="space-y-3">{children}</div>
      </div>
    </div>
  )
}
