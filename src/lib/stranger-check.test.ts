import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { judgeStranger } from './stranger-check'
import { plain } from './stranger-features'

const notes = (texts: string[], every: number) =>
  texts.map((content, i) => ({
    content,
    created_at: 1_798_000_000 - i * every,
    tags: [
      ['e', `x${i}`, '', 'reply'],
      ['p', `p${i % 5}`]
    ]
  }))
const isSpam = (texts: string[], every: number, name?: string) =>
  judgeStranger(notes(texts, every), { name }, 0).isSpam

describe('strangers are judged by a trained model', () => {
  it('finds a tester who sends one thing over and over', () => {
    assert.equal(isSpam(Array(8).fill('CtrlEnterテスト'), 25), true)
  })
  it('finds lures and Telegram channels', () => {
    assert.equal(
      isSpam(
        Array(10).fill('secrets? Text me on my private app https://onlineshak.netlify.app'),
        120,
        'Online Shak'
      ),
      true
    )
    assert.equal(
      isSpam(
        Array(6).fill(
          'Join my Telegram channel for daily signals https://t.me/fastsignalsbot?start=1'
        ),
        300,
        'Fast Signals'
      ),
      true
    )
  })
  it('leaves newcomers and people who need help alone', () => {
    const newcomer = ['Hi everyone, I just joined!', 'How do zaps work?', 'Thanks!', 'Thanks!']
    assert.equal(isSpam(newcomer, 300), false)
    assert.equal(isSpam(['Telegram is down again, anyone else?'], 1), false)
    const cry = 'I feel like ending it 😭 can someone talk to me, I have nobody'
    assert.equal(isSpam([cry], 1), false)
    assert.equal(isSpam([], 1), false)
  })
  it('keeps of a link only the site it is on', () => {
    assert.equal(plain('See https://a.b.example.com/x?y=1 NOW'), 'see ~example.com now')
  })
})
