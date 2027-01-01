import SearchBar, { TSearchBarRef } from '@/components/SearchBar'
import SearchResult from '@/components/SearchResult'
import TrendingNotes from '@/components/TrendingNotes'
import { TSearchParams } from '@/types'
import { forwardRef } from 'react'
import { useTranslation } from 'react-i18next'

const Explore = forwardRef<
  TSearchBarRef,
  {
    input: string
    setInput: (input: string) => void
    searchParams: TSearchParams | null
    onSearch: (params: TSearchParams | null) => void
  }
>(({ input, setInput, searchParams, onSearch }, ref) => {
  const { t } = useTranslation()

  return (
    <>
      <div className="q-pagehead">
        <SearchBar ref={ref} onSearch={onSearch} input={input} setInput={setInput} />
      </div>
      {searchParams ? (
        <SearchResult searchParams={searchParams} />
      ) : (
        <section aria-labelledby="search-discovery-title">
          <h2 id="search-discovery-title" className="q-title-sm pt-6">
            {t('What people are reading', { defaultValue: 'What people are reading' })}
          </h2>
          <TrendingNotes showHeader={false} />
        </section>
      )}
    </>
  )
})
Explore.displayName = 'Explore'
export default Explore
