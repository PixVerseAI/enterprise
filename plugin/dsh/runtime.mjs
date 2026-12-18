// Only the reviewed Git commit can choose the runtime. Never execute a CLI from PATH.
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { chmod, lstat, mkdir, mkdtemp, readFile, readdir, rename, rm } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { promisify } from 'node:util'
import { createGunzip } from 'node:zlib'

const run = promisify(execFile)
export const targets = ['darwin-arm64', 'darwin-x64', 'win32-x64']
export const platform = process.platform + '-' + process.arch
export const executable = process.platform === 'win32' ? 'pixverse-runtime.exe' : 'pixverse-runtime'
const repository = 'https://github.com/PixVerseAI/enterprise/releases/download/'
const maxBytes = 128 * 1024 * 1024
const digest = /^[0-9a-f]{64}$/

export function assetName(target) {
  if (!targets.includes(target)) throw Error('Unsupported PixVerse platform: ' + target)
  return 'pixverse-runtime-' + target + (target === 'darwin-x64' ? '.tar.gz' : '.gz')
}

// 仅面板和宿主变更时允许复用已发布且摘要锁定的运行包。
export function assetURL(lock, target) {
  const file = assetName(target)
  const pin = lock.assets[target]
  const valid = value => typeof value === 'string' && /^\d+\.\d+\.\d+(?:-rc\.\d+)?$/.test(value)
  if (!pin || !valid(lock.version) || !valid(lock.runtimeVersion ?? lock.version)
      || !digest.test(pin.sha256) || !digest.test(pin.tree)
      || !Number.isSafeInteger(pin.size) || pin.size < 1 || pin.size > maxBytes) {
    throw Error('Missing or invalid PixVerse release for ' + target + '. Check for a plugin update.')
  }
  return repository + 'dsh-v' + (lock.runtimeVersion ?? lock.version) + '/' + file
}

// Include the Intel Python libraries and data, not just the bootloader.
export async function treeDigest(root) {
  if (!(await lstat(root)).isDirectory()) throw Error('Invalid runtime directory')
  const hash = createHash('sha256')
  async function visit(dir, prefix) {
    for (const name of (await readdir(dir)).sort()) {
      const path = join(dir, name)
      const stat = await lstat(path)
      if (stat.isDirectory()) await visit(path, prefix + name + '/')
      else if (stat.isFile()) {
        hash.update(prefix + name + '\0').update(createHash('sha256').update(await readFile(path)).digest())
      } else throw Error('Unexpected link in runtime cache')
    }
  }
  await visit(root, '')
  return hash.digest('hex')
}

// 只上报已收到的字节，不暴露下载地址、响应或本地目录。
export async function download(url, pin, progress) {
  const signal = AbortSignal.timeout(120000)
  const options = { signal, redirect: 'manual', credentials: 'omit' }
  let response = await fetch(url, options)
  if ([301, 302, 303, 307, 308].includes(response.status)) {
    const next = new URL(response.headers.get('location'), url)
    await response.body?.cancel()
    if (next.origin !== 'https://release-assets.githubusercontent.com' || next.username || next.password)
      throw Error('Unexpected GitHub release redirect')
    response = await fetch(next, options)
  }
  if (response.status !== 200 || !response.body) throw Error('Release unavailable (HTTP ' + response.status + ')')
  const parts = []
  let size = 0
  for await (const chunk of response.body) {
    size += chunk.byteLength
    if (size > pin.size) throw Error('Runtime exceeds pinned size')
    parts.push(chunk)
    progress?.(size)
  }
  const bytes = Buffer.concat(parts)
  if (size !== pin.size || createHash('sha256').update(bytes).digest('hex') !== pin.sha256)
    throw Error('Runtime integrity check failed')
  return bytes
}

let status = { phase: 'idle' }

// 面板查询不会触发下载。
export function runtimeStatus() {
  return { ...status }
}

// 初始化失败仅返回可操作的类别，不把异常详情传给面板。
function failureReason(error) {
  if (/Corrupt/.test(error.message)) return 'cache'
  if (/integrity|exceeds|redirect/i.test(error.message)) return 'integrity'
  if (/Unsupported|Inconsistent|invalid PixVerse/.test(error.message)) return 'platform'
  if (['EACCES','ENOSPC','EPERM'].includes(error.code)) return 'disk'
  if (status.phase === 'downloading') return 'network'
  return 'launch'
}

// 缓存和下载统一校验，安装成功前不公布可执行路径。
async function install(root, pin, url) {
  const dest = join(root, pin.sha256)
  const path = join(dest, executable)
  try {
    if (await treeDigest(dest) !== pin.tree) throw Error('Corrupt PixVerse runtime cache. Remove ' + dest)
    return path
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  await mkdir(root, { recursive: true, mode: 0o700 })
  const stage = await mkdtemp(join(root, 'stage-'))
  try {
    status = { phase: 'downloading', received: 0, total: pin.size }
    const bytes = await download(url, pin, received => { status.received = received })
    status = { phase: 'installing' }
    if (platform === 'darwin-x64') {
      // Only accept a digest-pinned archive produced by pack_runtime (regular files only).
      const child = run('/usr/bin/tar', ['-xzf', '-', '-C', stage], { env: {}, timeout: 30000 })
      await Promise.all([child, pipeline([bytes], child.child.stdin)])
    } else {
      await pipeline([bytes], createGunzip(), createWriteStream(join(stage, executable), { flags: 'wx', mode: 0o700 }))
    }
    if (await treeDigest(stage) !== pin.tree) throw Error('Extracted runtime integrity check failed')
    const worker = join(stage, executable)
    await chmod(worker, 0o700)
    const { SystemRoot, TMPDIR, TEMP, TMP } = process.env
    await run(worker, ['--version'], { env: { SystemRoot, TMPDIR, TEMP, TMP, PATH: '' },
      windowsHide: true, timeout: platform === 'win32-x64' ? 90000 : 30000 })
    for (let attempt = 0; ; attempt++) {
      try {
        await rename(stage, dest)
        break
      } catch (error) {
        // A second DSH process may have finished the identical download.
        if (await lstat(dest).catch(e => { if (e.code !== 'ENOENT') throw e })) {
          if (await treeDigest(dest) !== pin.tree) throw error
          break
        }
        // Windows can briefly hold the executable open after the version probe.
        if (platform !== 'win32-x64' || attempt >= 6 ||
            !['EPERM', 'EBUSY', 'EACCES'].includes(error.code)) throw error
        await delay(200 * (attempt + 1))
      }
    }
    return path
  } finally {
    await rm(stage, { recursive: true, force: true, maxRetries: 6, retryDelay: 200 })
  }
}

let pending
// 首先检查本机缓存是否可信。
async function prepare() {
  status = { phase: 'checking' }
  const lock = JSON.parse(await readFile(new URL('./runtime-lock.json', import.meta.url), 'utf8'))
  const pkg = JSON.parse(await readFile(new URL('./package.json', import.meta.url), 'utf8'))
  if (pkg.version !== lock.version) throw Error('Inconsistent PixVerse release. Reinstall the plugin.')
  const url = assetURL(lock, platform)
  const home = process.env.DSH_HOME || resolve(homedir(), '.dsh')
  return install(resolve(home, 'pixverse', 'runtimes', platform), lock.assets[platform], url)
}

// 多个请求共享同一次初始化；失败时明确本次尚未启动 CLI。
export function runtimePath() {
  pending ??= prepare().then(path => {
    status = { phase: 'ready' }
    return path
  }).catch(error => {
    status = { phase: 'failed', reason: failureReason(error) }
    throw Object.assign(Error('PixVerse runtime unavailable. No task submitted. ' + error.message), {
      code: 'RUNTIME_UNAVAILABLE', submissionState: 'not_submitted', stage: 'runtime',
    })
  }).finally(() => { pending = undefined })
  return pending
}
