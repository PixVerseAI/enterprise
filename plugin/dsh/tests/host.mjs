// Run against an isolated Git bundle and the test-only frozen worker.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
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
let requote = false
let lastDetail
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
    lastDetail = q.detail
    if (q.id === 'pixverse-requote') return { answers: [{ id: q.id, selected: [requote ? '重新报价' : '暂不重试'] }] }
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
  assert.equal(state.runtime.phase, 'ready')
  assert.equal(state.legacyInstall, process.env.TEST_LEGACY === '1')
  assert.equal((await web('runtime')).phase, 'ready')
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
  assert.equal((await web('state')).voiceRevision, state.voiceRevision)
  await call('voice', { action: 'create', name: 'demo', audioMediaId: 6 })
  assert.equal((await web('state')).voiceRevision, state.voiceRevision + 1)
  await call('voice', { action: 'delete', speakerId: 'custom_demo' })
  assert.equal((await web('state')).voiceRevision, state.voiceRevision + 2)
  await assert.rejects(call('voice', { action: 'delete', speakerId: 'system' }))
  assert.equal((await web('state')).voiceRevision, state.voiceRevision + 2)
  console.log('Audio, voice and MV OK')
  await call('template', { action: 'list' })
  await call('template', { action: 'generate', templateId: 7, imageIds: [5] })
  assert.match(lastDetail, /请求模型.*模板可能覆盖/)
  const beforeInvalid = asks
  await assert.rejects(call('template', { action: 'generate', templateId: 8,
    inputs: [{ input_key: 'image', img_id: 5, text: 'extra' }] }), /尚未提交/)
  assert.equal(asks, beforeInvalid)
  const workflow = await call('template', { action: 'generate', templateId: 8,
    inputs: [{ input_key: 'image', img_id: 5 }] })
  assert.equal(workflow.taskId, 51)
  const lookup = taskId => call('template', { action: 'get', taskId })
  assert.equal((await lookup(51)).credits, 470)
  assert.equal((await lookup(52)).credits, 0)
  assert.equal((await lookup(53)).credits, undefined)
  console.log('Standard and workflow templates OK')
  const beforeChecks = asks
  const voices = await web('card-voices?scene=avatar')
  assert.equal(voices.scope, state.cardScope)
  assert.deepEqual(voices.voices.map(v => v.name), ['Sia', 'Other'])
  const checkDuration = (id, duration) => web('card-template?id='+id+'&quality=720p&duration='+duration)
  const fixed = await checkDuration(13, 5)
  assert.equal(fixed.invalidDuration, true)
  assert.deepEqual(fixed.durations, [13])
  assert.equal((await checkDuration(13, 13)).invalidDuration, false)
  assert.equal((await checkDuration(7, 8)).invalidDuration, false)
  await assert.rejects(call('template', { action:'generate', templateId:13, imageIds:[5], duration:5 }),
    e => e.code === 'QUOTE_FAILED' && /13 秒/.test(e.message) && /trace/.test(e.message))
  const quote = await call('quote', {tasks:[{mode:'template',templateId:13,quality:'720p',duration:5}]})
  assert.match(quote.items[0].error, /13 秒/)
  for (const region of ['global', 'cn']) {
    writeFileSync(join(storage, 'region'), region)
    assert.equal((await web('state')).region, region)
    const avatar = text => call('avatar', { imageId: 5, lipSyncTTSSpeakerId: 'voice_1', lipSyncTTSContent: text })
    const beforeSpeech = asks
    for (const length of [1, 29, 201]) {
      await assert.rejects(avatar('  ' + '🌷'.repeat(length) + '  '), { code: 'SPEECH_LIMIT' })
    }
    assert.equal(asks, beforeSpeech)
    for (const length of [30, 200]) await avatar('  ' + '🌷'.repeat(length) + '  ')
    assert.equal(asks, beforeSpeech + 2)
  }
  assert.equal(asks, beforeChecks + 4)
  console.log('Scoped voices, duration checks and avatar limits in both regions OK')
  const failure = (state, code) => error => {
    assert.equal(error.detail?.failed?.submissionState, state, error.message)
    assert.equal(error.detail.unknown, state === 'unknown')
    if (code) assert.equal(String(error.detail.failed.code), code)
    if (code === '500044') assert.match(error.message, /并发已满/)
    if (code === '400012') assert.match(error.message, /账号及模板权限/)
    return true
  }
  await assert.rejects(call('template', { action: 'generate', templateId: 8,
    inputs: [{ input_key: 'image', img_id: 777 }] }), failure('rejected', '400012'))
  for (requote of [false, true]) {
    const before = asks
    await assert.rejects(call('generate_video', { ...base, prompt: 'fixture-limit' }), failure('rejected', '500044'))
    assert.equal(asks - before, requote ? 3 : 2)
  }
  const beforeTimeout = asks
  await assert.rejects(call('generate_video', { ...base, prompt: 'fixture-timeout' }), failure('unknown'))
  assert.equal(asks - beforeTimeout, 1)
  await assert.rejects(call('generate_video', { ...base, prompt: 'x'.repeat(5001) }), failure('not_submitted', 'FIELD_RANGE'))
  console.log('Validation, rejection, manual re-quote and unknown outcome OK')
  await call('recreate_example', { caseId: 'SC-03' }, '[PixVerse Recreate SC-03]\n\nSunset')
  await call('recreate_example', { caseId: 'SC-16' },
    'Use PixVerse example SC-16 · Song\nInput order and roles: image / audio\nParameters: MV\n\nSunset')
  const staged = await web('card-asset', { method: 'POST', headers: { 'Content-Type': 'image/png' },
    body: Buffer.from('89504e470d0a1a0a', 'hex') })
  const draft = ['使用 PixVerse 示例 PV-02 · Image', '输入素材与顺序：source_image=' + staged.id,
    '生成参数：V6 · 720p · 5 秒 · 无声 · 1 条 · PV1:' + state.cardScope, '', 'Coast'].join('\n')
  await call('recreate_example', { caseId: 'PV-02' }, draft)
  await exerciseCards(state.cardScope)
  assert.deepEqual(invoked, new Set(tools.keys()))
  const saved = await web('state')
  assert(saved.tasks.some(t => t.videoId === video.videoId))
  assert(saved.tasks.some(t => t.idType === 'task' && t.videoId === 51))
  console.log('All tools, example, staged upload and history OK', invoked.size, saved.tasks.length)
} finally {
  for (const stop of cleanup) stop()
  rmSync(storage, { recursive: true, force: true })
}

// 直接运行面板中生成草稿的函数，防止测试手写参数绕过前后端契约。
function panelCards() {
  const source = readFileSync(join(root, 'client.js'), 'utf8')
  const section = (start, end) => {
    const i = source.indexOf(start)
    const j = source.indexOf(end, i)
    assert(i >= 0 && j > i, start)
    return source.slice(i,j)
  }
  return runInNewContext([
    section('const RECREATE_DEFINITIONS =', 'const RECREATE_MATERIAL_LABELS'),
    section('const cardNames =', 'const cardMedia ='),
    section('const cardRoles =', 'function parseCard('),
    '({initialCard, cardText, needsText, CARD_MODE_ORDER})',
  ].join('\n'))
}

// 逐张走草稿、素材上传、报价复核、确认和真实 CLI 校验，只模拟远端响应。
async function exerciseCards(scope) {
  const {initialCard, cardText, needsText, CARD_MODE_ORDER} = panelCards()
  const {RECREATE_CASE_IDS, getRecreateRecipe} = await fromBundle('recreate-recipes.js')
  const cases = (await web('showcase')).cases
  assert.equal(cases.length,13)
  const custom = CARD_MODE_ORDER.filter(code => code !== '15').map(code => 'PV-' + code)
  assert.equal(custom.length, 13)
  assert.equal(new Set(custom).size, 13)
  assert.equal(new Set(RECREATE_CASE_IDS).size, 13)
  const oldFetch = globalThis.fetch
  // 只为遮罩提供同一张 1×1 RGBA 图，不访问真实素材地址。
  globalThis.fetch = async url => {
    assert.equal(new URL(url).hostname, 'media.pixverse.ai')
    return new Response(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==','base64'))
  }
  try {
    for (const id of [...RECREATE_CASE_IDS,...custom]) {
      const code = id.slice(-2)
      const source = code==='00' ? 'SC-01' : 'SC-'+code
      const item = cases.find(c=>c.id===source)
      const recipe = getRecreateRecipe(source)
      const prompt = needsText(code) ? item.recreate.draftText || item.prompt || 'Sunset' : ''
      const isExample = id.startsWith('SC-')
      const card = initialCard(id, prompt, scope, isExample ? recipe.params : {}, isExample)
      if (code==='00') card.template='7'
      if (!isExample) card.refs = card.refs.map((_,i)=>source+'.'+(i+1))
      if (id==='PV-05') card.options.negative='blur'
      if (code==='13' || code==='14') {
        card.prompt = code==='14' ? '春'.repeat(30) : 'Hello'
        const askCount = asks
        const send = () => call('recreate_example',{caseId:id},cardText(card))
        await assert.rejects(send(), {code:'RECIPE_SPEAKER_UNAVAILABLE'})
        card.options.voice = 'Sia'
        if (code==='14') {
          for (const length of [29,201]) {
            card.prompt = '春'.repeat(length)
            await assert.rejects(send(), {code:'SPEECH_LIMIT'})
          }
          card.prompt = '春'.repeat(isExample ? 30 : 200)
        }
        assert.equal(asks,askCount)
      }
      const before = asks
      console.log('Checking',id)
      const result = await call('recreate_example',{caseId:id},cardText(card))
      assert.equal(result.caseId,id)
      assert(result.videoId>0)
      assert.equal(asks-before,id==='SC-15'?2:1)
    }
    console.log('13 examples and 13 custom cards passed')
  } finally {
    globalThis.fetch=oldFetch
  }
}
