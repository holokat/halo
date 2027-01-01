import { createReadStream } from 'node:fs'
import { createInterface } from 'node:readline'
import { isPlea, pleaFeatures } from '../../src/lib/spam-plea-features'

// Only notes that ask for money reach the plea model, so only those are trained on.
async function main() {
  for await (const line of createInterface({ input: createReadStream(process.argv[2]) })) {
    const features = pleaFeatures(JSON.parse(line))
    console.log(JSON.stringify(features && isPlea(features) ? [...features] : null))
  }
}
void main()
