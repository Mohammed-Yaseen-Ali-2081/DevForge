import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api, getStoredToken, setStoredToken } from '../api/client'

const AuthContext = createContext(null)

const PROJECT_ADMIN_ROLES = ['ORG_OWNER', 'MANAGER', 'PROJECT_MANAGER']
const LEADERSHIP_ROLES = ['ORG_OWNER', 'MANAGER', 'PROJECT_MANAGER', 'TEAM_LEAD']
const MANAGEMENT_ROLES = ['ORG_OWNER', 'MANAGER']

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(() => getStoredToken())
  const [loading, setLoading] = useState(Boolean(getStoredToken()))

  useEffect(() => {
    let active = true
    async function loadUser() {
      if (!token) {
        setLoading(false)
        return
      }
      try {
        const res = await api.get('/auth/me')
        if (active) setUser(res.data.user)
      } catch {
        setStoredToken(null)
        if (active) {
          setToken(null)
          setUser(null)
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    loadUser()
    return () => {
      active = false
    }
  }, [token])

  const login = useCallback(async (email, password) => {
    const res = await api.post('/auth/login', { email, password })
    setStoredToken(res.data.token)
    setToken(res.data.token)
    setUser(res.data.user)
    return res.data.user
  }, [])

  const register = useCallback(async ({ organizationName, name, email, password }) => {
    const res = await api.post('/auth/register', {
      organizationName,
      name,
      email,
      password,
    })
    setStoredToken(res.data.token)
    setToken(res.data.token)
    setUser(res.data.user)
    return res.data.user
  }, [])

  const logout = useCallback(() => {
    setStoredToken(null)
    setToken(null)
    setUser(null)
  }, [])

  const role = user?.role
  const value = {
    user,
    token,
    loading,
    isAuthenticated: Boolean(user),
    isManagement: MANAGEMENT_ROLES.includes(role),
    isProjectAdmin: PROJECT_ADMIN_ROLES.includes(role),
    isLead: LEADERSHIP_ROLES.includes(role),
    login,
    register,
    logout,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
