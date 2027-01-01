import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { normalizeLightningAddress } from '@/lib/lightning-address'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

export default function LightningAddressField({
  id,
  value,
  onChange
}: {
  id: string
  value: string
  onChange: (value: string) => void
}) {
  const { t } = useTranslation()
  // Wait until somebody has finished typing before calling it wrong.
  const [left, setLeft] = useState(false)
  const isWrong = left && !!value.trim() && !normalizeLightningAddress(value)

  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{t('Lightning address', { defaultValue: 'Lightning address' })}</Label>
      <Input
        id={id}
        inputMode="email"
        autoCapitalize="none"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        placeholder="you@wallet.com"
        value={value}
        aria-invalid={isWrong}
        aria-describedby={isWrong ? `${id}-wrong` : undefined}
        onFocus={() => setLeft(false)}
        onBlur={() => setLeft(true)}
        onChange={(event) => onChange(event.target.value)}
      />
      {isWrong && (
        <p id={`${id}-wrong`} role="alert" className="text-destructive">
          {t('This should look like you@wallet.com.', {
            defaultValue: 'This should look like you@wallet.com.'
          })}
        </p>
      )}
    </div>
  )
}
