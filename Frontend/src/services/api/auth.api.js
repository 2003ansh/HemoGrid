import { api } from './client'

export const requestOtp = ({ phone, purpose }) =>
  api.post('/auth/otp/request', { phone, purpose }).then((response) => response.data)

export const verifyOtp = ({ phone, purpose, otp, name }) => {
  const body = { phone, purpose, otp }
  if (purpose === 'REGISTER') body.name = name
  return api.post('/auth/otp/verify', body).then((response) => response.data)
}

export const logout = (refreshToken) =>
  api.post('/auth/logout', { refreshToken }).then((response) => response.data)
