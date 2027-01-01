import { DEFAULT_FONT_FAMILY, FONT_FAMILIES } from '@/constants'
import storage from '@/services/local-storage.service'
import { TFontFamily } from '@/types'
import { createContext, useContext, useEffect, useState } from 'react'

type TFontFamilyContext = {
  fontFamily: TFontFamily
  setFontFamily: (family: TFontFamily) => void
}

const FontFamilyContext = createContext<TFontFamilyContext | undefined>(undefined)

export const useFontFamily = () => {
  const context = useContext(FontFamilyContext)
  if (!context) {
    throw new Error('useFontFamily must be used within a FontFamilyProvider')
  }
  return context
}

// Geist and Newsreader come with the page. Any other reading face is fetched when it is chosen.
function loadFont(name: string) {
  const id = `font-${name.replace(/ /g, '-')}`
  if (document.getElementById(id)) return
  const link = document.createElement('link')
  link.id = id
  link.rel = 'stylesheet'
  link.href = `https://fonts.googleapis.com/css2?family=${name.replace(/ /g, '+')}:wght@400;500;700&display=swap`
  document.head.append(link)
}

export function FontFamilyProvider({ children }: { children: React.ReactNode }) {
  const [fontFamily, setFontFamilyState] = useState<TFontFamily>(
    storage.getFontFamily() ?? DEFAULT_FONT_FAMILY
  )

  const setFontFamily = (family: TFontFamily) => {
    setFontFamilyState(family)
    storage.setFontFamily(family)
  }

  useEffect(() => {
    const { name, value } = FONT_FAMILIES[fontFamily]
    document.documentElement.style.setProperty('--font-read', value)
    if (fontFamily !== 'DEFAULT' && fontFamily !== 'SYSTEM' && fontFamily !== 'GEIST') {
      loadFont(name)
    }
  }, [fontFamily])

  return (
    <FontFamilyContext.Provider value={{ fontFamily, setFontFamily }}>
      {children}
    </FontFamilyContext.Provider>
  )
}
