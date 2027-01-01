import assert from 'node:assert/strict'
import test from 'node:test'
import { withoutRepeatedTitle } from './article-title.ts'

test('drops a first heading that repeats the title', () => {
  assert.equal(withoutRepeatedTitle('# The *Title*\n\nBody', 'The Title'), '\nBody')
  assert.equal(withoutRepeatedTitle('The Title\n===\nBody', 'The Title'), 'Body')
})

test('keeps everything else', () => {
  for (const text of ['# Another\nBody', '## The Title\nBody', 'The Title\nBody', 'Body'])
    assert.equal(withoutRepeatedTitle(text, 'The Title'), text)
  assert.equal(withoutRepeatedTitle('# A\nBody', ''), '# A\nBody')
})
