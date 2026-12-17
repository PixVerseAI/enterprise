import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { makeIndex, makeLock } from '../release.mjs'
import { assetName, assetURL, download, targets } from '../runtime.mjs'

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)))
const current = JSON.parse(readFileSync(new URL('../runtime-lock.json', import.meta.url)))
const payload = Buffer.from('fixture')
const sha256 = createHash('sha256').update(payload).digest('hex')
const pin = { size: payload.length, sha256, tree: sha256 }
const lock = { version: pkg.version, assets: Object.fromEntries(targets.map(t => [t, pin])) }
const commit = 'a'.repeat(40)

test('the host, panel and release lock agree and have no registry dependencies', () => {
  assert.equal(pkg.version, current.version)
  assert.equal(pkg.private, true)
  assert(!pkg.dependencies && !pkg.optionalDependencies && !pkg.scripts)
  assert(readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    .includes("const CLIENT_VERSION = '" + pkg.version + "'"))
  for (const platform of Object.keys(current.assets)) assetURL(current, platform)
  assert.throws(() => assetURL(current, 'linux-arm64'), /Unsupported/)
  assert.throws(() => assetURL({ ...lock, version: '../latest' }, 'win32-x64'), /invalid/)
})

test('collect only matching native artifacts and fail on missing or changed bytes', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'release-'))
  try {
    await assert.rejects(makeLock(dir, pkg.version), /ENOENT/)
    for (const platform of targets) {
      const file = join(dir, assetName(platform))
      writeFileSync(file, payload)
      writeFileSync(file + '.json', JSON.stringify({ ...pin, platform, version: pkg.version }))
    }
    assert.deepEqual(await makeLock(dir, pkg.version), lock)
    await assert.rejects(makeLock(dir, '2.0.0'), /Mismatched/)
    writeFileSync(join(dir, assetName('win32-x64')), 'changed')
    await assert.rejects(makeLock(dir, pkg.version), /Mismatched/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('download allows GitHub assets only and enforces size and SHA-256', async t => {
  const url = assetURL(lock, 'darwin-arm64')
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.redirect('https://invalid.example'))
  await assert.rejects(download(url, pin), /redirect/)
  mock.mock.mockImplementation(async () => new Response('too large'))
  await assert.rejects(download(url, pin), /exceeds/)
  mock.mock.mockImplementation(async () => new Response('tamper!'))
  await assert.rejects(download(url, pin), /integrity/)
  mock.mock.mockImplementation(async () => new Response(null, { status: 404 }))
  await assert.rejects(download(url, pin), /404/)
  mock.mock.mockImplementation(async (u, opts) => {
    assert.equal(opts.redirect, 'manual')
    assert.equal(opts.credentials, 'omit')
    return u === url ? Response.redirect('https://release-assets.githubusercontent.com/test') : new Response(payload)
  })
  assert.deepEqual(await download(url, pin), payload)
})

test('index requires a pinned public commit, verified manifests and every asset', async t => {
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json({}))
  await assert.rejects(makeIndex('main', pkg, lock), /commit/)
  await assert.rejects(makeIndex(commit, pkg, { ...lock, assets: {} }), /Missing/)
  assert.equal(mock.mock.callCount(), 0)
  await assert.rejects(makeIndex(commit, pkg, lock), /does not match/)
  mock.mock.mockImplementation(async url => {
    if (url.endsWith('package.json')) return Response.json(pkg)
    if (url.endsWith('runtime-lock.json')) return Response.json(lock)
    assert(url.startsWith('https://github.com/PixVerseAI/enterprise/releases/download/dsh-v' + pkg.version + '/'))
    return new Response(payload)
  })
  const index = await makeIndex(commit, pkg, lock)
  const [version] = index.plugins[0].versions
  assert.equal(index.format, 1)
  assert.equal(version.version, pkg.version)
  assert.deepEqual(version.source, { type: 'git', url: 'https://github.com/PixVerseAI/enterprise.git',
    commit, path: 'plugin/dsh' })
  assert.equal(mock.mock.callCount(), 6)
})
