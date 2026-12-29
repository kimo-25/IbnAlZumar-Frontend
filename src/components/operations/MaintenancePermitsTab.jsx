import { useEffect, useState } from 'react'
import { AlertCircle, Ban, CheckCircle2, Loader2, Plus, RotateCcw, Search, X } from 'lucide-react'
import { getWarehouses } from '../../api/inventoryApi'
import { useAuth } from '../../context/AuthContext'
import { getApiErrorMessage } from '../../utils/apiError'
import ProductSearchSelect from '../inventory/ProductSearchSelect'
import {
  cancelPermit,
  createPermit,
  getPermitById,
  getPermits,
  receiveBackPermit,
} from '../../api/maintenancePermitsApi'

const EMPTY_ITEM = { mode: 'product', product: null, description: '', quantity: '1' }

function unwrapList(data) {
  if (Array.isArray(data)) return data
  return data?.items || data?.Items || data?.data || data?.$values || []
}

function PermitStatusBadge({ status }) {
  const key = String(status || '').toLowerCase()
  const meta = {
    withtechnician: { label: 'بحوزة الفني', className: 'border-amber-200 bg-amber-50 text-amber-700' },
    returnedandclassified: { label: 'تم الاستلام والتصنيف', className: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
    cancelled: { label: 'ملغي', className: 'border-rose-200 bg-rose-50 text-rose-700' },
  }[key] || { label: status || 'غير محدد', className: 'border-border bg-canvas text-ink-soft' }

  return <span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold ${meta.className}`}>{meta.label}</span>
}

// عمود الأصناف: أسماء أول صنفين × الكمية + "+N"، وبديلها عدد الأصناف لو الـ API ما رجّعش التفاصيل
function PermitItemsCell({ permit }) {
  const items = permit.items || permit.permitItems || []
  if (items.length > 0) {
    const visible = items.slice(0, 2)
    const extra = items.length - visible.length
    return (
      <div className="space-y-0.5" title={items.map((i) => `${i.description || i.productName || '—'} × ${i.quantity}`).join('\n')}>
        {visible.map((item, index) => (
          <div key={index} className="flex items-center gap-1.5">
            <span className="truncate font-semibold text-ink">{item.description || item.productName || `#${item.productId}`}</span>
            <span className="shrink-0 rounded bg-canvas px-1.5 py-0.5 font-mono text-[10px] font-bold">× {item.quantity}</span>
          </div>
        ))}
        {extra > 0 && <span className="text-[10px] font-bold text-emerald-700">+{extra} أصناف أخرى</span>}
      </div>
    )
  }
  const count = permit.itemsCount ?? permit.ItemsCount
  return count ? <span className="font-semibold text-ink">{count} {count === 1 ? 'صنف' : 'أصناف'}</span> : '—'
}

export default function MaintenancePermitsTab({ technicians = [] }) {
  const { hasPermission } = useAuth()
  const canCreate = hasPermission('MaintenancePermits.Create')
  const canManage = hasPermission('MaintenancePermits.Manage')
  const [permits, setPermits] = useState([])
  const [warehouses, setWarehouses] = useState([])
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [createForm, setCreateForm] = useState({
    technicianId: '',
    technicianName: '',
    warehouseId: '',
    notes: '',
    items: [{ ...EMPTY_ITEM }],
  })
  const [receivingPermit, setReceivingPermit] = useState(null)
  const [returnClassification, setReturnClassification] = useState('')
  const [returnNotes, setReturnNotes] = useState('')
  const [returnItems, setReturnItems] = useState([])

  useEffect(() => {
    getWarehouses().then((data) => setWarehouses(unwrapList(data)))
  }, [])

  useEffect(() => {
    const timer = setTimeout(loadPermits, 250)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, status])

  async function loadPermits() {
    setLoading(true)
    setError('')
    try {
      setPermits(unwrapList(await getPermits({ status: status || undefined, search: search.trim() || undefined })))
    } catch (err) {
      setError(getApiErrorMessage(err, 'تعذر تحميل أذونات التسليم.'))
    } finally {
      setLoading(false)
    }
  }

  function updateCreateItem(index, patch) {
    setCreateForm((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item),
    }))
  }

  async function submitCreate(event) {
    event.preventDefault()
    setError('')
    const invalidItem = createForm.items.some((item) =>
      !Number.isFinite(Number(item.quantity)) || Number(item.quantity) <= 0 ||
      (item.mode === 'product' && !item.product?.productId) ||
      (item.mode === 'custom' && !item.description.trim())
    )
    if (!createForm.warehouseId || !createForm.technicianName.trim() || invalidItem) {
      setError('يرجى تحديد الفني والمستودع وإكمال بيانات جميع الأصناف.')
      return
    }

    setSaving(true)
    try {
      await createPermit({
        technicianId: createForm.technicianId ? Number(createForm.technicianId) : null,
        technicianName: createForm.technicianName.trim(),
        warehouseId: Number(createForm.warehouseId),
        notes: createForm.notes,
        items: createForm.items.map((item) => ({
          productId: item.mode === 'product' ? Number(item.product.productId) : null,
          description: item.mode === 'custom' ? item.description.trim() : (item.product?.name || null),
          quantity: Number(item.quantity),
        })),
      })
      setCreateOpen(false)
      setCreateForm({ technicianId: '', technicianName: '', warehouseId: '', notes: '', items: [{ ...EMPTY_ITEM }] })
      await loadPermits()
    } catch (err) {
      setError(getApiErrorMessage(err, 'تعذر إنشاء إذن التسليم.'))
    } finally {
      setSaving(false)
    }
  }

  async function openReceive(permit) {
    setError('')
    setSaving(true)
    try {
      const detail = await getPermitById(permit.id || permit.Id)
      const items = detail.items || detail.permitItems || []
      setReceivingPermit(detail)
      setReturnClassification('')
      setReturnNotes('')
      setReturnItems(items.map((item) => {
        const quantity = Number(item.quantity || 0)
        const alreadyReturned = Number(item.quantityReturned ?? item.returnedQuantity ?? item.receivedQuantity ?? 0)
        const id = item.id ?? item.permitItemId ?? item.itemId
        return { permitItemId: id, quantityReturned: String(Math.max(quantity - alreadyReturned, 0)) }
      }))
    } catch (err) {
      setError(getApiErrorMessage(err, 'تعذر تحميل تفاصيل الإذن.'))
    } finally {
      setSaving(false)
    }
  }

  async function submitReceive(event) {
    event.preventDefault()
    if (!receivingPermit) return
    const items = returnItems
      .filter((item) => Number(item.quantityReturned) > 0)
      .map((item) => ({ permitItemId: item.permitItemId, quantityReturned: Number(item.quantityReturned) }))
    if (!returnClassification.trim() || items.length === 0) {
      setError('يرجى إدخال تصنيف الاستلام وكمية واحدة على الأقل.')
      return
    }

    setSaving(true)
    setError('')
    try {
      await receiveBackPermit(receivingPermit.id || receivingPermit.Id, {
        returnClassification: returnClassification.trim(),
        notes: returnNotes,
        items,
      })
      setReceivingPermit(null)
      await loadPermits()
    } catch (err) {
      setError(getApiErrorMessage(err, 'تعذر تسجيل استلام الأصناف.'))
    } finally {
      setSaving(false)
    }
  }

  async function handleCancel(permit) {
    const reason = window.prompt('سبب إلغاء الإذن:')
    if (reason === null) return
    if (!reason.trim()) {
      setError('اكتب سبباً لإلغاء الإذن.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await cancelPermit(permit.id || permit.Id, reason.trim())
      await loadPermits()
    } catch (err) {
      setError(getApiErrorMessage(err, 'تعذر إلغاء الإذن.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="space-y-4" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-ink">أذونات التسليم (عهدة الفنيين)</h2>
          <p className="mt-1 text-[11px] text-ink-soft">إدارة قطع الغيار والأجهزة المسلّمة للفنيين</p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => { setError(''); setCreateOpen(true) }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <Plus size={14} /> إنشاء إذن تسليم
          </button>
        )}
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
          <AlertCircle size={15} /> {error}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <label className="relative">
          <Search size={14} className="absolute right-3 top-2.5 text-ink-soft" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="بحث برقم الإذن أو اسم الفني"
            className="w-64 rounded-xl border border-border bg-surface py-2 pe-9 ps-3 text-xs outline-none focus:border-emerald-500"
          />
        </label>
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          className="rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-ink"
        >
          <option value="">كل الحالات</option>
          <option value="WithTechnician">بحوزة الفني</option>
          <option value="ReturnedAndClassified">تم الاستلام والتصنيف</option>
          <option value="Cancelled">ملغي</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-xs">
        {loading ? (
          <div className="flex justify-center py-16"><Loader2 className="animate-spin text-emerald-600" /></div>
        ) : (
          <table className="w-full min-w-[760px] text-right text-xs">
            <thead className="border-b border-border bg-canvas text-ink-soft">
              <tr>
                <th className="p-3">رقم الإذن</th>
                <th className="p-3">الفني</th>
                <th className="p-3">المستودع</th>
                <th className="p-3">الأصناف</th>
                <th className="p-3">الحالة</th>
                <th className="p-3">ملاحظات</th>
                <th className="p-3">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {permits.length === 0 ? (
                <tr><td colSpan={7} className="py-12 text-center text-ink-soft">لا توجد أذونات مطابقة</td></tr>
              ) : permits.map((permit) => {
                const permitStatus = String(permit.status || '').toLowerCase()
                const id = permit.id || permit.Id
                return (
                  <tr key={id} className="align-top hover:bg-canvas/50">
                    <td className="p-3 font-mono font-bold text-ink">#{permit.permitNumber || permit.number || id}</td>
                    <td className="p-3 font-semibold text-ink">{permit.technicianName || permit.technician?.fullName || '—'}</td>
                    <td className="p-3 text-ink-soft">{permit.warehouseName || permit.warehouse?.name || '—'}</td>
                    <td className="max-w-64 p-3 text-ink-soft">
                      <PermitItemsCell permit={permit} />
                    </td>
                    <td className="p-3"><PermitStatusBadge status={permit.status} /></td>
                    <td className="max-w-48 truncate p-3 text-ink-soft" title={permit.notes || ''}>{permit.notes || '—'}</td>
                    <td className="p-3">
                      <div className="flex gap-1.5">
                        {canManage && permitStatus === 'withtechnician' && (
                          <button
                            type="button"
                            onClick={() => openReceive(permit)}
                            disabled={saving}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[10px] font-bold text-white disabled:opacity-50"
                          >
                            <CheckCircle2 size={12} /> استلام وتصنيف
                          </button>
                        )}
                        {canManage && permitStatus === 'withtechnician' && (
                          <button
                            type="button"
                            onClick={() => handleCancel(permit)}
                            disabled={saving}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-[10px] font-bold text-rose-700 disabled:opacity-50"
                          >
                            <Ban size={12} /> إلغاء
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {createOpen && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4" onClick={() => setCreateOpen(false)}>
          <form onSubmit={submitCreate} onClick={(event) => event.stopPropagation()} className="max-h-[92vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl bg-surface p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-ink">إنشاء إذن تسليم</h3>
              <button type="button" onClick={() => setCreateOpen(false)} aria-label="إغلاق"><X size={18} /></button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-bold text-ink">
                الفني
                <select
                  value={createForm.technicianId}
                  onChange={(event) => {
                    const tech = technicians.find((row) => String(row.id || row.Id) === event.target.value)
                    setCreateForm((current) => ({
                      ...current,
                      technicianId: event.target.value,
                      technicianName: tech?.fullName || tech?.name || current.technicianName,
                    }))
                  }}
                  className="mt-1 w-full rounded-lg border border-border bg-canvas p-2 text-xs"
                >
                  <option value="">اختيار فني (اختياري)</option>
                  {technicians.map((tech) => (
                    <option key={tech.id || tech.Id} value={tech.id || tech.Id}>{tech.fullName || tech.name}</option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-bold text-ink">
                اسم الفني
                <input
                  required
                  value={createForm.technicianName}
                  onChange={(event) => setCreateForm((current) => ({ ...current, technicianName: event.target.value }))}
                  className="mt-1 w-full rounded-lg border border-border bg-canvas p-2 text-xs"
                />
              </label>
              <label className="text-xs font-bold text-ink sm:col-span-2">
                المستودع
                <select
                  required
                  value={createForm.warehouseId}
                  onChange={(event) => setCreateForm((current) => ({ ...current, warehouseId: event.target.value }))}
                  className="mt-1 w-full rounded-lg border border-border bg-canvas p-2 text-xs"
                >
                  <option value="">اختر المستودع</option>
                  {warehouses.map((warehouse) => (
                    <option key={warehouse.id || warehouse.Id} value={warehouse.id || warehouse.Id}>
                      {warehouse.name || warehouse.Name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-ink">الأصناف أو الأجهزة</span>
                <button type="button" onClick={() => setCreateForm((current) => ({ ...current, items: [...current.items, { ...EMPTY_ITEM }] }))} className="text-xs font-bold text-emerald-700">
                  + إضافة صنف
                </button>
              </div>
              {createForm.items.map((item, index) => (
                <div key={index} className="grid gap-2 rounded-xl border border-border bg-canvas p-3 sm:grid-cols-[130px_1fr_100px_90px]">
                  <select
                    value={item.mode}
                    onChange={(event) => updateCreateItem(index, { mode: event.target.value, product: null, description: '' })}
                    className="rounded-lg border border-border bg-surface p-2 text-xs"
                  >
                    <option value="product">منتج كتالوج</option>
                    <option value="custom">جهاز / وصف يدوي</option>
                  </select>
                  {item.mode === 'product' ? (
                    <ProductSearchSelect
                      value={item.product}
                      onChange={(product) => updateCreateItem(index, { product })}
                      warehouseId={createForm.warehouseId}
                      requireStock
                      placeholder={createForm.warehouseId ? 'ابحث بالاسم أو الـ SKU...' : 'اختر المستودع أولاً ثم ابحث...'}
                    />
                  ) : (
                    <input
                      required
                      value={item.description}
                      onChange={(event) => updateCreateItem(index, { description: event.target.value })}
                      placeholder="وصف الجهاز أو القطعة"
                      className="rounded-lg border border-border bg-surface p-2 text-xs"
                    />
                  )}
                  <input
                    required
                    type="number"
                    min="1"
                    value={item.quantity}
                    onChange={(event) => updateCreateItem(index, { quantity: event.target.value })}
                    aria-label="الكمية"
                    className="rounded-lg border border-border bg-surface p-2 text-xs"
                  />
                  {createForm.items.length > 1 && (
                    <button type="button" onClick={() => setCreateForm((current) => ({ ...current, items: current.items.filter((_, itemIndex) => itemIndex !== index) }))} className="rounded-lg border border-rose-200 p-2 text-[10px] font-bold text-rose-700">
                      حذف
                    </button>
                  )}
                </div>
              ))}
            </div>
            <label className="block text-xs font-bold text-ink">
              ملاحظات
              <textarea value={createForm.notes} onChange={(event) => setCreateForm((current) => ({ ...current, notes: event.target.value }))} rows={2} className="mt-1 w-full rounded-lg border border-border bg-canvas p-2 text-xs" />
            </label>
            <button type="submit" disabled={saving} className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white disabled:opacity-50">
              {saving ? 'جاري الإنشاء...' : 'حفظ إذن التسليم'}
            </button>
          </form>
        </div>
      )}

      {receivingPermit && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4" onClick={() => setReceivingPermit(null)}>
          <form onSubmit={submitReceive} onClick={(event) => event.stopPropagation()} className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-2xl bg-surface p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-ink">استلام وتصنيف الإذن #{receivingPermit.id || receivingPermit.Id}</h3>
              <button type="button" onClick={() => setReceivingPermit(null)} aria-label="إغلاق"><X size={18} /></button>
            </div>
            <div className="space-y-2">
              {returnItems.map((item, index) => {
                const permitItem = (receivingPermit.items || receivingPermit.permitItems || [])[index]
                const description = permitItem?.description || permitItem?.productName || `منتج #${permitItem?.productId || ''}`
                const remaining = Math.max(Number(permitItem?.quantity || 0) - Number(permitItem?.quantityReturned ?? permitItem?.returnedQuantity ?? 0), 0)
                return (
                  <label key={item.permitItemId} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-canvas p-3 text-xs">
                    <span className="min-w-0 font-semibold text-ink">{description}<small className="block text-ink-soft">المتبقي: {remaining}</small></span>
                    <input
                      type="number"
                      min="0"
                      max={remaining}
                      value={item.quantityReturned}
                      onChange={(event) => setReturnItems((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, quantityReturned: event.target.value } : line))}
                      className="w-24 rounded-lg border border-border bg-surface p-2 text-center font-mono"
                    />
                  </label>
                )
              })}
            </div>
            <label className="block text-xs font-bold text-ink">
              تصنيف المرتجع
              <input required value={returnClassification} onChange={(event) => setReturnClassification(event.target.value)} placeholder="مثال: صالح، تالف، يحتاج فحصاً" className="mt-1 w-full rounded-lg border border-border bg-canvas p-2 text-xs" />
            </label>
            <label className="block text-xs font-bold text-ink">
              ملاحظات التصنيف
              <textarea value={returnNotes} onChange={(event) => setReturnNotes(event.target.value)} rows={2} className="mt-1 w-full rounded-lg border border-border bg-canvas p-2 text-xs" />
            </label>
            <button type="submit" disabled={saving} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white disabled:opacity-50">
              <RotateCcw size={14} /> تأكيد الاستلام والتصنيف
            </button>
          </form>
        </div>
      )}
    </section>
  )
}