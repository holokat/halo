import { cn } from '@/lib/utils'
import { ComponentProps, forwardRef } from 'react'
import { useTranslation } from 'react-i18next'

/** The question is set as large as a title, because on a search page it is the title. */
const SearchInput = forwardRef<HTMLInputElement, ComponentProps<'input'>>(
  ({ value, onChange, className, ...props }, ref) => {
    const { t } = useTranslation()

    return (
      <div className={cn('q-search q-col max-w-full', className)} role="search">
        <input
          {...props}
          name="search-input"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          ref={ref}
          value={value}
          onChange={onChange}
          aria-label={t('Search')}
        />
        {!!value && (
          <button
            type="button"
            className="q-w"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onChange?.({ target: { value: '' } } as any)}
          >
            {t('Clear')}
          </button>
        )}
      </div>
    )
  }
)
SearchInput.displayName = 'SearchInput'
export default SearchInput
