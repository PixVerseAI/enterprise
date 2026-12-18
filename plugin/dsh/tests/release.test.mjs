import test from 'node:test'
import { runInNewContext } from 'node:vm'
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
  assert.throws(() => assetURL({ ...current, runtimeVersion: '../bad' }, targets[0]), /invalid/)
  assert(assetURL(current, targets[0]).includes('/dsh-v' + (current.runtimeVersion ?? pkg.version) + '/'))
  assert.throws(() => assetURL(current, 'linux-arm64'), /Unsupported/)
  assert.throws(() => assetURL({ ...lock, version: '../latest' }, 'win32-x64'), /invalid/)
  assert.equal(pkg.engines.dsh, '0.2.1-rc.4 || 0.3.0-rc.3 || 0.3.0-rc.4')
})

test('partial batches keep accepted IDs and stop at the first failure', async () => {
  const { confirmPlan } = await import('../preflight.js')
  for (const state of ['not_submitted', 'rejected', 'unknown']) {
    const calls = []
    await assert.rejects(confirmPlan({
      tasks: ['a', 'b', 'c'].map(id => ({ id })),
      region: 'cn', quote: () => ({ credits: 5, can_generate: true }),
      ask: ({ questions: [q] }) => ({ answers: [{ id: q.id, selected: [q.intent.approve] }] }),
      submit: task => {
        calls.push(task.id)
        if (task.id === 'b') throw Object.assign(Error('fixture'), { submissionState: state })
        return { videoId: 42 }
      },
    }), error => {
      assert.equal(error.detail.submitted[0].result.videoId, 42)
      assert.equal(error.detail.failed.submissionState, state)
      assert.deepEqual(error.detail.notSubmitted, state === 'not_submitted' ? ['b', 'c'] : ['c'])
      return true
    })
    assert.deepEqual(calls, ['a', 'b'])
  }
})

test('panel shows download progress, retry and the legacy installation warning', async () => {
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  assert.match(source.slice(source.indexOf('function StudioHome('), source.indexOf('function HomeRecent(')), /h\(RuntimeNotice,/)
  assert.match(source.slice(source.indexOf('h(PanelHeader,')), /h\(RuntimeNotice,/)
  const calls = []
  const notice = runInNewContext(source.slice(source.indexOf('function RuntimeNotice('),
    source.indexOf('function PanelHeader(')) + '\nRuntimeNotice', {
    useState: initial => [initial, () => {}], useEffect: () => {},
    h: (type, props, ...children) => ({ type, props, children }), Button: 'button',
    BRIDGE: '/api', withRuntimeProgress: async (path, options) => calls.push([path, options.method]),
    loadCatalog: async () => calls.push('refresh'),
  })
  const render = (runtime, legacyInstall = false) => notice({
    catalog: { runtime, legacyInstall }, t: key => key === 'showcaseLanguage' ? 'zh-CN' : key,
  })
  assert.equal(render({ phase: 'ready' }), null)
  assert.match(JSON.stringify(render({ phase: 'ready' }, true)), /旧版安装记录/)
  assert.match(JSON.stringify(render({ phase: 'downloading', received: 5, total: 10 })), /50%/)
  const failure = render({ phase: 'failed', reason: 'network' })
  assert.match(JSON.stringify(failure), /检查网络/)
  await failure.children[0].children[1].props.onClick()
  assert.deepEqual(calls, [['/api/pixverse/runtime', 'POST'], 'refresh'])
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

test('voice selection and avatar limits follow the account, region and input mode', () => {
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  const rules = runInNewContext(source.slice(source.indexOf('function speechRules('),
    source.indexOf('function CreationCard(')) + '\nspeechRules')
  const cn = [{ name: 'Sia', type: 'system' }]
  const avatar = (length, options = {voice:'Sia'}, region = 'cn', voices = cn) =>
    rules({code:'14', options}, region, voices, '🌷'.repeat(length) + ' ')
  assert.equal(avatar(30, {}).voice, null)
  assert.equal(avatar(30, {}, 'global', [{name:'Jessica Anne Bogart'}]).voice.name, 'Jessica Anne Bogart')
  assert.equal(avatar(30, {voice:'Sia'}, 'cn', [...cn,...cn]).voice, null)
  for (const region of ['cn', 'global']) {
    for (const length of [1, 29, 30, 200, 201]) {
      assert.equal(avatar(length, undefined, region).invalid, length < 30 || length > 200)
    }
    assert.equal(avatar(0, {audioFile:true}, region).invalid, false)
  }
  const lip = (text, type) => rules({code:'13',options:{}}, 'cn', [{name:'Lyan',type}], text)
  assert.equal(lip('短句','system').invalid, false)
  assert.equal(lip('a'.repeat(201),'system').invalid, true)
  assert.equal(lip('a'.repeat(1000),'custom').invalid, false)
  assert.equal(lip('a'.repeat(1001),'custom').invalid, true)
})

test('loaded voice menu refreshes manually and invalidates on voice changes', () => {
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  const key = source.slice(source.indexOf('const voiceKey ='), source.indexOf('const currentList = voiceKey'))
  const row = source.slice(source.indexOf('const voiceRow=()'), source.indexOf('const subtitle=()=>sw'))
  let attempt = 0
  const buttons = new Map()
  const context = {
    catalog:{voiceRevision:0}, scope:'account', scene:'avatar', wantVoices:true,
    menu:'voice', voiceState:'ready', voiceName:'Sia', voices:[{name:'Sia'}],
    h:()=>{}, React:{}, fc:()=>{}, toggle:()=>{}, glyph:()=>{}, tr:(_, en)=>en,
    btn:(label, action)=>buttons.set(label,action), retry:update=>{attempt=update(attempt)},
  }
  const current = () => runInNewContext(key + '\nvoiceKey', {...context, attempt})
  const initial = current()
  runInNewContext(row + '\nvoiceRow()', context)
  buttons.get('Refresh voices')()
  assert.notEqual(current(), initial)
  const refreshed = current()
  context.catalog.voiceRevision++
  assert.notEqual(current(), refreshed)
})
