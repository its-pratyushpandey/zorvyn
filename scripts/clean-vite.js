const fs = require('node:fs')
const path = require('node:path')

const rootDir = path.resolve(__dirname, '..')

const targets = [
  'client/node_modules/.vite',
  'client/node_modules/.vite-temp',
]

let removedCount = 0

for (const relativeTarget of targets) {
  const absTarget = path.join(rootDir, relativeTarget)
  if (!fs.existsSync(absTarget)) continue

  fs.rmSync(absTarget, { recursive: true, force: true })
  removedCount += 1
  console.log(`removed: ${relativeTarget}`)
}

if (removedCount === 0) console.log('nothing to clean')
