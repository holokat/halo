import { Event } from 'nostr-tools'
import { useState } from 'react'
import HideUntrustedContentButton from '../HideUntrustedContentButton'
import QuoteList from '../QuoteList'
import ReactionList from '../ReactionList'
import ReplyNoteList from '../ReplyNoteList'
import RepostList from '../RepostList'
import { Tabs, TTabValue } from './Tabs'

export default function NoteInteractions({
  pageIndex,
  event
}: {
  pageIndex?: number
  event: Event
}) {
  const [type, setType] = useState<TTabValue>('replies')
  let list
  switch (type) {
    case 'replies':
      list = <ReplyNoteList index={pageIndex} event={event} />
      break
    case 'quotes':
      list = <QuoteList event={event} />
      break
    case 'reactions':
      list = <ReactionList event={event} />
      break
    case 'reposts':
      list = <RepostList event={event} />
      break
    default:
      break
  }

  return (
    <>
      <div className="-mt-2.5 mb-4 flex flex-wrap items-center justify-between gap-x-5 text-[15px]">
        <Tabs selectedTab={type} onTabChange={setType} />
        <HideUntrustedContentButton type="interactions" />
      </div>
      <div className="q-narrow">{list}</div>
    </>
  )
}
