import { IconArrowRight } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconArrowRight'
import { IconCircleCheck } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconCircleCheck'
import { IconPlusLarge } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconPlusLarge'
import { IconTrashCan } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconTrashCan'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useFetchProfile } from '@/hooks'
import { useLeaveAccountWarning } from '@/hooks/useLeaveAccountWarning'
import { isSameAccount } from '@/lib/account'
import { formatPubkey } from '@/lib/pubkey'
import { SwitchAccountError, TSwitchProblem } from '@/lib/switch-account'
import { useNostr } from '@/providers/NostrProvider'
import { TAccountPointer, TSignerType } from '@/types'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import BackArrow from '../BackArrow'
import { SimpleUserAvatar } from '../UserAvatar'
import { SimpleUsername } from '../Username'

type TStep =
  | { name: 'list' }
  | { name: 'waiting' | 'password' | 'remove'; act: TAccountPointer }
  | { name: 'problem'; act: TAccountPointer; problem: TSwitchProblem; activePubkey?: string }

const SIGNERS: Record<TSignerType, string> = {
  'nip-07': 'Browser extension',
  bunker: 'Signer app',
  ncryptsec: 'Locked with a password',
  nsec: 'Key kept in this browser',
  'browser-nsec': 'Key kept in this browser',
  npub: 'Read only'
}

/** Your accounts, and everything that can happen between choosing one and reading as it. */
export default function SwitchAccount({
  pointAt,
  onWaiting,
  add,
  onDone
}: {
  /** Whose photo the halo should hold. Nobody means the account you are on. */
  pointAt: (pubkey?: string) => void
  onWaiting: (waiting: boolean) => void
  add: () => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const { accounts, account, switchAccount, cancelSwitch, removeAccount } = useNostr()
  const leaveWarning = useLeaveAccountWarning()
  const [step, setStep] = useState<TStep>({ name: 'list' })
  const [password, setPassword] = useState('')
  const [wrongPassword, setWrongPassword] = useState(false)
  const attempt = useRef(0)
  const signerName = (type: TSignerType) => t(SIGNERS[type], { defaultValue: SIGNERS[type] })

  const isWaiting = step.name === 'waiting'
  useEffect(() => {
    onWaiting(isWaiting)
    return () => onWaiting(false)
  }, [isWaiting])

  // Closing the window while a signer app is still thinking must not switch you later.
  useEffect(
    () => () => {
      attempt.current++
      cancelSwitch()
    },
    []
  )

  const showList = () => {
    attempt.current++
    cancelSwitch()
    setPassword('')
    setWrongPassword(false)
    pointAt()
    setStep({ name: 'list' })
  }

  const switchTo = async (act: TAccountPointer, withPassword?: string) => {
    const mine = ++attempt.current
    pointAt(act.pubkey)
    setStep({ name: 'waiting', act })
    try {
      await switchAccount(act, withPassword)
      if (mine !== attempt.current) return
      toast.success(t('Account switched', { defaultValue: 'Account switched' }))
      onDone()
    } catch (error) {
      if (mine !== attempt.current) return
      const problem = error instanceof SwitchAccountError ? error.problem : 'failed'
      if (problem === 'needs-password' || problem === 'wrong-password') {
        setWrongPassword(problem === 'wrong-password')
        setStep({ name: 'password', act })
        return
      }
      console.error('Failed to switch account:', error)
      const activePubkey = error instanceof SwitchAccountError ? error.activePubkey : undefined
      setStep({ name: 'problem', act, problem, activePubkey })
    }
  }

  if (step.name === 'password') {
    return (
      <form
        key="password"
        className="animate-in fade-in duration-300"
        onSubmit={(event) => {
          event.preventDefault()
          if (password) void switchTo(step.act, password)
        }}
      >
        <BackArrow onClick={showList} />
        <h2 className="l-title">
          <Name pubkey={step.act.pubkey} />
        </h2>
        <div className="mt-6 grid gap-2">
          <Label htmlFor="switch-password">
            {t('Password for this key', { defaultValue: 'Password for this key' })}
          </Label>
          <Input
            id="switch-password"
            type="password"
            autoComplete="current-password"
            autoFocus
            value={password}
            aria-invalid={wrongPassword}
            onChange={(event) => {
              setPassword(event.target.value)
              setWrongPassword(false)
            }}
          />
          {wrongPassword && (
            <p role="alert" className="text-destructive">
              {t('That password did not open this key.', {
                defaultValue: 'That password did not open this key.'
              })}
            </p>
          )}
        </div>
        <div className="l-new mt-8">
          <button type="submit" className="l-go" disabled={!password}>
            {t('Switch account')}
          </button>
        </div>
      </form>
    )
  }

  if (step.name === 'remove') {
    const isCurrent = isSameAccount(step.act, account)
    return (
      <div key="remove" className="animate-in fade-in duration-300">
        <BackArrow onClick={showList} />
        <h2 className="l-title">
          {t('Remove this account?', { defaultValue: 'Remove this account?' })}
        </h2>
        <p className="mt-3">{leaveWarning(step.act)}</p>
        <div className="l-new mt-8">
          <button
            type="button"
            className="l-go l-go-danger"
            onClick={() => {
              const isLast = accounts.length === 1
              removeAccount(step.act)
              if (isLast) add()
              else if (isCurrent) onDone()
              else showList()
            }}
          >
            {t('Remove')}
          </button>
          <button type="button" className="l-small" onClick={showList}>
            {t('Keep it', { defaultValue: 'Keep it' })}
          </button>
        </div>
      </div>
    )
  }

  if (step.name === 'waiting') {
    return (
      <div key="waiting" className="animate-in fade-in duration-300" role="status">
        <h2 className="l-title">
          <Name pubkey={step.act.pubkey} />
        </h2>
        <p className="mt-3">
          {step.act.signerType === 'bunker'
            ? t('Open your signer app and approve Halo there.', {
                defaultValue: 'Open your signer app and approve Halo there.'
              })
            : step.act.signerType === 'nip-07'
              ? t('Your browser extension may ask you to approve this.', {
                  defaultValue: 'Your browser extension may ask you to approve this.'
                })
              : t('Opening this account', { defaultValue: 'Opening this account' })}
        </p>
        <div className="l-new mt-8">
          <button type="button" className="l-small" onClick={showList}>
            {t('Cancel')}
          </button>
        </div>
      </div>
    )
  }

  if (step.name === 'problem') {
    return (
      <div key="problem" className="animate-in fade-in duration-300" role="alert">
        <BackArrow onClick={showList} />
        <h2 className="l-title">
          <ProblemTitle problem={step.problem} />
        </h2>
        <p className="mt-3">
          <ProblemHelp {...step} />
        </p>
        <div className="l-new mt-8">
          <button type="button" className="l-go" onClick={() => void switchTo(step.act)}>
            {t('Try again')}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div key="list">
      <h2 className="l-title">{t('Switch account')}</h2>
      <ul className="l-ways">
        {accounts.map((act) => {
          const isCurrent = isSameAccount(act, account)
          return (
            <li key={`${act.pubkey}-${act.signerType}`} className="l-account">
              <button
                type="button"
                className="l-open"
                aria-current={isCurrent ? 'true' : undefined}
                onClick={() => (isCurrent ? onDone() : void switchTo(act))}
                onPointerEnter={(e) => e.pointerType === 'mouse' && pointAt(act.pubkey)}
                onPointerLeave={() => pointAt()}
                onFocus={() => pointAt(act.pubkey)}
                onBlur={() => pointAt()}
              >
                <SimpleUserAvatar userId={act.pubkey} className="size-11" />
                <span>
                  <SimpleUsername userId={act.pubkey} className="truncate" />
                  <span>
                    {isCurrent
                      ? t('You are here', { defaultValue: 'You are here' })
                      : signerName(act.signerType)}
                  </span>
                </span>
                {isCurrent ? (
                  <IconCircleCheck size={24} className="l-here" />
                ) : (
                  <IconArrowRight size={20} className="rtl:-scale-x-100" />
                )}
              </button>
              <button
                type="button"
                className="l-remove"
                aria-label={t('Remove this account', { defaultValue: 'Remove this account' })}
                title={t('Remove this account', { defaultValue: 'Remove this account' })}
                onClick={() => {
                  pointAt(act.pubkey)
                  setStep({ name: 'remove', act })
                }}
              >
                <IconTrashCan size={20} />
              </button>
            </li>
          )
        })}
      </ul>
      <button type="button" className="l-small mt-4" onClick={add}>
        <IconPlusLarge size={19} />
        {t('Add another account', { defaultValue: 'Add another account' })}
      </button>
    </div>
  )
}

function Name({ pubkey }: { pubkey: string }) {
  const { profile } = useFetchProfile(pubkey)
  return <>{profile?.username ?? formatPubkey(pubkey)}</>
}

function ProblemTitle({ problem }: { problem: TSwitchProblem }) {
  const { t } = useTranslation()
  if (problem === 'no-extension') {
    return t('No extension found', { defaultValue: 'No extension found' })
  }
  if (problem === 'extension-elsewhere') {
    return t('Your extension is on another account', {
      defaultValue: 'Your extension is on another account'
    })
  }
  if (problem === 'signer-silent') {
    return t('Your signer app did not answer', { defaultValue: 'Your signer app did not answer' })
  }
  return t('That did not work', { defaultValue: 'That did not work' })
}

function ProblemHelp({
  act,
  problem,
  activePubkey
}: {
  act: TAccountPointer
  problem: TSwitchProblem
  activePubkey?: string
}) {
  const { t } = useTranslation()
  const { profile } = useFetchProfile(act.pubkey)
  const { profile: active } = useFetchProfile(activePubkey)
  const name = profile?.username ?? formatPubkey(act.pubkey)

  if (problem === 'no-extension') {
    return t('Turn on the extension you used for {{name}}, then try again.', {
      name,
      defaultValue: 'Turn on the extension you used for {{name}}, then try again.'
    })
  }
  if (problem === 'extension-elsewhere' && activePubkey) {
    return t('It is signing as {{active}}. Choose {{name}} in the extension, then try again.', {
      name,
      active: active?.username ?? formatPubkey(activePubkey),
      defaultValue: 'It is signing as {{active}}. Choose {{name}} in the extension, then try again.'
    })
  }
  if (problem === 'signer-silent') {
    return t('Check that it is open and connected to the internet, then try again.', {
      defaultValue: 'Check that it is open and connected to the internet, then try again.'
    })
  }
  return t('You are still on the same account as before. Try again, or add {{name}} again.', {
    name,
    defaultValue: 'You are still on the same account as before. Try again, or add {{name}} again.'
  })
}
