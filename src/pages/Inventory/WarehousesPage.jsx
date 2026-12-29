// File: src/pages/Inventory/WarehousesPage.jsx
import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, CircleOff, Loader2, Pencil, Plus, Search, Warehouse as WarehouseIcon } from 'lucide-react'
import { getWarehouses, updateWarehouse } from '../../api/inventoryApi'
import { useAuth } from '../../context/AuthContext'
import { getApiErrorMessage } from '../../utils/apiError'
import WarehouseFormModal, { getTierKey, getTierLabel } from '../../components/inventory/WarehouseFormModal'

const TIER_BADGE = {
  MainCentral: 'bg-graphite-900 text-white border-graphite-900',
  RegionalBranch: 'bg-blue-50 text-blue-700 border-blue-200',
  PosShelfLocation: 'bg-amber-50 text-amber-700 border-amber-200',
}

const TIER_NUMBER = { MainCentral: 1, RegionalBranch: 2, PosShelfLocation: 3 }

export default function WarehousesPage() {
  const { hasPermission } = useAuth()
  const canManage = hasPermission('Inventory.ManageWarehouses')

  const [warehouses, setWarehouses] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState({ open: false, warehouse: null })
  const [banner, setBanner] = useState(null)
  const [togglingId, setTogglingId] = useState(null)

  async function load() {
    setLoading(true)
    const data = await getWarehouses({ includeInactive: true })
    setWarehouses(Array.isArray(data) ? data : [])
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return warehouses
    return warehouses.filter((w) =>
      [w.name, w.code, w.address, w.parentWarehouseName].some((v) => (v || '').toLowerCase().includes(term))
    )
  }, [warehouses, search])

  async function handleSaved(saved) {
    const wasEdit = Boolean(modal.warehouse)
    setModal({ open: false, warehouse: null })
    setBanner({ type: 'success', message: wasEdit ? 'تم تعديل المخزن بنجاح' : `تمت إضافة المخزن "${saved?.name ?? ''}" بنجاح` })
    await load()
  }

  async function toggleActive(w) {
    setBanner(null)
    setTogglingId(w.id)
    try {
      await updateWarehouse(w.id, {
        name: w.name,
        code: w.code || null,
        address: w.address || null,
        tier: TIER_NUMBER[getTierKey(w)],
        parentWarehouseId: w.parentWarehouseId || null,
        isActive: !w.isActive,
      })
      await load()
    } catch (err) {
      setBanner({ type: 'error', message: getApiErrorMessage(err, 'تعذر تغيير حالة المخزن') })
    } finally {
      setTogglingId(null)
    }
  }

  return (
    <div className="space-y-5 p-6" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-ink">
            <WarehouseIcon className="text-emerald-600" size={24} /> إدارة المستودعات
          </h1>
          <p className="mt-1 text-xs text-ink-soft">إضافة وتعديل المخازن والمعارض وتفعيلها أو تعطيلها</p>
        </div>
        {canManage && (
          <button
            onClick={() => setModal({ open: true, warehouse: null })}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-700"
          >
            <Plus size={14} /> إضافة مخزن
          </button>
        )}
      </div>

      {banner && (
        <div
          className={`flex items-start gap-2 rounded-xl border p-3 text-xs font-semibold ${
            banner.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-red-200 bg-red-50 text-danger'
          }`}
        >
          {banner.type === 'success' ? <CheckCircle2 size={15} className="mt-0.5 shrink-0" /> : <AlertTriangle size={15} className="mt-0.5 shrink-0" />}
          <span>{banner.message}</span>
        </div>
      )}

      <div className="relative max-w-sm">
        <Search size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-soft" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="بحث بالاسم أو الكود أو العنوان..."
          className="w-full rounded-xl border border-border bg-surface py-2.5 pr-9 pl-3 text-xs font-semibold text-ink outline-none focus:ring-2 focus:ring-emerald-500/40"
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-surface">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-xs text-ink-soft">
            <Loader2 size={16} className="animate-spin text-emerald-600" /> جاري التحميل...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-xs">
              <thead className="bg-canvas text-ink-soft">
                <tr>
                  <th className="p-3 text-right">الاسم</th>
                  <th className="p-3 text-right">الكود</th>
                  <th className="p-3 text-right">المستوى</th>
                  <th className="p-3 text-right">يتبع</th>
                  <th className="p-3 text-right">العنوان</th>
                  <th className="p-3 text-right">الحالة</th>
                  {canManage && <th className="p-3" />}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={canManage ? 7 : 6} className="py-12 text-center text-ink-soft">لا توجد مستودعات مطابقة</td>
                  </tr>
                ) : (
                  filtered.map((w) => (
                    <tr key={w.id} className="border-t border-border">
                      <td className="p-3 font-bold text-ink">
                        {w.name}
                        {w.isMainWarehouse && (
                          <span className="ms-2 rounded-lg border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">افتراضي</span>
                        )}
                      </td>
                      <td className="p-3 font-mono text-ink-soft" dir="ltr">{w.code || '—'}</td>
                      <td className="p-3">
                        <span className={`inline-flex rounded-lg border px-2 py-0.5 text-[10px] font-bold ${TIER_BADGE[getTierKey(w)]}`}>
                          {getTierLabel(w)}
                        </span>
                      </td>
                      <td className="p-3 text-ink-soft">{w.parentWarehouseName || '—'}</td>
                      <td className="max-w-56 truncate p-3 text-ink-soft" title={w.address || ''}>{w.address || '—'}</td>
                      <td className="p-3">
                        {w.isActive ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700"><CheckCircle2 size={12} /> نشط</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-danger"><CircleOff size={12} /> غير نشط</span>
                        )}
                      </td>
                      {canManage && (
                        <td className="p-3 text-left">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => setModal({ open: true, warehouse: w })}
                              className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 font-bold text-ink hover:bg-canvas"
                            >
                              <Pencil size={12} /> تعديل
                            </button>
                            {!w.isMainWarehouse && (
                              <button
                                onClick={() => toggleActive(w)}
                                disabled={togglingId === w.id}
                                className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 font-bold text-ink-soft hover:bg-canvas disabled:opacity-60"
                              >
                                {togglingId === w.id && <Loader2 size={12} className="animate-spin" />}
                                {w.isActive ? 'تعطيل' : 'تفعيل'}
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <WarehouseFormModal
        open={modal.open}
        warehouse={modal.warehouse}
        warehouses={warehouses}
        onClose={() => setModal({ open: false, warehouse: null })}
        onSaved={handleSaved}
      />
    </div>
  )
}