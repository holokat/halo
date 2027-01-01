import Image from '@/components/Image'
import { POLL_TYPE } from '@/constants'
import { useFetchPollResults } from '@/hooks/useFetchPollResults'
import { createPollResponseDraftEvent } from '@/lib/draft-event'
import { getPollMetadataFromEvent } from '@/lib/event-metadata'
import { cn, isPartiallyInViewport } from '@/lib/utils'
import { useNostr } from '@/providers/NostrProvider'
import client from '@/services/client.service'
import pollResultsService from '@/services/poll-results.service'
import dayjs from 'dayjs'
import { Event } from 'nostr-tools'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

export default function Poll({ event, className }: { event: Event; className?: string }) {
  const { t } = useTranslation()
  const { pubkey, publish, startLogin } = useNostr()
  const [isVoting, setIsVoting] = useState(false)
  const [selectedOptionIds, setSelectedOptionIds] = useState<string[]>([])
  const pollResults = useFetchPollResults(event.id)
  const [isLoadingResults, setIsLoadingResults] = useState(false)
  const poll = useMemo(() => getPollMetadataFromEvent(event), [event])
  const supportsStandardPollInteractions = poll?.format === 'nip88'
  const votedOptionIds = useMemo(() => {
    if (!pubkey) return []
    if (!pollResults) return []
    return Object.entries(pollResults.results)
      .filter(([, voters]) => voters.has(pubkey))
      .map(([optionId]) => optionId)
  }, [pollResults, pubkey])
  const validPollOptionIds = useMemo(() => poll?.options.map((option) => option.id) || [], [poll])
  const isExpired = useMemo(() => !!poll?.endsAt && dayjs().unix() > poll.endsAt, [poll])
  const isMultipleChoice = useMemo(() => poll?.pollType === POLL_TYPE.MULTIPLE_CHOICE, [poll])
  const canVote = useMemo(
    () => supportsStandardPollInteractions && !isExpired && !votedOptionIds.length,
    [isExpired, supportsStandardPollInteractions, votedOptionIds]
  )
  const showResults = useMemo(() => {
    return supportsStandardPollInteractions && (event.pubkey === pubkey || !canVote)
  }, [supportsStandardPollInteractions, event, pubkey, canVote])
  const [containerElement, setContainerElement] = useState<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!supportsStandardPollInteractions || pollResults || isLoadingResults || !containerElement) {
      return
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setTimeout(() => {
            if (isPartiallyInViewport(containerElement)) {
              fetchResults()
            }
          }, 200)
        }
      },
      { threshold: 0.1 }
    )

    observer.observe(containerElement)

    return () => {
      observer.unobserve(containerElement)
    }
  }, [supportsStandardPollInteractions, pollResults, isLoadingResults, containerElement])

  if (!poll) {
    return null
  }

  const fetchResults = async () => {
    if (!supportsStandardPollInteractions) return
    setIsLoadingResults(true)
    try {
      const relays = await ensurePollRelays(event.pubkey, poll)
      return await pollResultsService.fetchResults(
        event.id,
        relays,
        validPollOptionIds,
        isMultipleChoice,
        poll.endsAt
      )
    } catch (error) {
      console.error('Failed to fetch poll results:', error)
      toast.error('Failed to fetch poll results: ' + (error as Error).message)
    } finally {
      setIsLoadingResults(false)
    }
  }

  const handleOptionClick = (optionId: string) => {
    if (isExpired) return

    if (!supportsStandardPollInteractions) return

    if (isMultipleChoice) {
      setSelectedOptionIds((prev) =>
        prev.includes(optionId) ? prev.filter((id) => id !== optionId) : [...prev, optionId]
      )
    } else {
      setSelectedOptionIds((prev) => (prev.includes(optionId) ? [] : [optionId]))
    }
  }

  const handleVote = async () => {
    if (selectedOptionIds.length === 0) return
    if (!pubkey) {
      startLogin()
      return
    }

    setIsVoting(true)
    try {
      if (!pollResults) {
        const _pollResults = await fetchResults()
        if (_pollResults && _pollResults.voters.has(pubkey)) {
          return
        }
      }

      const additionalRelayUrls = await ensurePollRelays(event.pubkey, poll)

      const draftEvent = createPollResponseDraftEvent(event, selectedOptionIds)
      await publish(draftEvent, {
        additionalRelayUrls
      })

      setSelectedOptionIds([])
      pollResultsService.addPollResponse(event.id, pubkey, selectedOptionIds)
    } catch (error) {
      console.error('Failed to vote:', error)
      toast.error('Failed to vote: ' + (error as Error).message)
    } finally {
      setIsVoting(false)
    }
  }

  const note = !supportsStandardPollInteractions
    ? t('Results unavailable', { defaultValue: 'Results unavailable' })
    : isExpired
      ? t('Voting has ended', { defaultValue: 'Voting has ended' })
      : poll.endsAt
        ? t('Open until {{time}}', {
            time: new Date(poll.endsAt * 1000).toLocaleString(undefined, {
              dateStyle: 'medium',
              timeStyle: 'short'
            }),
            defaultValue: 'Open until {{time}}'
          })
        : null

  return (
    <div className={cn('q-votes', className)} ref={setContainerElement}>
      {canVote && isMultipleChoice && (
        <p className="text-muted-foreground">{t('Select one or more options')}</p>
      )}
      {poll.options.map((option) => {
        const votes = pollResults?.results?.[option.id]?.size ?? 0
        const totalVotes = pollResults?.totalVotes ?? 0
        const percentage = showResults && totalVotes > 0 ? (votes / totalVotes) * 100 : 0
        const isMax =
          totalVotes > 0 && showResults
            ? Object.values(pollResults!.results).every((res) => res.size <= votes)
            : false
        const isMine = votedOptionIds.includes(option.id)

        return (
          <button
            key={option.id}
            type="button"
            title={option.label}
            className="q-vote"
            aria-pressed={canVote ? selectedOptionIds.includes(option.id) : isMine}
            data-lead={isMax || undefined}
            onClick={(e) => {
              e.stopPropagation()
              handleOptionClick(option.id)
            }}
            disabled={!canVote}
          >
            {showResults && <i style={{ width: `${percentage}%` }} aria-hidden="true" />}
            {option.image && (
              <Image
                image={{ url: option.image }}
                alt=""
                className="h-full w-full object-cover"
                classNames={{ wrapper: 'size-9 shrink-0 rounded-md' }}
                hideIfError
              />
            )}
            <span className="line-clamp-2 min-w-0 flex-1">
              {option.label}
              {isMine && <em> {t('your vote', { defaultValue: 'your vote' })}</em>}
            </span>
            {showResults && <span className="tabular-nums">{Math.round(percentage)}%</span>}
          </button>
        )
      })}

      <div className="q-row mt-1">
        {supportsStandardPollInteractions && canVote && selectedOptionIds.length > 0 && (
          <button
            type="button"
            className="q-act"
            onClick={(e) => {
              e.stopPropagation()
              handleVote()
            }}
            disabled={isVoting}
          >
            {t('Vote')}
          </button>
        )}
        {supportsStandardPollInteractions && (
          <span>{t('{{number}} votes', { number: pollResults?.totalVotes ?? 0 })}</span>
        )}
        {note && <span>{note}</span>}
        {isLoadingResults ? (
          <span role="status">{t('Loading...')}</span>
        ) : (
          showResults && (
            <button
              type="button"
              className="q-w"
              onClick={(e) => {
                e.stopPropagation()
                fetchResults()
              }}
            >
              {!pollResults ? t('Load results') : t('Refresh results')}
            </button>
          )
        )}
      </div>
    </div>
  )
}

async function ensurePollRelays(creator: string, poll: { relayUrls: string[] }) {
  const relays = poll.relayUrls.slice(0, 4)
  if (!relays.length) {
    relays.push(
      ...(await client.resolveAuthorOutboxRelayUrls([creator], {
        authorRelayLimit: 4,
        maxRelayCount: 4
      }))
    )
  }
  return relays
}
