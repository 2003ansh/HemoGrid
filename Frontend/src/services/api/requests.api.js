import { api } from './client'

export const UNITS_BY_CATEGORY = {
  BLOOD: ['UNIT'],
  OXYGEN: ['CYLINDER', 'LITER'],
  ICU: ['BED'],
}

export function toRequestBody(input) {
  const body = {
    category: input.category,
    quantity: Number(input.quantity),
    unit: input.unit,
    urgency: input.urgency,
    requiredBy: new Date(input.requiredBy).toISOString(),
    expiresAt: new Date(input.expiresAt).toISOString(),
    address: input.address.trim(),
    longitude: Number(input.longitude),
    latitude: Number(input.latitude),
  }
  if (input.description?.trim()) body.description = input.description.trim()
  if (input.category === 'BLOOD') body.bloodGroup = input.bloodGroup
  return body
}

export const requestsApi = {
  list: (params) => api.get('/emergency-requests', { params }).then((response) => response.data),
  open: (params) => api.get('/emergency-requests/open', { params }).then((response) => response.data),
  get: (id) => api.get(`/emergency-requests/${id}`).then((response) => response.data),
  create: (payload) =>
    api.post('/emergency-requests', toRequestBody(payload)).then((response) => response.data),
  update: (id, payload) =>
    api.patch(`/emergency-requests/${id}`, payload).then((response) => response.data),
  cancel: (id, reason) =>
    api
      .post(`/emergency-requests/${id}/cancel`, reason ? { reason } : {})
      .then((response) => response.data),
  matches: (id, radiusMeters) =>
    api
      .get(`/emergency-requests/${id}/matches`, {
        params: radiusMeters ? { radiusMeters } : undefined,
      })
      .then((response) => response.data),
  fulfillment: (id) =>
    api.get(`/emergency-requests/${id}/fulfillment`).then((response) => response.data),
  respond: (id, payload) =>
    api.post(`/emergency-requests/${id}/responses`, payload).then((response) => response.data),
  donorRespond: (id, payload) =>
    api.post(`/emergency-requests/${id}/donor-responses`, payload).then((response) => response.data),
}
