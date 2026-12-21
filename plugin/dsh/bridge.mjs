import { execFile } from 'node:child_process'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { runtimePath } from './runtime.mjs'

export async function invoke(request, signal, attachment, beforeLaunch) {
  const input = JSON.stringify(request, (_, value) => {
    if (typeof value === 'number' && (!Number.isFinite(value) ||
        (Number.isInteger(value) && !Number.isSafeInteger(value)))) {
      throw Object.assign(new Error('Invalid numeric input'), { submissionState: 'not_submitted', stage: 'validation' })
    }
    return value
  }) + '\n'
  if (Buffer.byteLength(input) > 1048576) throw Object.assign(new Error('Request too large'), { submissionState: 'not_submitted', stage: 'validation' })
  signal?.throwIfAborted()
  const executable = await runtimePath()
  signal?.throwIfAborted()
  beforeLaunch?.()
  const env = {}
  for (const key of ['SystemRoot', 'TEMP', 'TMP', 'TMPDIR']) {
    if (process.env[key]) env[key] = process.env[key]
  }
  return new Promise((resolve, reject) => {
    const failed = () => reject(new Error('Runtime interrupted. Check task status before retrying.'))
    const worker = execFile(executable, ['--dsh'], {
      env, signal, windowsHide: true, timeout: (request.timeoutMs ?? 120000) + 5000, maxBuffer: 4 * 1024 * 1024,
    }, (error, stdout) => {
      if (error) return failed()
      try {
        const result = JSON.parse(stdout)
        if (typeof result.ok !== 'boolean') return failed()
        resolve(result)
      } catch {
        failed()
      }
    })
    worker.stdin.on('error', failed)
    if (attachment) {
      worker.stdin.write(input)
      pipeline(Readable.fromWeb(attachment.stream()), worker.stdin).catch(failed)
    } else {
      worker.stdin.end(input)
    }
  })
}
