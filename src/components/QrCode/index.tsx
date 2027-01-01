import { useEffect, useRef } from 'react'

export default function QrCode({ value, size = 180 }: { value: string; size?: number }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(async () => {
      const { default: QRCodeStyling } = await import('qr-code-styling')
      if (cancelled) return
      // Dots are whole pixels, so draw large: at 1x a long link would shrink inside its frame.
      const pixelRatio = Math.max(window.devicePixelRatio || 1, 4)

      const qrCode = new QRCodeStyling({
        qrOptions: {
          errorCorrectionLevel: 'M'
        },
        width: size * pixelRatio,
        height: size * pixelRatio,
        data: value,
        dotsOptions: {
          color: '#000000',
          type: 'extra-rounded'
        },
        backgroundOptions: {
          color: '#ffffff'
        },
        cornersSquareOptions: {
          color: '#000000',
          type: 'extra-rounded'
        },
        cornersDotOptions: {
          color: '#000000',
          type: 'extra-rounded'
        }
      })

      if (ref.current) {
        ref.current.innerHTML = ''
        qrCode.append(ref.current)
        const canvas = ref.current.querySelector('canvas')
        if (canvas) {
          canvas.style.width = `${size}px`
          canvas.style.height = `${size}px`
          canvas.style.maxWidth = '100%'
          canvas.style.height = 'auto'
        }
      }
    }, 100)

    return () => {
      cancelled = true
      clearTimeout(timer)
      if (ref.current) ref.current.innerHTML = ''
    }
  }, [value, size])

  return (
    <div className="rounded-lg overflow-hidden p-2 bg-white">
      <div ref={ref} />
    </div>
  )
}
