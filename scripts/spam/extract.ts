import { createReadStream } from 'node:fs'
import { createInterface } from 'node:readline'
import { haloSpamFeatures } from '../../src/lib/halo-spam-features'
for await (const line of createInterface({ input: createReadStream(process.argv[2]) })) {
  const e = JSON.parse(line)
  console.log(JSON.stringify([...haloSpamFeatures(e)]))
}
