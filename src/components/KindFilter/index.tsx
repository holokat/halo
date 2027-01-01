import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Drawer, DrawerContent, DrawerTrigger } from '@/components/ui/drawer'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ExtendedKind, POLL_KINDS } from '@/constants'
import { useKindFilter } from '@/providers/KindFilterProvider'
import { useMediaOnly } from '@/providers/MediaOnlyProvider'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { IconSettingsSliderHor } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconSettingsSliderHor'
import { kinds } from 'nostr-tools'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

const KIND_FILTER_OPTIONS = [
  { kindGroup: [kinds.ShortTextNote, ExtendedKind.COMMENT], label: 'Posts' },
  { kindGroup: [kinds.Repost], label: 'Reposts' },
  { kindGroup: [kinds.LongFormArticle], label: 'Articles' },
  { kindGroup: POLL_KINDS, label: 'Polls' },
  { kindGroup: [ExtendedKind.VOICE, ExtendedKind.VOICE_COMMENT], label: 'Voice Posts' },
  { kindGroup: [ExtendedKind.PICTURE], label: 'Photo Posts' },
  { kindGroup: [ExtendedKind.VIDEO, ExtendedKind.SHORT_VIDEO], label: 'Video Posts' }
]
const ALL_KINDS = KIND_FILTER_OPTIONS.flatMap(({ kindGroup }) => kindGroup)

export default function KindFilter({
  showKinds,
  onShowKindsChange,
  mediaOnly,
  onMediaOnlyChange
}: {
  showKinds: number[]
  onShowKindsChange: (kinds: number[]) => void
  mediaOnly: boolean
  onMediaOnlyChange: (mediaOnly: boolean) => void
}) {
  const { t } = useTranslation()
  const { isSmallScreen } = useScreenSize()
  const { showKinds: savedShowKinds } = useKindFilter()
  const { mediaOnly: savedMediaOnly } = useMediaOnly()
  const [open, setOpen] = useState(false)
  const { updateShowKinds } = useKindFilter()
  const { updateMediaOnly } = useMediaOnly()
  const [temporaryShowKinds, setTemporaryShowKinds] = useState(showKinds)
  const [temporaryMediaOnly, setTemporaryMediaOnly] = useState(mediaOnly)
  const [isPersistent, setIsPersistent] = useState(false)
  const isDifferentFromSaved = useMemo(
    () => !isSameKindFilter(showKinds, savedShowKinds) || mediaOnly !== savedMediaOnly,
    [showKinds, savedShowKinds, mediaOnly, savedMediaOnly]
  )
  const isTemporaryDifferentFromSaved = useMemo(
    () =>
      !isSameKindFilter(temporaryShowKinds, savedShowKinds) ||
      temporaryMediaOnly !== savedMediaOnly,
    [temporaryShowKinds, savedShowKinds, temporaryMediaOnly, savedMediaOnly]
  )

  useEffect(() => {
    setTemporaryShowKinds(showKinds)
    setTemporaryMediaOnly(mediaOnly)
    setIsPersistent(false)
  }, [open, showKinds, mediaOnly])

  const handleApply = () => {
    if (temporaryShowKinds.length === 0) {
      // must select at least one kind
      return
    }

    const newShowKinds = [...temporaryShowKinds].sort()
    if (!isSameKindFilter(newShowKinds, showKinds)) {
      onShowKindsChange(newShowKinds)
    }

    if (temporaryMediaOnly !== mediaOnly) {
      onMediaOnlyChange(temporaryMediaOnly)
    }

    if (isPersistent) {
      updateShowKinds(newShowKinds)
      updateMediaOnly(temporaryMediaOnly)
    }

    setIsPersistent(false)
    setOpen(false)
  }

  const trigger = (
    <button
      type="button"
      className="q-i q-i-small"
      data-tip={t('Filter')}
      aria-label={t('Filter')}
      data-on={isDifferentFromSaved || open}
      onClick={() => {
        if (isSmallScreen) {
          setOpen(true)
        }
      }}
    >
      <IconSettingsSliderHor size={20} aria-hidden />
    </button>
  )

  const content = (
    <div>
      <div>
        <Label className="flex min-h-10 cursor-pointer items-center gap-3">
          <Checkbox
            id="kind-filter-view-all"
            checked={ALL_KINDS.every((k) => temporaryShowKinds.includes(k))}
            onCheckedChange={(checked) => {
              if (checked) {
                setTemporaryShowKinds(ALL_KINDS)
              } else {
                setTemporaryShowKinds([])
              }
            }}
          />
          <span className="text-[15px]">{t('View all')}</span>
        </Label>

        {KIND_FILTER_OPTIONS.map(({ kindGroup, label }) => {
          const checked = kindGroup.every((k) => temporaryShowKinds.includes(k))
          const checkboxId = `kind-filter-${label.toLowerCase().replace(/\s+/g, '-')}`
          return (
            <Label key={label} className="flex min-h-10 cursor-pointer items-center gap-3">
              <Checkbox
                id={checkboxId}
                checked={checked}
                onCheckedChange={(nextChecked) => {
                  if (nextChecked) {
                    setTemporaryShowKinds((prev) => Array.from(new Set([...prev, ...kindGroup])))
                  } else {
                    setTemporaryShowKinds((prev) => prev.filter((k) => !kindGroup.includes(k)))
                  }
                }}
              />
              <span className="text-[15px]">{t(label)}</span>
            </Label>
          )
        })}
      </div>

      <Label className="mt-2 flex min-h-10 cursor-pointer items-center gap-3">
        <Checkbox
          id="media-only-filter"
          checked={temporaryMediaOnly}
          onCheckedChange={(checked) => setTemporaryMediaOnly(!!checked)}
        />
        <span className="text-[15px]">{t('Show only Posts with media')}</span>
      </Label>

      <div className="grid grid-cols-1 gap-2 mt-4">
        <Button
          variant="secondary"
          onClick={() => {
            setTemporaryShowKinds(savedShowKinds)
            setTemporaryMediaOnly(savedMediaOnly)
          }}
          disabled={!isTemporaryDifferentFromSaved}
        >
          {t('Reset')}
        </Button>
      </div>

      <Label className="flex min-h-10 cursor-pointer items-center gap-3">
        <Checkbox
          id="persistent-filter"
          checked={isPersistent}
          onCheckedChange={(checked) => setIsPersistent(!!checked)}
        />
        <span className="text-[15px]">{t('Set as default filter')}</span>
      </Label>

      <Button
        onClick={handleApply}
        className="mt-4 w-full"
        disabled={temporaryShowKinds.length === 0}
      >
        {t('Apply')}
      </Button>
    </div>
  )

  if (isSmallScreen) {
    return (
      <>
        {trigger}
        <Drawer open={open} onOpenChange={setOpen}>
          <DrawerTrigger asChild></DrawerTrigger>
          <DrawerContent label={t('Filter')} className="max-h-[85dvh] px-6 pb-6">
            <div className="overflow-y-auto">{content}</div>
          </DrawerContent>
        </Drawer>
      </>
    )
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label={t('Filter')}
        className="max-h-[var(--radix-popover-content-available-height)] w-72 overflow-y-auto"
        collisionPadding={16}
      >
        {content}
      </PopoverContent>
    </Popover>
  )
}

function isSameKindFilter(a: number[], b: number[]) {
  if (a.length !== b.length) {
    return false
  }
  const sortedA = [...a].sort()
  const sortedB = [...b].sort()
  return sortedA.every((value, index) => value === sortedB[index])
}
