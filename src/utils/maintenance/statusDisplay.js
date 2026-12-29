// File: src/utils/maintenance/statusDisplay.js
import { AlertTriangle, Ban, Clock, FileSearch, PackageCheck, Wrench } from 'lucide-react'

// قيم MaintenanceStatus في الباك إند (Enums.cs). الـ API ممكن يرجّعها رقم (6) أو اسم (Delivered) حسب الـ endpoint.
const NAME_TO_NUMBER = {
  pending: 1, priced: 2, approved: 3, rejected: 4, completed: 5,
  indiagnostics: 6, awaitingparts: 7, inrepair: 8, delivered: 9, cancelled: 10,
}

export function normalizeMaintenanceStatus(status) {
  if (status === null || status === undefined || status === '') return null
  const asNumber = Number(status)
  if (Number.isInteger(asNumber)) return asNumber
  return NAME_TO_NUMBER[String(status).replace(/[\s_-]/g, '').toLowerCase()] ?? null
}

// الحالات اللي مكانتش ظاهرة ("غير معروف"): ورشة الصيانة (6–10)
const EXTRA_STATUS_META = {
  6: { label: 'تمت المراجعة / قيد الفحص', icon: FileSearch, className: 'bg-sky-50 text-sky-700 border-sky-200' },
  7: { label: 'بانتظار قطع غيار', icon: AlertTriangle, className: 'bg-orange-50 text-orange-700 border-orange-200' },
  8: { label: 'قيد الإصلاح', icon: Wrench, className: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  9: { label: 'تم التسليم', icon: PackageCheck, className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  10: { label: 'ملغي', icon: Ban, className: 'bg-rose-50 text-rose-700 border-rose-200' },
}

export const EXTRA_MAINTENANCE_STATUS_OPTIONS = Object.entries(EXTRA_STATUS_META).map(([value, meta]) => ({ value, label: meta.label }))

/**
 * @param status         قيمة الحالة من الـ API (رقم أو اسم)
 * @param baseMetaFn     الدالة الأصلية getMaintenanceStatusMeta (للحالات 1–5 بتفضل زي ما هي)
 */
export function getMaintenanceStatusDisplay(status, baseMetaFn) {
  const normalized = normalizeMaintenanceStatus(status)
  if (normalized !== null && EXTRA_STATUS_META[normalized]) return EXTRA_STATUS_META[normalized]

  const base = baseMetaFn?.(normalized ?? status)
  if (base) return base

  return { label: 'غير معروف', icon: Clock, className: 'bg-canvas text-ink-soft border-border' }
}