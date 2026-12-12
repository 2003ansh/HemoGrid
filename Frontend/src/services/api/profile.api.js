import { api } from './client'

export const profileApi = {
  me: () => api.get('/users/me').then((response) => response.data),
  updateMe: (data) => api.patch('/users/me', data).then((response) => response.data),
  updateContact: (data) => api.patch('/users/me/contact', data).then((response) => response.data),
  updateLocation: (data) => api.patch('/users/me/location', data).then((response) => response.data),
  donor: () => api.get('/donors/me').then((response) => response.data),
  createDonor: (data) => api.post('/donors', data).then((response) => response.data),
  updateDonor: (data) => api.patch('/donors/me', data).then((response) => response.data),
  availability: (available) =>
    api.patch('/donors/me/availability', { available }).then((response) => response.data),
  provider: () => api.get('/providers/me').then((response) => response.data),
  openProvider: (data) => api.post('/providers', data).then((response) => response.data),
  updateProvider: (data) => api.patch('/providers/me', data).then((response) => response.data),
  addBlood: (data) => api.post('/providers/me/resources/blood', data).then((response) => response.data),
  updateBlood: (resourceId, data) =>
    api.patch(`/providers/me/resources/blood/${resourceId}`, data).then((response) => response.data),
  addOxygen: (data) => api.post('/providers/me/resources/oxygen', data).then((response) => response.data),
  updateOxygen: (resourceId, data) =>
    api.patch(`/providers/me/resources/oxygen/${resourceId}`, data).then((response) => response.data),
  addIcu: (data) => api.post('/providers/me/resources/icu', data).then((response) => response.data),
  updateIcu: (resourceId, data) =>
    api.patch(`/providers/me/resources/icu/${resourceId}`, data).then((response) => response.data),
}

export async function saveProfile(current, input) {
  let latest = null
  const name = input.name?.trim()
  if (name && name !== current.name) latest = await profileApi.updateMe({ name })

  const email = input.email?.trim()
  if (email && email !== (current.email || '')) latest = await profileApi.updateContact({ email })

  const longitudeText = String(input.longitude ?? '').trim()
  const latitudeText = String(input.latitude ?? '').trim()
  const longitude = Number(longitudeText)
  const latitude = Number(latitudeText)
  const address = input.address?.trim() ?? ''
  const hasCoords = longitudeText !== '' && latitudeText !== '' && Number.isFinite(longitude) && Number.isFinite(latitude)
  const locationChanged =
    hasCoords &&
    (longitude !== current.location?.longitude ||
      latitude !== current.location?.latitude ||
      address !== (current.address || ''))
  if (locationChanged) latest = await profileApi.updateLocation({ longitude, latitude, address })
  return latest
}
