import { createContext, useContext, useEffect, useState } from 'react'
import { io } from 'socket.io-client'
import { useAuth } from './AuthContext'

const SocketContext = createContext(null)

export function SocketProvider({ children }) {
  const { token, isAuthenticated } = useAuth()
  const [socketState, setSocketState] = useState({ socket: null, connected: false })

  useEffect(() => {
    if (!isAuthenticated || !token) {
      return undefined
    }

    const url = import.meta.env.VITE_SOCKET_URL || window.location.origin
    const client = io(url, {
      auth: { token },
      transports: ['websocket', 'polling'],
      autoConnect: true,
    })

    client.on('connect', () => setSocketState({ socket: client, connected: true }))
    client.on('disconnect', () => setSocketState({ socket: client, connected: false }))

    return () => {
      client.disconnect()
    }
  }, [isAuthenticated, token])

  const value = isAuthenticated && token ? socketState : { socket: null, connected: false }

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSocket() {
  return useContext(SocketContext) || { socket: null, connected: false }
}
