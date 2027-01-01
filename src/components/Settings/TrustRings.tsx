import { settingChanged } from '.'
import { useFetchProfile } from '@/hooks'
import { generateImageByPubkey } from '@/lib/pubkey'
import { useNostr } from '@/providers/NostrProvider'
import { IconEarth } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconEarth'
import { IconPeople2 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconPeople2'
import { IconUser } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconUser'
import { IconUserHeart } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconUserHeart'
import * as RadioGroup from '@radix-ui/react-radio-group'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

/** From the outside in: the last one is only you. */
const RINGS = [126, 96, 66]

/** Who your feed is made of, drawn as the people standing around you. */
export default function TrustRings({
  level,
  onChange
}: {
  level: number
  onChange: (level: number) => void
}) {
  const { t } = useTranslation()
  const { pubkey } = useNostr()
  const { profile } = useFetchProfile(pubkey ?? undefined)
  const [aimed, setAimed] = useState<number>()
  const shown = aimed ?? level
  const choices = [
    { icon: IconEarth, label: t('Everyone'), about: t('Show notes from everyone on Nostr') },
    {
      icon: IconPeople2,
      label: t('Network'),
      about: t('Show notes from people you follow and people they follow')
    },
    {
      icon: IconUserHeart,
      label: t('Follows'),
      about: t('Show notes only from people you directly follow')
    },
    { icon: IconUser, label: t('You'), about: t('Show only your own notes') }
  ]
  const choose = (next: number) => {
    onChange(next)
    settingChanged()
  }

  return (
    <div className="s-trust" onPointerLeave={() => setAimed(undefined)}>
      <div className="s-trust-rings" aria-hidden>
        <svg viewBox="-144 -144 288 288">
          {RINGS.map((radius, index) => (
            <circle
              key={radius}
              r={radius}
              data-on={index >= shown}
              onPointerEnter={() => setAimed(index)}
              onClick={() => choose(index)}
            />
          ))}
        </svg>
        <button
          type="button"
          tabIndex={-1}
          onPointerEnter={() => setAimed(3)}
          onClick={() => choose(3)}
        >
          <img
            src={profile?.avatar || generateImageByPubkey(pubkey ?? ''.padStart(64, '0'))}
            alt=""
          />
        </button>
      </div>
      <RadioGroup.Root
        aria-label={t('Who can appear in your feed?')}
        value={String(level)}
        onValueChange={(next) => choose(Number(next))}
      >
        {choices.map(({ icon: Icon, label, about }, index) => (
          <RadioGroup.Item key={index} value={String(index)} onPointerEnter={() => setAimed(index)}>
            <Icon />
            <span className="s-text">
              <span>{label}</span>
              <span>{about}</span>
            </span>
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
    </div>
  )
}
