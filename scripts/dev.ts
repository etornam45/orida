#!/usr/bin/env bun

interface Service {
  name: string
  args: string[]
}

const services: Service[] = [
  { name: 'api', args: ['--watch', 'src/index.ts'] },
  { name: 'worker', args: ['--watch', 'src/worker.ts'] },
]

let shuttingDown = false
const children: Bun.Subprocess[] = []

function shutdown(code = 0): void {
  if (shuttingDown) return
  shuttingDown = true
  for (const child of children) {
    if (!child.killed) child.kill('SIGTERM')
  }
  setTimeout(() => {
    for (const child of children) {
      if (!child.killed) child.kill('SIGKILL')
    }
    process.exit(code)
  }, 1500).unref()
  process.exitCode = code
}

for (const service of services) {
  const child = Bun.spawn(['bun', ...service.args], {
    cwd: new URL('../apps/api', import.meta.url).pathname,
    env: { ...process.env, DEV_SERVICE: service.name },
    stdout: 'inherit',
    stderr: 'inherit',
    stdin: 'inherit',
  })
  children.push(child)

  child.exited.then((code) => {
    if (shuttingDown) return
    console.error(`[dev] ${service.name} exited with code ${code ?? 'null'}`)
    shutdown(code ?? 1)
  })
}

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))

console.log(`[dev] started ${services.map((service) => service.name).join(' + ')}`)
