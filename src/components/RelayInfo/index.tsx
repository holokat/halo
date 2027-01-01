import { useFetchRelayInfo } from '@/hooks'
import { normalizeHttpUrl } from '@/lib/url'
import { getRelayDisplayName } from '@/lib/relay'
import { cn } from '@/lib/utils'
import { useNostr } from '@/providers/NostrProvider'
import { Fragment, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import PostEditor from '../PostEditor'
import SaveRelayDropdownMenu from '../SaveRelayDropdownMenu'
import UserAvatar from '../UserAvatar'
import Username from '../Username'

export default function RelayInfo({ url, className }: { url: string; className?: string }) {
  const { t } = useTranslation()
  const { checkLogin } = useNostr()
  const { relayInfo, isFetching } = useFetchRelayInfo(url)
  const [showMore, setShowMore] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    setShowMore(false)
  }, [url])

  if (isFetching || !relayInfo) {
    return null
  }

  const facts: [string, React.ReactNode][] = [
    [
      t('Homepage'),
      <a
        key="home"
        href={normalizeHttpUrl(relayInfo.url)}
        target="_blank"
        rel="noreferrer noopener"
        className="q-word"
      >
        {normalizeHttpUrl(relayInfo.url)}
      </a>
    ]
  ]
  if (relayInfo.pubkey) {
    facts.push([
      t('Operator'),
      <span key="operator" className="flex items-center gap-2">
        <UserAvatar userId={relayInfo.pubkey} className="size-7" />
        <Username userId={relayInfo.pubkey} />
      </span>
    ])
  }
  if (relayInfo.contact) facts.push([t('Contact'), relayInfo.contact])
  if (relayInfo.software) facts.push([t('Software'), formatSoftware(relayInfo.software)])
  if (relayInfo.version) facts.push([t('Version'), relayInfo.version])
  if (relayInfo.tags?.length) {
    facts.push([t('Topics', { defaultValue: 'Topics' }), relayInfo.tags.join(', ')])
  }

  return (
    <div className={cn('q-col mb-4', className)}>
      <p className="select-text text-lg">{getRelayDisplayName(relayInfo)}</p>
      {relayInfo.description && (
        <p className="mt-2 select-text whitespace-pre-wrap break-words text-muted-foreground">
          {relayInfo.description}
        </p>
      )}
      <div className="q-row">
        <button type="button" className="q-act" onClick={() => checkLogin(() => setOpen(true))}>
          {t('Write here', { defaultValue: 'Write here' })}
        </button>
        <SaveRelayDropdownMenu urls={[relayInfo.url]} bigButton />
        <button
          type="button"
          className="q-w"
          onClick={() =>
            copy(relayInfo.url, t('Address copied', { defaultValue: 'Address copied' }))
          }
        >
          {t('Copy address', { defaultValue: 'Copy address' })}
        </button>
        <button
          type="button"
          className="q-w"
          onClick={() =>
            copy(
              `${window.location.origin}/?r=${encodeURIComponent(relayInfo.url)}`,
              t('Link copied', { defaultValue: 'Link copied' })
            )
          }
        >
          {t('Share')}
        </button>
        <button
          type="button"
          className="q-w"
          aria-expanded={showMore}
          data-on={showMore}
          onClick={() => setShowMore(!showMore)}
        >
          {t('Details', { defaultValue: 'Details' })}
        </button>
      </div>
      {showMore && (
        <dl className="q-facts select-text">
          {facts.map(([label, value]) => (
            <Fragment key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </Fragment>
          ))}
        </dl>
      )}
      <PostEditor open={open} setOpen={setOpen} openFrom={[relayInfo.url]} />
    </div>
  )
}

function copy(text: string, message: string) {
  void navigator.clipboard.writeText(text)
  toast.success(message)
}

function formatSoftware(software: string) {
  const parts = software.split('/')
  return parts[parts.length - 1]
}
