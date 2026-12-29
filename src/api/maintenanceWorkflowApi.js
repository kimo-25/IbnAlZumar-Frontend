// File: src/api/maintenanceWorkflowApi.js
import axiosInstance from './axiosInstance'

function buildMaintenanceParams({ status, technicianId, source, createdByUserId, pageNumber, pageSize } = {}) {
  const params = {}
  if (status) params.status = status
  if (technicianId) params.technicianId = technicianId
  if (source && source !== 'All') params.source = source
  if (createdByUserId) params.createdByUserId = createdByUserId
  if (pageNumber) params.pageNumber = pageNumber
  if (pageSize) params.pageSize = pageSize
  return params
}

export async function getMaintenanceTickets({ status, technicianId, source, createdByUserId, pageNumber = 1, pageSize = 100 } = {}) {
  const response = await axiosInstance.get('/maintenance-workflow', {
    params: buildMaintenanceParams({ status, technicianId, source, createdByUserId, pageNumber, pageSize }),
  })
  return response.data
}

export async function getMaintenanceRequests(filters = {}, options = {}) {
  const response = await axiosInstance.get('/Maintenance', {
    params: buildMaintenanceParams(filters),
    ...options,
  })
  return response.data
}

export async function createMaintenanceTicket(payload) {
  const formData = new FormData()

  formData.append('Description', payload.Description)
  const pickupDeliveryMethod = payload.PickupDeliveryMethod || 'InStoreDropOff'
  formData.append('PickupDeliveryMethod', pickupDeliveryMethod)
  formData.append('DeliveryMethod', pickupDeliveryMethod === 'CourierPickup' ? '2' : '1')
  formData.append('Source', payload.Source || 'InStore')

  if (payload.CustomerId !== null && payload.CustomerId !== undefined && payload.CustomerId !== '') {
    formData.append('CustomerId', String(payload.CustomerId))
  }
  if (pickupDeliveryMethod === 'CourierPickup') {
    if (payload.PickupAddress?.trim()) formData.append('PickupAddress', payload.PickupAddress.trim())
    if (payload.ShippingCost !== null && payload.ShippingCost !== undefined && payload.ShippingCost !== '') {
      formData.append('ShippingCost', String(Number(payload.ShippingCost)))
    }
  }

  if (payload.Image) formData.append('Image', payload.Image)
  if (payload.Images?.length > 1) {
    payload.Images.forEach((file) => formData.append('Images', file))
  }

  const response = await axiosInstance.post('/Maintenance', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return response.data
}

export async function getMaintenanceTicket(id) {
  const response = await axiosInstance.get(`/maintenance-workflow/${id}`)
  return response.data
}

export async function getTechnicians() {
  const response = await axiosInstance.get('/maintenance-workflow/technicians')
  return response.data
}

export async function assignTechnician(id, technicianUserId) {
  const response = await axiosInstance.post(`/maintenance-workflow/${id}/assign-technician`, { technicianUserId })
  return response.data
}

export async function changeMaintenanceStatus(id, newStatus, note) {
  const response = await axiosInstance.post(`/maintenance-workflow/${id}/status`, { newStatus, note })
  return response.data
}

export async function addMaintenanceNote(id, note) {
  const response = await axiosInstance.post(`/maintenance-workflow/${id}/notes`, { note })
  return response.data
}

export async function addMaintenancePartUsage(id, payload) {
  const response = await axiosInstance.post(`/maintenance-workflow/${id}/parts`, payload)
  return response.data
}

export async function removeMaintenancePartUsage(id, partUsageId) {
  const response = await axiosInstance.delete(`/maintenance-workflow/${id}/parts/${partUsageId}`)
  return response.data
}

export async function setMaintenanceLaborCost(id, laborCost) {
  const response = await axiosInstance.post(`/maintenance-workflow/${id}/labor-cost`, { laborCost })
  return response.data
}

export async function getMaintenanceReceipt(id) {
  const response = await axiosInstance.get(`/maintenance-workflow/${id}/receipt`)
  return response.data
}

export async function createMaintenanceRequestJson(payload) {
  const response = await axiosInstance.post('/Maintenance/json', {
    ...payload,
    isQuickPartSale: false,
    customerId: payload.customerId ? Number(payload.customerId) : null,
    pickupDeliveryMethod: payload.pickupDeliveryMethod || 'InStoreDropOff',
    source: payload.source || 'InStore',
  })
  return response.data
}
