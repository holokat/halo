import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useFavoriteRelays } from '@/providers/FavoriteRelaysProvider'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

export default function AddNewRelaySet() {
  const { t } = useTranslation()
  const { createRelaySet } = useFavoriteRelays()
  const [newRelaySetName, setNewRelaySetName] = useState('')

  const saveRelaySet = () => {
    if (!newRelaySetName) return
    createRelaySet(newRelaySetName)
    setNewRelaySetName('')
  }

  const handleNewRelaySetNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setNewRelaySetName(e.target.value)
  }

  const handleNewRelaySetNameKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      saveRelaySet()
    }
  }

  return (
    <div className="mt-3">
      <div className="flex gap-3">
        <Input
          placeholder={t('Name a new group', { defaultValue: 'Name a new group' })}
          aria-label={t('Name a new group', { defaultValue: 'Name a new group' })}
          value={newRelaySetName}
          onChange={handleNewRelaySetNameChange}
          onKeyDown={handleNewRelaySetNameKeyDown}
        />
        <Button variant="secondary" onClick={saveRelaySet}>
          {t('Add')}
        </Button>
      </div>
    </div>
  )
}
