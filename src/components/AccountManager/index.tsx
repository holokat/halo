import { IconArrowRight } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconArrowRight'
import { IconArrowUpRight } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconArrowUpRight'
import { IconEyeOpen } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconEyeOpen'
import { IconKey1 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconKey1'
import { IconPeopleAdd } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconPeopleAdd'
import { IconPhoneDynamicIsland } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconPhoneDynamicIsland'
import { IconPuzzle } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconPuzzle'
import { isDevEnv } from '@/lib/utils'
import { useNostr } from '@/providers/NostrProvider'
import { ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'
import BackArrow from '../BackArrow'
import GenerateNewAccount from './GenerateNewAccount'
import HaloStage, { TStageIcon } from './HaloStage'
import NostrConnectLogin from './NostrConnectionLogin'
import NpubLogin from './NpubLogin'
import SignupOnboarding from './SignupOnboarding'
import SwitchAccount from './SwitchAccount'

type TAccountManagerPage =
  | 'switch'
  | 'signer'
  | 'generate'
  | 'npub'
  | 'signup'
  | 'no-extension'
  | null

const PAGE_ICONS: Partial<Record<NonNullable<TAccountManagerPage>, TStageIcon>> = {
  signer: IconPhoneDynamicIsland,
  generate: IconKey1,
  npub: IconEyeOpen,
  signup: IconPeopleAdd,
  'no-extension': IconPuzzle
}

export default function AccountManager({
  close,
  withArt = false
}: {
  close?: () => void
  withArt?: boolean
}) {
  const { accounts, account } = useNostr()
  const [page, setPage] = useState<TAccountManagerPage>(accounts.length > 0 ? 'switch' : null)
  const [pointedAt, setPointedAt] = useState<TStageIcon>()
  const [person, setPerson] = useState<string>()
  const [waiting, setWaiting] = useState(false)
  const [making, setMaking] = useState(false)
  const open = (next: TAccountManagerPage) => {
    setPage(next)
    setPointedAt(undefined)
  }
  const back = () => open(null)
  const switching = page === 'switch'
  const done = () => close?.()

  return (
    <div
      className="l-login"
      data-art={withArt}
      data-step={switching ? undefined : (page ?? undefined)}
      data-making={making}
      onClick={(e) => e.stopPropagation()}
    >
      {withArt && (
        <HaloStage
          icon={making ? undefined : page ? PAGE_ICONS[page] : pointedAt}
          person={switching ? (person ?? account?.pubkey) : undefined}
          waiting={page === 'signer' || waiting}
          making={making}
        />
      )}
      <div className="l-side">
        {switching ? (
          <SwitchAccount
            pointAt={setPerson}
            onWaiting={setWaiting}
            add={() => open(null)}
            onDone={done}
          />
        ) : page === 'signer' ? (
          <NostrConnectLogin back={back} onLoginSuccess={done} />
        ) : page === 'generate' ? (
          <GenerateNewAccount back={back} onLoginSuccess={done} />
        ) : page === 'npub' ? (
          <NpubLogin back={back} onLoginSuccess={done} />
        ) : page === 'signup' ? (
          <SignupOnboarding back={back} onComplete={done} onMaking={setMaking} />
        ) : page === 'no-extension' ? (
          <NoExtension back={back} />
        ) : (
          <WaysIn
            open={open}
            pointAt={(icon) => setPointedAt(() => icon)}
            back={accounts.length > 0 ? () => open('switch') : undefined}
            close={close}
          />
        )}
      </div>
    </div>
  )
}

function WaysIn({
  open,
  pointAt,
  back,
  close
}: {
  open: (page: TAccountManagerPage) => void
  pointAt: (icon?: TStageIcon) => void
  /** Given when there are other accounts to go back to. */
  back?: () => void
  close?: () => void
}) {
  const { t } = useTranslation()
  const { nip07Login } = useNostr()

  const handleExtensionLogin = () => {
    if (!window.nostr) {
      open('no-extension')
      return
    }

    nip07Login()
      .then(() => close?.())
      .catch(() => {})
  }

  const points = (icon: TStageIcon) => ({
    onPointerEnter: () => pointAt(icon),
    onPointerLeave: () => pointAt(),
    onFocus: () => pointAt(icon),
    onBlur: () => pointAt()
  })
  const way = (Icon: TStageIcon, label: string, about: string, run: () => void): ReactNode => (
    <button type="button" className="l-open" onClick={run} {...points(Icon)}>
      <Icon size={26} />
      <span>
        {label}
        <span>{about}</span>
      </span>
      <IconArrowRight size={20} className="rtl:-scale-x-100" />
    </button>
  )

  return (
    <div>
      {back && <BackArrow onClick={back} />}
      <h2 className="l-title">
        {back ? t('Add an Account') : t('Log in to Halo', { defaultValue: 'Log in to Halo' })}
      </h2>
      <div className="l-ways">
        {way(
          IconPuzzle,
          t('Browser extension', { defaultValue: 'Browser extension' }),
          t('Your key stays in an extension such as nos2x', {
            defaultValue: 'Your key stays in an extension such as nos2x'
          }),
          handleExtensionLogin
        )}
        {way(
          IconPhoneDynamicIsland,
          t('Signer app', { defaultValue: 'Signer app' }),
          t('Your key stays in an app such as Amber or Aegis', {
            defaultValue: 'Your key stays in an app such as Amber or Aegis'
          }),
          () => open('signer')
        )}
        {isDevEnv() &&
          way(
            IconEyeOpen,
            t('Account ID, read only', { defaultValue: 'Account ID, read only' }),
            t('Look around without being able to post', {
              defaultValue: 'Look around without being able to post'
            }),
            () => open('npub')
          )}
      </div>

      <h3 className="l-sub">{t("Don't have an account yet?")}</h3>
      <div className="l-new">
        <button
          type="button"
          className="l-go"
          onClick={() => open('signup')}
          {...points(IconPeopleAdd)}
        >
          <IconPeopleAdd size={20} />
          {t('Sign up')}
        </button>
        <button
          type="button"
          className="l-small"
          onClick={() => open('generate')}
          {...points(IconKey1)}
        >
          <IconKey1 size={19} />
          {t('Just make me a key', { defaultValue: 'Just make me a key' })}
        </button>
      </div>
    </div>
  )
}

const EXTENSIONS = [
  {
    name: 'nos2x',
    url: 'https://chromewebstore.google.com/detail/nos2x/kpgefcfmnafjgpblomihpgmejjdanjjp'
  },
  { name: 'keys.band', url: 'https://keys.band' }
]

function NoExtension({ back }: { back: () => void }) {
  const { t } = useTranslation()

  return (
    <div>
      <BackArrow onClick={back} />
      <h2 className="l-title">{t('No extension found', { defaultValue: 'No extension found' })}</h2>
      <p className="mt-3">
        {t('Install one of these, then come back and choose Browser extension again.', {
          defaultValue: 'Install one of these, then come back and choose Browser extension again.'
        })}
      </p>
      <div className="l-ways">
        {EXTENSIONS.map(({ name, url }) => (
          <a key={name} href={url} target="_blank" rel="noreferrer" className="l-open">
            <IconPuzzle size={26} />
            <span>{name}</span>
            <IconArrowUpRight size={20} />
          </a>
        ))}
      </div>
    </div>
  )
}
