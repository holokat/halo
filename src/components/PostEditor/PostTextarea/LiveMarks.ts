import { Extension } from '@tiptap/core'
import { Plugin } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import type { Node } from '@tiptap/pm/model'

const MARKS = /https?:\/\/[^\s]+|(?<![\p{L}\p{N}_/])#[\p{L}\p{N}_]+/gu

function findMarks(doc: Node) {
  const marks: Decoration[] = []
  doc.descendants((node, position) => {
    if (!node.isText || !node.text) return
    for (const match of node.text.matchAll(MARKS)) {
      marks.push(
        Decoration.inline(position + match.index, position + match.index + match[0].length, {
          class: 'w-mark'
        })
      )
    }
  })
  return DecorationSet.create(doc, marks)
}

/** Tags and links look the way they will in the note, while you type them. */
export const LiveMarks = Extension.create({
  name: 'liveMarks',

  addProseMirrorPlugins() {
    return [
      new Plugin<DecorationSet>({
        state: {
          init: (_, { doc }) => findMarks(doc),
          apply: (transaction, marks) =>
            transaction.docChanged ? findMarks(transaction.doc) : marks
        },
        props: {
          decorations(state) {
            return this.getState(state)
          }
        }
      })
    ]
  }
})
