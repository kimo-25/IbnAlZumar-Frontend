// File: src/utils/print/renderA4.js
import { renderComexDocument } from './renderComex'

// فاتورة A4 بأسلوب Comex التجاري (الهيدر/الجدول/الفوتر كلها في renderComex.js).
export function renderA4Invoice(invoice, customer, { issuedByName } = {}) {
  return renderComexDocument(invoice, customer, { variant: 'a4', documentTitle: 'فاتورة ضريبية', issuedByName })
}