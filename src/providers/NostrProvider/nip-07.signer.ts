import i18n from '@/i18n'
import { ISigner, TDraftEvent, TNip07 } from '@/types'

export class Nip07Signer implements ISigner {
  private signer: TNip07 | undefined
  private pubkey: string | null = null

  /** `owner` is the account Halo shows. The extension may have moved to another one since. */
  constructor(private owner?: string) {}

  async init(waitMs = 5000) {
    const checkInterval = 100
    const maxAttempts = Math.ceil(waitMs / checkInterval)

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      if (window.nostr) {
        this.signer = window.nostr
        return
      }
      await new Promise((resolve) => setTimeout(resolve, checkInterval))
    }

    throw new Error(
      'You need to install a nostr signer extension to login. Such as alby, nostr-keyx or nos2x.'
    )
  }

  async getPublicKey() {
    if (!this.signer) {
      throw new Error('Should call init() first')
    }
    if (!this.pubkey) {
      this.pubkey = await this.signer.getPublicKey()
    }
    return this.pubkey
  }

  async signEvent(draftEvent: TDraftEvent) {
    if (!this.signer) {
      throw new Error('Should call init() first')
    }
    const event = await this.signer.signEvent(draftEvent)
    // Publishing it would show a note under the wrong name, and that two accounts belong together.
    const owner = this.owner ?? this.pubkey
    if (owner && event.pubkey !== owner) {
      throw new Error(
        i18n.t('Your extension is on another account', {
          defaultValue: 'Your extension is on another account'
        })
      )
    }
    return event
  }

  supportsNip44() {
    return !!this.signer?.nip44?.encrypt && !!this.signer?.nip44?.decrypt
  }

  async nip04Encrypt(pubkey: string, plainText: string) {
    if (!this.signer) {
      throw new Error('Should call init() first')
    }
    if (!this.signer.nip04?.encrypt) {
      throw new Error('The extension you are using does not support NIP-04 encryption')
    }
    return await this.signer.nip04.encrypt(pubkey, plainText)
  }

  async nip04Decrypt(pubkey: string, cipherText: string) {
    if (!this.signer) {
      throw new Error('Should call init() first')
    }
    if (!this.signer.nip04?.decrypt) {
      throw new Error('The extension you are using does not support NIP-04 decryption')
    }
    return await this.signer.nip04.decrypt(pubkey, cipherText)
  }

  async nip44Encrypt(pubkey: string, plainText: string) {
    if (!this.signer) {
      throw new Error('Should call init() first')
    }
    if (!this.signer.nip44?.encrypt) {
      throw new Error('The extension you are using does not support NIP-44 encryption')
    }
    return await this.signer.nip44.encrypt(pubkey, plainText)
  }

  async nip44Decrypt(pubkey: string, cipherText: string) {
    if (!this.signer) {
      throw new Error('Should call init() first')
    }
    if (!this.signer.nip44?.decrypt) {
      throw new Error('The extension you are using does not support NIP-44 decryption')
    }
    return await this.signer.nip44.decrypt(pubkey, cipherText)
  }
}
