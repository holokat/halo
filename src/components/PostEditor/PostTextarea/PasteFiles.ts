import { Extension } from '@tiptap/core'
import { Plugin } from '@tiptap/pm/state'

/** Pasted photos become attachments, and pasted text keeps its line breaks. */
export const PasteFiles = Extension.create<{ onFiles?: (files: File[]) => void }>({
  name: 'pasteFiles',

  addOptions() {
    return { onFiles: undefined }
  },

  addProseMirrorPlugins() {
    const { onFiles } = this.options

    return [
      new Plugin({
        props: {
          handlePaste(view, event) {
            // Office programs add a picture of the text they copy. There, the text is what was meant.
            const isOffice = event.clipboardData?.types.includes('text/rtf')
            const files = Array.from(event.clipboardData?.files ?? []).filter((file) =>
              /^(image|video|audio)\//.test(file.type)
            )
            if (files.length && !isOffice) {
              onFiles?.(files)
              return true
            }

            const text = event.clipboardData?.getData('text/plain')
            if (!text) return false
            const { schema } = view.state
            const nodes = text
              .split(/\r?\n/)
              .flatMap((line, i) => [
                ...(i > 0 ? [schema.nodes.hardBreak.create()] : []),
                ...(line ? [schema.text(line)] : [])
              ])
            const tr = view.state.tr
            nodes.forEach((node, i) => {
              if (i === 0) tr.replaceSelectionWith(node)
              else tr.insert(tr.selection.from, node)
            })
            view.dispatch(tr)
            return true
          }
        }
      })
    ]
  }
})
