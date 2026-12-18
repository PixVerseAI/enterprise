// Exercise the build, first download, cached runtime and real DSH handlers offline.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { buildRuntime } from '../build_runtime.mjs'
import { assetName, assetURL, platform, treeDigest } from '../runtime.mjs'

const source = fileURLToPath(new URL('../', import.meta.url))
const temp = mkdtempSync(join(tmpdir(), 'dsh-bundle-'))
const host = join(temp, 'node_modules', '@pixverse-ai', 'dsh-pixverse')
const oldHome = process.env.DSH_HOME
const originalFetch = globalThis.fetch
try {
  cpSync(source, host, { recursive: true, filter: path => !path.includes('node_modules') })
  process.env.DSH_HOME = temp
  execFileSync(process.execPath, [join(source, 'pack_runtime.mjs'), temp], { stdio: 'inherit' })
  const file = join(temp, assetName(platform))
  const { version, sha256, tree, size } = JSON.parse(readFileSync(file + '.json'))
  const lock = { version, assets: { [platform]: { sha256, tree, size } } }
  const lockPath = join(host, 'runtime-lock.json')
  writeFileSync(lockPath, JSON.stringify(lock))
  const { runtimePath, runtimeStatus } = await import(pathToFileURL(join(host, 'runtime.mjs')))
  const { invoke } = await import(pathToFileURL(join(host, 'bridge.mjs')))
  globalThis.fetch = async () => new Response(Buffer.alloc(size))
  await assert.rejects(runtimePath(), /integrity check failed/)
  assert.deepEqual(runtimeStatus(), { phase: 'failed', reason: 'integrity' })
  let requests = 0
  globalThis.fetch = async url => {
    assert.equal(url, assetURL(lock, platform))
    requests++
    assert.equal(runtimeStatus().phase, 'downloading')
    return new Response(readFileSync(file))
  }
  const [worker, same] = await Promise.all([runtimePath(), runtimePath()])
  assert.equal(worker, same)
  assert.equal(requests, 1)
  assert.equal(runtimeStatus().phase, 'ready')
  globalThis.fetch = async () => { throw Error('Offline') }
  const stopped = await invoke({ operation: 'video_swap', params: {}, region: 'global' })
  assert.equal(stopped.error.submission_state, 'not_submitted')
  // On Windows the previous process may still have a mapped executable.
  await rm(worker, { recursive: true, maxRetries: 6, retryDelay: 200 })
  writeFileSync(worker, 'corrupt')
  await assert.rejects(runtimePath(), /Corrupt/)
  assert.deepEqual(runtimeStatus(), { phase: 'failed', reason: 'cache' })
  // Put a network-disabled worker in a separate cache entry in this disposable home.
  const mock = join(temp, 'fixture')
  mkdirSync(mock)
  buildRuntime(join(source, 'tests/offline_runtime.py'), mock, mock)
  const bin = join(mock, 'bin')
  const fixture = await treeDigest(bin)
  renameSync(bin, join(temp, 'pixverse', 'runtimes', platform, fixture))
  lock.assets[platform] = { sha256: fixture, tree: fixture, size: 1 }
  writeFileSync(lockPath, JSON.stringify(lock))
  writeFileSync(join(temp, 'pnpm-workspace.yaml'), "overrides:\n  '@local/dsh-pixverse': link:./old\n")
  execFileSync(process.execPath, [join(source, 'tests/host.mjs'), host],
    { env: { TEST_LEGACY: '1', HOME: temp, USERPROFILE: temp, DSH_HOME: temp, PATH: '', TMPDIR: temp, TEMP: temp, TMP: temp,
      SystemRoot: process.env.SystemRoot }, cwd: temp, stdio: 'inherit' })
} finally {
  globalThis.fetch = originalFetch
  if (oldHome === undefined) delete process.env.DSH_HOME
  else process.env.DSH_HOME = oldHome
  await rm(temp, { recursive: true, force: true, maxRetries: 6, retryDelay: 200 })
}
