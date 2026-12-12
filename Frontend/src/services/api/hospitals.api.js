import { api } from './client'

export const hospitalsApi = {
  availability: () => api.get('/hospitals/availability').then((response) => response.data),
  mine: () => api.get('/hospitals/me/availability').then((response) => response.data),
  publish: (body) => api.put('/hospitals/me/availability', body).then((response) => response.data),
  mineRequests: () => api.get('/hospitals/requests').then((response) => response.data),
  incoming: () => api.get('/hospitals/requests/incoming').then((response) => response.data),
  create: (body) => api.post('/hospitals/requests', body).then((response) => response.data),
  decide: (id, body) => api.post(`/hospitals/requests/${id}/decision`, body).then((response) => response.data),
  cancel: (id) => api.post(`/hospitals/requests/${id}/cancel`, {}).then((response) => response.data),
}
