import { IconHourglass } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconHourglass'
import { SettingRow } from '@/components/Settings'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { useNoteExpiration, ExpirationUnit } from '@/providers/NoteExpirationProvider'
import { useTranslation } from 'react-i18next'

export default function NoteExpirationSetting() {
  const { t } = useTranslation()
  const { defaultExpiration, setDefaultExpiration } = useNoteExpiration()

  const handleValueChange = (value: string) => {
    const numValue = parseInt(value)
    if (!isNaN(numValue) && numValue > 0) {
      setDefaultExpiration({ ...defaultExpiration, value: numValue })
    }
  }

  const handleUnitChange = (unit: ExpirationUnit) => {
    setDefaultExpiration({ ...defaultExpiration, unit })
  }

  return (
    <SettingRow
      id="note-expiration"
      icon={IconHourglass}
      stack
      label={t('Default Note Expiration')}
      about={t('Set the default expiration time for your notes (NIP-40)')}
    >
      <div className="flex items-center gap-3">
        {defaultExpiration.unit !== 'never' && (
          <Input
            type="number"
            min="1"
            value={defaultExpiration.value}
            onChange={(e) => handleValueChange(e.target.value)}
            aria-label={t('Expires after', { defaultValue: 'Expires after' })}
            className="w-20"
          />
        )}
        <Select value={defaultExpiration.unit} onValueChange={handleUnitChange}>
          <SelectTrigger id="note-expiration" className="w-32">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="day">{t('Day', { defaultValue: 'Day' })}</SelectItem>
            <SelectItem value="week">{t('Week', { defaultValue: 'Week' })}</SelectItem>
            <SelectItem value="month">{t('Month', { defaultValue: 'Month' })}</SelectItem>
            <SelectItem value="year">{t('Year', { defaultValue: 'Year' })}</SelectItem>
            <SelectItem value="never">{t('Never', { defaultValue: 'Never' })}</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </SettingRow>
  )
}
