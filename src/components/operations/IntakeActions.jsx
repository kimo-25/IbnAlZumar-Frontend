import { useState } from 'react'
import { Bell, FileText, Share2, ExternalLink } from 'lucide-react'
import { notifyMaintenanceCustomer } from '../../api/maintenanceIntakeApi'
import { generateMaintenanceInvoice, shareInvoice, resolveInvoiceLink } from '../../api/invoicesApi'
import { errorMessage } from '../../utils/maintenance/intakeHelpers'
import { Alert, primaryButton, secondaryButton } from './IntakeModalShell'

export default function IntakeActions({ requestId }) {
  const [invoiceId, setInvoiceId] = useState(null)
  const [signedLink, setSignedLink] = useState(null)
  const [share, setShare] = useState(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState({})

  async function run(action, fallback) {
    setBusy(true)
    setMessage({})
    try {
      await action()
    } catch (err) {
      setMessage({ error: errorMessage(err, fallback) })
    } finally {
      setBusy(false)
    }
  }

  const notify = () => run(async () => {
    await notifyMaintenanceCustomer(requestId)
    setMessage({ success: 'تم إرسال الإشعار للعميل.' })
  }, 'تعذر إرسال الإشعار.')

  const createInvoice = () => run(async () => {
    const invoice = await generateMaintenanceInvoice(requestId, 'A4')
    setInvoiceId(invoice?.id ?? invoice?.invoiceId ?? null)
    setSignedLink(invoice?.signedLink || null)
    setMessage({ success: 'تم إصدار الفاتورة.' })
  }, 'تعذر إصدار الفاتورة.')

  const shareLink = () => run(async () => {
    setShare(await shareInvoice(invoiceId))
    setMessage({ success: 'تمت مشاركة الفاتورة.' })
  }, 'تعذرت مشاركة الفاتورة.')

  const pdfUrl = resolveInvoiceLink(share?.signedLink || signedLink)

  return (
    <div className="space-y-2 border-t border-border pt-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={notify} className={secondaryButton}><Bell size={13} className="ml-1 inline" />إشعار العميل</button>
        <button type="button" disabled={busy || invoiceId !== null} onClick={createInvoice} className={primaryButton}><FileText size={13} className="ml-1 inline" />إصدار فاتورة A4</button>
        {invoiceId !== null && (
          <>
            {pdfUrl && (
              <a href={pdfUrl} target="_blank" rel="noreferrer" className={secondaryButton}><ExternalLink size={13} className="ml-1 inline" />فتح PDF</a>
            )}
            <button type="button" disabled={busy} onClick={shareLink} className={secondaryButton}><Share2 size={13} className="ml-1 inline" />مشاركة</button>
          </>
        )}
      </div>
      {invoiceId !== null && !pdfUrl && <p className="text-xs text-ink-soft">يظهر زر فتح PDF بعد مشاركة الفاتورة.</p>}
      {share?.expiresAt && <p className="text-xs text-ink-soft">الرابط صالح حتى {new Date(share.expiresAt).toLocaleString('ar-EG')}</p>}
      <Alert {...message} />
    </div>
  )
}
