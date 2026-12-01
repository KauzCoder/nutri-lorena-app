// Recompila e reinicia a API a cada alteração (mesmo compilador usado em produção).
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'

const tsc = createRequire(import.meta.url).resolve('typescript/lib/tsc.js')
const run = (args) => spawn(process.execPath, args, { stdio: 'inherit' })
const children = [
  run([tsc, '-p', 'tsconfig.json', '--watch', '--preserveWatchOutput']),
  run(['--watch', '--watch-preserve-output', 'dist/main.js']),
]
const stop = () => {
  for (const child of children) child.kill()
  process.exit()
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
for (const child of children) child.once('exit', stop)
