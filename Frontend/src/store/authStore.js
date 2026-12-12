import { create } from 'zustand'

const stored = (() => {
  try {
    return JSON.parse(sessionStorage.getItem('hemogrid-auth')) || {}
  } catch {
    return {}
  }
})()

function persist(session) {
  sessionStorage.setItem('hemogrid-auth', JSON.stringify(session))
}

export const useAuthStore = create((set, get) => ({
  accessToken: stored.accessToken || null,
  refreshToken: stored.refreshToken || null,
  user: stored.user || null,
  setAuth: ({ accessToken, refreshToken, user }) => {
    const next = {
      accessToken,
      refreshToken: refreshToken ?? get().refreshToken,
      user: user ?? get().user,
    }
    persist(next)
    set(next)
  },
  setUser: (user) => {
    const next = { accessToken: get().accessToken, refreshToken: get().refreshToken, user }
    persist(next)
    set({ user })
  },
  clear: () => {
    sessionStorage.removeItem('hemogrid-auth')
    set({ accessToken: null, refreshToken: null, user: null })
  },
}))
