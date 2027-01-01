import { IconMinimize45 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconMinimize45'
import { SettingSwitch } from '@/components/Settings'
import { useCollapseLongNotes } from '@/providers/CollapseLongNotesProvider'
import { useTranslation } from 'react-i18next'

export default function CollapseLongNotesSetting() {
  const { t } = useTranslation()
  const { collapseLongNotes, setCollapseLongNotes } = useCollapseLongNotes()

  return (
    <SettingSwitch
      id="collapse-long-notes"
      icon={IconMinimize45}
      label={t('Collapse long notes')}
      about={t('Show "Show more" button for notes taller than 1000px')}
      checked={collapseLongNotes}
      onChange={setCollapseLongNotes}
    />
  )
}
