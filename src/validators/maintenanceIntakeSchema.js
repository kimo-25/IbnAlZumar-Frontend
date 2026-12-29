// File: src/validators/maintenanceIntakeSchema.js
import { z } from 'zod'

export const receiveDeviceSchema = z.object({
  deviceType: z.string().trim().min(1, 'نوع الجهاز مطلوب'),
  deviceModel: z.string().trim().min(1, 'موديل الجهاز مطلوب'),
  deviceSerial: z.string().trim(),
  accessories: z.string().trim(),
  inspectionDepositAmount: z.coerce.number({ invalid_type_error: 'أدخل مبلغاً صحيحاً' }).min(0, 'التأمين لا يمكن أن يكون سالباً'),
  paymentMethod: z.string().min(1, 'طريقة الدفع مطلوبة'),
})

export const settleDepositSchema = z.object({
  refundAsCredit: z.boolean(),
  refundMethod: z.string().min(1, 'طريقة الرد مطلوبة'),
  cancelledAction: z.enum(['Refund', 'Forfeit']),
})

export const changeStatusSchema = z.object({
  newStatus: z.number().int().min(1).max(10),
  note: z.string(),
})
