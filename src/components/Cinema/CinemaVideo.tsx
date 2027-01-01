import VideoFrame from '@/components/VideoPlayer/VideoFrame'
import { useRef } from 'react'

/** A video on its own in Cinema. */
export default function CinemaVideo({ src }: { src: string }) {
  const ref = useRef<HTMLVideoElement>(null)

  return (
    <VideoFrame videoRef={ref} className="c-video">
      <video ref={ref} src={src} autoPlay playsInline loop />
    </VideoFrame>
  )
}
