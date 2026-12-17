// Native build only. No upload, package registry, account or external CLI required.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { buildRuntime } from './build_runtime.mjs'
import { assetName, platform, treeDigest } from './runtime.mjs'

const dir = dirname(fileURLToPath(import.meta.url))
const [destination] = process.argv.slice(2)
if (!destination) throw Error('Usage: node pack_runtime.mjs <output-directory>')
const output = resolve(destination)
const file = assetName(platform)
const { version } = JSON.parse(readFileSync(join(dir, 'package.json')))
const python = process.env.PYTHON || 'python3'
const expected = { 'darwin-arm64': 'arm64', 'darwin-x64': 'x86_64', 'win32-x64': 'win-amd64' }
const probe = platform === 'win32-x64' ? 'import sysconfig; print(sysconfig.get_platform())'
  : 'import platform; print(platform.machine().lower())'
const actual = execFileSync(python, ['-c', probe], { encoding: 'utf8' }).trim()
if (expected[platform] !== actual) throw Error('Use matching native Node and Python toolchains')
const temp = mkdtempSync(join(tmpdir(), 'pixverse-dsh-'))
try {
  const binary = buildRuntime(join(dir, 'runner.py'), temp, temp)
  const help = execFileSync(binary, ['video', 'quote', '--help'], { env: { ...process.env, PATH: '' } })
  if (!help.includes('--mode')) throw Error('Runtime smoke test failed')
  const bin = dirname(binary)
  const tree = await treeDigest(bin)
  const bytes = platform === 'darwin-x64'
    ? execFileSync('/usr/bin/tar', ['-czf', '-', '-C', bin, '.'],
        { env: { COPYFILE_DISABLE: '1' }, maxBuffer: 128 * 1024 * 1024 })
    : gzipSync(readFileSync(binary))
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  mkdirSync(output, { recursive: true })
  writeFileSync(join(output, file), bytes, { flag: 'wx' })
  const metadata = { version, platform, sha256, tree, size: bytes.length }
  writeFileSync(join(output, file + '.json'), JSON.stringify(metadata, null, 2) + '\n', { flag: 'wx' })
  console.log(file, sha256)
} finally {
  await rm(temp, { recursive: true, force: true, maxRetries: 6, retryDelay: 200 })
}
