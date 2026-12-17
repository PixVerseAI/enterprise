// Run against an isolated Git bundle and the test-only frozen worker.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const root = resolve(process.argv[2])
const fromBundle = name => import(pathToFileURL(join(root, name)))
const { runtimePath } = await fromBundle('runtime.mjs')
assert.equal(execFileSync(await runtimePath(), ['--offline-fixture'], { encoding: 'utf8' }).trim(),
  'offline-fixture', 'Refusing to test with a live worker')
const { apply } = await fromBundle('index.js')
const storage = mkdtempSync(join(tmpdir(), 'dsh-test-'))
const routes = new Map()
async function web(path, opts) {
  const req = new Request('https://desktop.invalid/api/pixverse/' + path, opts)
  const route = routes.get(new URL(req.url).pathname)
  assert(route.methods.includes(req.method))
  const res = await route.fetch(req)
  assert.equal(res.status, 200)
  return res.json()
}
const tools = new Map()
const invoked = new Set()
const cleanup = []
let approve = false
let asks = 0
const key = randomUUID()
const host = {
  inject(names, install) {
    assert.deepEqual(names, ['connection'])
    install({ connection: { fetch: { register(route) {
      assert(!routes.has(route.path))
      routes.set(route.path, route)
    } } } })
  },
  systemPrompt: { section() {} },
  effect: start => cleanup.push(start()),
  tools: { register(tool) { tools.set(tool.name, tool) } },
  userQuestions: { async ask({ questions: [q] }) {
    asks++
    return { answers: [{ id: q.id, selected: [approve ? q.intent.approve : q.intent.reject] }] }
  } },
}
function call(name, args, message = '') {
  const events = [{ type: 'turn/start' }, { type: 'user/message', data: {
    source: { kind: 'user' }, content: [{ type: 'text', text: message }],
  } }]
  const session = { seq: events.length, eventAt: i => events[i] }
  invoked.add('pixverse_' + name)
  return tools.get('pixverse_' + name).execute(args, {
    agent: { session }, signal: AbortSignal.timeout(60000),
  })
}
const base = { mode: 'text', prompt: 'Coast at dawn', generateAudio: false }
try {
  apply(host, { apiKey: key, region: 'cn', historyFile: join(storage, 'history.json') })
  assert.equal(tools.size, 14)
  assert.equal((await call('balance', {})).credits, 321)
  const state = await web('state')
  assert.equal(state.account.credits, 321)
  assert.equal(JSON.stringify(state).includes(key), false)
  assert.equal((await call('quote', { tasks: [{ mode: 't2v' }] })).totalCredits, 5)
  await assert.rejects(call('generate_video', base), { code: 'DECLINED' })
  assert.equal((await web('state')).tasks.length, 0)
  assert.equal(asks, 1)
  approve = true
  console.log('Balance, panel, estimate and rejection OK')
  const asset = await call('upload_asset', { kind: 'image', path: join(root, 'icon.svg') })
  assert.equal(asset.id, 5)
  const video = await call('generate_video', base)
  assert.equal((await call('get_video', { videoId: video.videoId })).status, 'generating')
  const batch = await call('generate_batch', { tasks: [
    { mode: 'image', imageId: asset.id }, { ...base, mode: 'fusion', references: ['5:island'] },
  ] })
  assert.equal(batch.items.length, 2)
  assert.equal(batch.totalCredits, 10)
  assert.equal(asks, 3)
  console.log('Single and batch generation OK')
  const source = { sourceMediaId: 7 }
  const mask = await call('mask', source)
  assert.equal(mask.keyframeId, 0)
  assert.equal(mask.masks[0].maskId, '001')
  await call('edit_video', { ...source, operation: 'swap', keyframeId: 0, maskId: '001', imageId: 5 })
  assert.equal(asks, 5)
  for (const operation of ['extend', 'expand', 'mimic', 'sound_effect', 'upscale']) {
    await call('edit_video', { ...source, operation, aspectRatio: '16:9', prompt: 'Sunset',
      imageId: 5, soundEffectContent: 'Sea', originalSound: false })
  }
  console.log('Mask, swap and editing OK')
  await call('lipsync', { ...source, lipSyncTTSSpeakerId: 'auto', lipSyncTTSContent: 'Hello',
    lipSyncTTSSpeed: 1.2, subtitle: false })
  await call('avatar', { imageId: 5, audioMediaId: 6, subtitle: true })
  await call('agent', { kind: 'mv', audioMediaId: 6, imageId: 5, caption: false })
  await call('voice', { action: 'list' })
  await call('voice', { action: 'create', name: 'demo', audioMediaId: 6 })
  await call('voice', { action: 'delete', speakerId: 'custom_demo' })
  console.log('Audio, voice and MV OK')
  await call('template', { action: 'list' })
  await call('template', { action: 'generate', templateId: 7, imageIds: [5] })
  const workflow = await call('template', { action: 'generate', templateId: 8,
    inputs: [{ input_key: 'image', img_id: 5 }] })
  assert.equal(workflow.taskId, 51)
  await call('template', { action: 'get', taskId: 51 })
  console.log('Standard and workflow templates OK')
  await call('recreate_example', { caseId: 'SC-03' }, '[PixVerse Recreate SC-03]\n\nSunset')
  await call('recreate_example', { caseId: 'SC-16' },
    'Use PixVerse example SC-16 · Song\nInput order and roles: image / audio\nParameters: MV\n\nSunset')
  const staged = await web('card-asset', { method: 'POST', headers: { 'Content-Type': 'image/png' },
    body: Buffer.from('89504e470d0a1a0a', 'hex') })
  const draft = ['使用 PixVerse 示例 PV-02 · Image', '输入素材与顺序：source_image=' + staged.id,
    '生成参数：V6 · 720p · 5 秒 · 无声 · 1 条 · PV1:' + state.cardScope, '', 'Coast'].join('\n')
  await call('recreate_example', { caseId: 'PV-02' }, draft)
  assert.deepEqual(invoked, new Set(tools.keys()))
  const saved = await web('state')
  assert(saved.tasks.some(t => t.videoId === video.videoId))
  assert(saved.tasks.some(t => t.idType === 'task' && t.videoId === 51))
  console.log('All tools, example, staged upload and history OK', invoked.size, saved.tasks.length)
} finally {
  for (const stop of cleanup) stop()
  rmSync(storage, { recursive: true, force: true })
}
