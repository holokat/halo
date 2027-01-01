import { forwardRef } from 'react'
import SecondaryPageLayout from '@/layouts/SecondaryPageLayout'
import LiveStreamView from '@/components/LiveStreamView'

type LiveStreamPageProps = {
  naddr?: string
  index?: number
}

const LiveStreamPage = forwardRef<any, LiveStreamPageProps>(({ naddr, index }, ref) => {
  return (
    <SecondaryPageLayout ref={ref} index={index}>
      <LiveStreamView naddr={naddr} />
    </SecondaryPageLayout>
  )
})

LiveStreamPage.displayName = 'LiveStreamPage'
export default LiveStreamPage
