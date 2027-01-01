import { createContext, useContext } from 'react'

export type TNotificationContext = {
  hasNewNotification: boolean
  /** How many are waiting, as you would say it: "3" or "10+". */
  newNotificationCount: string
  getNotificationsSeenAt: () => number
  isNotificationRead: (id: string) => boolean
  markNotificationAsRead: (id: string) => void
}

export const NotificationContext = createContext<TNotificationContext | undefined>(undefined)

export const useNotification = () => {
  const context = useContext(NotificationContext)
  if (!context) {
    throw new Error('useNotification must be used within a NotificationProvider')
  }
  return context
}
