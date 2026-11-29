// File: src/components/inventory/WarehouseFormModal.jsx
import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, ChevronDown, Loader2, Warehouse as WarehouseIcon, X } from 'lucide-react'
import { createWarehouse, updateWarehouse } from '../../api/inventoryApi'

export const TIER_OPTIONS = [
  { value: 1, key: 'MainCentral', label: 'مركزي رئيسي' },
  { value: 2, key: 'RegionalBranch', label: 'فرع إقليمي' },
  { value: 3, key: 'PosShelfLocation', label: 'معرض / رف نقطة بيع' },
]

/** الـ API ممكن يرجّع المستوى كنص (MainCentral) أو رقم (1) — بنوحّده هنا. */
export function getTierKey(warehouse) {
  const raw = warehouse?.tierName ?? warehouse?.tier
  if (typeof raw === 'number') return TIER_OPTIONS.find((t) => t.value === raw)?.key ?? 'MainCentral'
  return TIER_OPTIONS.find((t) => t.key === raw)?.key ?? 'MainCentral'
}

export function getTierLabel(warehouse) {
  return TIER_OPTIONS.find((t) => t.key === getTierKey(warehouse))?.label ?? ''
}

function extractError(err, fallback) {
  const data = err?.response?.data
  if (data?.message) return data.message
  if (data?.errors && typeof data.errors === 'object') {
    const first = Object.values(data.errors).flat()[0]
    if (first) return String(first)
  }
  return fallback
}

const inputClass =
  'w-full rounded-xl border border-border bg-canvas px-3 py-2.5 text-xs font-semibold text-ink outline-none focus:ring-2 focus:ring-emerald-500/40 disabled:opacity-60'

/**
 * مودال إنشاء/تعديل مخزن (عربي RTL).
 * - warehouse = null → إنشاء · warehouse = {...} → تعديل (مع تفعيل/تعطيل)
 * - warehouses: القائمة المتاحة لاختيار المخزن الأب
 * - defaultTier: '' (تلقائي) أو 1/2/3 للإنشاء
 * - onSaved(savedWarehouse) بعد نجاح الحفظ
 */
export default function WarehouseFormModal({ open, warehouse = null, warehouses = [], defaultTier = '', onClose, onSaved }) {
  const isEdit = Boolean(warehouse)
  const isMain = Boolean(warehouse?.isMainWarehouse)

  const [form, setForm] = useState({ name: '', code: '', address: '', tier: '', parentWarehouseId: '', isActive: true })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    setSaving(false)
    if (warehouse) {
      const tierKey = getTierKey(warehouse)
      setForm({
        name: warehouse.name || '',
        code: warehouse.code || '',
        address: warehouse.address || '',
        tier: String(TIER_OPTIONS.find((t) => t.key === tierKey)?.value ?? ''),
        parentWarehouseId: warehouse.parentWarehouseId ? String(warehouse.parentWarehouseId) : '',
        isActive: warehouse.isActive !== false,
      })
    } else {
      setForm({ name: '', code: '', address: '', tier: defaultTier === '' ? '' : String(defaultTier), parentWarehouseId: '', isActive: true })
    }
  }, [open, warehouse, defaultTier])

  // المخازن الأب المسموحة حسب المستوى المختار
  const parentOptions = useMemo(() => {
    const tier = form.tier === '' ? null : Number(form.tier)
    return warehouses.filter((w) => {
      if (warehouse && w.id === warehouse.id) return false
      if (w.isActive === false) return false
      const key = getTierKey(w)
      if (tier === 2) return key === 'MainCentral'
      if (tier === 3) return key === 'MainCentral' || key === 'RegionalBranch'
      return key !== 'PosShelfLocation'
    })
  }, [warehouses, warehouse, form.tier])

  if (!open) return null

  const tierNum = form.tier === '' ? null : Number(form.tier)
  const parentDisabled = isMain || tierNum === 1

  function set(patch) {
    setForm((prev) => ({ ...prev, ...patch }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)

    if (!form.name.trim()) {
      setError('اسم المخزن مطلوب')
      return
    }
    if ((tierNum === 2 || tierNum === 3) && !form.parentWarehouseId) {
      setError(tierNum === 2 ? 'الفرع الإقليمي لازم يتبع مخزناً رئيسياً' : 'المعرض/الرف لازم يتبع مخزناً رئيسياً أو فرعاً')
      return
    }

    const payload = {
      name: form.name.trim(),
      code: form.code.trim() || null,
      address: form.address.trim() || null,
      tier: tierNum,
      parentWarehouseId: parentDisabled || !form.parentWarehouseId ? null : Number(form.parentWarehouseId),
    }

    setSaving(true)
    try {
      const saved = isEdit
        ? await updateWarehouse(warehouse.id, { ...payload, isActive: form.isActive })
        : await createWarehouse(payload)
      onSaved?.(saved)
    } catch (err) {
      setError(extractError(err, isEdit ? 'تعذر تعديل المخزن' : 'تعذر إضافة المخزن'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" dir="rtl" onMouseDown={(e) => e.target === e.currentTarget && !saving && onClose?.()}>
      <form onSubmit={handleSubmit} className="w-full max-w-lg space-y-4 rounded-2xl bg-surface p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-bold text-ink">
            <WarehouseIcon size={18} className="text-emerald-600" />
            {isEdit ? 'تعديل مخزن' : 'إضافة مخزن جديد'}
          </h2>
          <button type="button" onClick={onClose} disabled={saving} className="rounded-lg p-1 text-ink-soft hover:bg-canvas" aria-label="إغلاق">
            <X size={18} />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block text-xs font-bold text-ink-soft sm:col-span-2">
            اسم المخزن *
            <input
              autoFocus
              value={form.name}
              onChange={(e) => set({ name: e.target.value })}
              maxLength={150}
              placeholder="مثال: معرض فرع المنصورة"
              className={`${inputClass} mt-1.5`}
            />
          </label>

          <label className="block text-xs font-bold text-ink-soft">
            الكود (اختياري)
            <input
              value={form.code}
              onChange={(e) => set({ code: e.target.value })}
              maxLength={30}
              dir="ltr"
              placeholder="SHOWROOM-1"
              className={`${inputClass} mt-1.5 font-mono`}
            />
          </label>

          <label className="block text-xs font-bold text-ink-soft">
            المستوى
            <div className="relative mt-1.5">
              <select
                value={form.tier}
                onChange={(e) => set({ tier: e.target.value, parentWarehouseId: '' })}
                disabled={isMain}
                className={`${inputClass} appearance-none`}
              >
                {!isEdit && <option value="">تلقائي (حسب المخزن الأب)</option>}
                {TIER_OPTIONS.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
              <ChevronDown size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
            </div>
          </label>

          <label className="block text-xs font-bold text-ink-soft sm:col-span-2">
            يتبع المخزن
            <div className="relative mt-1.5">
              <select
                value={form.parentWarehouseId}
                onChange={(e) => set({ parentWarehouseId: e.target.value })}
                disabled={parentDisabled}
                className={`${inputClass} appearance-none`}
              >
                <option value="">— بدون —</option>
                {parentOptions.map((w) => (
                  <option key={w.id} value={w.id}>{w.name} ({getTierLabel(w)})</option>
                ))}
              </select>
              <ChevronDown size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
            </div>
          </label>

          <label className="block text-xs font-bold text-ink-soft sm:col-span-2">
            العنوان / الموقع
            <input
              value={form.address}
              onChange={(e) => set({ address: e.target.value })}
              maxLength={300}
              placeholder="اختياري"
              className={`${inputClass} mt-1.5`}
            />
          </label>

          {isEdit && (
            <label className="flex items-center gap-2 text-xs font-bold text-ink sm:col-span-2">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => set({ isActive: e.target.checked })}
                disabled={isMain}
                className="h-4 w-4 accent-emerald-600"
              />
              المخزن نشط
              {isMain && <span className="text-[11px] font-medium text-ink-soft">(المخزن الرئيسي لا يمكن تعطيله)</span>}
            </label>
          )}
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-danger">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex gap-2 pt-1">
          <button
            type="submit"
            disabled={saving}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {saving && <Loader2 size={14} className="animate-spin" />}
            {isEdit ? 'حفظ التعديلات' : 'حفظ المخزن'}
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-xl border border-border px-4 py-2.5 text-xs font-bold text-ink-soft transition hover:bg-canvas"
          >
            إلغاء
          </button>
        </div>
      </form>
    </div>
  )
}