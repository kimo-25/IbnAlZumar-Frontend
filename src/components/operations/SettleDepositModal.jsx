import { useState } from 'react'
import { settleMaintenanceDeposit } from '../../api/maintenanceIntakeApi'
import { settleDepositSchema } from '../../validators/maintenanceIntakeSchema'
import { PAYMENT_METHODS, errorMessage, formatMoney } from '../../utils/maintenance/intakeHelpers'
import IntakeModalShell, { Alert, inputClass, primaryButton } from './IntakeModalShell'

export default function SettleDepositModal({ intake, isCancelled, onClose, onSettled }) {
  const [form, setForm] = useState({ refundAsCredit: false, refundMethod: 'Cash', cancelledAction: 'Refund' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const forfeit = isCancelled && form.cancelledAction === 'Forfeit'

  async function submit(e) {
    e.preventDefault()
    const parsed = settleDepositSchema.safeParse({ ...form, refundAsCredit: !forfeit && form.refundAsCredit })
    if (!parsed.success) return setError(parsed.error.issues[0].message)
    setBusy(true)
    setError('')
    try {
      await settleMaintenanceDeposit(intake.id, parsed.data)
      onSettled()
    } catch (err) {
      setError(errorMessage(err, 'تعذرت تسوية التأمين.'))
      setBusy(false)
    }
  }

  return (
    <IntakeModalShell title={`تسوية التأمين للطلب #${intake.id}`} onClose={onClose} layer="z-[60]">
      <form onSubmit={submit} className="space-y-3 text-xs text-ink">
        <p>التأمين: <b>{formatMoney(intake.inspectionDepositAmount)}</b>، وإجمالي التكلفة: <b>{formatMoney(intake.totalCost)}</b></p>
        {isCancelled && (
          <fieldset className="flex gap-4">
            <legend className="mb-1 font-bold">قرار التذكرة الملغاة</legend>
            {[['Refund', 'رد التأمين'], ['Forfeit', 'مصادرة التأمين']].map(([value, label]) => (
              <label key={value} className="flex items-center gap-1">
                <input type="radio" checked={form.cancelledAction === value} onChange={() => setForm({ ...form, cancelledAction: value })} />
                {label}
              </label>
            ))}
          </fieldset>
        )}
        {!forfeit && (
          <>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={form.refundAsCredit} onChange={(e) => setForm({ ...form, refundAsCredit: e.target.checked })} />
              رد فرق التأمين كرصيد دائن للعميل
            </label>
            <label className="block font-bold">
              طريقة الرد
              <select className={inputClass} value={form.refundMethod} onChange={(e) => setForm({ ...form, refundMethod: e.target.value })}>
                {PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
            </label>
          </>
        )}
        <Alert error={error} />
        <button type="submit" disabled={busy} className={primaryButton}>{busy ? 'جارٍ التسوية...' : 'تأكيد التسوية'}</button>
      </form>
    </IntakeModalShell>
  )
}
