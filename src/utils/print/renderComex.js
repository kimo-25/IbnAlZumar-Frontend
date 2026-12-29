// File: src/utils/print/renderComex.js
// قالب الفاتورة التجاري (أسلوب Comex): هيدر ببيانات المتجر، بيانات البائع/المشتري، جدول أصناف شامل الضريبة
// ومدة الضمان، ملخص إجماليات، وفوتر بشروط الاستبدال والضمان. بيخدم A4 و A5.
import { escapeHtml, formatMoney, formatCairoTimestamp } from './shared'
import { STORE_INFO, INVOICE_TERMS } from './storeInfo'

const money = (value) =>
  (Number(value) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function formatWarrantyDuration(months) {
  if (!months) return ''
  if (months % 12 !== 0) return `${months} شهر`
  const years = months / 12
  if (years === 1) return 'سنة'
  if (years === 2) return 'سنتان'
  return years <= 10 ? `${years} سنوات` : `${years} سنة`
}

export function getWarrantyText(item) {
  if (!item?.hasWarranty) return '—'
  if (item.isLifetimeWarranty) return 'مدى الحياة'
  const duration = formatWarrantyDuration(Number(item.warrantyMonths))
  if (!duration) return '—'
  return item.warrantyEndDate ? `${duration} (حتى ${String(item.warrantyEndDate).slice(0, 10)})` : duration
}

/** يحسب سطور الجدول: قيمة المبيعات، الضريبة (بعد توزيع الخصم بالتناسب)، والإجمالي شامل الضريبة. */
export function computeInvoiceLines(invoice) {
  const items = invoice.items || []
  const gross = items.reduce((sum, i) => sum + (Number(i.unitPrice) || 0) * (Number(i.quantity) || 0), 0)
  const subtotal = Number(invoice.subtotal) || gross
  const discount = Number(invoice.discount) || 0
  const tax = Number(invoice.tax) || 0
  const base = Math.max(subtotal - discount, 0)
  const rate = base > 0 ? tax / base : 0
  const keep = subtotal > 0 ? 1 - discount / subtotal : 1

  const lines = items.map((item) => {
    const sales = (Number(item.unitPrice) || 0) * (Number(item.quantity) || 0)
    const net = sales * keep
    const vat = net * rate
    return { item, sales, vat, totalWithVat: net + vat }
  })
  return { lines, rate, discount, tax, subtotal }
}

function partyBlock(title, rows) {
  const body = rows.filter(([, v]) => v).map(([k, v]) => `<div class="row"><span class="k">${escapeHtml(k)}</span><span class="v">${escapeHtml(v)}</span></div>`).join('')
  return `<div class="party"><div class="band">${escapeHtml(title)}</div><div class="party-body">${body}</div></div>`
}

export function renderComexDocument(invoice, customer, { variant = 'a4', documentTitle = 'فاتورة', issuedByName } = {}) {
  const a5 = variant === 'a5'
  const { lines, rate, discount, tax, subtotal } = computeInvoiceLines(invoice)
  const hasCodes = !a5 && lines.some(({ item }) => item.sku || item.code)
  const rateLabel = rate > 0.005 && rate < 0.6 ? ` (${Math.round(rate * 100)}%)` : ''
  const customerName = customer?.fullName || invoice.customerName || 'عميل نقدي'
  const phones = (STORE_INFO.phones || []).join(' / ')

  const rows = lines
    .map(({ item, sales, vat, totalWithVat }, index) => `
      <tr>
        <td class="num">${index + 1}</td>
        ${hasCodes ? `<td class="code">${escapeHtml(item.sku || item.code || '')}</td>` : ''}
        <td class="desc">${escapeHtml(item.name)}${item.sourceWarehouseName ? `<div class="sub">المستودع: ${escapeHtml(item.sourceWarehouseName)}</div>` : ''}</td>
        <td class="num">${escapeHtml(item.quantity)}</td>
        <td class="num">${money(item.unitPrice)}</td>
        <td class="num">${money(sales)}</td>
        <td class="num">${money(vat)}</td>
        <td class="num strong">${money(totalWithVat)}</td>
        <td class="warranty">${escapeHtml(getWarrantyText(item))}</td>
      </tr>`)
    .join('')

  const meta = [
    ['رقم الفاتورة', invoice.orderNumber],
    ['التاريخ', formatCairoTimestamp(invoice.createdAt)],
    ['طريقة الدفع', invoice.paymentMethod],
    ['المستودع', invoice.sourceWarehouseName],
    ['الكاشير', invoice.cashierName],
    ['المندوب', invoice.salesRepName],
    ['صدرت بواسطة', issuedByName],
  ]
    .filter(([, v]) => v)
    .map(([k, v]) => `<div class="meta-item"><span class="k">${escapeHtml(k)}</span><span class="v">${escapeHtml(v)}</span></div>`)
    .join('')

  const pageSize = a5 ? 'A5' : 'A4'
  const margin = a5 ? '7mm' : '12mm'
  const base = a5 ? 10 : 12

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8" />
<title>${escapeHtml(invoice.orderNumber)}</title>
<style>
  @page { size: ${pageSize}; margin: ${margin}; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body { font-family: 'Cairo', Arial, sans-serif; color: #111; background: #fff; font-size: ${base}px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .top { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; padding-bottom: 8px; border-bottom: 3px solid #3f4f63; margin-bottom: 10px; }
  .doc-title h1 { margin: 0; font-size: ${a5 ? 20 : 26}px; font-weight: 800; color: #1f2933; }
  .doc-title .no { margin-top: 2px; font-size: ${base}px; color: #52606d; }
  .store { text-align: left; }
  .store .name { font-size: ${a5 ? 13 : 16}px; font-weight: 800; color: #1f2933; }
  .store .line { font-size: ${base - 1}px; color: #52606d; margin-top: 1px; }
  .parties { display: flex; gap: 10px; margin-bottom: 8px; }
  .party { flex: 1; border: 1px solid #cfd4da; }
  .band { background: #3f4f63; color: #fff; font-weight: 700; padding: 3px 8px; font-size: ${base}px; }
  .party-body { padding: 5px 8px; }
  .row { display: flex; gap: 6px; padding: 1px 0; }
  .row .k, .meta-item .k { color: #52606d; white-space: nowrap; }
  .row .k::after, .meta-item .k::after { content: ' :'; }
  .row .v, .meta-item .v { font-weight: 700; }
  .meta { display: flex; flex-wrap: wrap; gap: 4px 18px; border: 1px solid #cfd4da; border-top: none; padding: 5px 8px; margin-bottom: 10px; background: #f7f8fa; }
  .meta-item { display: flex; gap: 4px; }
  table.items { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
  table.items th { background: #e4e7eb; border: 1px solid #b6bcc4; padding: ${a5 ? 3 : 5}px 4px; font-size: ${base - 1}px; font-weight: 800; text-align: center; }
  table.items td { border: 1px solid #cfd4da; padding: ${a5 ? 3 : 5}px 4px; font-size: ${base - 1}px; vertical-align: top; }
  table.items tr:nth-child(even) td { background: #fafbfc; }
  td.num { text-align: center; font-variant-numeric: tabular-nums; white-space: nowrap; }
  td.num.strong { font-weight: 800; }
  td.code { text-align: center; font-family: monospace; white-space: nowrap; }
  td.desc { text-align: right; }
  td.desc .sub { color: #7b8794; font-size: ${base - 2}px; }
  td.warranty { text-align: center; font-size: ${base - 2}px; color: #3e4c59; }
  .bottom { display: flex; justify-content: space-between; align-items: flex-start; gap: 14px; }
  .note-box { flex: 1; font-size: ${base - 1}px; color: #52606d; }
  table.totals { width: ${a5 ? 230 : 300}px; border-collapse: collapse; }
  table.totals td { border: 1px solid #cfd4da; padding: ${a5 ? 3 : 5}px 8px; font-size: ${base}px; }
  table.totals td:first-child { background: #f1f3f5; font-weight: 700; }
  table.totals td:last-child { text-align: left; font-variant-numeric: tabular-nums; }
  table.totals tr.grand td { background: #3f4f63; color: #fff; font-weight: 800; font-size: ${base + 1}px; }
  table.totals tr.disc td:last-child { color: #b91c1c; }
  .terms { margin-top: 14px; padding: 7px 10px; border: 1px dashed #9aa5b1; border-radius: 4px; font-size: ${base - 1}px; line-height: 1.7; text-align: center; color: #323f4b; }
  .sign { display: flex; justify-content: space-between; margin-top: ${a5 ? 22 : 40}px; font-size: ${base - 1}px; }
  .sign div { width: 40%; border-top: 1px solid #999; text-align: center; padding-top: 4px; }
  .thanks { text-align: center; margin-top: 10px; font-size: ${base - 2}px; color: #7b8794; }
  tr { page-break-inside: avoid; }
  @media print { .no-print { display: none; } }
</style>
</head>
<body onload="window.focus()">
  <div class="top">
    <div class="doc-title">
      <h1>${escapeHtml(documentTitle)}</h1>
      <div class="no">رقم: <strong>${escapeHtml(invoice.orderNumber)}</strong></div>
    </div>
    <div class="store">
      <div class="name">${escapeHtml(STORE_INFO.name)}</div>
      ${STORE_INFO.address ? `<div class="line">${escapeHtml(STORE_INFO.address)}</div>` : ''}
      ${phones ? `<div class="line" dir="ltr">${escapeHtml(phones)}</div>` : ''}
      ${STORE_INFO.taxNumber ? `<div class="line">رقم التسجيل الضريبي: ${escapeHtml(STORE_INFO.taxNumber)}</div>` : ''}
      ${STORE_INFO.commercialRegister ? `<div class="line">السجل التجاري: ${escapeHtml(STORE_INFO.commercialRegister)}</div>` : ''}
    </div>
  </div>

  <div class="parties">
    ${partyBlock('البائع', [['الاسم', STORE_INFO.name], ['العنوان', STORE_INFO.address], ['الهاتف', phones], ['رقم التسجيل', STORE_INFO.taxNumber]])}
    ${partyBlock('المشتري', [['الاسم', customerName], ['الهاتف', customer?.phone || invoice.customerPhone], ['العنوان', customer?.address]])}
  </div>
  <div class="meta">${meta}</div>

  <table class="items">
    <thead>
      <tr>
        <th>م</th>
        ${hasCodes ? '<th>كود الصنف</th>' : ''}
        <th>الصنف / الوصف</th>
        <th>الكمية</th>
        <th>سعر الوحدة</th>
        <th>قيمة المبيعات</th>
        <th>الضريبة${rateLabel}</th>
        <th>الإجمالي شامل الضريبة</th>
        <th>الضمان</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>

  <div class="bottom">
    <div class="note-box">${discount > 0 ? 'الضريبة والإجمالي في الجدول محسوبان بعد توزيع الخصم بالتناسب على الأصناف.' : ''}</div>
    <table class="totals">
      <tr><td>إجمالي المبيعات</td><td>${money(subtotal)} EGP</td></tr>
      ${discount > 0 ? `<tr class="disc"><td>الخصم</td><td>- ${money(discount)} EGP</td></tr>` : ''}
      ${invoice.shippingCost ? `<tr><td>الشحن</td><td>${money(invoice.shippingCost)} EGP</td></tr>` : ''}
      <tr><td>ضريبة القيمة المضافة${rateLabel}</td><td>${money(tax)} EGP</td></tr>
      <tr class="grand"><td>الإجمالي النهائي</td><td>${money(invoice.total)} EGP</td></tr>
    </table>
  </div>

  <div class="terms">${escapeHtml(INVOICE_TERMS)}</div>
  <div class="sign"><div>توقيع العميل</div><div>توقيع الموظف المسؤول</div></div>
  <div class="thanks">شكراً لتعاملكم معنا — ${escapeHtml(STORE_INFO.shortName)}</div>
</body>
</html>`
}