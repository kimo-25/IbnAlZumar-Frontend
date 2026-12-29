import { useCallback, useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { getMaintenanceIntake, receiveMaintenanceDevice } from '../../api/maintenanceIntakeApi'
import { changeMaintenanceStatus } from '../../api/maintenanceWorkflowApi'
import { changeStatusSchema, receiveDeviceSchema } from '../../validators/maintenanceIntakeSchema'
import { useAuth } from '../../context/AuthContext'
import { normalizeRole } from '../../utils/roles'
import {
  NEXT_STATUSES, PAYMENT_METHODS, errorMessage, formatMoney, getDepositMeta, getStatusMeta,
} from '../../utils/maintenance/intakeHelpers'
import IntakeModalShell, { Alert, inputClass, primaryButton, secondaryButton } from './IntakeModalShell'
import SettleDepositModal from './SettleDepositModal'
import IntakeActions from './IntakeActions'

const SETTLE_ROLES = ['ADMIN', 'SUPERADMIN', 'STOREOWNER', 'MANAGER', 'CASHIER']
const FIELDS = [['deviceType', 'نوع الجهاز'], ['deviceModel', 'الموديل'], ['deviceSerial', 'الرقم التسلسلي'], ['accessories', 'الملحقات']]

export default function MaintenanceIntakeModal({ requestId, onClose, onChanged }) {
  const { role } = useAuth()
  const roleKey = String(normalizeRole(role) || '').toUpperCase().replace(/[\s_]/g, '')
  const [intake, setIntake] = useState(null)
  const [form, setForm] = useState(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState({})
  const [settling, setSettling] = useState(false)

  const load = useCallback(async () => {
    try {
      const data = await getMaintenanceIntake(requestId)
      setIntake(data)
      setForm({
        ...Object.fromEntries(FIELDS.map(([key]) => [key, data[key] || ''])),
        inspectionDepositAmount: data.inspectionDepositAmount ?? 0,
        paymentMethod: 'Cash',
      })
    } catch (err) {
      setMessage({ error: errorMessage(err, 'تعذر تحميل بيانات الاستلام.') })
    }
  }, [requestId])

  useEffect(() => { load() }, [load])

  async function refresh(success) {
    setMessage({ success })
    await load()
    onChanged?.()
  }

  async function mutate(action, success, fallback) {
    setBusy(true)
    setMessage({})
    try {
      await action()
      await refresh(success)
    } catch (err) {
      setMessage({ error: errorMessage(err, fallback) })
    } finally {
      setBusy(false)
    }
  }

  const deposit = getDepositMeta(intake?.depositStatus)
  const status = getStatusMeta(intake?.status)
  const depositLocked = Boolean(deposit.key) || Number(intake?.inspectionDepositAmount) > 0

  function receive(e) {
    e.preventDefault()
    const parsed = receiveDeviceSchema.safeParse({
      ...form,
      inspectionDepositAmount: depositLocked ? intake.inspectionDepositAmount : form.inspectionDepositAmount,
    })
    if (!parsed.success) return setMessage({ error: parsed.error.issues[0].message })
    mutate(() => receiveMaintenanceDevice(requestId, parsed.data), 'تم حفظ بيانات الاستلام.', 'تعذر حفظ الاستلام.')
  }

  function moveTo(next) {
    const parsed = changeStatusSchema.safeParse({ newStatus: getStatusMeta(next).code, note: '' })
    if (!parsed.success) return setMessage({ error: parsed.error.issues[0].message })
    mutate(() => changeMaintenanceStatus(requestId, parsed.data.newStatus, parsed.data.note), 'تم تغيير الحالة.', 'تعذر تغيير الحالة.')
  }

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  return (
    <IntakeModalShell title={`استلام الجهاز والتأمين للطلب #${requestId}`} onClose={onClose}>
      {!intake && !message.error && <Loader2 className="mx-auto animate-spin text-emerald-700" />}
      {intake && form && (
        <>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <b className="text-ink">{intake.customerName || 'عميل غير مسجل'}</b>
            <span dir="ltr" className="text-ink-soft">{intake.customerPhone}</span>
            <span className={`rounded-full border px-2 py-0.5 font-bold ${status.bg} ${status.text} ${status.border}`}>{status.label}</span>
            <span className={`rounded-full border px-2 py-0.5 font-bold ${deposit.bg} ${deposit.text} ${deposit.border}`}>التأمين: {deposit.label}</span>
          </div>
          <p className="text-xs text-ink-soft" dir="auto">{intake.problemDescription}</p>

          <dl className="grid grid-cols-2 gap-2 rounded-xl bg-canvas p-3 text-xs sm:grid-cols-3">
            {[
              ['المستلم', intake.receivedByName || '-'],
              ['وقت الاستلام', intake.receivedAt ? new Date(intake.receivedAt).toLocaleString('ar-EG') : '-'],
              ['مبلغ التأمين', formatMoney(intake.inspectionDepositAmount)],
              ['المردود من التأمين', formatMoney(intake.depositRefundAmount)],
              ['إجمالي التكلفة', formatMoney(intake.totalCost)],
              ['المتبقي', formatMoney(intake.balanceDue)],
            ].map(([label, value]) => (
              <div key={label}><dt className="text-ink-soft">{label}</dt><dd className="font-bold text-ink">{value}</dd></div>
            ))}
          </dl>

          <form onSubmit={receive} className="grid gap-2 text-xs font-bold text-ink sm:grid-cols-2">
            {FIELDS.map(([key, label]) => (
              <label key={key}>{label}<input className={inputClass} value={form[key]} onChange={set(key)} /></label>
            ))}
            <label>
              تأمين الفحص (ج.م){depositLocked && ' - مسجل ولا يمكن تعديله'}
              <input type="number" min="0" step="0.01" className={inputClass} readOnly={depositLocked} value={form.inspectionDepositAmount} onChange={set('inspectionDepositAmount')} />
            </label>
            <label>
              طريقة الدفع
              <select className={inputClass} value={form.paymentMethod} onChange={set('paymentMethod')}>
                {PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
            </label>
            <button type="submit" disabled={busy} className={`${primaryButton} sm:col-span-2`}>حفظ الاستلام</button>
          </form>

          <div className="flex flex-wrap gap-2">
            {(NEXT_STATUSES[status.key] || []).map((next) => (
              <button key={next} type="button" disabled={busy} className={secondaryButton}
                onClick={() => moveTo(next)}>
                نقل إلى: {getStatusMeta(next).label}
              </button>
            ))}
            {deposit.key === 'Held' && SETTLE_ROLES.includes(roleKey) && (
              <button type="button" disabled={busy} onClick={() => setSettling(true)} className={secondaryButton}>تسوية التأمين</button>
            )}
          </div>
          <IntakeActions requestId={requestId} />
        </>
      )}
      <Alert {...message} />
      {settling && (
        <SettleDepositModal
          intake={intake}
          isCancelled={status.key === 'Cancelled'}
          onClose={() => setSettling(false)}
          onSettled={() => { setSettling(false); refresh('تمت تسوية التأمين.') }}
        />
      )}
    </IntakeModalShell>
  )
}
