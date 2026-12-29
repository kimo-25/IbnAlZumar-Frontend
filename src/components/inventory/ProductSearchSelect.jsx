// File: src/components/inventory/ProductSearchSelect.jsx
import { useEffect, useRef, useState } from 'react'
import { Loader2, Search, X } from 'lucide-react'
import { getStockLevels } from '../../api/inventoryApi'

/**
 * مربع بحث سريع عن منتج بالاسم أو الـ SKU (نفس منطق صفحة نقل المخزون) بدل القائمة المنسدلة الطويلة.
 *
 * Props:
 *  - value: { productId, name, sku } | null   المنتج المختار حالياً
 *  - onChange(product | null)                  product = { productId, name, sku, quantityOnHand }
 *  - warehouseId: لو اتحدد بيظهر الرصيد المتاح في المخزن ده
 *  - requireStock: لو true بيمنع اختيار الأصناف اللي رصيدها صفر
 */
export default function ProductSearchSelect({
  value,
  onChange,
  warehouseId,
  requireStock = false,
  placeholder = 'ابحث بالاسم أو الـ SKU...',
  disabled = false,
  required = false,
}) {
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(false)
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const boxRef = useRef(null)

  useEffect(() => {
    if (!open) return
    setLoading(true)
    let cancelled = false
    const timer = setTimeout(() => {
      getStockLevels({ warehouseId: warehouseId || undefined, search: search.trim() || undefined })
        .then((data) => { if (!cancelled) setResults(Array.isArray(data) ? data : []) })
        .finally(() => { if (!cancelled) setLoading(false) })
    }, 250)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [open, search, warehouseId])

  useEffect(() => {
    function onDocClick(event) {
      if (boxRef.current && !boxRef.current.contains(event.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  function pick(product) {
    if (requireStock && warehouseId && product.quantityOnHand <= 0) return
    onChange?.({
      productId: product.productId,
      name: product.productNameAr || product.productName,
      sku: product.sku,
      quantityOnHand: product.quantityOnHand,
    })
    setSearch('')
    setOpen(false)
  }

  function onKeyDown(event) {
    if (event.key === 'Escape') setOpen(false)
    if (event.key === 'Enter' && open && results.length > 0) {
      event.preventDefault() // ما نبعتش الفورم
      pick(results[0])
    }
  }

  if (value?.productId) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-xs">
        <span className="min-w-0">
          <strong className="block truncate text-emerald-900">{value.name}</strong>
          {value.sku && <span className="font-mono text-[10px] text-emerald-700">{value.sku}</span>}
        </span>
        {!disabled && (
          <button type="button" onClick={() => onChange?.(null)} className="shrink-0 rounded p-1 text-rose-600 hover:bg-rose-50" aria-label="إزالة المنتج">
            <X size={14} />
          </button>
        )}
      </div>
    )
  }

  return (
    <div ref={boxRef} className="relative">
      <Search size={13} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-soft" />
      <input
        type="text"
        value={search}
        disabled={disabled}
        required={required}
        onChange={(event) => { setSearch(event.target.value); setOpen(true) }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        autoComplete="off"
        className="w-full rounded-lg border border-border bg-surface py-2 pe-8 ps-2 text-xs outline-none focus:border-emerald-500 disabled:opacity-60"
      />
      {open && (
        <div className="absolute z-30 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-border bg-surface shadow-lg">
          {loading ? (
            <div className="flex items-center justify-center gap-2 p-3 text-xs text-ink-soft"><Loader2 size={13} className="animate-spin" /> جاري البحث...</div>
          ) : results.length === 0 ? (
            <div className="p-3 text-center text-xs text-ink-soft">لا توجد أصناف مطابقة</div>
          ) : (
            results.map((product) => {
              const blocked = requireStock && warehouseId && product.quantityOnHand <= 0
              return (
                <button
                  type="button"
                  key={product.productId}
                  onClick={() => pick(product)}
                  disabled={blocked}
                  className="flex w-full items-center justify-between gap-2 border-b border-border/60 px-3 py-2 text-right text-xs last:border-0 hover:bg-canvas disabled:opacity-40"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-bold text-ink">{product.productNameAr || product.productName}</span>
                    <span className="font-mono text-[10px] text-ink-soft">{product.sku}</span>
                  </span>
                  {warehouseId ? (
                    <span className={`shrink-0 font-mono text-[11px] font-bold ${product.quantityOnHand <= 0 ? 'text-rose-500' : 'text-ink-soft'}`}>
                      {product.quantityOnHand} متاح
                    </span>
                  ) : null}
                </button>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}