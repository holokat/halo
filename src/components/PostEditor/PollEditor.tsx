import Image from '@/components/Image'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { createPollOption, normalizePollOptions } from '@/lib/poll'
import { normalizeUrl } from '@/lib/url'
import { TPollCreateData } from '@/types'
import dayjs from 'dayjs'
import { Dispatch, SetStateAction, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Uploader from './Uploader'

export default function PollEditor({
  pollCreateData,
  setPollCreateData,
  setIsPoll,
  onRemovePoll
}: {
  pollCreateData: TPollCreateData
  setPollCreateData: Dispatch<SetStateAction<TPollCreateData>>
  setIsPoll: Dispatch<SetStateAction<boolean>>
  onRemovePoll?: () => void
}) {
  const { t } = useTranslation()
  const [isMultipleChoice, setIsMultipleChoice] = useState(pollCreateData.isMultipleChoice)
  const [options, setOptions] = useState(() => normalizePollOptions(pollCreateData.options))
  const [endsAt, setEndsAt] = useState<number | null>(pollCreateData.endsAt ?? null)
  const [relayUrls, setRelayUrls] = useState(pollCreateData.relays.join(', '))
  const [showAdvanced, setShowAdvanced] = useState(() => pollCreateData.relays.length > 0)

  useEffect(() => {
    setPollCreateData({
      isMultipleChoice,
      options,
      endsAt: endsAt ?? undefined,
      relays: relayUrls
        ? relayUrls
            .split(',')
            .map((url) => normalizeUrl(url.trim()))
            .filter(Boolean)
        : []
    })
  }, [isMultipleChoice, options, endsAt, relayUrls])

  const endsAtDateValue = endsAt ? dayjs(endsAt * 1000).format('YYYY-MM-DD') : ''
  const endsAtTimeValue = endsAt ? dayjs(endsAt * 1000).format('HH:mm') : ''

  const handleEndsAtDateChange = (dateValue: string) => {
    if (!dateValue) {
      setEndsAt(null)
      return
    }

    const timeValue = endsAtTimeValue || dayjs().add(1, 'hour').startOf('hour').format('HH:mm')
    const nextDateTime = dayjs(`${dateValue}T${timeValue}`)
    setEndsAt(nextDateTime.isValid() ? nextDateTime.startOf('minute').unix() : null)
  }

  const handleEndsAtTimeChange = (timeValue: string) => {
    if (!endsAtDateValue) return
    const nextDateTime = dayjs(`${endsAtDateValue}T${timeValue || '00:00'}`)
    setEndsAt(nextDateTime.isValid() ? nextDateTime.startOf('minute').unix() : null)
  }

  const handleAddOption = () => {
    setOptions([...options, createPollOption()])
  }

  const handleRemoveOption = (index: number) => {
    if (options.length > 2) {
      setOptions(options.filter((_, i) => i !== index))
    }
  }

  const handleOptionChange = (index: number, value: string) => {
    const newOptions = [...options]
    newOptions[index] = { ...newOptions[index], label: value }
    setOptions(newOptions)
  }

  const handleOptionImageUpload = (index: number, image: string) => {
    setOptions((prev) =>
      prev.map((option, optionIndex) => (optionIndex === index ? { ...option, image } : option))
    )
  }

  const handleRemoveOptionImage = (index: number) => {
    setOptions((prev) =>
      prev.map((option, optionIndex) => {
        if (optionIndex !== index) return option

        const { image: _image, ...nextOption } = option
        return nextOption
      })
    )
  }

  return (
    <div className="q-poll">
      {options.map((option, index) => (
        <div key={option.id} className="q-poll-option">
          {option.image && (
            <Image
              image={{ url: option.image }}
              alt={option.label}
              className="h-full w-full object-cover"
              classNames={{ wrapper: 'size-10 shrink-0 overflow-hidden rounded-md' }}
              hideIfError
            />
          )}
          <Input
            value={option.label}
            onChange={(e) => handleOptionChange(index, e.target.value)}
            placeholder={t('Option {{number}}', { number: index + 1 })}
          />
          {option.image ? (
            <button type="button" className="q-w" onClick={() => handleRemoveOptionImage(index)}>
              {t('Remove photo', { defaultValue: 'Remove photo' })}
            </button>
          ) : (
            <Uploader
              className="shrink-0"
              onUploadSuccess={({ url }) => handleOptionImageUpload(index, url)}
            >
              <button type="button" className="q-w">
                {t('Photo', { defaultValue: 'Photo' })}
              </button>
            </Uploader>
          )}
          {options.length > 2 && (
            <button type="button" className="q-w" onClick={() => handleRemoveOption(index)}>
              {t('Remove')}
            </button>
          )}
        </div>
      ))}
      <button type="button" className="q-word w-fit" onClick={handleAddOption}>
        {t('Add Option')}
      </button>

      <div className="q-poll-line">
        <Label htmlFor="multiple-choice">{t('Allow multiple choices')}</Label>
        <Switch
          id="multiple-choice"
          checked={isMultipleChoice}
          onCheckedChange={setIsMultipleChoice}
        />
      </div>

      <div className="q-poll-line">
        <Label htmlFor="poll-end-date">{t('Ends', { defaultValue: 'Ends' })}</Label>
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
          {endsAt && (
            <button type="button" className="q-w me-2" onClick={() => setEndsAt(null)}>
              {t('No end date', { defaultValue: 'No end date' })}
            </button>
          )}
          <Input
            id="poll-end-date"
            type="date"
            value={endsAtDateValue}
            onChange={(e) => handleEndsAtDateChange(e.target.value)}
            className="w-[150px]"
          />
          {endsAt && (
            <Input
              type="time"
              value={endsAtTimeValue}
              onChange={(e) => handleEndsAtTimeChange(e.target.value)}
              aria-label={t('End time')}
              className="w-[110px]"
            />
          )}
        </div>
      </div>

      {showAdvanced && (
        <div className="grid gap-2">
          <Label htmlFor="relay-urls">{t('Relay URLs (optional, comma-separated)')}</Label>
          <Input
            id="relay-urls"
            value={relayUrls}
            onChange={(e) => setRelayUrls(e.target.value)}
            placeholder="wss://relay1.com, wss://relay2.com"
          />
        </div>
      )}

      <div className="flex gap-6">
        <button
          type="button"
          className="q-w"
          aria-expanded={showAdvanced}
          onClick={() => setShowAdvanced((prev) => !prev)}
        >
          {t('Choose relays', { defaultValue: 'Choose relays' })}
        </button>
        <button
          type="button"
          className="q-w"
          onClick={() => {
            setIsPoll(false)
            onRemovePoll?.()
          }}
        >
          {t('Remove poll')}
        </button>
      </div>
    </div>
  )
}
