import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const Roles = Object.freeze({
  ADMIN: 'Admin',
  ANALYST: 'Analyst',
  VIEWER: 'Viewer',
})

const normalizeRole = (role) => {
  const value = String(role || '').trim()
  return Object.values(Roles).includes(value) ? value : Roles.VIEWER
}

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,

      setSession: ({ accessToken, user }) => {
        set({
          accessToken: accessToken || null,
          user: user
            ? {
                ...user,
                role: normalizeRole(user.role),
              }
            : null,
        })
      },

      setUser: (user) =>
        set({
          user: user
            ? {
                ...user,
                role: normalizeRole(user.role),
              }
            : null,
        }),

      logout: () => set({ user: null, accessToken: null }),

      isAuthenticated: () => Boolean(get().accessToken && get().user),

      hasRole: (...roles) => {
        const role = get().user?.role
        return role ? roles.includes(role) : false
      },
    }),
    {
      name: 'zorvyn.session',
      version: 2,
      partialize: (state) => ({ user: state.user, accessToken: state.accessToken }),
      migrate: (persistedState) => {
        // v1 stored a demo user without an access token.
        if (!persistedState || typeof persistedState !== 'object') {
          return { user: null, accessToken: null }
        }
        const state = persistedState
        if (!state.accessToken) return { user: null, accessToken: null }
        return state
      },
    }
  )
)
