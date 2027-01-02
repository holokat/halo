import { useMuteList } from '@/providers/MuteListProvider'
import { useNostr } from '@/providers/NostrProvider'
import { IconVolumeOff } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconVolumeOff'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

export default function MuteButton({
  pubkey,
  iconOnly = false
}: {
  pubkey: string
  iconOnly?: boolean
}) {
  const { t } = useTranslation()
  const { pubkey: accountPubkey, checkLogin } = useNostr()
  const { mutePubkeySet, changing, mutePubkey, unmutePubkey } = useMuteList()
  const [updating, setUpdating] = useState(false)
  const isMuted = useMemo(() => mutePubkeySet.has(pubkey), [mutePubkeySet, pubkey])

  if (!accountPubkey || (pubkey && pubkey === accountPubkey)) return null

  const handleMute = async (e: React.MouseEvent) => {
    e.stopPropagation()
    checkLogin(async () => {
      if (isMuted) return

      setUpdating(true)
      try {
        await mutePubkey(pubkey)
      } catch (error) {
        toast.error(`${t('Mute failed')}: ${(error as Error).message}`)
      } finally {
        setUpdating(false)
      }
    })
  }

  const handleUnmute = async (e: React.MouseEvent) => {
    e.stopPropagation()
    checkLogin(async () => {
      if (!isMuted) return

      setUpdating(true)
      try {
        await unmutePubkey(pubkey)
      } catch (error) {
        toast.error(`${t('Unmute failed')}: ${(error as Error).message}`)
      } finally {
        setUpdating(false)
      }
    })
  }

  const label = isMuted ? t('Unmute') : t('Mute')

  return (
    <button
      type="button"
      className={iconOnly ? 'q-mute' : 'q-act'}
      data-on={isMuted}
      onClick={isMuted ? handleUnmute : handleMute}
      disabled={updating || changing}
      aria-pressed={isMuted}
      aria-label={label}
      title={iconOnly ? label : undefined}
    >
      {iconOnly ? <IconVolumeOff /> : label}
    </button>
  )
}
