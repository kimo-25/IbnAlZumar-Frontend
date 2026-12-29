// File: src/utils/print/renderA5.js
import { renderComexDocument } from './renderComex'

export function renderA5Document(invoice, customer, { documentTitle = 'إذن تسليم', issuedByName } = {}) {
  return renderComexDocument(invoice, customer, { variant: 'a5', documentTitle, issuedByName })
}