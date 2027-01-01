import assert from 'node:assert/strict'
import test from 'node:test'
import type { Event } from 'nostr-tools'
import { npubEncode } from 'nostr-tools/nip19'
import { inviteMetadata, invitedBy, inviterFrom } from './invite'
import { renderInviteCard } from './invite-card'

const npub = npubEncode('3bf0c63fcb93463407af97a5e5ee64fa883d107ef9e558472c4eb9aaaefa459d')
const profile = (content: unknown) =>
  ({ content: typeof content === 'string' ? content : JSON.stringify(content) }) as Event

test('only a homepage link with a real npub is an invite', () => {
  assert.equal(invitedBy(new URL(`https://haloapp.fyi/?invite=${npub}`)), npub)
  assert.equal(invitedBy(new URL('https://haloapp.fyi/?invite=npub1nope')), null)
  assert.equal(invitedBy(new URL(`https://haloapp.fyi/notes/x?invite=${npub}`)), null)
  assert.equal(invitedBy(new URL('https://haloapp.fyi/')), null)
})

test('the preview names the inviter and keeps the invite in its address', () => {
  const { title, html } = inviteMetadata(new URL('https://haloapp.fyi/'), npub, 'Bob')
  assert.equal(title, 'Bob invited you to Halo')
  assert.ok(html.includes(`content="https://haloapp.fyi/?invite=${npub}"`))
})

test('a missing or broken profile still makes an invite', () => {
  assert.equal(inviterFrom().name, 'Someone')
  assert.equal(inviterFrom(profile('not json')).name, 'Someone')
  assert.equal(inviterFrom(profile({ name: 7, display_name: ' Ann ' })).name, 'Ann')
})

test('a name cannot add markup to the page or the card', () => {
  const name = '"><script>x</script>'
  assert.ok(!inviteMetadata(new URL('https://haloapp.fyi/'), npub, name).html.includes('<script'))
  assert.ok(!renderInviteCard(name).includes('<script'))
})
