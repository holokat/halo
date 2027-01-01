import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { askStore, TQuestion } from '@/lib/ask'
import '@/styles/ask.css'
import { CSSProperties, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'

/** Everything Halo has to ask before it goes on, in its own window. */
export default function AskWindow() {
  const question = useSyncExternalStore(askStore.subscribe, askStore.current)
  // The last question stays in the window while it closes.
  const last = useRef(question)
  if (question) last.current = question
  const shown = last.current
  const [id, setId] = useState(0)
  useEffect(() => {
    if (question) setId((id) => id + 1)
  }, [question])

  const close = () => {
    if (!question) return
    if (question.kind === 'confirm') question.answer(false)
    else question.answer(null)
  }

  return (
    <AlertDialog open={!!question} onOpenChange={(open) => !open && close()}>
      {shown && (
        <AlertDialogContent className="a-window max-w-md" onClick={(e) => e.stopPropagation()}>
          {shown.kind === 'confirm' && <Confirm {...shown} />}
          {shown.kind === 'text' && <AskText key={id} {...shown} />}
          {shown.kind === 'name' && <AskName key={id} {...shown} />}
          {shown.kind === 'relays' && <Relays key={id} {...shown} />}
        </AlertDialogContent>
      )}
    </AlertDialog>
  )
}

type TOf<K extends TQuestion['kind']> = Extract<TQuestion, { kind: K }>

function Confirm({ title, text, yes, answer }: TOf<'confirm'>) {
  const { t } = useTranslation()
  return (
    <>
      <AlertDialogTitle>{title}</AlertDialogTitle>
      <AlertDialogDescription className={text ? undefined : 'sr-only'}>
        {text ?? title}
      </AlertDialogDescription>
      <AlertDialogFooter>
        <AlertDialogCancel>{t('Cancel')}</AlertDialogCancel>
        <AlertDialogAction className="a-yes" onClick={() => answer(true)}>
          {yes}
        </AlertDialogAction>
      </AlertDialogFooter>
    </>
  )
}

function AskText({ title, label, yes, isSecret, answer }: TOf<'text'>) {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (text.trim()) answer(isSecret ? text : text.trim())
      }}
    >
      <AlertDialogTitle>{title}</AlertDialogTitle>
      <AlertDialogDescription className="sr-only">{label}</AlertDialogDescription>
      <div className="grid gap-2">
        <Label htmlFor="ask-text">{label}</Label>
        <Input
          id="ask-text"
          type={isSecret ? 'password' : 'text'}
          autoComplete={isSecret ? 'current-password' : 'off'}
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>
      <AlertDialogFooter>
        <AlertDialogCancel type="button">{t('Cancel')}</AlertDialogCancel>
        <Button type="submit" className="a-yes" disabled={!text.trim()}>
          {yes}
        </Button>
      </AlertDialogFooter>
    </form>
  )
}

const NAME_RINGS = 7

/** The rings of the logo rise with every letter of the name. */
function AskName({ name, answer }: TOf<'name'>) {
  const { t } = useTranslation()
  const [text, setText] = useState(name)
  const lit = Math.min(NAME_RINGS, Array.from(text.trim()).length)
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (text.trim()) answer(text.trim())
      }}
    >
      <div className="a-tower" style={{ '--count': NAME_RINGS } as CSSProperties} aria-hidden>
        {Array.from({ length: NAME_RINGS }, (_, i) => (
          <i
            key={i}
            data-lit={i >= NAME_RINGS - lit}
            style={{ '--i': i, '--lift': Math.max(0, i - (NAME_RINGS - lit) + 1) } as CSSProperties}
          />
        ))}
      </div>
      <AlertDialogTitle className="text-center">
        {t('What should people call you?', { defaultValue: 'What should people call you?' })}
      </AlertDialogTitle>
      <AlertDialogDescription className="text-balance text-center">
        {name
          ? t('NameFromHal', {
              defaultValue:
                'This is your name in hal. Use it here too, and everyone on Nostr can see who you are.'
            })
          : t('NameForNewProfile', {
              defaultValue:
                'You don’t have a name yet. Add one, and everyone on Nostr can see who you are.'
            })}
      </AlertDialogDescription>
      <Input
        aria-label={t('Display Name')}
        className="h-12 text-center text-lg"
        autoComplete="off"
        autoFocus
        maxLength={50}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="a-choices">
        <Button type="submit" className="a-yes" disabled={!text.trim()}>
          {t('Use this name', { defaultValue: 'Use this name' })}
        </Button>
        <AlertDialogCancel type="button" className="mt-0">
          {t('Not now', { defaultValue: 'Not now' })}
        </AlertDialogCancel>
      </div>
    </form>
  )
}

/** Every relay is a ring of the logo's tower. Those that answered are lit and rise to the top. */
function Relays({ result: first, retry, answer }: TOf<'relays'>) {
  const { t } = useTranslation()
  const [result, setResult] = useState(first)
  const [isTrying, setIsTrying] = useState(false)
  const isHere = useRef(true)
  useEffect(() => {
    isHere.current = true
    return () => void (isHere.current = false)
  }, [])

  const answered = result.relays.filter((relay) => relay.answered).length
  const count = result.relays.length

  const tryAgain = async () => {
    setIsTrying(true)
    try {
      const next = await retry()
      if (!isHere.current) return
      if (next.event || next.confirmed) answer(next)
      else setResult(next)
    } catch {
      if (isHere.current) answer(null)
    } finally {
      if (isHere.current) setIsTrying(false)
    }
  }

  return (
    <>
      <div
        className="a-tower"
        data-trying={isTrying}
        style={{ '--count': count } as CSSProperties}
        aria-hidden
      >
        {Array.from({ length: count }, (_, i) => (
          <i
            key={i}
            data-lit={i >= count - answered}
            style={{ '--i': i, '--lift': Math.max(0, i - (count - answered) + 1) } as CSSProperties}
          />
        ))}
      </div>
      <AlertDialogTitle className="text-center">
        {isTrying
          ? t('Calling your relays', { defaultValue: 'Calling your relays' })
          : t('Your relays are quiet', { defaultValue: 'Your relays are quiet' })}
      </AlertDialogTitle>
      <AlertDialogDescription className="text-balance text-center">
        {t('OwnListRelaysQuiet', {
          answered,
          count,
          defaultValue:
            'Only {{answered}} of {{count}} answered, and Halo won’t change your list before it has seen it. That way nothing gets lost.'
        })}
      </AlertDialogDescription>
      <div className="a-choices">
        <Button
          className="a-yes"
          aria-disabled={isTrying}
          onClick={() => !isTrying && void tryAgain()}
        >
          {t('Try again')}
        </Button>
        <AlertDialogCancel className="mt-0">
          {t('Not now', { defaultValue: 'Not now' })}
        </AlertDialogCancel>
      </div>
      <p className="a-new">
        {t('Sure you never had one?', { defaultValue: 'Sure you never had one?' })}{' '}
        <button type="button" className="q-word" onClick={() => answer({ event: null })}>
          {t('Start a new list', { defaultValue: 'Start a new list' })}
        </button>
      </p>
    </>
  )
}
