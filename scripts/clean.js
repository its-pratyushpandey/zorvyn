const fs = require('node:fs')
const path = require('node:path')

const rootDir = path.resolve(__dirname, '..')

const targets = [
  'client/dist',
  'server/coverage',
]

let removedCount = 0

for (const relativeTarget of targets) {
  const absTarget = path.join(rootDir, relativeTarget)
  if (!fs.existsSync(absTarget)) continue

  fs.rmSync(absTarget, { recursive: true, force: true })
  removedCount += 1
  // Keep output concise; users can re-run `npm run clean` to confirm.
  console.log(`removed: ${relativeTarget}`)
}

if (removedCount === 0) console.log('nothing to clean')
