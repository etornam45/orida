type Level = 'debug' | 'info' | 'warn' | 'error'

type Context = Record<string, unknown>

function write(level: Level, message: string, context?: Context) {
  if (level === 'debug' && process.env.NODE_ENV === 'production') return
  const line = JSON.stringify({
    time: new Date().toISOString(),
    level,
    message,
    ...context,
  })
  if (level === 'error' || level === 'warn') console.error(line)
  else console.log(line)
}

export const logger = {
  debug: (message: string, context?: Context) => write('debug', message, context),
  info: (message: string, context?: Context) => write('info', message, context),
  warn: (message: string, context?: Context) => write('warn', message, context),
  error: (message: string, context?: Context) => write('error', message, context),
}
