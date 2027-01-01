import { useTranslation } from 'react-i18next'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { ExpirationSetting, ExpirationUnit } from '@/providers/NoteExpirationProvider'

interface ExpirationSelectorProps {
  expiration: ExpirationSetting
  onChange: (expiration: ExpirationSetting) => void
}

export default function ExpirationSelector({ expiration, onChange }: ExpirationSelectorProps) {
  const { t } = useTranslation()

  const handleValueChange = (value: string) => {
    const numValue = parseInt(value)
    if (!isNaN(numValue) && numValue > 0) {
      onChange({ ...expiration, value: numValue })
    }
  }

  const handleUnitChange = (unit: ExpirationUnit) => {
    onChange({ ...expiration, unit })
  }

  return (
    <div className="q-row mt-0">
      <label htmlFor="note-expiry">
        {t('Ask relays to delete it after', { defaultValue: 'Ask relays to delete it after' })}
      </label>
      {expiration.unit !== 'never' && (
        <Input
          id="note-expiry"
          type="number"
          min="1"
          value={expiration.value}
          onChange={(e) => handleValueChange(e.target.value)}
          className="w-20"
        />
      )}
      <Select value={expiration.unit} onValueChange={handleUnitChange}>
        <SelectTrigger
          className="w-32"
          aria-label={t('Ask relays to delete it after', {
            defaultValue: 'Ask relays to delete it after'
          })}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="day">{t('Days', { defaultValue: 'Days' })}</SelectItem>
          <SelectItem value="week">{t('Weeks', { defaultValue: 'Weeks' })}</SelectItem>
          <SelectItem value="month">{t('Months', { defaultValue: 'Months' })}</SelectItem>
          <SelectItem value="year">{t('Years', { defaultValue: 'Years' })}</SelectItem>
          <SelectItem value="never">{t('Never', { defaultValue: 'Never' })}</SelectItem>
        </SelectContent>
      </Select>
    </div>
  )
}
