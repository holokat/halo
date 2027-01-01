import { forwardRef } from 'react'
import ExplorePage from '../ExplorePage'

/** Older links lead to "search"; it is the same page. */
const SearchPage = forwardRef((_, ref) => <ExplorePage ref={ref} pageName="search" />)
SearchPage.displayName = 'SearchPage'
export default SearchPage
