import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Drawer, DrawerContent, DrawerTitle, DrawerTrigger } from '@/components/ui/drawer'
import { useNostr } from '@/providers/NostrProvider'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { useState, type ReactNode } from 'react'

type TRelayTutorialSlide = {
  title: string
  description: string
  bullets: string[]
  imageSrc: string
  imageAlt: string
}

const RELAY_TUTORIAL_SLIDES: TRelayTutorialSlide[] = [
  {
    title: 'A relay is a server run by someone',
    description:
      'Relays are the servers that carry notes around Nostr. They are run by individuals, communities, and companies rather than one central platform.',
    bullets: [
      'Halo connects to relays to read posts and send your posts out.',
      'Some relays are huge and busy, others are smaller or regional.',
      'Different relays can feel very different because they carry different slices of the network.'
    ],
    imageSrc: '/tutorial/relays/relay-basics.webp',
    imageAlt: 'Independent relay servers passing notes between users'
  },
  {
    title: 'Read relays shape what you see',
    description:
      'Read relays are where Halo fetches notes for your feed. The better your read relays are, the faster and fuller your timeline feels.',
    bullets: [
      'A good read relay has lots of notes available and responds quickly from your location.',
      'Big relays often have more content. Regional relays can be useful too if you are close to them or want local language content.',
      'Too many read relays create extra connections and usually make the app slower.'
    ],
    imageSrc: '/tutorial/relays/read-relays.webp',
    imageAlt: 'Client reading notes from two strong relays into a fast feed'
  },
  {
    title: 'Write relays are where you publish',
    description:
      'Write relays are the servers you send your own notes to. They can be the same relays you read from, or a different set.',
    bullets: [
      'Write performance matters less than read performance because publishing happens once, while reading happens all the time.',
      'It is normal to write to more relays than you read from.',
      'Adding write relays can help your notes spread farther without slowing the app as much.'
    ],
    imageSrc: '/tutorial/relays/publish-relays.webp',
    imageAlt: 'Publishing one note outward to multiple relay servers'
  },
  {
    title: 'A fast Halo setup is simple',
    description:
      'If you want Halo to stay snappy, keep your read side tight and only add more complexity when you actually need it.',
    bullets: [
      'Aim for one or two strong read relays.',
      'Use more write relays if you want wider distribution.',
      'Simple mode is the right default for most people. Advanced mode is there when you want to tune things yourself.'
    ],
    imageSrc: '/tutorial/relays/fast-setup.webp',
    imageAlt: 'Fast relay setup with two read relays and several publish relays'
  }
]

function RelayTutorialStep({
  slide,
  readRelayCount,
  publishRelayCount
}: {
  slide: TRelayTutorialSlide
  readRelayCount: number
  publishRelayCount: number
}) {
  const showRelaySummary = slide.title === 'A fast Halo setup is simple'

  return (
    <div>
      <img
        src={slide.imageSrc}
        alt={slide.imageAlt}
        className="aspect-[2/1] w-full rounded-lg object-cover"
        loading="lazy"
        decoding="async"
      />
      <h2 className="q-title-sm mt-6">{slide.title}</h2>
      <p className="qr mt-2">{slide.description}</p>
      <ul className="mt-4 grid list-disc gap-2 ps-5 text-muted-foreground">
        {slide.bullets.map((bullet) => (
          <li key={bullet}>{bullet}</li>
        ))}
      </ul>
      {showRelaySummary && (
        <p className="mt-4">
          You read from {readRelayCount} and post to {publishRelayCount}.
          {readRelayCount > 2 && ' Reading from one or two would be faster.'}
        </p>
      )}
    </div>
  )
}

function RelayTutorialDialogContent({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(0)
  const { relayList } = useNostr()
  const slides = RELAY_TUTORIAL_SLIDES
  const currentSlide = slides[step]
  const isFirstStep = step === 0
  const isLastStep = step === slides.length - 1
  const readRelayCount = relayList?.read.length ?? 0
  const publishRelayCount = relayList?.write.length ?? 0

  const stepContent = (
    <RelayTutorialStep
      slide={currentSlide}
      readRelayCount={readRelayCount}
      publishRelayCount={publishRelayCount}
    />
  )

  return (
    <div className="space-y-8">
      {stepContent}

      <div className="flex items-center justify-between gap-6">
        <span className="text-muted-foreground">
          {step + 1} of {slides.length}
        </span>
        <div className="q-row mt-0">
          {!isFirstStep && (
            <button type="button" className="q-w" onClick={() => setStep(step - 1)}>
              Back
            </button>
          )}
          <button
            type="button"
            className="q-act"
            onClick={() => (isLastStep ? onClose() : setStep(step + 1))}
          >
            {isLastStep ? 'Done' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function RelayTutorialDialog({ children }: { children: ReactNode }) {
  const { isSmallScreen } = useScreenSize()
  const [open, setOpen] = useState(false)

  if (isSmallScreen) {
    return (
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerTrigger asChild>{children}</DrawerTrigger>
        <DrawerContent className="max-h-[92vh] px-0 pb-0">
          <DrawerTitle className="sr-only">About relays</DrawerTitle>
          <div className="overflow-y-auto px-5 py-4">
            <RelayTutorialDialogContent onClose={() => setOpen(false)} />
          </div>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-auto p-0">
        <DialogTitle className="sr-only">About relays</DialogTitle>
        <div className="px-6 py-5">
          <RelayTutorialDialogContent onClose={() => setOpen(false)} />
        </div>
      </DialogContent>
    </Dialog>
  )
}
