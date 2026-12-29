// File: src/utils/maintenance/intakeHelpers.js
const tone = (c) => ({ bg: `bg-${c}-50`, text: `text-${c}-700`, border: `border-${c}-200` })

// أسماء الكلاسات مكتوبة كاملة حتى لا يحذفها Tailwind
const SLATE = { bg: 'bg-slate-50', text: 'text-slate-700', border: 'border-slate-200' }
const AMBER = { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' }
const SKY = { bg: 'bg-sky-50', text: 'text-sky-700', border: 'border-sky-200' }
const EMERALD = { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' }
const ROSE = { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200' }

const STATUSES = {
  Pending: [1, 'قيد الانتظار', AMBER],
  Priced: [2, 'تم التسعير', SKY],
  Approved: [3, 'تمت الموافقة', EMERALD],
  Rejected: [4, 'مرفوض', ROSE],
  Completed: [5, 'مكتمل', EMERALD],
  InDiagnostics: [6, 'قيد الفحص', SKY],
  AwaitingParts: [7, 'بانتظار قطع الغيار', AMBER],
  InRepair: [8, 'قيد الإصلاح', SKY],
  Delivered: [9, 'تم التسليم', SLATE],
  Cancelled: [10, 'ملغي', ROSE],
}

export function normalizeStatus(value) {
  if (value === null || value === undefined || value === '') return ''
  const text = String(value).trim()
  if (text === '0') return 'Pending'
  return Object.keys(STATUSES).find(
    (key) => key.toLowerCase() === text.toLowerCase() || String(STATUSES[key][0]) === text,
  ) || text
}

export function getStatusMeta(value) {
  const key = normalizeStatus(value)
  const [code, label, color] = STATUSES[key] || [null, key || 'غير معروف', SLATE]
  return { key, code, label, ...color }
}

export const NEXT_STATUSES = {
  InDiagnostics: ['AwaitingParts', 'InRepair'],
  AwaitingParts: ['InRepair', 'Completed'],
  InRepair: ['Completed'],
  Completed: ['Delivered'],
}

const DEPOSITS = {
  held: ['Held', 'محتجز', AMBER],
  applied: ['Applied', 'خُصم من الفاتورة', EMERALD],
  forfeited: ['Forfeited', 'مُصادَر', ROSE],
}

export function getDepositMeta(value) {
  const [key, label, color] = DEPOSITS[String(value || '').toLowerCase()] || ['', 'غير مسجل', SLATE]
  return { key, label, ...color }
}

export const PAYMENT_METHODS = [
  { value: 'Cash', label: 'نقدي' },
  { value: 'Card', label: 'بطاقة' },
  { value: 'InstaPay', label: 'إنستاباي' },
  { value: 'VodafoneCash', label: 'فودافون كاش' },
]

export const formatMoney = (v) => (v === null || v === undefined ? '-' : `${Number(v).toFixed(2)} ج.م`)

export function errorMessage(err, fallback = 'حدث خطأ غير متوقع.') {
  const details = Object.values(err?.errors || {}).flat().join('، ')
  return [err?.message || fallback, details].filter(Boolean).join(' - ')
}
