/**
 * Which language a note is in, or nothing when it isn't certain. Translating a note that needs no
 * translation is worse than leaving one alone, so short and mixed notes are left alone.
 */

/** Everything that says nothing about the language. */
const NOISE =
  /(?:https?|wss?|nostr|lightning):\S+|\b(?:npub|note|nevent|nprofile|naddr|lnbc)1\S+|[#@$]\S+|\b\S+@\S+|\b[\w-]+\.(?:com|org|net|io|app|fyi|xyz|dev)\S*|:\w+:|`[^`]*`/gi

/** Small words that are everywhere in a language. They settle what letters alone can't. */
const COMMON: Record<string, string> = {
  en: 'the and is are was were you your my we they it its this that with for not but have has had just what when how who why will would can could from of to in on at be been do does did so if or an as all more about there here his her our their out up get got like one no yes me he she them than then now new good great been into also because people really think know want need make see some any',
  es: 'el los las una que de en y es por para con no del se su lo como más pero mi tu esto esta este todo todos hay muy ya sin sobre también cuando porque qué está son hoy gracias buenos días bien fue ser tiene hace nos yo le al un la si sí solo puede quien donde así siempre desde',
  pt: 'o os as uma que de em e é por para com não do da dos das se seu sua como mais mas meu minha isso isto esta este tudo todos há muito já sem sobre também quando porque você está são hoje obrigado bom dia foi ser tem faz nos eu ao um no na nas pelo pela só pode quem onde assim sempre até vai',
  fr: 'le les des une que de et est pour avec pas du dans sur ce cette ces qui ne il elle on nous vous je tu mais plus très aussi quand parce quoi sont bonjour merci bien fait être avoir ça tout tous au aux un la ou où si son ses leur leurs mon ma mes votre comme même c’est c est d l j n qu',
  de: 'der die das und ist nicht ein eine einen mit für auf von zu den dem ich du wir ihr sie es aber auch wie was wenn dass noch nur schon so hat haben sind war wird kann mir mich dir im am bei nach aus um oder man mehr sehr gut heute immer alle kein keine doch mal ja guten morgen danke über werden diese dieser',
  it: 'il gli una che di e è per con non del della dei delle si su lo come più ma mio mia questo questa tutto tutti molto già senza anche quando perché sono oggi grazie buongiorno bene stato essere ha fa ci io al un la le nel nella alla solo può chi dove così sempre ho abbiamo cosa fatto',
  nl: 'de het een en is niet van voor met op dat die ik je jij wij ze er maar ook als wat om nog wel zijn heeft hebben was kan mijn dit deze naar bij uit door over meer goed vandaag altijd alle geen aan te heb ben zo dan moet veel goedemorgen',
  sv: 'och att det är inte en ett som för med på av jag du vi den har till men också om när så vad var kan min mitt från eller mer mycket bra idag alltid alla ingen bara nu här där de sig ska skulle blir',
  da: 'og at det er ikke en et som for med på af jeg du vi den har til men også om når så hvad var kan min mit fra eller mere meget godt altid alle ingen kun nu her der de sig skal bliver blev være',
  no: 'og at det er ikke en et som for med på av jeg du vi den har til men også om når så hva var kan min mitt fra eller mer mye bra alltid alle ingen bare nå her der de seg skal blir ble være',
  fi: 'ja on ei että se en kun niin mutta myös jos mitä olen ovat oli minä sinä me he tämä sen hyvä nyt vain kaikki ole voi kuin joka vielä hyvää huomenta kiitos mun sitä',
  pl: 'i w nie na się z do to że jest jak ale o co po tak za od dla ten tym już tylko czy mnie ja jestem są był było może przez też bardzo dzień dobry wszystko kiedy jego jej które który',
  cs: 'a je se na to že v s z do ale jak by pro si co tak jsem jsou byl bylo když už jen nebo také jako ten tom má mám můžete dobrý den děkuji není jeho všechno které který po od',
  sk: 'a je sa na to že v s z do ale ako by pre si čo tak som sú bol bolo keď už len alebo aj tiež ten tom má mám dobrý deň ďakujem nie jeho všetko ktoré ktorý po od',
  hr: 'i je u se na da za su ne od sa s ali kao što to ja ti mi vi sam si smo bio bilo može kad već samo ili dobar dan hvala nije sve koji koje više jer kako ovo neka',
  sl: 'in je v se na da za so ne od s z ali kot kaj to jaz ti mi sem si smo bil bilo lahko ko že samo dober dan hvala ni vse ki več ker kako tudi pa pri',
  ro: 'și si în in de la cu pe nu este sunt un o că ca din pentru mai dar ce cum când a au fost al ale lui ei eu tu noi voi bună ziua mulțumesc foarte toate această acest doar sau dacă care',
  hu: 'a az és hogy nem is egy van de ez meg csak már mint ha még volt lesz kell ki mi én te ő jó reggelt köszönöm nagyon minden vagy amit akkor mert most lehet',
  tr: 've bir bu da de için ile ne var çok ben sen biz o ama gibi daha en mi mı değil olan olarak günaydın teşekkürler her şey kadar sonra yok iyi bugün nasıl şu ki ya',
  id: 'yang dan di ini itu dengan untuk tidak dari ke pada adalah saya kamu kita mereka ada akan bisa sudah juga karena tapi atau selamat pagi terima kasih lebih sangat semua hari apa jika hanya lagi aku gak nya jadi',
  vi: 'và là của không có một cho được này với những trong người tôi bạn các đã để thì mà khi cũng như ở rất làm đến nhưng chúng ta anh em nhiều cảm ơn chào',
  ca: 'el els les una que de en i és per amb no del es seu com més però meu això aquest aquesta tot tots hi molt ja sense sobre també quan perquè està són avui gràcies bon dia bé va ser té fa ens jo al un la si només pot qui on així sempre des',
  et: 'ja on ei et see ma sa me te ta aga ka kui mis oli pole või nii siis veel ainult kõik väga hea tere aitäh täna ole saab kas oma juba',
  lv: 'un ir nav ka es tu mēs jūs viņš bet arī ja kas bija vai tā tad vēl tikai viss ļoti labi labdien paldies šodien ar par no uz kā lai',
  lt: 'ir yra ne kad aš tu mes jūs jis bet taip pat jei kas buvo ar tai dar tik viskas labai gerai laba diena ačiū šiandien su apie iš į kaip',
  sq: 'dhe është nuk që në me për nga një i e të së si por ka unë ti ne ju ky kjo edhe kur çfarë ishte mirë faleminderit sot shumë vetëm'
}
const COMMON_SETS = Object.entries(COMMON).map(
  ([language, words]) => [language, new Set(words.split(' '))] as const
)

const count = (text: string, letters: RegExp) => text.match(letters)?.length ?? 0

/** Writing that belongs to one language, or to a few that a few letters tell apart. */
function fromScript(text: string): string | undefined {
  const letters = count(text, /\p{L}/gu)
  // One sign of Chinese or Japanese says about as much as three letters do.
  const east = count(text, /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}]/gu)
  const latin = count(text, /\p{sc=Latin}/gu)
  const rules: [number, () => string | undefined][] = [
    [
      east * 3,
      () => {
        if (count(text, /[\p{sc=Hiragana}\p{sc=Katakana}]/gu) > 0) return 'ja'
        // A few signs alone could be either, and Japanese has some that Chinese doesn't.
        if (east < 8 || /[還込働畑峠円気広戦売]/.test(text)) return undefined
        const old = count(text, /[們這個國時會來對說學實點還沒從進裡麼後過開關為與見長東車門問間]/g)
        const simple = count(
          text,
          /[们这个国时会来对说学实点还没从进里么后过开关为与见长东车门问间]/g
        )
        return old > simple ? 'zh-Hant' : 'zh'
      }
    ],
    [count(text, /\p{sc=Hangul}/gu) * 2, () => 'ko'],
    [
      count(text, /\p{sc=Cyrillic}/gu),
      () => {
        if (/[іїєґ]/i.test(text)) return 'uk'
        if (/[ђјљњћџ]/i.test(text)) return 'sr'
        if (/[ыэё]/i.test(text)) return 'ru'
        return /(^|\s)(е|са|се|съм|за|ще|това|които|като|от)(\s|$)/i.test(text) && /ъ/i.test(text)
          ? 'bg'
          : 'ru'
      }
    ],
    [
      count(text, /\p{sc=Arabic}/gu),
      () => (/[ٹڈڑںےہ]/.test(text) ? 'ur' : /[پچژگیک]/.test(text) ? 'fa' : 'ar')
    ],
    [count(text, /\p{sc=Devanagari}/gu), () => (/ळ|आहे|आणि|नाही/.test(text) ? 'mr' : 'hi')],
    [count(text, /\p{sc=Hebrew}/gu), () => 'he'],
    [count(text, /\p{sc=Thai}/gu), () => 'th'],
    [count(text, /\p{sc=Greek}/gu), () => 'el'],
    [count(text, /\p{sc=Bengali}/gu), () => 'bn'],
    [count(text, /\p{sc=Gujarati}/gu), () => 'gu'],
    [count(text, /\p{sc=Tamil}/gu), () => 'ta'],
    [count(text, /\p{sc=Telugu}/gu), () => 'te'],
    [count(text, /\p{sc=Kannada}/gu), () => 'kn'],
    [count(text, /\p{sc=Malayalam}/gu), () => 'ml']
  ]
  const [weight, name] = rules.reduce((best, rule) => (rule[0] > best[0] ? rule : best))
  return letters >= 2 && weight > latin ? name() : undefined
}

export function detectLanguage(text: string): string | undefined {
  const clean = text.replace(NOISE, ' ').replace(/[’`]/g, "'").trim()
  const script = fromScript(clean)
  // Kana in a tag still says the note is Japanese.
  if (/[\p{sc=Hiragana}\p{sc=Katakana}]/u.test(text) && /\p{sc=Han}{2}/u.test(clean)) {
    return script && !script.startsWith('zh') ? script : 'ja'
  }
  if (script) return script

  const words = clean.toLowerCase().match(/\p{L}+/gu) ?? []
  if (words.length < 3) return undefined
  const scores = COMMON_SETS.map(([language, common]) => {
    let hits = 0
    const kinds = new Set<string>()
    for (const word of words) {
      if (!common.has(word)) continue
      // A single letter can be an initial or a list; it counts for less.
      hits += word.length > 1 ? 1 : 0.4
      kinds.add(word)
    }
    return { language, share: hits / words.length, kinds: kinds.size }
  }).sort((a, b) => b.share - a.share)

  const [best] = scores
  const english = scores.find(({ language }) => language === 'en')!
  if (best.kinds < 2 || best.share < 0.2) return undefined
  // Notes that lean on two languages are read as they are, unless neither of them is English.
  if (best.language !== 'en' && english.share * 1.6 > best.share) return undefined
  return best.language
}
