import { IconCamera1 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconCamera1'
import { IconChainLink1 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconChainLink1'
import BackArrow from '@/components/BackArrow'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { DEFAULT_NOSTRCONNECT_RELAY } from '@/constants'
import { useNostr } from '@/providers/NostrProvider'
import { generateSecretKey, getPublicKey } from 'nostr-tools'
import { createNostrConnectURI, NostrConnectParams } from 'nostr-tools/nip46'
import QrScanner from 'qr-scanner'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import QrCode from '../QrCode'

export default function NostrConnectLogin({
  back,
  onLoginSuccess
}: {
  back: () => void
  onLoginSuccess: () => void
}) {
  const { t } = useTranslation()
  const { nostrConnectionLogin, bunkerLogin } = useNostr()
  const [pending, setPending] = useState(false)
  const [bunkerInput, setBunkerInput] = useState('')
  const [copied, setCopied] = useState(false)
  const [errMsg, setErrMsg] = useState<string | null>(null)
  const [nostrConnectionErrMsg, setNostrConnectionErrMsg] = useState<string | null>(null)
  const qrContainerRef = useRef<HTMLDivElement>(null)
  const [qrCodeSize, setQrCodeSize] = useState(100)
  const [isScanning, setIsScanning] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const qrScannerRef = useRef<QrScanner | null>(null)
  const qrScannerCheckTimerRef = useRef<NodeJS.Timeout | null>(null)

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setBunkerInput(e.target.value)
    if (errMsg) setErrMsg(null)
  }

  const handleLogin = (bunker: string = bunkerInput) => {
    const _bunker = bunker.trim()
    if (_bunker.trim() === '') return

    setPending(true)
    bunkerLogin(_bunker)
      .then(() => onLoginSuccess())
      .catch((err) => setErrMsg(err.message || 'Login failed'))
      .finally(() => setPending(false))
  }

  const [loginDetails] = useState(() => {
    const newPrivKey = generateSecretKey()
    const newMeta: NostrConnectParams = {
      clientPubkey: getPublicKey(newPrivKey),
      relays: DEFAULT_NOSTRCONNECT_RELAY,
      secret: Math.random().toString(36).substring(7),
      name: document.location.host,
      url: document.location.origin
    }
    const newConnectionString = createNostrConnectURI(newMeta)
    return {
      privKey: newPrivKey,
      connectionString: newConnectionString
    }
  })

  useLayoutEffect(() => {
    const calculateQrSize = () => {
      if (qrContainerRef.current) {
        const containerWidth = qrContainerRef.current.offsetWidth
        const desiredSizeBasedOnWidth = Math.min(containerWidth - 16, containerWidth)
        const newSize = Math.max(100, Math.min(desiredSizeBasedOnWidth, 260))
        setQrCodeSize(newSize)
      }
    }

    calculateQrSize()

    const resizeObserver = new ResizeObserver(calculateQrSize)
    if (qrContainerRef.current) {
      resizeObserver.observe(qrContainerRef.current)
    }

    return () => {
      if (qrContainerRef.current) {
        resizeObserver.unobserve(qrContainerRef.current)
      }
      resizeObserver.disconnect()
    }
  }, [])

  useEffect(() => {
    if (!loginDetails.privKey || !loginDetails.connectionString) return
    setNostrConnectionErrMsg(null)
    nostrConnectionLogin(loginDetails.privKey, loginDetails.connectionString)
      .then(() => onLoginSuccess())
      .catch((err) => {
        console.error('NostrConnectionLogin Error:', err)
        setNostrConnectionErrMsg(
          err.message ? `${err.message}. Please reload.` : 'Connection failed. Please reload.'
        )
      })
  }, [loginDetails, nostrConnectionLogin, onLoginSuccess])

  const copyConnectionString = async () => {
    if (!loginDetails.connectionString) return

    navigator.clipboard.writeText(loginDetails.connectionString)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const startQrScan = async () => {
    try {
      setIsScanning(true)
      setErrMsg(null)

      // Wait for next render cycle to ensure video element is in DOM
      await new Promise((resolve) => setTimeout(resolve, 100))

      if (!videoRef.current) {
        throw new Error('Video element not found')
      }

      const hasCamera = await QrScanner.hasCamera()
      if (!hasCamera) {
        throw new Error('No camera found')
      }

      const qrScanner = new QrScanner(
        videoRef.current,
        (result) => {
          setBunkerInput(result.data)
          stopQrScan()
          handleLogin(result.data)
        },
        {
          highlightScanRegion: true,
          highlightCodeOutline: true,
          preferredCamera: 'environment'
        }
      )

      qrScannerRef.current = qrScanner
      await qrScanner.start()

      // Check video feed after a delay
      qrScannerCheckTimerRef.current = setTimeout(() => {
        if (
          videoRef.current &&
          (videoRef.current.videoWidth === 0 || videoRef.current.videoHeight === 0)
        ) {
          setErrMsg('Camera feed not available')
        }
      }, 1000)
    } catch (error) {
      setErrMsg(
        `Failed to start camera: ${error instanceof Error ? error.message : 'Unknown error'}. Please check permissions.`
      )
      setIsScanning(false)
      if (qrScannerCheckTimerRef.current) {
        clearTimeout(qrScannerCheckTimerRef.current)
        qrScannerCheckTimerRef.current = null
      }
    }
  }

  const stopQrScan = () => {
    if (qrScannerRef.current) {
      qrScannerRef.current.stop()
      qrScannerRef.current.destroy()
      qrScannerRef.current = null
    }
    setIsScanning(false)
    if (qrScannerCheckTimerRef.current) {
      clearTimeout(qrScannerCheckTimerRef.current)
      qrScannerCheckTimerRef.current = null
    }
  }

  useEffect(() => {
    return () => {
      stopQrScan()
    }
  }, [])

  return (
    <div className="relative">
      <BackArrow onClick={back} />
      <h2 className="l-title">
        {t('Scan with your signer', { defaultValue: 'Scan with your signer' })}
      </h2>
      <div className="l-scan">
        <div ref={qrContainerRef}>
          <a href={loginDetails.connectionString} aria-label="Open with Nostr signer app">
            <QrCode size={qrCodeSize} value={loginDetails.connectionString} />
          </a>
        </div>
        <div>
          <p>
            Use an app such as{' '}
            <a
              href="https://github.com/ZharlieW/Aegis/releases"
              target="_blank"
              rel="noreferrer"
              className="q-word"
            >
              Aegis
            </a>{' '}
            or{' '}
            <a
              href="https://greenart7c3.com/#download"
              target="_blank"
              rel="noreferrer"
              className="q-word"
            >
              Amber
            </a>
            . Your key never leaves it.
          </p>
          <button type="button" className="l-small mt-2" onClick={copyConnectionString}>
            <IconChainLink1 size={19} />
            {copied
              ? t('Copied!')
              : t('Copy the link instead', { defaultValue: 'Copy the link instead' })}
          </button>
        </div>
      </div>
      {nostrConnectionErrMsg && (
        <div className="mt-4 text-destructive" role="alert">
          {nostrConnectionErrMsg}
        </div>
      )}

      <form
        className="mt-8"
        onSubmit={(e) => {
          e.preventDefault()
          handleLogin()
        }}
      >
        <div className="grid gap-2">
          <Label htmlFor="bunker-input">Or paste a link from your signer</Label>
          <Input
            id="bunker-input"
            placeholder="bunker://"
            value={bunkerInput}
            onChange={handleInputChange}
            aria-invalid={!!errMsg}
          />
          {errMsg && (
            <div className="text-destructive" role="alert">
              {errMsg}
            </div>
          )}
        </div>
        <div className="l-new mt-5">
          <button type="submit" className="l-go" disabled={pending || !bunkerInput.trim()}>
            {pending ? t('Connecting', { defaultValue: 'Connecting' }) : t('Login')}
          </button>
          <button type="button" className="l-small" onClick={startQrScan} disabled={pending}>
            <IconCamera1 size={19} />
            {t('Use the camera', { defaultValue: 'Use the camera' })}
          </button>
        </div>
      </form>

      <div
        className={
          isScanning ? 'absolute inset-0 overflow-hidden rounded-xl bg-background' : 'hidden'
        }
      >
        <video ref={videoRef} className="h-full w-full object-cover" autoPlay playsInline muted />
        <button type="button" className="l-go absolute bottom-4 start-4" onClick={stopQrScan}>
          {t('Cancel')}
        </button>
      </div>
    </div>
  )
}
