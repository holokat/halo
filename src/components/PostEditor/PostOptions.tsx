import { SettingRow, SettingSwitch } from '@/components/Settings'
import { Slider } from '@/components/ui/slider'
import { StorageKey } from '@/constants'
import { Dispatch, SetStateAction, useEffect } from 'react'
import { useTranslation } from 'react-i18next'

export default function PostOptions({
  posting,
  show,
  addClientTag,
  setAddClientTag,
  isNsfw,
  setIsNsfw,
  minPow,
  setMinPow
}: {
  posting: boolean
  show: boolean
  addClientTag: boolean
  setAddClientTag: Dispatch<SetStateAction<boolean>>
  isNsfw: boolean
  setIsNsfw: Dispatch<SetStateAction<boolean>>
  minPow: number
  setMinPow: Dispatch<SetStateAction<number>>
}) {
  const { t } = useTranslation()

  useEffect(() => {
    const stored = window.localStorage.getItem(StorageKey.ADD_CLIENT_TAG)
    // Default to true if not set, otherwise use stored value
    setAddClientTag(stored === null ? true : stored === 'true')
  }, [])

  if (!show) return null

  const onAddClientTagChange = (checked: boolean) => {
    setAddClientTag(checked)
    window.localStorage.setItem(StorageKey.ADD_CLIENT_TAG, checked.toString())
  }

  const onNsfwChange = (checked: boolean) => {
    setIsNsfw(checked)
  }

  return (
    <div>
      <SettingSwitch
        id="add-client-tag"
        label={t('Say it was sent with Halo', { defaultValue: 'Say it was sent with Halo' })}
        checked={addClientTag}
        onChange={onAddClientTagChange}
        disabled={posting}
      />
      <SettingSwitch
        id="add-nsfw-tag"
        label={t('Hide it behind a warning (NSFW)', {
          defaultValue: 'Hide it behind a warning (NSFW)'
        })}
        checked={isNsfw}
        onChange={onNsfwChange}
        disabled={posting}
      />
      <SettingRow id="note-pow" label={t('Proof of Work (difficulty {{minPow}})', { minPow })}>
        <Slider
          id="note-pow"
          className="w-40"
          value={[minPow]}
          onValueChange={([pow]) => setMinPow(pow)}
          max={28}
          step={1}
          disabled={posting}
        />
      </SettingRow>
    </div>
  )
}
