import type { TLanguage } from '@/i18n'

export type TVoiceModel = {
  id: string
  /** The one language to listen for: a code this model knows. */
  language: string
  /** Size of the download. */
  bytes: number
  sha256: string
  /** The download, in order. Our host keeps files under 25 MB, so a model can come in pieces. */
  urls: string[]
}

const HUGGING_FACE =
  'https://huggingface.co/TelegramMessenger/TinyASR/resolve/5a28c46e018f4bf51b8d77e3f8d0a632bfd948be/models'

const onHuggingFace = (id: string, bytes: number, sha256: string) => ({
  id,
  bytes,
  sha256,
  urls: [`${HUGGING_FACE}/${id}.tzf.gz`]
})

const SOUTH_WEST = {
  id: 'en-es-it-pt',
  bytes: 32201841,
  sha256: '7f2dcfcf16abd076769291aff538afa48ae08697c1ec69b90c7b9896f28b2e20',
  urls: ['/voice/en-es-it-pt.1.bin', '/voice/en-es-it-pt.2.bin']
}
const FRENCH_GERMAN = onHuggingFace(
  'fr-de',
  32274593,
  'bad824503ae2250abab9004e36e863746e540209e01200a2294314e185a6b226'
)

const MODELS: Record<TLanguage, TVoiceModel> = {
  en: { ...SOUTH_WEST, language: 'en' },
  es: { ...SOUTH_WEST, language: 'es' },
  it: { ...SOUTH_WEST, language: 'it' },
  'pt-BR': { ...SOUTH_WEST, language: 'pt' },
  'pt-PT': { ...SOUTH_WEST, language: 'pt' },
  de: { ...FRENCH_GERMAN, language: 'de' },
  fr: { ...FRENCH_GERMAN, language: 'fr' },
  ar: {
    ...onHuggingFace(
      'ar',
      31288180,
      'ab77dcb6a17fd2b4b0d0ecf1534f6b1147ab28dbabcd6e5a4c4340bdd5eeb4e3'
    ),
    language: 'ar'
  },
  fa: {
    ...onHuggingFace(
      'fa',
      35815690,
      '88dce8f9af55e337f325834222808017fe5764a35e5a8ac52375b4779808e71f'
    ),
    language: 'fa'
  },
  hi: {
    ...onHuggingFace(
      'hi-mr-ur',
      31845582,
      'e3e961db0dfb0fc7508b70015280a1e7aae97d5a458840ca08b7d475e59a94ed'
    ),
    language: 'hi'
  },
  ja: {
    ...onHuggingFace(
      'ja',
      38764152,
      'a45ae9ceefd835f445129186d305162ee40a2c7603b2c8bd762e4a51cbb303d7'
    ),
    language: 'ja'
  },
  ko: {
    ...onHuggingFace(
      'ko',
      37771646,
      '90628502ceb88b0d06f7d47a0d01f2a2c5be7ff5df940050c8a58837396a24f0'
    ),
    language: 'ko'
  },
  pl: {
    ...onHuggingFace(
      'pl-cs-sk',
      31813763,
      '66ecf9a7b787e9dc77e8b1eb56357e38f309101ea8c531825b34961f8da891fd'
    ),
    language: 'pl'
  },
  ru: {
    ...onHuggingFace(
      'en-ru-uk',
      33400935,
      '5215d4e6c90b9c119f1267862d83833ba5b6ea9c28c5df4ebefe4265e26f2f53'
    ),
    language: 'ru'
  },
  th: {
    ...onHuggingFace(
      'th-lo',
      36804870,
      '0293cfe94a3a344c308365e348570427d6436f7bcc737da961d69eedc4c2b7d8'
    ),
    language: 'th'
  },
  zh: {
    ...onHuggingFace(
      'zh',
      37248428,
      '533cd1ccf30fc6f4e0308dfa81f80f0323bacc51a927c1850a24e7a8e176bb59'
    ),
    language: 'zh-Hans'
  }
}

/** People usually speak the language they read Halo in. */
export function getVoiceModel(language: string): TVoiceModel {
  return MODELS[language as TLanguage] ?? MODELS.en
}
