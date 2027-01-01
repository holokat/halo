import { createContext, useContext, useEffect, useState } from 'react'

type TScreenSizeContext = {
  isSmallScreen: boolean
  isLargeScreen: boolean
}

const ScreenSizeContext = createContext<TScreenSizeContext | undefined>(undefined)

export const useScreenSize = () => {
  const context = useContext(ScreenSizeContext)
  if (!context) {
    throw new Error('useScreenSize must be used within a ScreenSizeProvider')
  }
  return context
}

const read = () => ({
  isSmallScreen: window.innerWidth <= 768,
  isLargeScreen: window.innerWidth >= 1280
})

export function ScreenSizeProvider({ children }: { children: React.ReactNode }) {
  const [size, setSize] = useState(read)

  // The layout follows the window, so a narrow desktop window gets the phone layout.
  useEffect(() => {
    const update = () => {
      const next = read()
      setSize((current) =>
        current.isSmallScreen === next.isSmallScreen && current.isLargeScreen === next.isLargeScreen
          ? current
          : next
      )
    }
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])

  return <ScreenSizeContext.Provider value={size}>{children}</ScreenSizeContext.Provider>
}
