import { afterText, type TSpoken } from '@/services/voice/words'
import { Extension } from '@tiptap/core'
import { EditorState, Plugin, PluginKey, TextSelection } from '@tiptap/pm/state'
import { Decoration, DecorationSet, EditorView } from '@tiptap/pm/view'

const key = new PluginKey<TSpoken | null>('spokenWords')

/** Where speech goes: after the cursor, or at the end when the cursor is not in text. */
function getPlace(state: EditorState) {
  const { $to } = state.selection
  const at = $to.parent.inlineContent ? $to : TextSelection.atEnd(state.doc).$to
  const before = at.parent.textBetween(0, at.parentOffset, '\n', '\n')
  return { position: at.pos, before }
}

export function typeSpokenWords(view: EditorView, spoken: TSpoken) {
  const { position, before } = getPlace(view.state)
  const words = afterText(before, spoken)
  const tr = view.state.tr.insertText(words, position)
  tr.setSelection(TextSelection.create(tr.doc, position + words.length))
  view.dispatch(tr.scrollIntoView())
}

export function showOpenWords(view: EditorView, spoken: TSpoken) {
  view.dispatch(view.state.tr.setMeta(key, spoken.text ? spoken : null))
}

/** Shows words that are still being heard at the cursor, without putting them in the note yet. */
export const SpokenWords = Extension.create({
  name: 'spokenWords',

  addProseMirrorPlugins() {
    return [
      new Plugin<TSpoken | null>({
        key,
        state: {
          init: () => null,
          apply: (tr, current) => {
            const next = tr.getMeta(key) as TSpoken | null | undefined
            return next === undefined ? current : next
          }
        },
        props: {
          decorations(state) {
            const spoken = key.getState(state)
            if (!spoken) return null
            const { position, before } = getPlace(state)
            const words = document.createElement('span')
            words.className = 'q-open-words'
            words.textContent = afterText(before, spoken)
            return DecorationSet.create(state.doc, [
              Decoration.widget(position, words, { side: 1, key: words.textContent })
            ])
          }
        }
      })
    ]
  }
})
