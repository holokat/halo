import type { TVoiceModel } from './models'
import type { TVoiceWord } from './words'

export type TVoiceRequest =
  | { type: 'start'; session: number; model: TVoiceModel }
  | { type: 'audio'; session: number; samples: Float32Array }
  | { type: 'stop'; session: number }
  | { type: 'cancel'; session: number }

export type TVoiceReply =
  | { type: 'progress'; session: number; progress: number }
  | { type: 'ready'; session: number }
  | { type: 'final'; session: number; words: TVoiceWord[] }
  | { type: 'open'; session: number; words: TVoiceWord[] }
  | { type: 'stopped'; session: number }
  | { type: 'failed'; session: number; message: string }
