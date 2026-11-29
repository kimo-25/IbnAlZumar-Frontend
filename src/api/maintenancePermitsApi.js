// File: src/api/maintenancePermitsApi.js
// أذونات تسليم مركز الصيانة (عهدة الفنيين) — /api/maintenance-permits
// ملاحظة تعاقدية: اسم حقل الوصف في عنصر الإذن وفق DTO الخلفية هو `description`
// أي: items: [{ productId?, description, quantity }]
import axiosInstance from './axiosInstance'

export async function getPermits({ status, technicianId, search } = {}) {
  const response = await axiosInstance.get('/maintenance-permits', {
    params: { status, technicianId, search },
  })
  return response.data
}

export async function getPermitById(id) {
  const response = await axiosInstance.get(`/maintenance-permits/${id}`)
  return response.data
}

// payload: { technicianId?, technicianName, warehouseId, notes?,
//            items: [{ productId?, description, quantity }] }
export async function createPermit(payload) {
  const items = (payload.items || []).map((item) => ({
    productId: item.productId ?? null,
    // Backend DTO field is `description`.
    description: item.description ?? null,
    quantity: Number(item.quantity) || 0,
  }))

  const response = await axiosInstance.post('/maintenance-permits', {
    technicianId: payload.technicianId ?? null,
    technicianName: payload.technicianName,
    warehouseId: payload.warehouseId,
    notes: payload.notes || null,
    items,
  })
  return response.data
}

// payload: { returnClassification?, notes?, items?: [{ permitItemId, quantityReturned }] }
export async function receiveBackPermit(id, payload = {}) {
  const response = await axiosInstance.post(`/maintenance-permits/${id}/receive-back`, {
    returnClassification: payload.returnClassification ?? null,
    notes: payload.notes || null,
    items: (payload.items || []).map((it) => ({
      permitItemId: it.permitItemId,
      quantityReturned: Number(it.quantityReturned) || 0,
    })),
  })
  return response.data
}

export async function cancelPermit(id, reason) {
  const response = await axiosInstance.post(`/maintenance-permits/${id}/cancel`, { reason })
  return response.data
}
