// File: src/api/maintenanceIntakeApi.js
import axiosInstance from './axiosInstance'

const base = (id) => `/maintenance-intake/${id}`

export async function getMaintenanceIntake(id) {
  return (await axiosInstance.get(base(id))).data
}

export async function receiveMaintenanceDevice(id, payload) {
  return (await axiosInstance.put(`${base(id)}/receive`, payload)).data
}

export async function settleMaintenanceDeposit(id, payload) {
  return (await axiosInstance.post(`${base(id)}/settle-deposit`, payload)).data
}

export async function notifyMaintenanceCustomer(id) {
  return (await axiosInstance.post(`${base(id)}/notify`)).data
}
