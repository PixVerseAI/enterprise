/**
 * PixVerse tools and panel bridge for DeepSeek Harness.
 *
 * Tools and panel share the verified Enterprise CLI. Credentials travel over
 * stdin only. No shell or PATH lookup. Only confirmed capacity rejections can be queued.
 */

import { constants as fsConstants } from 'node:fs'
import { AsyncLocalStorage } from 'node:async_hooks'
import { invoke } from './bridge.mjs'
import { runtimeStatus, runtimePath } from './runtime.mjs'
import { createBudgetBook, budgetAccess, spendingNotice, receiptNotice } from './budget.mjs'
import { createProjects, applyPlan, resolvePlan, projectRatios } from './preferences.mjs'
import { generationOptions, modelOptions } from './adapter.mjs'
import { createHash, randomUUID } from 'node:crypto'
import { access, lstat, mkdir, open, readFile as readFileAsync, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, dirname, isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { confirmPlan, confirmUnquotedPlan, capacityRejected, PreflightError } from './preflight.js'
import { getRecreateRecipe, RECREATE_CASE_IDS, recreateShowcaseMetadata } from './recreate-recipes.js'
import { matchSwapMask } from './swap-mask.js'

export const name = 'pixverse'
export const inject = ['tools', 'systemPrompt', 'userQuestions']

const REGIONS = new Set(['global', 'cn'])
const BASES = {
  global: 'https://app-api.pixverse.ai',
  cn: 'https://app-api.pixverseai.cn',
}
const QUALITIES = ['360p', '540p', '720p', '1080p']
const ASPECT_RATIOS = ['16:9', '9:16', '4:3', '3:4', '1:1', '2:3', '3:2', '21:9']
const EDIT_OPERATIONS = new Map([
  ['extend', '视频延长'], ['expand', '视频扩幅'], ['upscale', '视频超分'],
  ['mimic', '动作模仿'], ['sound_effect', '添加音效'], ['swap', '人物替换'],
])
const KEY_ENV = 'PIXVERSE_OPENAPI_KEY'
const STATUS = {
  1: 'completed',
  5: 'generating',
  7: 'moderation_failed',
  8: 'failed',
  succeeded: 'completed',
  running: 'generating',
  pending: 'generating',
  queued: 'generating',
  failed: 'failed',
  canceled: 'failed',
  cancelled: 'failed',
}
const MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
}

/** Normalize the row configuration; secrets stay outside it. */
function normalizeConfig(raw) {
  const value = raw !== null && typeof raw === 'object' ? raw : {}
  return {
    region: REGIONS.has(value.region) ? value.region : 'global',
    apiKey: typeof value.apiKey === 'string' ? value.apiKey : '',
    envFile: typeof value.envFile === 'string' ? value.envFile : '',
    baseUrl: typeof value.baseUrl === 'string' ? value.baseUrl : '',
    timeoutMs: Number.isFinite(value.timeoutMs) && value.timeoutMs > 0 ? value.timeoutMs : 120000,
    historyFile: typeof value.historyFile === 'string' && value.historyFile !== ''
      ? value.historyFile
      : join(process.env.DSH_HOME?.trim() || join(homedir(), '.dsh'), 'pixverse', 'tasks.json'),
    enablePanel: value.enablePanel !== false,
  }
}

function expandHome(path) {
  if (path === '~') return homedir()
  if (path.startsWith('~/')) return join(homedir(), path.slice(2))
  return path
}

/** Resolve the OpenAPI key from the environment or the configured env file. */
function keyFilePath(config) {
  return join(dirname(expandHome(config.historyFile || '~/.dsh/pixverse/tasks.json')), 'key')
}

/** Report where the active key comes from without revealing it. */
async function keyStatus(config) {
  const storedPath = keyFilePath(config)
  // An override can win even while a local file remains available to clear.
  const hasStoredFile = await stat(storedPath).then(file => file.isFile(), () => false)
  const summary = (source, value) => ({
    configured: source !== 'none', source, hint: value ? maskKey(value) : '', hasStoredFile,
  })
  const configured = typeof config.apiKey === 'string' && config.apiKey.trim() !== ''
  if (configured) return summary('config', config.apiKey)
  const fromEnv = process.env[KEY_ENV]
  if (fromEnv && fromEnv.trim() !== '') return summary('env', fromEnv)
  if (hasStoredFile) {
    try {
      const stored = (await readFileAsync(storedPath, 'utf8')).trim()
      if (stored !== '') return summary('file', stored)
    } catch {
      // The local file cannot supply an effective key.
    }
  }
  const file = typeof config.envFile === 'string' ? config.envFile.trim() : ''
  if (file !== '') {
    try {
      const text = await readFileAsync(expandHome(file), 'utf8')
      const line = text.split('\n').map(value => value.trim()).find(value => value.startsWith(`${KEY_ENV}=`) || value.startsWith(`export ${KEY_ENV}=`))
      if (line !== undefined) {
        const value = line.slice(line.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')
        if (value !== '') return summary('envFile', value)
      }
    } catch {
      // unreadable env file
    }
  }
  return summary('none')
}

function maskKey() {
  return '****'
}

async function resolveKey(config) {
  const fromConfig = typeof config.apiKey === 'string' ? config.apiKey.trim() : ''
  if (fromConfig !== '') return fromConfig
  const fromEnv = process.env[KEY_ENV]
  if (fromEnv && fromEnv.trim() !== '') return fromEnv.trim()
  try {
    const stored = (await readFileAsync(keyFilePath(config), 'utf8')).trim()
    if (stored !== '') return stored
  } catch {
    // fall through to the env file
  }
  const file = typeof config.envFile === 'string' ? config.envFile.trim() : ''
  if (file === '') {
    throw new Error(`PixVerse API key missing: set ${KEY_ENV} or configure envFile with a KEY=VALUE file`)
  }
  const absolute = expandHome(file)
  let text
  try {
    text = await readFileAsync(absolute, 'utf8')
  } catch {
    throw new Error(`PixVerse envFile is not readable: ${absolute}`)
  }
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    if (line === '' || line.startsWith('#')) continue
    const body = line.startsWith('export ') ? line.slice(7).trim() : line
    const eq = body.indexOf('=')
    if (eq <= 0) continue
    if (body.slice(0, eq).trim() !== KEY_ENV) continue
    const value = body.slice(eq + 1).trim().replace(/^"(.*)"$/, '$1').replace(/^'(.*)'$/, '$1')
    if (value !== '') return value
  }
  throw new Error(`${KEY_ENV} not found in ${absolute}`)
}

/** Error carrying the platform error code and trace id. */
class PlatformError extends Error {
  // 保留 CLI 判定的提交阶段，避免把确定失败当成网络未知。
  constructor(message, { code, traceId, status, submissionState, stage } = {}) {
    super([message, code !== undefined ? `code ${code}` : '', traceId ? `trace ${traceId}` : ''].filter(Boolean).join(' · '))
    this.name = 'PlatformError'
    this.code = code
    this.traceId = traceId
    this.status = status
    this.submissionState = submissionState
    this.stage = stage
  }
}

function regionFilePath(config) {
  return join(dirname(expandHome(config.historyFile || '~/.dsh/pixverse/tasks.json')), 'region')
}

async function storedRegion(config) {
  try {
    const value = (await readFileAsync(regionFilePath(config), 'utf8')).trim()
    return REGIONS.has(value) ? value : null
  } catch {
    return null
  }
}

async function writeRegion(config, region) {
  await mkdir(dirname(regionFilePath(config)), { recursive: true })
  await writeFile(regionFilePath(config), region, { mode: 0o600 })
}

/** Effective region: a detected/overridden region wins over the configured default. */
async function currentRegion(config) {
  const stored = await storedRegion(config)
  if (stored !== null) return stored
  return REGIONS.has(config.region) ? config.region : 'global'
}

/** Try one key against one region's balance endpoint. */
async function probeKey(apiKey, region) {
  try {
    const { payload } = await callCli({ timeoutMs: 10000 }, 'account_balance', {}, undefined,
      { region, apiKey, baseUrl: BASES[region] })
    return { region, ok: true, credits: Number(payload.Resp.credit_package ?? 0) }
  } catch (error) {
    return { region, ok: false, code: error?.code ?? 'network', message: String(error?.message ?? error) }
  }
}

async function platformConnection(config) {
  const apiKey = await resolveKey(config)
  const region = await currentRegion(config)
  return { apiKey, region, baseUrl: config.baseUrl || BASES[region] }
}

// This scope is entered only by the submit callback after native approval.
const approval = new AsyncLocalStorage()
const chargeReports = new AsyncLocalStorage()

// 以运行包回执为准，不根据 HTTP 状态或错误文本猜测是否提交。
async function callCli(config, operation, params, signal, connection, attachment) {
  const target = connection ?? await platformConnection(config)
  if (connection !== undefined) ensureRecipeLive(signal)
  const { apiKey, region, baseUrl } = target
  if (!REGIONS.has(region) || baseUrl.replace(/\/+$/, '') !== BASES[region]) {
    throw new PlatformError('The Enterprise CLI only supports the selected PixVerse region')
  }
  const approved = approval.getStore()
  if (approved) ensureRecipeConnection(approved, target)
  const timeoutMs = operation.endsWith('_upload') ? 300000 : config.timeoutMs
  const result = await invoke({
    operation, params, region, apiKey, timeoutMs, confirmed: Boolean(approved),
    attachment: attachment?.ext,
  }, signal, attachment?.file, approved?.check)
  if (approved?.report && result.ok && !Object.hasOwn(approved,'actual')) {
    const receipt=result.response?.Resp
    approved.actual=receipt?.credits
    if(Number.isSafeInteger(receipt?.video_id)&&receipt.video_id>0)approved.receipt='video:'+receipt.video_id
    else if(Number.isSafeInteger(receipt?.task_id)&&receipt.task_id>0)approved.receipt='task:'+receipt.task_id
  }
  if (!result.ok) {
    const detail = result.error
    const code = detail.response?.ErrCode ?? detail.code
    // The structured message can be generic even when ErrMsg identifies duration.
    const durationError = operation === 'video_quote' && params.mode === 'template' &&
      String(code) === '400017' && (detail.response?.Error?.Param?.Fields?.includes?.('duration') ||
        /\bduration\b/i.test(detail.response?.ErrMsg ?? ''))
    let message = detail.message ?? 'PixVerse CLI rejected the request'
    if (durationError) {
      message = '模板不支持当前时长，请调整后重新报价'
    } else if (String(code) === '500044') {
      message = '当前并发已满，请在任务记录中查看进行中的任务，待任务结束后再单独发起并确认。'
    } else if (String(code) === '400012' && operation === 'template_generate') {
      message = '模板请求返回账号错误。请核对当前区域、账号及模板权限，保留追踪号供排查。'
    }
    const warning = !approved && detail.submission_state === 'unknown' ? ' · 受理结果未知，请核对，勿重复操作' : ''
    const failure = new PlatformError(message + warning, {
      code, traceId: detail.trace_id, status: detail.http_status,
      submissionState: detail.submission_state, stage: detail.stage,
    })
    if (durationError) failure.field = 'duration'
    if (operation === 'video_quote' && ['network','timeout'].includes(detail.type)) failure.quoteUnavailable = true
    throw failure
  }
  return { payload: result.response, traceId: result.trace_id, status: result.http_status }
}

const resp = payload => payload?.Resp ?? {}

function mimeOf(path) {
  const dot = path.lastIndexOf('.')
  return dot >= 0 ? (MIME[path.slice(dot).toLowerCase()] ?? 'application/octet-stream') : 'application/octet-stream'
}

function compact(values) {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined && value !== null))
}

// 生成请求的公共载荷：generateAudio 省略时不带 generate_audio_switch（平台默认关闭），true/false 必须原样传。
/** Build the shared generation payload with the CLI's defaults. */
function generationPayload(args, { duration = 5 } = {}) {
  return compact({
    prompt: args.prompt === undefined ? undefined : String(args.prompt),
    ...modelOptions(args),
    duration: args.duration ?? duration,
    quality: args.quality ?? '720p',
    generate_audio_switch: args.generateAudio,
    seed: args.seed,
  })
}

/** 生成参数规范化：报价与实际提交共用同一份 endpoint + payload。 */
function buildGenerationRequest(args) {
  const prompt = (args.prompt ?? '').trim()
  if (args.mode !== 'fusion' && (args.references?.length || args.videoReferences?.length || args.audioReferences?.length)) {
    throw new Error('Use fusion for references. Choose V7 for video and audio.')
  }
  if (args.mode === 'text') {
    if (prompt === '') throw new Error('prompt is required for text mode')
    return { prompt, endpoint: 'video/text/generate', payload: { ...generationPayload({ ...args, prompt }), aspect_ratio: args.aspectRatio ?? '16:9' } }
  }
  if (args.mode === 'image') {
    if (args.imageId === undefined) throw new Error('imageId is required for image mode')
    return { prompt, endpoint: 'video/img/generate', payload: { ...compact(generationPayload({ ...args, prompt: prompt === '' ? undefined : prompt })), img_id: positiveInteger(args.imageId, 'imageId') } }
  }
  if (args.mode === 'first_last') {
    if (args.firstFrameImageId === undefined || args.lastFrameImageId === undefined) {
      throw new Error('firstFrameImageId and lastFrameImageId are required for first_last mode')
    }
    if (prompt === '') throw new Error('prompt is required for first_last mode')
    return {
      prompt,
      endpoint: 'video/transition/generate',
      payload: {
        ...generationPayload({ ...args, prompt }),
        first_frame_img: positiveInteger(args.firstFrameImageId, 'firstFrameImageId'),
        last_frame_img: positiveInteger(args.lastFrameImageId, 'lastFrameImageId'),
      },
    }
  }
  if (prompt === '') throw new Error('prompt is required for fusion mode')
  const refs = fusionReferences(args)
  if (!Object.keys(refs).length) throw new Error('fusion needs at least one reference')
  return {
    prompt,
    endpoint: 'video/fusion/generate',
    payload: { ...generationPayload(args), aspect_ratio: args.aspectRatio ?? '16:9', ...refs },
  }
}

// Preserve the original image tool argument while keeping media IDs in separate namespaces.
const referenceFields = [
  ['references','image_references','img_id',30,'image'],
  ['videoReferences','video_references','video_media_id',5,'video'],
  ['audioReferences','audio_references','audio_media_id',5,'audio'],
]
const referenceSchema = Object.fromEntries(referenceFields.slice(1).map(([key,,,maxItems,type])=>[key,{
  type:'array', maxItems, items:{type:'string'},
  description:'V7 fusion only. Uploaded '+type+' references as "<mediaId>:<refName>". Names must be unique across media.',
}]))
function fusionReferences(args) {
  const v7 = String(args.model).toLowerCase() === 'v7'
  const names = new Set()
  const result = {}
  for (const [key,field,id,limit,type] of referenceFields) {
    const list = args[key] ?? []
    if (!Array.isArray(list) || list.length > (v7 ? limit : type==='image' ? 7 : 0)) {
      throw new Error('Unsupported '+type+' references for this model. Use V7 for mixed media.')
    }
    if (!list.length) continue
    result[field] = list.map(value=>{
      const match = /^(\d+):(.+)$/u.exec(String(value))
      const name = match?.[2].trim()
      if (!name || (v7 && (Array.from(name).length>30 || names.has(name)))) {
        throw new Error('Use <id>:<name> with a unique reference name (V7 at most 30 characters).')
      }
      names.add(name)
      return { [id]:positiveInteger(Number(match[1]),type+' reference'),ref_name:name }
    })
  }
  return result
}

function referenceLabels(payload) {
  return referenceFields.flatMap(([,field,id,,type])=>
    (payload[field] ?? []).map(ref=>type+' '+ref[id]+':'+ref.ref_name))
}

function submittedGenerationParams(payload) {
  return compact({
    model: payload.model,
    quality: payload.quality,
    duration: payload.duration,
    aspectRatio: payload.aspect_ratio,
    generateAudio: payload.generate_audio_switch,
    seed: payload.seed,
    negativePrompt: payload.negative_prompt,
  })
}

function submittedRefs(payload) {
  if (payload.img_id !== undefined) return [{ type: 'image', id: payload.img_id }]
  if (payload.first_frame_img !== undefined) {
    return [
      { type: 'image', id: payload.first_frame_img, label: 'First frame' },
      { type: 'image', id: payload.last_frame_img, label: 'Last frame' },
    ]
  }
  return referenceFields.flatMap(([,field,id,,type]) =>
    (payload[field] ?? []).map(ref=>({type,id:ref[id],label:ref.ref_name})))
}

function officialOriginalUrl(value) {
  if (typeof value !== 'string') return undefined
  try {
    const url = new URL(value)
    if (url.origin === 'https://media.pixverse.ai' && !url.username && !url.password) return url.href
  } catch {
    // The submitted image ID is still useful when the upload has no usable URL.
  }
  return undefined
}

function uploadReceiptPath(config, connection, id) {
  // The digest never leaves this private path. IDs cannot resolve against a
  // different active credential, region or Platform endpoint.
  const scope = createHash('sha256').update(JSON.stringify([
    'pixverse-image-receipt-v1', connection.region, connection.baseUrl.replace(/\/+$/, ''), connection.apiKey,
  ])).digest('hex')
  return join(expandHome(config.historyFile) + '.upload-receipts', scope, id + '.json')
}

async function persistImageReceipt(config, connection, { id, url }, localPath) {
  if (!Number.isSafeInteger(id) || id < 1) return
  const file = uploadReceiptPath(config, connection, id)
  const mediaType = mimeOf(localPath)
  const receipt = compact({
    id,
    url: officialOriginalUrl(url),
    name: basename(localPath),
    mediaType: mediaType.startsWith('image/') ? mediaType : undefined,
  })
  const temporary = file + '.' + randomUUID() + '.tmp'
  try {
    await mkdir(dirname(file), { recursive: true, mode: 0o700 })
    await writeFile(temporary, JSON.stringify(receipt), { mode: 0o600, flag: 'wx' })
    await rename(temporary, file)
  } finally {
    await unlink(temporary).catch(() => {})
  }
}

async function submittedOriginalInputs(config, connection, payload) {
  return Promise.all(submittedRefs(payload).map(async reference => {
    if (reference.type !== 'image' || !Number.isSafeInteger(reference.id)) return reference
    try {
      const receipt = JSON.parse(await readFileAsync(uploadReceiptPath(config, connection, reference.id), 'utf8'))
      if (receipt?.id !== reference.id) return reference
      return { ...reference, ...compact({
        url: officialOriginalUrl(receipt.url),
        name: typeof receipt.name === 'string' && receipt.name ? basename(receipt.name) : undefined,
        mediaType: typeof receipt.mediaType === 'string' && receipt.mediaType.startsWith('image/') ? receipt.mediaType : undefined,
      }) }
    } catch {
      return reference
    }
  }))
}

async function apiBalance(config, signal, connection) {
  const { payload, traceId } = await callCli(config, 'account_balance', {}, signal, connection)
  const body = resp(payload)
  return { accountId: Number(body.account_id ?? 0), credits: Number(body.credit_package ?? 0), traceId }
}

async function apiUpload(config, kind, filePath, signal) {
  const connection = await platformConnection(config)
  const value = await uploadMaterial(config, kind, { file: filePath }, signal, connection)
  if (kind === 'image') await persistImageReceipt(config, connection, value, filePath).catch(() => {})
  return value
}

async function uploadMaterial(config, kind, params, signal, connection, expectedMediaType, attachment) {
  const operation = kind === 'image' ? 'image_upload' : 'media_upload'
  const { payload, traceId } = await callCli(config, operation, params, signal, connection, attachment)
  const body = resp(payload)
  if (expectedMediaType !== undefined && (payload?.ErrCode !== 0 || body.media_type !== expectedMediaType)) {
    throw new PlatformError('upload response carried an unexpected media type')
  }
  const id = kind === 'image' ? body.img_id : body.media_id
  if (id === undefined) throw new PlatformError('upload response carried no id')
  return { id: Number(id), url: String(body.img_url ?? body.media_url ?? body.url ?? ''), traceId }
}

// Do not coerce null, booleans, fractional or unsafe identifiers to a task.
// A malformed success response may still represent a billable submission.
function acceptedId(value, field, traceId) {
  const id = typeof value === 'string' && /^[1-9]\d*$/.test(value) ? Number(value) : value
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new PlatformError('平台未返回有效的 ' + field + '，受理结果未知，请先核对，勿重复提交', { traceId })
  }
  return id
}

async function apiSubmit(config, endpoint, payload, signal, connection) {
  const { operation, params } = generationOptions(endpoint, payload)
  const { payload: response, traceId } = await callCli(config, operation, params, signal, connection)
  const body = resp(response)
  return { videoId: acceptedId(body.video_id, 'video_id', traceId), credits: Number(body.credits ?? 0), traceId }
}

const QUOTE_MODE = { text: 't2v', image: 'i2v', first_last: 'f2v', fusion: 'fusion' }

// 免费报价：与正式提交使用同一组规范化参数，费用以服务端返回为准。
async function apiQuote(config, quote, signal, connection) {
  const body = quote.input ? { mode: quote.mode, input: quote.input } : compact({
    mode: quote.mode,
    model: quote.model,
    quality: quote.quality,
    duration: quote.duration,
    generate_audio_switch: quote.generateAudio,
    template_id: quote.templateId,
    video_ref: quote.videoReferences,
  })
  const { payload, traceId } = await callCli(config, 'video_quote', body, signal, connection).catch(async error => {
    if (error.field === 'duration' && quote.templateId) {
      // effect_length describes the output. It is not an exhaustive list of accepted inputs.
      const lengths = quote.effectLength ?? await templateLengths(config, quote.templateId, signal, connection).catch(() => [])
      if (lengths.length) error.message = '模板 ' + quote.templateId + ' 标注时长 ' + lengths.join('/') + ' 秒。' + error.message
    }
    throw error
  })
  const value = resp(payload)
  return { credits: value.credits, can_generate: value.can_generate, traceId }
}

const QUOTE_MODES = new Set(['t2v', 'i2v', 'f2v', 'fusion', 'template'])

/** 规范化报价参数：模板只传 template_id，普通场景与提交保持同一组默认值。 */
function quoteTaskFromArgs(task) {
  if (!QUOTE_MODES.has(task.mode)) throw new Error(`unsupported quote mode: ${task.mode}`)
  if (task.mode !== 'fusion' && (task.videoReferences?.length || task.audioReferences?.length)) throw new Error('Use V7 fusion for media references')
  if (task.mode === 'template') {
    if (task.templateId === undefined) throw new Error('templateId is required for a template quote')
    const quote = { mode: 'template', templateId: positiveInteger(task.templateId, 'templateId') }
    if (task.quality !== undefined) quote.quality = task.quality
    if (task.duration !== undefined) quote.duration = task.duration
    return quote
  }
  return {
    mode: task.mode,
    videoReferences: task.mode==='fusion' ? fusionReferences(task).video_references : undefined,
    model: modelOptions(task).model,
    quality: task.quality ?? '720p',
    duration: task.duration ?? 5,
    generateAudio: task.generateAudio,
  }
}

async function confirmationTarget(config, connection) {
  const current = await platformConnection(config)
  if (connection !== undefined) ensureRecipeConnection(connection, current)
  return {
    region: current.region,
    baseUrl: current.baseUrl,
    keyHash: createHash('sha256').update(current.apiKey).digest('hex').slice(0, 16),
  }
}

/** 单任务确认：报价 → 真实用户确认 → 复核 → 提交。 */
async function runConfirmed(ctx, config, exec, plan, connection) {
  connection ??= await platformConnection(config)
  const tasks = [{ ...plan, id: 'task-1' }]
  const submit = () => runConfirmedBatch(ctx, config, exec, tasks, connection)
  try {
    return (await submit()).submitted[0].result
  } catch (error) {
    const failed = error?.detail?.failed
    if (failed?.submissionState !== 'rejected' || String(failed.code) !== '500044' ||
        exec.signal?.aborted || error.detail.submitted.length) throw error
    // 仅允许单项明确拒绝后手动重报一次。重新报价不能代替下一次付费确认。
    const spendingMode=spending(ctx,config,exec,connection)?.status().mode
    if(spendingMode && spendingMode!=='once')throw error
    const question = {
      id: 'pixverse-requote', header: '并发已满',
      question: '其他任务结束后，是否重新报价？',
      detail: plan.scene + ' · 服务端拒绝了本次提交（500044）。可以先查看任务记录。重新报价不会直接提交。',
      options: [{ label: '暂不重试' }, { label: '重新报价' }],
    }
    let answer
    try {
      answer = await ctx.userQuestions.ask({ questions: [question], agent: exec.agent, signal: exec.signal })
    } catch { throw error }
    const choice = answer?.answers?.[0]
    if (answer?.answers?.length !== 1 || choice?.id !== question.id || choice.custom !== undefined ||
        !Array.isArray(choice.selected) || choice.selected.length !== 1 || choice.selected[0] !== '重新报价') throw error
    ensureRecipeLive(exec.signal)
    connection.guard?.()
    ensureRecipeConnection(connection, await platformConnection(config))
    try {
      return (await submit()).submitted[0].result
    } catch (retryError) {
      if (['QUOTE_FAILED', 'QUOTE_INVALID'].includes(retryError.code)) {
        throw new PreflightError('REQUOTE_FAILED', '重新报价失败，未再次提交。请稍后重试。')
      }
      throw retryError
    }
  }
}

/** 批量确认：一次展示逐项与合计费用，只提交用户批准的固定批次。 */
function sessionId(exec) {
  const sid = exec?.agent?.session?.id
  return typeof sid === 'string' && sid.length && sid.length <= 512 ? sid : null
}

// Report a default only. The DSH agent creates the directory through its
// normal sandbox, retaining the user's permission and overwrite protections.
async function workspaceOutput(exec){
  const cwd=exec?.agent?.session?.header?.cwd
  const relative='./pixverse-output'
  if(!cwd||!isAbsolute(cwd))return relative
  const dir=join(cwd,'pixverse-output')
  try{
    const entry=await lstat(dir).catch(error=>{
      if(error.code!=='ENOENT')throw error
      return null
    })
    if(entry&&!entry.isDirectory())return null
    await access(entry?dir:cwd,fsConstants.W_OK)
    return dir
  }catch{return null}
}

const cancelledBudgetTurns=new WeakMap()
function spending(ctx,config,exec,connection) {
  const sid=sessionId(exec)
  if (!sid) return null
  const turn=activeUserTurn(exec)
  const access=budgetAccess(config.budgets,historyScope(connection),sid,
    request=>ctx.userQuestions.ask({...request,agent:exec.agent,signal:exec.signal}),
    async()=>{
      ensureRecipeLive(exec.signal)
      ensureRecipeConnection(connection,await platformConnection(config))
    },connection.region)
  // A cancelled authorization cannot fall through to a second fee prompt
  // when the agent makes another tool call in the same turn.
  const guarded=run=>async(...args)=>{
    if(turn && cancelledBudgetTurns.get(turn.session)===turn.turnSeq)
      throw new PreflightError('DECLINED','本轮已取消授权，请等待用户重新发起。')
    try{return await run(...args)}catch(error){
      if(turn && ['DECLINED','INVALID_ANSWER','ASK_FAILED'].includes(error.code))
        cancelledBudgetTurns.set(turn.session,turn.turnSeq)
      throw error
    }
  }
  return {...access,request:guarded(access.request),authorize:guarded(access.authorize)}
}

async function executePaid(connection, run, reservation) {
  const approved = {...connection,report:true,check:reservation?.check}
  let result
  try {
    result = await approval.run(approved,run)
  } catch (error) {
    if (!reservation) throw error
    if (error?.detail?.accepted) reservation.settle(approved.actual,false,approved.receipt)
    else if(Object.hasOwn(approved,'actual'))reservation.settle(approved.actual,true)
    // A rejected item keeps its reservation while the preflight loop waits.
    // If it never resumes, the plan's finally block releases the unused hold.
    else if(capacityRejected(error))throw error
    else if (['not_submitted','rejected'].includes(error.submissionState)) reservation.settle(0)
    else reservation.settle(null,true)
    throw error
  }
  const snapshot=reservation?.settle(approved.actual,false,approved.receipt)
  chargeReports.getStore()?.push({...snapshot,cost:approved.actual})
  return result
}

async function runConfirmedBatch(ctx, config, exec, tasks, connection) {
  if (ctx.userQuestions === undefined) {
    throw new PreflightError('NO_ANSWERER', '当前会话没有用户确认通道，未提交')
  }
  connection ??= await platformConnection(config)
  return confirmPlan({
    tasks,
    target: () => confirmationTarget(config, connection),
    quote: async task => {
      connection?.guard?.()
      const result=await apiQuote(config, task.quote, exec.signal, connection)
      connection?.guard?.()
      if(connection?.guard) ensureRecipeConnection(connection,await platformConnection(config))
      return result
    },
    ask: request => ctx.userQuestions.ask({ ...request, agent: exec.agent, signal: exec.signal }),
    beforeSubmit: () => connection?.guard?.(),
    budget: spending(ctx,config,exec,connection),
    submit: (task,reservation) => executePaid(connection, () => task.run(), reservation),
    signal: exec.signal,
  })
}

async function runScenarioConfirmed(ctx, config, exec, scene, connection, mode, input, run) {
  const plan = {
    scene,
    quote: { mode, input, model: input.model, quality: input.quality, duration: input.duration,
      aspectRatio: input.aspect_ratio, generateAudio: input.generate_audio_switch },
    params: input,
    run,
  }
  try {
    return await runConfirmed(ctx, config, exec, plan, connection)
  } catch (error) {
    if (connection?.guard || !(error instanceof PreflightError) || !['QUOTE_FAILED', 'QUOTE_INVALID'].includes(error.code)) throw error
    // Budget mode fails closed unless the user explicitly opted in to a single unquoted write.
    const access = spending(ctx,config,exec,connection)
    if (access && access.status().mode !== 'once') throw error
    return confirmUnquotedPlan({
      scene,
      target: () => confirmationTarget(config, connection),
      ask: request => ctx.userQuestions.ask({ ...request, agent: exec.agent, signal: exec.signal }),
      submit: () => approval.run(connection, run),
      signal: exec.signal,
    })
  }
}

// A card is carried by the actual user message. No tool arguments supply
// editable parameters, URLs or local paths.
const V7_MODES = ['text', 'image', 'fusion']
const customCards = ['01','02','03','04','05','06','08','09','12','13','14','16','00'].map(n => 'PV-' + n)
const staged = new Map()
const cardScope = connection => createHash('sha256').update('card-v1:' + historyScope(connection)).digest('hex').slice(0,20)
function cardCheck(ok, message = '创作卡参数或素材无效，请重新填入') {
  if (!ok) throw new PreflightError('CARD_INVALID', message + '，未提交')
}
function clearExpired() {
  for (const [key,file] of staged) if (file.expires < Date.now()) staged.delete(key)
}
async function stageFile(req,config,reply) {
  clearExpired()
  const mime = req.headers.get('content-type')
  const ext = { 'image/png':'png','image/jpeg':'jpg','image/webp':'webp','video/mp4':'mp4','video/quicktime':'mov','audio/mpeg':'mp3','audio/wav':'wav','audio/mp4':'m4a' }[mime]
  const limit = mime?.startsWith('image/') ? 20 : 80
  if (!ext || !req.body) return reply(413,{})
  const chunks = []
  let size = 0
  for await (const part of req.body) {
    size += part.byteLength
    if (size > limit * 1048576) return reply(413,{})
    chunks.push(part)
  }
  if (!size) return reply(413,{})
  const bytes = Buffer.concat(chunks, size)
  const head=bytes.toString('latin1',0,12)
  const valid={png:bytes.toString('hex',0,8)==='89504e470d0a1a0a',jpg:bytes[0]===255&&bytes[1]===216,webp:head.endsWith('WEBP'),
    wav:head.endsWith('WAVE'),mp3:head.startsWith('ID3')||bytes[0]===255}[ext] ?? head.slice(4,8)==='ftyp'
  if (!valid) return reply(415,{})
  const id=randomUUID()
  const scope = cardScope(await platformConnection(config))
  if ([...staged.values()].reduce((sum,f)=>sum+f.file.size,size)>240*1048576) return reply(413,{})
  staged.set(id,{file:new Blob([bytes],{type:mime}),ext,scope,expires:Date.now()+3600000})
  setTimeout(()=>staged.delete(id),3600000).unref()
  return reply(200,{id,scope})
}
function userCard(exec) {
  const turn=activeUserTurn(exec)
  const text=turn?.humanMessage?.content?.filter?.(b=>b.type==='text').map(b=>b.text).join('\n') ?? ''
  return {turn,text}
}
function resolveCard(base, lines, scope, custom) {
  const tokens=lines[2].replace(RECREATE_SETTINGS_LINE_SHORT,'').split(' · ')
  const binding=tokens.pop()
  cardCheck(binding==='PV1:'+scope,'连接已变化或创作卡不完整，请重新填入')
  const params={...base.params}
  const payload={...base.payload}
  const take=(re)=>{const value=tokens.shift();cardCheck(typeof value==='string'&&re.test(value));return value}
  if (params.model) {
    // V7 is offered only for text, image and multi-reference (fusion) cards.
    const model=take(/^V[67]$/)
    cardCheck(model==='V6'||V7_MODES.includes(base.mode),'V7 只支持文生、图生和多参考视频')
    params.model=model.toLowerCase()
  }
  if (params.quality) params.quality=take(/^(360|540|720|1080)p$/)
  if (params.duration) params.duration=parseInt(take(/^(?:[1-9]|[1-5]\d|60) 秒$/))
  // V7 runs 3 to 60 seconds at 720p/1080p; V6 and the other timed modes stay at 1 to 15
  if (params.model==='v7') cardCheck(['720p','1080p'].includes(params.quality)&&params.duration>=3&&params.duration<=60,'V7 只支持 720p/1080p、3–60 秒')
  else if (params.duration) cardCheck(params.duration<=15,'时长最长 15 秒（V7 可到 60 秒）')
  if (params.aspectRatio) {
    params.aspectRatio=take(/^\d+:\d+$/)
    cardCheck(ASPECT_RATIOS.includes(params.aspectRatio))
  }
  if (base.caseId==='PV-00') delete params.generateAudio
  if (typeof params.generateAudio==='boolean') params.generateAudio=take(/^(有声|无声)$/)==='有声'
  if (base.mode==='sound') payload.original_sound_switch=take(/^(保留原声|移除原声)$/)==='保留原声'
  if (base.mode==='musicMv') payload.caption_switch=take(/^(字幕开|字幕关)$/)==='字幕开'
  if (base.speaker) cardCheck(tokens.shift()===base.speaker)
  if (base.mode==='upscale') take(/^超分$/)
  if (base.mode==='swap') cardCheck(params.quality==='720p')
  const count=Object.hasOwn(QUOTE_MODE,base.mode)?parseInt(take(/^[1-4] 条$/)):1
  const templateId=base.caseId==='PV-00'?Number(take(/^模板 [1-9]\d*$/).slice(3)):undefined
  if (templateId!==undefined) cardCheck(Number.isSafeInteger(templateId)&&count===1)
  if(tokens[0]?.startsWith('排除=')) {
    cardCheck(Object.hasOwn(QUOTE_MODE,base.mode))
    params.negativePrompt=decodeURIComponent(tokens.shift().slice(3))
    cardCheck(params.negativePrompt.length<=500)
    if(params.model==='v7')delete params.negativePrompt
  }
  const extra=tokens[0]?.startsWith('选项=')?JSON.parse(decodeURIComponent(tokens.shift().slice(3))):{}
  const allowed=base.caseId==='PV-00'?['pictures']:({
    musicMv:['style','lyrics','lip','outfit','music'], lipsync:['voice','speed','sub','audioFile'],
    avatar:['voice','speed','sub','audioFile','scene'], fusion:['names','types'],extend:['negative']
  })[base.mode]??[]
  if(count>1)allowed.push('variants')
  cardCheck(extra && extra.constructor===Object && Object.keys(extra).every(k=>allowed.includes(k)))
  for (const [k,v] of Object.entries(extra)) {
    if(k==='variants'){
      cardCheck(Array.isArray(v)&&v.length===count)
      for(const row of v)cardCheck(row&&Object.keys(row).every(field=>['quality','duration','generateAudio'].includes(field))&&
        QUALITIES.includes(row.quality)&&Number.isInteger(row.duration)&&row.duration>=1&&row.duration<=(params.model==='v7'?60:15)&&typeof row.generateAudio==='boolean'&&
        (params.model!=='v7'||['720p','1080p'].includes(row.quality)&&row.duration>=3))
    }
    else if(['sub','audioFile','lip','outfit'].includes(k))cardCheck(typeof v==='boolean')
    else if(k==='speed')cardCheck([0.8,1,1.2].includes(v))
    else if(k==='pictures')cardCheck(Number.isInteger(v)&&v>=0&&v<=7)
    else if(k==='types')cardCheck(Array.isArray(v)&&v.every(t=>['image','audio','video'].includes(t)))
    else if(k==='names')cardCheck(Array.isArray(v)&&v.length>=1&&v.length<=(params.model==='v7'?40:7)&&new Set(v).size===v.length&&v.every(n=>typeof n==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,23}$/.test(n)))
    else cardCheck(typeof v==='string'&&v.length<=2000)
  }
  cardCheck(!tokens.length)
  if(base.mode==='musicMv')cardCheck(['720p','1080p'].includes(params.quality)&&['9:16','16:9'].includes(params.aspectRatio))
  if(base.mode==='expand')cardCheck(['9:16','16:9','1:1'].includes(params.aspectRatio))
  if(extra.audioFile)cardCheck(!extra.voice&&!extra.speed)
  if(extra.voice!==undefined)cardCheck(extra.voice.trim() && extra.voice.length<=100)
  if(extra.pictures)delete params.aspectRatio
  if(custom && base.mode==='extend') delete payload.negative_prompt
  if(custom && base.mode==='musicMv') {
    delete payload.lyric_text
    delete payload.mv_style
    delete payload.music_style
  }
  const mapping={style:'mv_style',lyrics:'lyric_text',music:'music_style',lip:'lip_sync_switch',outfit:'preserve_outfit',
    speed:'lip_sync_tts_speed',sub:'subtitle',scene:'prompt',negative:'negative_prompt'}
  for(const [key,field] of Object.entries(mapping))if(Object.hasOwn(extra,key))payload[field]=extra[key]
  if (payload.quality) payload.quality=params.quality
  if (payload.aspect_ratio) payload.aspect_ratio=params.aspectRatio
  if (payload.duration) payload.duration=params.duration
  if ('generate_audio_switch' in payload) payload.generate_audio_switch=params.generateAudio
  const source=lines[1].replace(/^(输入素材与顺序：|Input order and roles: )/,'')
  const refs=source==='无'?[]:source.split(' / ')
  let slots=base.materials.filter(m=>m.role!=='historical_mask')
  if(extra.audioFile)slots.push({role:'voice_audio',mediaType:'audio',idField:'audio_media_id'})
  if (extra.types) {
    cardCheck(extra.names && extra.types.length===extra.names.length && params.model==='v7')
    for (const [,,,limit,type] of referenceFields) cardCheck(extra.types.filter(t=>t===type).length<=limit)
  }
  if (extra.names) {
    cardCheck(extra.types || extra.names.length <= (params.model==='v7'?30:7))
    slots=extra.names.map((role,i)=>({role,label:role,mediaType:extra.types?.[i]??'image'}))
  }
  if(extra.pictures)slots=Array.from({length:extra.pictures},(_,i)=>({role:'picture'+(i+1),mediaType:'image'}))
  cardCheck(refs.length===slots.length)
  clearExpired()
  const materials=slots.map((slot,i)=>{
    const [role,ref,...extra]=refs[i].split('=')
    cardCheck(!extra.length&&role===slot.role&&ref&&ref!=='-','请按顺序补齐输入素材')
    const type=slot.mediaType??'image'
    if (base.mode==='swap'&&i===0) cardCheck(ref==='SC-15.1','原视频与选人遮罩不匹配')
    const local=staged.get(ref)
    if (local) {
      cardCheck(local.scope===scope && local.file.type.startsWith(type+'/'))
      return {...slot,local,url:undefined,duration:undefined}
    }
    const match=/^(SC-\d\d)\.([1-9])$/.exec(ref)
    const asset=match&&getRecreateRecipe(match[1])?.materials[Number(match[2])-1]
    cardCheck(asset && asset.role!=='historical_mask' && (asset.mediaType??'image')===type && officialOriginalUrl(asset.url)===asset.url,'素材失效，请重新选择')
    return {...slot,url:asset.url,duration:asset.duration}
  })
  return {...base,params,payload,materials,count,templateId,custom,extra,
    speaker:extra.audioFile?undefined:extra.voice??base.speaker,
    speakerScene:extra.audioFile?undefined:base.speakerScene,
    promptField:extra.audioFile?null:base.promptField}
}
const RECREATE_SETTINGS_LINE_SHORT=/^(生成参数：|Parameters: )/

const RECREATE_LEGACY_MARKER = /^\[PixVerse Recreate ([^\]\n]+)\]$/
const RECREATE_READABLE_MARKER = /^(?:使用 PixVerse 示例|Use PixVerse example) ((?:SC|PV)-\d{2}) · \S.*$/u
const RECREATE_INPUT_LINE = /^(?:输入素材与顺序：|Input order and roles: )\S/u
const RECREATE_SETTINGS_LINE = /^(?:生成参数：|Parameters: )\S/u
const RECREATE_ROLE_LABELS = {
  first_frame: '首帧', last_frame: '尾帧', person: '人物', item: '服装', place: '场景',
  source_image: '原图', source_video: '原视频', target_image: '目标图', motion_video: '动作视频',
  presenter_image: '人物图片', character_image: '角色图片', music_audio: '音乐音频',
  replacement_image: '替换人物图', historical_mask: '历史遮罩',
}
const RECREATE_SCENARIOS = new Map([
  ['extend', { operation: 'extend', promptField: 'prompt' }],
  ['expand', { operation: 'expand' }],
  ['upscale', { operation: 'upscale' }],
  ['sound', { operation: 'sound_effect', promptField: 'sound_effect_content' }],
  ['mimic', { operation: 'mimic', materials: ['image', 'video'] }],
  ['lipsync', { operation: 'lip_sync', promptField: 'lip_sync_tts_content', speakerScene: 'lip_sync', kind: 'lipsync' }],
  ['avatar', { operation: 'avatar', promptField: 'lip_sync_tts_content', speakerScene: 'avatar', materials: ['image'], kind: 'avatar' }],
  ['swap', { operation: 'swap', materials: ['video', 'image'] }],
  ['musicMv', { operation: 'music_mv_agent', promptField: 'mv_prompt', materials: ['image', 'audio'], kind: 'agent', historyMode: 'mv' }],
])
const RECREATE_MATERIAL_ID_FIELDS = { image: 'img_id', video: 'video_media_id', audio: 'audio_media_id' }
const recipeTurns = new WeakMap()

function ensureRecipeLive(signal) {
  if (signal?.aborted) throw new PreflightError('ABORTED', '请求已取消，未继续提交')
}

function ensureRecipeConnection(expected, current) {
  // Uploaded image IDs belong to the same credentials and region as the approved generation.
  if (expected.region !== current.region || expected.baseUrl !== current.baseUrl || expected.apiKey !== current.apiKey) {
    throw new PreflightError('TARGET_CHANGED', '地域、地址或账号在素材准备后发生变化，未提交')
  }
}

function activeUserTurn(exec) {
  const session = exec?.agent?.session
  if (typeof session?.eventAt !== 'function' || !Number.isSafeInteger(session.seq)) return undefined
  let humanMessage
  for (let seq = session.seq - 1; seq >= 0; seq--) {
    const event = session.eventAt(seq)
    if (event === undefined || event.type === 'turn/end') break
    if (event.type === 'turn/start') return { session, turnSeq: seq, humanMessage }
    if (humanMessage === undefined && event.type === 'user/message' && event.data?.source?.kind === 'user') {
      humanMessage = event.data
    }
  }
  return undefined
}

const normalizeRecipePrompt = text => text.replace(/\r\n?/g, '\n').trim()

function claimRecipeTurn(exec, caseId, { requiresPrompt = true, requiresReadable = false, optional = false } = {}) {
  const turn = activeUserTurn(exec)
  const content = turn?.humanMessage?.content
  const text = Array.isArray(content)
    ? content.filter(block => block?.type === 'text' && typeof block.text === 'string')
      .map(block => block.text).join('\n')
    : ''
  const lines = normalizeRecipePrompt(text).split('\n')
  const markers = lines.flatMap((line, index) => {
    const text = line.trim()
    const readable = RECREATE_READABLE_MARKER.exec(text)
    // Earlier releases wrote the title immediately after the bracketed marker.
    if (readable && RECREATE_LEGACY_MARKER.exec(lines[index - 1]?.trim() ?? '')?.[1] === readable[1]) return []
    if (readable) return [{ index, id: readable[1], readable: true }]
    const legacy = RECREATE_LEGACY_MARKER.exec(text)
    return legacy ? [{ index, id: legacy[1], readable: false }] : []
  })
  const marker = markers[0]
  if (markers.length !== 1 || marker.id !== caseId || (requiresReadable && !marker.readable)) {
    throw new PreflightError('RECIPE_MESSAGE_REQUIRED', '请先在对话中发送该示例引用，未提交')
  }
  if (marker.readable && (!RECREATE_INPUT_LINE.test(lines[marker.index + 1]?.trim() ?? '')
    || !RECREATE_SETTINGS_LINE.test(lines[marker.index + 2]?.trim() ?? ''))) {
    throw new PreflightError('RECIPE_MESSAGE_REQUIRED', '当前示例缺少素材与参数说明，请重新引用，未提交')
  }
  const divider = marker.readable
    ? (lines[marker.index + 3]?.trim() === '' ? marker.index + 3 : -1)
    : lines.findIndex((line, index) => index > marker.index && line.trim() === '')
  let prompt = ''
  if (requiresPrompt) {
    prompt = divider === -1 ? '' : normalizeRecipePrompt(lines.slice(divider + 1).join('\n'))
    if (!optional && prompt === '') {
      throw new PreflightError('RECIPE_PROMPT_REQUIRED', '请在示例参数后的空行下填写提示词并重新发送，未提交')
    }
  } else if (lines.slice(marker.index + 3).some(line => line.trim() !== '')) {
    throw new PreflightError('RECIPE_UNEXPECTED_PROMPT', '该示例不接收提示词，请移除参数后的文字并重新发送，未提交')
  }
  if (recipeTurns.get(turn.session) === turn.turnSeq) {
    throw new PreflightError('RECIPE_ALREADY_STARTED', '本轮已经处理过示例复刻，不会重复提交')
  }
  recipeTurns.set(turn.session, turn.turnSeq)
  return prompt
}

async function uploadRecipeMaterials(config, materials, connection, signal) {
  const ids = []
  for (const asset of materials) {
    ensureRecipeLive(signal)
    ensureRecipeConnection(connection, await platformConnection(config))
    // Let the official upload endpoint read the pinned public URL.
    // Neither the user's prompt nor tool arguments can supply an asset URL.
    const type = asset.mediaType ?? 'image'
    const image = type === 'image'
    const params = asset.local ? {} : { url: asset.url }
    try {
      const upload = await uploadMaterial(config, image ? 'image' : 'media', params, signal,
        connection, image ? undefined : type, asset.local)
      if (!Number.isSafeInteger(upload.id) || upload.id < 1) throw new PlatformError('upload response carried no usable id')
      if (asset.local) asset.url=officialOriginalUrl(upload.url)
      ids.push(upload.id)
    } catch {
      ensureRecipeLive(signal)
      throw new PreflightError('RECIPE_ASSET_UPLOAD_FAILED',
        `素材导入失败（${RECREATE_ROLE_LABELS[asset.role] ?? asset.role}），未提交。可在新一轮重新发送该示例。`)
    }
  }
  return ids
}

function validateScenarioRecipe(recipe, scenario, materials) {
  const expectedMedia = scenario.materials ?? ['video']
  const reserved = [
    ...Object.values(RECREATE_MATERIAL_ID_FIELDS),
    'source_video_id', 'image_references', 'lip_sync_tts_speaker_id',
    'sound_effect_content', 'lip_sync_tts_content', 'mv_prompt', 'keyframe_id', 'mask_id',
  ]
  // Image Avatar uses a fixed visual prompt and editable speech as distinct fields.
  if (scenario.operation !== 'avatar') reserved.push('prompt')
  const reference = recipe.materials[2]
  const validReference = scenario.operation !== 'swap' || (recipe.caseId === 'SC-15'
    && recipe.keyframeSelector === 1 && recipe.materials.length === 3
    && materials[0]?.role === 'source_video' && materials[1]?.role === 'replacement_image'
    && reference?.role === 'historical_mask' && reference.mediaType === 'image'
    && reference.idField === undefined && typeof recipe.maskReference === 'string'
    && recipe.maskReference === reference.url && officialOriginalUrl(reference.url) === reference.url)
  const valid = validReference && recipe.payload !== null && typeof recipe.payload === 'object' && !Array.isArray(recipe.payload)
    && (recipe.promptField ?? undefined) === scenario.promptField
    && recipe.speakerScene === scenario.speakerScene
    && (scenario.speakerScene === undefined || (typeof recipe.speaker === 'string' && recipe.speaker.trim() !== ''))
    && reserved.every(field => !Object.hasOwn(recipe.payload, field))
    && materials.length === expectedMedia.length
    && materials.every((asset, index) => asset?.mediaType === expectedMedia[index]
      && asset.idField === RECREATE_MATERIAL_ID_FIELDS[expectedMedia[index]]
      && typeof asset.url === 'string' && officialOriginalUrl(asset.url) === asset.url)
  if (!valid) throw new PreflightError('RECIPE_UNSUPPORTED', '示例固定素材或参数无效，未提交')
}

const voiceName = value => typeof value === 'string' ? value.normalize('NFC').trim() : ''

// The card stores a name. Only expose names that resolve to exactly one speaker across all pages.
async function sceneVoices(config, scene, connection, signal) {
  const unique = new Map()
  let total, seen = 0
  for (let page = 1; page <= 100; page++) {
    ensureRecipeLive(signal)
    ensureRecipeConnection(connection, await platformConnection(config))
    const { payload } = await queryVoicePage(config, { page, pageSize: 100, scene }, signal, connection)
    const body = resp(payload)
    if (payload?.ErrCode !== 0 || !Number.isSafeInteger(body.total) || body.total < 0 ||
        (total !== undefined && total !== body.total) || !Array.isArray(body.data)) break
    total = body.total
    for (const voice of body.data) {
      const name = voiceName(voice?.name)
      if (!name) continue
      const id = voice.speaker_id
      unique.set(name, unique.has(name) || typeof id !== 'string' || !id.trim()
        ? null : { name, id, type: voice.speaker_type })
    }
    seen += body.data.length
    if (seen === total) return [...unique.values()].filter(Boolean)
    if (!body.data.length || seen > total) break
  }
  throw new PreflightError('RECIPE_SPEAKER_UNAVAILABLE', '音色列表不完整，请刷新后重试，未提交。')
}

async function resolveRecipeSpeaker(config, recipe, connection, signal) {
  const voices = await sceneVoices(config, recipe.speakerScene, connection, signal)
  const match = voices.find(v => v.name === voiceName(recipe.speaker))
  if (!match) throw new PreflightError('RECIPE_SPEAKER_UNAVAILABLE',
    '当前区域未找到唯一可用的音色，请在创作卡选择其他音色或上传配音，未提交。')
  if (recipe.speechLength > 200 && match.type !== 'custom') {
    throw new PreflightError('SPEECH_LIMIT', '当前音色台词上限 200 字，未提交')
  }
  return match.id
}

function validateAvatarSpeech(text) {
  const length = Array.from(text ?? '').length
  if (length < 30 || length > 200) throw new PreflightError('SPEECH_LIMIT',
    '图片数字人文字配音需要 30–200 字，当前 ' + length + ' 字，未提交。')
}

async function verifyRecipeAudio(config, audioMediaId, connection, signal) {
  ensureRecipeLive(signal)
  ensureRecipeConnection(connection, await platformConnection(config))
  try {
    const { payload } = await callCli(config, 'media_verify_audio',
      { audio_media_id: audioMediaId }, signal, connection)
    if (payload?.ErrCode !== 0) throw new PlatformError('audio verification returned no explicit success')
  } catch {
    ensureRecipeLive(signal)
    throw new PreflightError('RECIPE_AUDIO_VERIFY_FAILED', '官方示例音频校验未通过，未提交。')
  }
}

function withSwapMaskReceipt(error, selection, acknowledged = true) {
  const charged = selection.credits === undefined ? '' : `（平台回执 ${selection.credits} 积分）`
  const preparation = acknowledged ? '选遮罩已完成' : '选遮罩请求已发出'
  const code = error instanceof PreflightError ? error.code : 'RECIPE_MASK_NOT_MATCHED'
  const message = error instanceof PreflightError ? error.message : '无法核实与历史遮罩对应的唯一候选，未提交人物替换。'
  return new PreflightError(code, preparation + charged + '。' + message, { ...error?.detail, maskSelection: selection })
}

async function selectRecipeSwapMask(ctx, config, exec, recipe, sourceMediaId, connection, scene) {
  const selectionRequest = { video_media_id: sourceMediaId, keyframe_id: recipe.keyframeSelector }
  const mask = await runScenarioConfirmed(ctx, config, exec, scene + ' · 选遮罩（首帧）', connection, 'mask', selectionRequest,
    () => apiMask(config, selectionRequest, exec.signal, connection, true))
  const keyframeId = Number.isSafeInteger(mask.keyframeId) && mask.keyframeId >= 0 ? mask.keyframeId : undefined
  const selection = compact({
    referenceUrl: recipe.maskReference,
    keyframeSelector: recipe.keyframeSelector,
    keyframeId,
    credits: mask.reportedCredits,
    traceId: mask.traceId,
  })
  try {
    ensureRecipeLive(exec.signal)
    ensureRecipeConnection(connection, await platformConnection(config))
    if (mask.explicitSuccess !== true || keyframeId === undefined) {
      throw new PreflightError('RECIPE_MASK_INVALID', '未取得有效的选遮罩回执，未提交人物替换。')
    }
    const candidate = await matchSwapMask({
      referenceUrl: recipe.maskReference, candidates: mask.masks, signal: exec.signal,
    })
    ensureRecipeLive(exec.signal)
    if (!candidate || !mask.masks.includes(candidate) || !candidate.maskId.trim()
      || mask.masks.filter(item => item.maskId === candidate.maskId).length !== 1) {
      throw new PreflightError('RECIPE_MASK_NOT_MATCHED', '无法核实与历史遮罩对应的唯一候选，未提交人物替换。')
    }
    return { ...selection, maskId: candidate.maskId }
  } catch (error) {
    const failure = exec.signal?.aborted ? new PreflightError('ABORTED', '请求已取消，未继续提交。') : error
    throw withSwapMaskReceipt(failure, selection, mask.explicitSuccess)
  }
}

function buildScenarioRecipeRequest(recipe, scenario, materials, ids, prompt, speakerId, maskSelection) {
  const materialFields = Object.fromEntries(materials.map((asset, index) =>
    scenario.operation === 'music_mv_agent' && asset.mediaType === 'image'
      ? ['image_references', [{ img_id: ids[index], ref_name: asset.label }]]
      : [asset.idField, ids[index]]))
  return {
    endpoint: `video/${scenario.operation}/generate`,
    payload: {
      ...recipe.payload,
      ...materialFields,
      ...(recipe.promptField ? { [recipe.promptField]: prompt } : {}),
      ...(speakerId ? { lip_sync_tts_speaker_id: speakerId } : {}),
      ...(maskSelection ? { keyframe_id: maskSelection.keyframeId, mask_id: maskSelection.maskId } : {}),
    },
  }
}

function describeInterruptedBatch(error) {
  const detail = error instanceof PreflightError && error.detail
  if (!detail || !Array.isArray(detail.submitted)) return error
  const accepted = detail.submitted.map(({id,result})=>id+' 视频 ID '+result.videoId)
  const unknown = detail.failed?.unknown ? detail.failed.id +
    (detail.failed.traceId ? ' trace '+detail.failed.traceId : '') : '无'
  const remaining = (detail.notSubmitted ?? []).join('、') || '无'
  return new PreflightError(error.code, [
    error.message, '已受理：'+(accepted.join('、')||'无'), '结果未知：'+unknown,
    '未发送：'+remaining, '请先核对任务记录，勿整批重试',
  ].join('｜'), detail)
}

async function executeRecreateRecipe(ctx, config, args, exec, record) {
  const custom = customCards.includes(args?.caseId)
  const sourceId = custom ? args.caseId === 'PV-00' ? 'SC-01' : args.caseId.replace('PV-', 'SC-') : args?.caseId
  let recipe = getRecreateRecipe(sourceId)
  const sent = userCard(exec)
  const lines = sent.text.replace(/\r/g,'').trim().split('\n')
  const isCard = custom || lines[2]?.includes('PV1:') || lines[1]?.includes('=SC-') || lines[2]?.includes(' 条')
  if (isCard) {
    cardCheck(RECREATE_READABLE_MARKER.exec(lines[0])?.[1] === args.caseId)
    recipe = recipe && { ...recipe, caseId: args.caseId }
  }
  if (recipe === undefined || !Object.hasOwn(args, 'caseId') || Object.keys(args).length !== 1) {
    throw new PreflightError('RECIPE_UNSUPPORTED', '复刻只接受已支持的固定示例编号，未提交')
  }
  const scenario = RECREATE_SCENARIOS.get(recipe.mode)
  let materials = scenario?.operation === 'swap' ? recipe.materials.slice(0, 2) : recipe.materials
  ensureRecipeLive(exec.signal)
  if (typeof ctx.userQuestions?.ask !== 'function') {
    throw new PreflightError('NO_ANSWERER', '当前会话没有用户确认通道，未提交')
  }
  if (scenario !== undefined) validateScenarioRecipe(recipe, scenario, materials)
  else if (!Object.hasOwn(QUOTE_MODE, recipe.mode)) {
    throw new PreflightError('RECIPE_UNSUPPORTED', '当前示例类型不可复刻，未提交')
  }
  const prompt = claimRecipeTurn(exec, recipe.caseId, {
    optional:isCard && (['image','lipsync','avatar'].includes(recipe.mode) || recipe.caseId==='PV-00'),
    requiresPrompt: scenario === undefined || Boolean(recipe.promptField),
    requiresReadable: recipe.caseId !== 'SC-03' && recipe.caseId !== 'SC-04',
  })
  const catalog = await showcaseData()
  if (!catalog.cases.some(item => item.recreate?.caseId === sourceId)) {
    throw new PreflightError('RECIPE_UNSUPPORTED', '当前插件包的示例素材不可复刻，未提交')
  }
  const connection = await platformConnection(config)
  if (isCard) {
    recipe = resolveCard(recipe, lines, cardScope(connection), custom)
    materials = recipe.materials
    if(recipe.speakerScene){
      recipe.speechLength=Array.from(prompt).length
      if (recipe.mode === 'lipsync') cardCheck(recipe.speechLength <= 1000, '台词长度超过 1000 字')
    }
    if (['lipsync','avatar'].includes(recipe.mode))cardCheck(recipe.extra.audioFile?!prompt:!!prompt,'请选择文字或音频配音')
    if (recipe.mode==='fusion') {
      const names=new Set(materials.map(m=>m.role))
      for(const ref of prompt.matchAll(/〔([^〕]+)〕/g))cardCheck(names.has(ref[1]),'提示词引用了已删除的素材')
    }
    connection.guard = () => {
      const latest = userCard(exec)
      cardCheck(latest.turn?.turnSeq === sent.turn.turnSeq && latest.text === sent.text, '当前请求已变更，请重新确认')
    }
  } else if (['SC-03','SC-04'].includes(recipe.caseId)) {
    const setting = lines.find(line=>RECREATE_SETTINGS_LINE.test(line))
    if (setting) {
      const parts=setting.replace(RECREATE_SETTINGS_LINE_SHORT,'').split(' · ')
      if (['V6','V7'].includes(parts[0]) && parts.length>=3) {
        cardCheck(QUALITIES.includes(parts[1]) && /^(?:[1-9]|[1-5]\d|60) (秒|s)$/.test(parts[2]))
        cardCheck(parts[0]==='V6'&&parseInt(parts[2])<=15||parts[0]==='V7'&&V7_MODES.includes(recipe.mode)&&['720p','1080p'].includes(parts[1])&&parseInt(parts[2])>=3,'V7 只支持文生、图生和多参考视频（720p/1080p、3–60 秒）；V6 最长 15 秒')
        const params={...recipe.params,model:parts[0].toLowerCase(),quality:parts[1],duration:parseInt(parts[2])}
        const tail=parts.slice(3)
        if(params.aspectRatio) { params.aspectRatio=tail.shift(); cardCheck(ASPECT_RATIOS.includes(params.aspectRatio)) }
        if(tail.length) {
          cardCheck(tail.length===1 && /^(有声|无声|有音频|无音频|Audio on|Audio off)$/.test(tail[0]))
          params.generateAudio=['有声','有音频','Audio on'].includes(tail[0])
        }
        recipe={...recipe,params}
      }
    }
  }
  if (recipe.mode === 'avatar' && !recipe.extra?.audioFile) validateAvatarSpeech(prompt)
  const speakerId = recipe.speakerScene ? await resolveRecipeSpeaker(config, recipe, connection, exec.signal) : undefined
  const ids = await uploadRecipeMaterials(config, materials, connection, exec.signal)
  const readable={text:'文生视频',image:'图生视频',first_last:'首尾帧',fusion:'多参考视频',extend:'视频延长',expand:'视频扩幅',upscale:'视频超分',mimic:'动作模仿',sound:'音效生成',lipsync:'视频口播',avatar:'图片数字人',musicMv:'音乐 MV',swap:'主体替换'}
  const scene = (custom ? 'PixVerse · ' + readable[recipe.mode] : '复刻示例 ' + recipe.caseId)
    + (recipe.extra?.negative?' · 负向提示词 '+recipe.extra.negative.replace(/[\r\n]/g,' '):'')
    + (recipe.speaker?' · 音色 '+recipe.speaker:'')
    + (recipe.extra?.audioFile?' · 上传配音':'')
    + (recipe.payload?.lip_sync_tts_speed?' · '+recipe.payload.lip_sync_tts_speed+' 倍速':'')
    + (typeof recipe.payload?.subtitle==='boolean'?(recipe.payload.subtitle?' · 开字幕':' · 关字幕'):'')
    + (recipe.params.negativePrompt?' · 负向提示词 '+recipe.params.negativePrompt.replace(/[\r\n]/g,' '):'')
  if (recipe.templateId) {
    const value = await apiTemplateGenerate(config,{...recipe.params,prompt,imageIds:ids,templateId:recipe.templateId},exec.signal,plan=>{
      cardCheck(plan.params.kind==='standard','工作流模板请使用原生模板工具')
      return runConfirmed(ctx,config,exec,{...plan,quote:{...plan.quote,aspectRatio:plan.params.payload.aspect_ratio},run:()=>plan.run(connection)},connection)
    })
    return {owner:historyOwner(connection), value:{...value,mode:'template',caseId:recipe.caseId,region:connection.region},
      prompt,kind:'template',historyMode:'standard',generationParams:recipe.params,originalInputs:materials.map((m,i)=>({id:ids[i],type:'image',url:m.url}))}
  }
  const maskSelection = scenario?.operation === 'swap'
    ? await selectRecipeSwapMask(ctx, config, exec, recipe, ids[0], connection, scene) : undefined
  const request = scenario === undefined
    ? buildGenerationRecipeRequest(recipe, ids, prompt)
    : buildScenarioRecipeRequest(recipe, scenario, materials, ids, prompt, speakerId, maskSelection)
  const { endpoint, payload } = request
  if (scenario?.operation === 'music_mv_agent') await verifyRecipeAudio(config, payload.audio_media_id, connection, exec.signal)
  const run = () => apiSubmit(config, endpoint, payload, exec.signal, connection)
  const swapScene = maskSelection ? scene + ' · 人物替换（已完成选遮罩'
    + (maskSelection.credits === undefined ? '）' : `，平台回执 ${maskSelection.credits} 积分）`) : scene
  const plan = { scene, quote:{ ...recipe.params,mode:QUOTE_MODE[recipe.mode],videoReferences:payload.video_references,
    materials:recipe.mode==='fusion'?referenceLabels(payload):recipe.materials.map((asset,i)=>(RECREATE_ROLE_LABELS[asset.role] ?? asset.label)+(isCard?' #'+ids[i]:'')) }, params:request,run }
  const plans=Array.from({length:recipe.count??1},(_,i)=>{
    const variant=recipe.extra?.variants?.[i]
    const id='task-'+(i+1)
    if(!variant)return {...plan,id}
    const params=buildGenerationRecipeRequest({...recipe,params:{...recipe.params,...variant}},ids,prompt)
    return {id,scene,params,quote:{...plan.quote,...variant},run:()=>apiSubmit(config,params.endpoint,params.payload,exec.signal,connection)}
  })
  const owner = historyOwner(connection)
  const imageInputs = body => recipe.mode==='fusion'
    ? recipe.materials.map((m,i)=>compact({type:m.mediaType??'image',id:ids[i],label:m.role,url:m.url}))
    : submittedRefs(body).map((reference,index)=>({
    ...reference, label:reference.label ?? recipe.materials[index].label, url:recipe.materials[index].url,
  }))
  let batch = null
  if (recipe.count > 1) {
    // Persist each acknowledged item before attempting the next. Bind
    // its settings and inputs to that item's approved payload, not row 1.
    const accept = uniqueBatchReceipts()
    const tracked = plans.map(item=>({...item,run:async()=>{
      const result = await item.run()
      accept(result)
      await record({
        ...owner,videoId:result.videoId,idType:'video',kind:'generate',mode:recipe.mode,
        showcaseId:recipe.caseId.startsWith('SC-') ? recipe.caseId : undefined,
        prompt,status:'submitted',credits:result.credits,region:connection.region,
        createdAt:new Date().toISOString(),generationParams:submittedGenerationParams(item.params.payload),
        originalInputs:imageInputs(item.params.payload),
      })
      return result
    }}))
    try {
      batch = await runConfirmedBatch(ctx,config,exec,tracked,connection)
    } catch (error) {
      throw describeInterruptedBatch(error)
    }
  }
  const value = batch ? batch.submitted[0].result : scenario !== undefined
    ? await runScenarioConfirmed(ctx, config, exec, swapScene, connection, recipe.mode, payload, run).catch(error => {
        throw maskSelection ? withSwapMaskReceipt(error, maskSelection) : error
      })
    : await runConfirmed(ctx, config, exec, plan, connection)
  const generationParams = submittedGenerationParams(payload)
  return {
    batch:batch?.submitted.map(row=>row.result),
    owner,
    value: compact({ caseId: recipe.caseId, mode: recipe.mode, ...value, region: connection.region, maskCredits: maskSelection?.credits }),
    prompt,
    historyMode: scenario?.historyMode ?? scenario?.operation ?? recipe.mode,
    kind: scenario === undefined ? 'generate' : scenario.kind ?? 'edit',
    generationParams: scenario === undefined ? generationParams : {
      ...generationParams,
      ...compact({
        motionMode: payload.motion_mode, originalSound: payload.original_sound_switch,
        voice: recipe.speaker, style: payload.mv_style,
      }),
    },
    originalInputs: scenario === undefined
      ? imageInputs(payload)
      : materials.map((asset, index) => compact({
          type: asset.mediaType, id: ids[index], role: asset.role, label: asset.label, url: asset.url, duration: asset.duration,
        })),
    maskSelection,
  }
}

function buildGenerationRecipeRequest(recipe, ids, prompt) {
  let media = {}
  if (recipe.mode === 'image') media = { imageId: ids[0] }
  if (recipe.mode === 'first_last') media = { firstFrameImageId: ids[0], lastFrameImageId: ids[1] }
  if (recipe.mode === 'fusion') {
    recipe.materials.forEach(({role,mediaType='image'},i)=>{
      const [key]=referenceFields.find(row=>row[4]===mediaType)
      ;(media[key] ??= []).push(ids[i]+':'+role)
    })
  }
  // Keep renderer-safe labels in the user's text and local history.
  // Only the SC-04 Platform payload needs native reference syntax.
  const wirePrompt = recipe.mode === 'fusion'
    ? prompt.replace(/〔([A-Za-z][A-Za-z0-9_]{0,23})〕/g, (token, role, offset) => {
        if(!recipe.materials.some(m=>m.role===role))return token
        const separator = prompt[offset + token.length] === ' ' ? '' : ' '
        return `@${role}${separator}`
      })
    : prompt
  const { endpoint, payload } = buildGenerationRequest({ ...recipe.params, ...media, mode: recipe.mode, prompt: wirePrompt })
  return { endpoint, payload }
}

function taskPosterUrl(value) {
  if (typeof value !== 'string') return undefined
  try {
    const url = new URL(value)
    if ((url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password) return url.href
  } catch {
    // An invalid or omitted optional field does not replace saved metadata.
  }
  return undefined
}

async function apiTask(config, videoId, signal, connection) {
  const { payload, traceId } = await callCli(config, 'video_get', { video_id: videoId }, signal, connection)
  const body = resp(payload)
  config.budgets.observe(historyScope(connection),'video:'+videoId,body.credits)
  const status = STATUS[body.status] ?? 'unknown'
  const url = status === 'completed'
    ? String(body.url ?? (typeof body.output === 'object' && body.output !== null ? body.output.video ?? '' : ''))
    : ''
  const failureReason = ['failed', 'moderation_failed', 'timeout'].includes(status)
    ? [body.failureReason, body.failure_reason].find(value => typeof value === 'string' && value.trim())?.trim()
    : undefined
  // The published v2 response schema does not guarantee either field.
  return compact({
    status, url, credits: Number(body.credits ?? 0), traceId,
    poster: taskPosterUrl(body.poster), failureReason,
  })
}


function mapStatus(value) {
  return STATUS[value] ?? 'unknown'
}

/** Infer a task's id type for legacy history rows that predate `idType`. */
function inferIdType(entry) {
  if (entry.idType === 'task' || entry.idType === 'video') return entry.idType
  if (entry.kind === 'template' && entry.mode === 'workflow') return 'task'
  return 'video'
}

async function apiTemplateList(config, options, signal, connection) {
  const { payload, traceId } = await callCli(config, 'template_list', {
    template_id: options.templateIds, mode: options.mode, page: options.page, page_size: options.pageSize,
  }, signal, connection)
  const items = resp(payload).effect_items
  if (!Array.isArray(items)) throw new PlatformError('template list response carried no effect_items')
  return { items, traceId }
}

function listedLengths(item) {
  return Array.isArray(item?.effect_length) ? item.effect_length.map(Number).filter(n => Number.isSafeInteger(n) && n > 0) : []
}

async function templateLengths(config, id, signal, connection) {
  const { items } = await apiTemplateList(config, { templateIds: [id], pageSize: 10 }, signal, connection)
  return listedLengths(items.find(item => Number(item.template_id) === id && item.template_mode === 'standard'))
}

function normalizeTemplate(item) {
  const rawQualities = item.qualities
  const qualities = Array.isArray(rawQualities)
    ? rawQualities.map(String)
    : (typeof rawQualities === 'string' ? [rawQualities] : [])
  const rawInputLimit = Array.isArray(item.input_limit) ? item.input_limit : []
  return {
    templateId: Number(item.template_id),
    name: String(item.display_name ?? ''),
    mode: String(item.template_mode ?? ''),
    type: Number(item.type ?? 0),
    effectLength: Array.isArray(item.effect_length) ? item.effect_length.map(Number) : [],
    qualities,
    inputLimit: rawInputLimit.map(field => compact({
      inputKey: field.input_key === undefined || field.input_key === null ? undefined : String(field.input_key),
      contentType: String(field.content_type ?? ''),
      name: field.name === undefined || field.name === null ? undefined : String(field.name),
      text: field.text === undefined || field.text === null ? undefined : String(field.text),
      minDuration: field.min_duration === undefined || field.min_duration === null ? undefined : Number(field.min_duration),
      maxDuration: field.max_duration === undefined || field.max_duration === null ? undefined : Number(field.max_duration),
      maxSize: field.max_size === undefined || field.max_size === null ? undefined : Number(field.max_size),
    })),
  }
}

async function apiTemplateResult(config, taskId, signal, connection) {
  const { payload, traceId } = await callCli(config, 'template_get', { task_id: taskId }, signal, connection)
  const body = resp(payload)
  config.budgets.observe(historyScope(connection),'task:'+taskId,body.credits)
  const status = mapStatus(body.status)
  const contents = Array.isArray(body.contents) ? body.contents : []
  const urls = status === 'completed'
    ? contents.filter(item => item && item.content_type === 'video' && item.status === 1 && typeof item.url === 'string' && item.url !== '').map(item => item.url)
    : []
  // 平台明确返回零时保留零，缺失时交由调用方回退到同一任务的回执。
  const credits = Number.isSafeInteger(body.credits) && body.credits >= 0 ? body.credits : undefined
  return { taskId, status, urls, traceId, credits }
}

// 模板提交前区分请求模型与平台最终执行模型。
async function apiTemplateGenerate(config, args, signal, confirm) {
  const { items } = await apiTemplateList(config, { templateIds: [args.templateId], pageSize: 10 }, signal)
  const item = items.find(candidate => Number(candidate.template_id) === args.templateId)
  if (item === undefined) throw new Error(`template ${args.templateId} is not available in this region`)
  if (!['standard', 'workflow'].includes(item.template_mode)) throw new Error('Unsupported template mode')
  if (item.template_mode === 'workflow') {
    const inputs = args.inputs ?? []
    // 对齐 CLI 的公开输入结构。具体模板的数量和必填项由平台判定。
    if (!Array.isArray(inputs) || !inputs.length) throw new Error('Workflow 需要具名输入，尚未提交。')
    for (const [index, input] of inputs.entries()) {
      const keys = Object.keys(input ?? {}).filter(key => key !== 'input_key')
      const field = keys[0]
      const value = input?.[field]
      const valid = field === 'text' ? typeof value === 'string' && value.trim()
        : ['img_id', 'video_media_id', 'source_video_id', 'audio_media_id'].includes(field)
          && Number.isSafeInteger(value) && value > 0
      if (typeof input?.input_key !== 'string' || !input.input_key.trim() || keys.length !== 1 || !valid) {
        throw new Error('Workflow 第 ' + (index + 1) + ' 项需要 input_key 和一项有效文本或素材 ID，尚未提交。')
      }
    }
    const submit = async connection => {
      const { payload, traceId } = await callCli(config, 'template_generate',
        { template_id: args.templateId, raw_inputs: inputs }, signal, connection)
      const body = resp(payload)
      return { kind: 'workflow', videoId: 0, taskId: acceptedId(body.task_id, 'task_id', traceId), credits: Number(body.credits ?? 0), traceId }
    }
    if (confirm) {
      return confirm({ scene: `模板 ${args.templateId}（workflow）`, quote: { mode: 'template', templateId: args.templateId }, params: { kind: 'workflow', body: { template_id: args.templateId, inputs } }, run: submit })
    }
    return submit()
  }
  const imageIds = args.imageIds ?? []
  const single = String(item.effect_type ?? '') === '1'
  const endpoint = imageIds.length > 0 || !single ? 'img' : 'text'
  if (endpoint === 'text' && (args.prompt ?? '').trim() === '') {
    throw new Error('prompt is required for a text-only standard template')
  }
  const payload = compact({
    template_id: args.templateId,
    ...modelOptions(args),
    duration: args.duration ?? 5,
    quality: args.quality ?? '720p',
    prompt: args.prompt,
    seed: args.seed,
    aspect_ratio: args.aspectRatio,
  })
  if (endpoint === 'img') {
    if (single && imageIds.length === 1) payload.img_id = imageIds[0]
    else payload.img_ids = imageIds
  } else if (payload.aspect_ratio === undefined) {
    payload.aspect_ratio = '16:9'
  }
  const submit = connection => apiSubmit(config, `video/${endpoint}/generate`, payload, signal, connection)
  const isVideoTemplate = Number(item.type ?? 0) === 1
  const quote = {
    mode: 'template',
    templateId: args.templateId,
    effectLength: listedLengths(item),
    ...(isVideoTemplate ? { quality: args.quality ?? '720p', duration: args.duration ?? 5 } : {}),
  }
  if (confirm) {
    const value = await confirm({ scene: `模板 ${args.templateId}（standard）· 请求模型 ${payload.model}，模板可能覆盖模型或时长，实际执行以平台记录为准`, quote, params: { kind: 'standard', endpoint: `video/${endpoint}/generate`, payload }, run: submit })
    return { kind: 'standard', taskId: 0, ...value }
  }
  const value = await submit()
  return { kind: 'standard', taskId: 0, ...value }
}

function maskPayload(args) {
  const body = { ...sourcePayload(args) }
  if (args.keyframeId !== undefined) body.keyframe_id = args.keyframeId
  return body
}

// 遮罩选择按次计费，保留服务端返回的费用和新素材标识。
async function apiMask(config, body, signal, connection, includeReceipt = false) {
  const { payload, traceId } = await callCli(config, 'video_mask', body, signal, connection)
  const value = resp(payload)
  const masks = (Array.isArray(value.mask_info) ? value.mask_info : []).map(item => {
    if (includeReceipt) {
      // Preserve each position so malformed rows cannot disappear from the
      // uniqueness check. Only an actual provider ID may reach the swap.
      if (typeof item?.mask_id !== 'string' || !item.mask_id.trim()
        || typeof item.mask_url !== 'string' || !item.mask_url.trim()) return null
      return { maskId: item.mask_id, name: typeof item.mask_name === 'string' ? item.mask_name : '', url: item.mask_url }
    }
    return {
      maskId: String(item.mask_id ?? ''),
      name: String(item.mask_name ?? ''),
      url: String(item.mask_url ?? ''),
    }
  })
  return {
    keyframeId: includeReceipt ? value.keyframe_id : Number(value.keyframe_id ?? 0),
    keyframeUrl: String(value.keyframe_url ?? ''),
    masks,
    credits: Number(value.credits ?? 0),
    traceId,
    ...(includeReceipt ? {
      explicitSuccess: payload?.ErrCode === 0,
      reportedCredits: typeof value.credits === 'number' && Number.isFinite(value.credits) && value.credits >= 0
        ? value.credits : undefined,
    } : {}),
  }
}

// 仅保留 MV（音乐视频）；电商 native/template 分支已下线，未知 kind 在网络前拒绝。
function agentMvPayload(args) {
  if (args.kind !== 'mv') throw new Error(`unsupported agent kind: ${args.kind}`)
  if (args.audioMediaId === undefined) throw new Error('audioMediaId is required for mv')
  return compact({
    mv_agent_type: 'vibe_mv_v3_custom',
    audio_media_id: args.audioMediaId,
    quality: args.quality ?? '720p',
    aspect_ratio: args.aspectRatio ?? '9:16',
    image_references: args.imageId === undefined ? undefined : [{ img_id: args.imageId }],
    style_img_references: args.styleImageId === undefined ? undefined : [{ img_id: args.styleImageId }],
    mv_style: args.mvStyle,
    music_style: args.musicStyle,
    mv_prompt: args.mvPrompt,
    lyric_text: args.lyricText,
    caption_switch: args.caption,
    lip_sync_switch: args.lipSync,
    preserve_outfit: args.preserveOutfit,
    seed: args.seed,
  })
}

async function queryVoicePage(config, args, signal, connection) {
  return callCli(config, 'voice_list', {
    page: args.page, page_size: args.pageSize, speaker_type: args.speakerType, scene: args.scene,
  }, signal, connection)
}

async function apiVoiceList(config, args, signal) {
  const { payload, traceId } = await queryVoicePage(config, args, signal)
  const body = resp(payload)
  const items = Array.isArray(body.data) ? body.data : (Array.isArray(body.list) ? body.list : [])
  return {
    total: Number(body.total ?? items.length),
    voices: items.map(item => ({
      speakerId: String(item.speaker_id ?? ''),
      name: String(item.name ?? ''),
      type: String(item.speaker_type ?? ''),
    })),
    traceId,
  }
}

async function apiVoiceCreate(config, args, signal) {
  if ((args.name ?? '').trim() === '') throw new Error('name is required')
  if (args.audioMediaId === undefined) throw new Error('audioMediaId is required')
  const { payload, traceId } = await callCli(config, 'voice_create',
    { name: args.name, audio_media_id: args.audioMediaId }, signal)
  const speakerId = resp(payload).speaker_id
  if (typeof speakerId !== 'string' || speakerId.trim() === '') {
    throw new PlatformError('voice create response carried no speaker_id')
  }
  return { speakerId, traceId }
}

async function apiVoiceDelete(config, speakerId, signal) {
  if (typeof speakerId !== 'string' || !/^custom_/i.test(speakerId)) {
    throw new Error('speakerId must be a custom_ voice id')
  }
  const { traceId } = await callCli(config, 'voice_delete', { speaker_id: speakerId }, signal)
  return { speakerId, deleted: true, traceId }
}

function text(value) {
  return [{ type: 'text', text: JSON.stringify(value, null, 2) }]
}

// 唇形同步：输入已生成的视频与 TTS 音色/文本，或上传的音频，驱动口型匹配。
// API: POST /openapi/v2/video/lip_sync/generate
function lipSyncPayload(args) {
  const source = sourcePayload(args)
  if ((args.lipSyncTTSSpeakerId ?? '').trim() === '' && args.audioMediaId === undefined) {
    throw new Error('lipSyncTTSSpeakerId or audioMediaId is required')
  }
  return compact({
    ...source,
    lip_sync_tts_speaker_id: args.lipSyncTTSSpeakerId || undefined,
    lip_sync_tts_content: args.lipSyncTTSContent || undefined,
    audio_media_id: args.audioMediaId,
    lip_sync_tts_speed: args.lipSyncTTSSpeed,
    subtitle: args.subtitle,
    webhook_id: args.webhookId,
  })
}

// 数字人：上传一张图片与 TTS 音色/文本（或上传音频），生成说话数字人视频。
// API: POST /openapi/v2/video/avatar/generate
function avatarPayload(args) {
  if (args.imageId === undefined) throw new Error('imageId is required for avatar')
  if ((args.lipSyncTTSSpeakerId ?? '').trim() === '' && args.audioMediaId === undefined) {
    throw new Error('lipSyncTTSSpeakerId or audioMediaId is required for avatar')
  }
  return compact({
    prompt: (args.prompt ?? '').trim() === '' ? undefined : args.prompt,
    img_id: positiveInteger(args.imageId, 'imageId'),
    quality: args.quality ?? '720p',
    audio_media_id: args.audioMediaId,
    lip_sync_tts_speaker_id: args.lipSyncTTSSpeakerId || undefined,
    lip_sync_tts_content: args.lipSyncTTSContent?.trim() || undefined,
    lip_sync_tts_speed: args.lipSyncTTSSpeed,
    subtitle: args.subtitle,
    webhook_id: args.webhookId,
  })
}


const FIELD_LABEL = {
  billingNotice:'费用说明',totalCredits:'预计总积分',
  videoId: '任务 ID', taskId: '任务 ID', credits: '积分', status: '状态', url: '成片链接',
  mode: '模式', operation: '操作', kind: '类型', region: '区域', accountId: '账号',
  urls: '成片', speakerId: '音色 ID', keyframeId: '关键帧', masks: '遮罩', total: '总数',
  deleted: '已删除', action: '动作', id: 'ID', maskCredits: '选遮罩积分',
}

/** Turn the JSON tool result into a short labelled list for the chat card. */
function summaryContent(content, mediaKey) {
  try {
    const block = Array.isArray(content) ? content.find(item => item && item.type === 'text') : undefined
    if (block === undefined) return content
    const value = JSON.parse(block.text)
    if (value === null || typeof value !== 'object') return content
    const lines = []
    for (const [key, raw] of Object.entries(value)) {
      if (key === 'receipt' || (mediaKey && key === 'poster')) continue
      if (key === mediaKey) {
        // Presentation only. The model, the player and explicit copy/download
        // actions always receive the original result, including URL signatures.
        const total = new Set(Array.isArray(raw) ? raw : [raw]).size
        lines.push(`- **成片**: 已完成（${total} 条），可在 PixVerse 任务中查看`)
        continue
      }
      if (raw === '' || raw === 0 || raw === false) continue
      if (Array.isArray(raw) && raw.length === 0) continue
      const label = FIELD_LABEL[key] ?? key
      if (Array.isArray(raw)) {
        lines.push(typeof raw[0] === 'object' ? `- **${label}**: ${raw.length} 项` : `- **${label}**: ${raw.join(', ')}`)
      } else if (raw !== null && typeof raw === 'object') {
        lines.push(`- **${label}**: ${Object.entries(raw).map(([k, v]) => `${k}=${v}`).join(' ')}`)
      } else {
        lines.push(`- **${label}**: ${raw}`)
      }
    }
    return lines.length === 0 ? content : [{ type: 'text', text: lines.join('\n') }]
  } catch {
    return content
  }
}

// A task receipt is metadata, not proof of what was mounted by the client.
// Compact only owner-matched, playable results with a separate task history
// path. Retain original link output for untracked tasks and panel-less hosts.
function presentVideoQuery(args, result, template, panelEnabled) {
  const original = () => ({ card: 'generic', content: summaryContent(result.content) })
  if (!panelEnabled || result.isError || (template && args?.action !== 'get')) return original()
  try {
    const payload = JSON.parse(result.content.find(block => block?.type === 'text')?.text)
    const id = template ? args.taskId : args.videoId
    if (!Number.isSafeInteger(id) || id <= 0 || id !== (template ? payload.taskId : payload.videoId)
      || payload.status !== 'completed' || !REGIONS.has(payload.receipt?.region)) return original()
    const urls = template ? payload.urls : [payload.url]
    if (!Array.isArray(urls) || !urls.length || !urls.every(value => {
      if (typeof value !== 'string' || !/^https?:\/\//i.test(value)) return false
      const url = new URL(value)
      return url.hostname && !url.username && !url.password
    })) return original()
    return { card: 'generic', content: summaryContent(result.content, template ? 'urls' : 'url') }
  } catch { return original() }
}

const objectSchema = (properties, required = []) => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
})

function positiveInteger(value, label) {
  if (!Number.isSafeInteger(value) || value < 1) throw new Error(`${label} must be a positive integer`)
  return value
}

function sourcePayload(args) {
  const hasVideo = args.sourceVideoId !== undefined
  const hasMedia = args.sourceMediaId !== undefined
  if (hasVideo === hasMedia) {
    throw new Error('provide exactly one of sourceVideoId (a generated video) or sourceMediaId (an uploaded video)')
  }
  if (hasVideo) return { source_video_id: positiveInteger(args.sourceVideoId, 'sourceVideoId') }
  return { video_media_id: positiveInteger(args.sourceMediaId, 'sourceMediaId') }
}

/** Persisted task history shared by the tools and the browser panel. */
// IDs are not assumed unique across accounts, regions, or result endpoints.
// Keep legacy unowned rows separate until ownership is explicitly verified.
function historyKey(task) {
  const owner = task.accountId ? 'account:'+String(task.accountId)
    : task.historyScope ? 'scope:'+task.historyScope : 'legacy'
  return JSON.stringify([task.region ?? 'global', owner, inferIdType(task), String(task.videoId)])
}

function uniqueBatchReceipts() {
  const accepted = new Set()
  return result => {
    if (accepted.has(result.videoId)) {
      throw new PlatformError('本批次重复返回视频 ID '+result.videoId+'，无法确认该条是否已受理，请核对回执，勿重复提交', {traceId:result.traceId})
    }
    accepted.add(result.videoId)
  }
}

function createHistory(config) {
  const file = expandHome(config.historyFile || '~/.dsh/pixverse/tasks.json')
  const lockFile = `${file}.lock`
  let tasks = []
  let loaded = false
  let chain = Promise.resolve()

  /** Serialize a disk read-modify-write across processes with a lock file. */
  const withLock = async fn => {
    for (let attempt = 0; attempt < 100; attempt++) {
      let fd
      try {
        fd = await open(lockFile, 'wx')
      } catch (error) {
        if (error?.code !== 'EEXIST') throw error
        // Break a stale lock left behind by a crashed writer.
        try {
          const info = await stat(lockFile)
          if (attempt > 20 && Date.now() - info.mtimeMs > 5000) {
            await unlink(lockFile).catch(() => {})
            continue
          }
        } catch {
          // Lock vanished; retry immediately.
        }
        await new Promise(resolve => setTimeout(resolve, 25))
        continue
      }
      try {
        await fn()
        return
      } finally {
        await fd.close().catch(() => {})
        await unlink(lockFile).catch(() => {})
      }
    }
    throw new Error('pixverse history lock timed out')
  }

  const promotions = new Set()
  const merge = (disk, memory) => {
    const merged = new Map()
    for (const task of disk) {
      const key = historyKey(task)
      if (!promotions.has(key)) merged.set(key, task)
    }
    for (const task of memory) {
      const key = historyKey(task)
      const previous = merged.get(key)
      if (previous === undefined) {
        merged.set(key, task)
        continue
      }
      const newer = (task.updatedAt ?? 0) >= (previous.updatedAt ?? 0) ? task : previous
      const older = newer === task ? previous : task
      // Merge snapshots of one scoped task only.
      merged.set(key, {
        ...newer,
        ...compact({
          generationParams: newer.generationParams ?? older.generationParams,
          originalInputs: newer.originalInputs ?? older.originalInputs,
          maskSelection: newer.maskSelection ?? older.maskSelection,
          poster: newer.poster ?? older.poster,
          failureReason: newer.failureReason ?? older.failureReason,
        }),
      })
    }
    return [...merged.values()].slice(-100)
  }

  const persist = () => {
    chain = chain.then(async () => {
      // Create the parent directory before acquiring the lock: the lock file
      // lives beside the history file, so a fresh install would otherwise fail
      // with ENOENT and be silently swallowed.
      await mkdir(dirname(file), { recursive: true })
      await withLock(async () => {
        let disk = []
        try {
          disk = JSON.parse(await readFileAsync(file, 'utf8'))
          if (!Array.isArray(disk)) throw new Error('Invalid history format')
        } catch (error) {
          if (error?.code !== 'ENOENT') throw error
        }
        // Re-read disk inside the lock so records written by other instances
        // are preserved instead of clobbered by this instance's snapshot.
        const snapshot = tasks
        const value = merge(disk, snapshot)
        const tmp = `${file}.${process.pid}.${Date.now()}.tmp`
        try {
          await writeFile(tmp, JSON.stringify(value, null, 2), 'utf8')
          await rename(tmp, file)
        } catch (error) {
          await unlink(tmp).catch(() => {})
          throw error
        }
        // Reconcile with any records appended to `tasks` while the write was
        // in flight, so rapid same-instance submits are never dropped.
        tasks = merge(value, tasks)
      })
      return true
    }).catch(() => false) // This write failed. Leave the queue usable for subsequent updates.
    return chain
  }

  return {
    async load() {
      if (loaded) return tasks
      loaded = true
      try {
        const parsed = JSON.parse(await readFileAsync(file, 'utf8'))
        if (Array.isArray(parsed)) tasks = parsed
      } catch {
        tasks = []
      }
      return tasks
    },
    get(id, connection, idType) {
      const owner = { scope: historyScope(connection), ...historyOwner(connection) }
      const rows = tasks.filter(t => t.videoId === id && (t.region ?? 'global') === connection.region
        && (!idType || inferIdType(t) === idType))
      const matches = rows.filter(t => belongsTo(t, owner))
      if (matches.length === 1) return matches[0]
      // An ID-only call may not choose between two result endpoints.
      if (matches.length) return undefined
      if (rows.length === 1 && !rows[0].accountId && !rows[0].historyScope) return rows[0]
      return undefined
    },
    hasId(id) { return tasks.some(task => task.videoId === id) },
    async list() {
      let disk = []
      try {
        const parsed = JSON.parse(await readFileAsync(file, 'utf8'))
        if (Array.isArray(parsed)) disk = parsed
      } catch {
        disk = []
      }
      const value = merge(disk, tasks)
      tasks = value
      return value
    },
    record(entry) {
      const stamped = { ...entry, updatedAt: Date.now() }
      const existing = tasks.find(task => historyKey(task) === historyKey(entry))
      if (existing) Object.assign(existing, stamped)
      else tasks.push(stamped)
      return persist()
    },
    update(entry, patch) {
      const previous = historyKey(entry)
      const existing = tasks.find(task => historyKey(task) === previous)
      if (!existing) return undefined
      const next = historyKey({...existing, ...patch})
      if (next !== previous) {
        if (tasks.some(task => historyKey(task) === next)) return undefined
        promotions.add(previous)
      }
      Object.assign(existing, patch, { updatedAt: Date.now() })
      persist()
      return existing
    },
  }
}


const SHOWCASE_FILE = join(dirname(fileURLToPath(import.meta.url)), 'showcase.json')
const SHOWCASE_ZH_FILE = join(dirname(fileURLToPath(import.meta.url)), 'showcase-zh.json')
let showcaseCache

/** Load the bundled showcase catalog once and project the fields the panel needs. */
async function showcaseData() {
  if (showcaseCache !== undefined) return showcaseCache
  try {
    const raw = JSON.parse(await readFileAsync(SHOWCASE_FILE, 'utf8'))
    let zh = {}
    try {
      zh = JSON.parse(await readFileAsync(SHOWCASE_ZH_FILE, 'utf8'))
    } catch {
      zh = {}
    }
    showcaseCache = {
      version: raw.version ?? '',
      cases: (Array.isArray(raw.cases) ? raw.cases : []).map(item => ({
        id: String(item.id ?? ''),
        title: String(item.title ?? ''),
        titleZh: String(zh[item.id] ?? ''),
        capability: String(item.capability ?? ''),
        prompt: String(item.prompt ?? ''),
        recreate: recreateShowcaseMetadata(item),
        outputUrl: String(item.output?.url ?? ''),
        width: Number(item.output?.width ?? 0),
        height: Number(item.output?.height ?? 0),
        duration: Number(item.output?.duration_seconds ?? 0),
        params: {
          model: String(item.recorded_platform_parameters?.model ?? ''),
          quality: String(item.recorded_platform_parameters?.quality ?? ''),
          duration: item.recorded_platform_parameters?.duration ?? '',
          seed: item.recorded_platform_parameters?.seed ?? '',
          motionMode: String(item.recorded_platform_parameters?.motion_mode ?? ''),
        },
        inputs: (Array.isArray(item.inputs) ? item.inputs : []).map(input => ({
          label: String(input.label ?? ''),
          type: String(input.type ?? ''),
          url: String(input.url ?? ''),
        })),
      })),
    }
  } catch {
    showcaseCache = { version: '', cases: [] }
  }
  return showcaseCache
}


const VIDEO_RECEIPT_SCHEMA = objectSchema({
  region: { type: 'string' },
  createdAt: { type: 'string' },
  kind: { type: 'string' },
  mode: { type: 'string' },
  title: { type: 'string' },
  titleZh: { type: 'string' },
  generationParams: objectSchema({
    model: { type: 'string' },
    quality: { type: 'string' },
    duration: { type: 'number' },
    aspectRatio: { type: 'string' },
  }),
})

async function videoReceiptMetadata(record, region, idType) {
  if (!record || (record.region ?? 'global') !== region || inferIdType(record) !== idType) return undefined
  const saved = record.generationParams
  const params = compact({
    model: typeof saved?.model === 'string' && saved.model ? saved.model : undefined,
    quality: typeof saved?.quality === 'string' && saved.quality ? saved.quality : undefined,
    duration: Number.isFinite(saved?.duration) && saved.duration > 0 ? saved.duration : undefined,
    aspectRatio: typeof saved?.aspectRatio === 'string' && ASPECT_RATIOS.includes(saved.aspectRatio) ? saved.aspectRatio : undefined,
  })
  const recipe = record.kind === 'generate' ? getRecreateRecipe(record.showcaseId) : undefined
  const example = recipe?.mode === record.mode && recipe !== undefined
    ? (await showcaseData()).cases?.find(item => item.id === recipe.caseId && item.recreate?.mode === recipe.mode)
    : undefined
  const metadata = compact({
    region, createdAt: typeof record.createdAt === 'string' ? record.createdAt : undefined,
    kind: typeof record.kind === 'string' && record.kind ? record.kind : undefined,
    mode: typeof record.mode === 'string' && record.mode ? record.mode : undefined,
    title: example?.title || undefined,
    titleZh: example?.titleZh || undefined,
    generationParams: Object.keys(params).length ? params : undefined,
  })
  return Object.keys(metadata).length ? metadata : undefined
}



// Same local history file, scoped to the verified account. A submission may
// precede the first balance read. Keep a local connection digest for that case
// and never send it through the bridge. No extra Platform requests are needed.
function historyScope(connection) {
  return createHash('sha256').update(JSON.stringify([
    'pixverse-history-v1', connection.baseUrl, connection.region, connection.apiKey,
  ])).digest('hex')
}

function historyOwner(connection) {
  const scope = historyScope(connection)
  const accountId = accountCache.scope === scope ? accountCache.value?.accountId : null
  return accountId ? { accountId } : { historyScope: scope }
}

function belongsTo(task, owner) {
  if (task.accountId) return owner?.accountId != null && String(task.accountId) === String(owner.accountId)
  return Boolean(owner?.scope && task.historyScope === owner.scope)
}

// The last verified owner allows read-only review after local key removal.
async function panelOwner(config, region, key, summary) {
  const file = expandHome(config.historyFile) + '.' + region + '.owner'
  if (!key.configured) {
    try { return JSON.parse(await readFileAsync(file, 'utf8')) } catch { return null }
  }
  const connection = await platformConnection(config)
  const scope = historyScope(connection)
  if (connection.region !== region) return null
  if (scope !== summary.scope || !summary.account?.accountId) {
    // A temporary balance outage must not erase history for the same connection.
    const previous = await readFileAsync(file, 'utf8').then(JSON.parse).catch(() => null)
    return previous?.scope === scope ? previous : null
  }
  const owner = { scope, accountId: summary.account.accountId }
  const data = JSON.stringify(owner)
  if (await readFileAsync(file, 'utf8').catch(() => '') !== data) {
    try {
      await mkdir(dirname(file), { recursive: true })
      await writeFile(file, data, { mode: 0o600 })
    } catch { /* Read-only profiles can still show the active account. */ }
  }
  return owner
}

let accountCache = { at: 0, value: null, error: null }

/**
 * Balance for the panel header, cached briefly so polling does not spend
 * requests. A failure keeps its code so the panel can distinguish "no key"
 * from "key present but rejected".
 */
// 运行包失败不探测其他区域，等待用户主动重试。
async function accountSummary(config, allowSwitch = true) {
  const connection = await platformConnection(config).catch(() => null)
  const scope = connection ? historyScope(connection) : null
  if (scope === accountCache.scope && Date.now() - accountCache.at < 30000 && (accountCache.value !== null || accountCache.error !== null)) {
    return { scope, account: accountCache.value, error: accountCache.error }
  }
  try {
    const value = await apiBalance(config, undefined, connection ?? undefined)
    accountCache = { scope, at: Date.now(), value, error: null }
    return { scope, account: value, error: null }
  } catch (error) {
    const info = {
      code: error?.code ?? null,
      message: error instanceof Error ? error.message : String(error),
    }
    // A key pasted from the other service fails with an auth error here; probe
    // the other region once and switch when it works.
    if (allowSwitch && error?.code !== 'RUNTIME_UNAVAILABLE') {
      const current = await currentRegion(config)
      const other = current === 'cn' ? 'global' : 'cn'
      try {
        const key = await resolveKey(config)
        const probe = await probeKey(key, other)
        if (probe.ok) {
          config.budgets?.invalidate()
          await writeRegion(config, other)
          accountCache = { at: 0, value: null, error: null }
          return accountSummary(config, false)
        }
      } catch {
        // no usable key to probe with
      }
    }
    accountCache = { scope, at: Date.now(), value: null, error: info }
    return { account: null, error: info }
  }
}

// Only query a recorded ID with the current connection. Do not associate
// other legacy rows by region alone, or delay the initial state response.
function legacyLookup(config, history) {
  const attempts = new Map()
  let running = false
  return (rows, region, owner) => {
    if (running || !owner?.scope) return running
    const sorted = rows.filter(row => (row.region ?? 'global') === region)
      .sort((a,b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    const candidate = sorted.find(row => {
      if (belongsTo(row, owner)) return true
      if (row.accountId || row.historyScope || !Number.isSafeInteger(row.videoId) || inferIdType(row) !== 'video') return false
      return (attempts.get(owner.scope + ':' + row.videoId) ?? 0) <= Date.now()
    })
    if (!candidate || belongsTo(candidate, owner)) return
    const id = candidate.videoId
    const key = owner.scope + ':' + id
    running = true
    void check()
    return true

    async function check() {
      try {
        const connection = await platformConnection(config)
        if (historyScope(connection) !== owner.scope) return
        attempts.set(key, Date.now() + 300000)
        const result = await apiTask(config, id, AbortSignal.timeout(10000), connection)
        if (result.status === 'unknown' || candidate.status === 'completed' && result.status !== 'completed') return
        const current = history.get(id, connection, 'video')
        if (!current || current.accountId || current.historyScope || (current.region ?? 'global') !== region) return
        history.update(current, { accountId: owner.accountId, ...(result.url ? { url: result.url } : {}) })
      } catch {
        // No assignment on timeouts, authorization errors or missing results.
      } finally { running = false }
    }
  }
}

// DSH owns the authenticated transport and removes the routes with the plugin.
// No loopback discovery or fallback: a panel can only reach its own Host.
// 只读检查当前安装所在的 DSH profile，不扫描其他配置，绝不修改旧数据。
async function legacyInstall() {
  const dir = dirname(fileURLToPath(import.meta.url))
  const modules = dirname(dirname(dir))
  if (basename(modules) !== 'node_modules') return false
  const profile = dirname(modules)
  const oldName = '@local/dsh-pixverse'
  const oldLink = await lstat(join(modules, oldName)).catch(() => null)
  if (oldLink?.isSymbolicLink()) return true
  const manifest = await readFileAsync(join(profile, 'package.json'), 'utf8').then(JSON.parse).catch(() => null)
  if ([manifest?.dependencies, manifest?.pnpm?.overrides, manifest?.overrides].some(
    map => map && Object.hasOwn(map, oldName))) return true
  const yaml = await readFileAsync(join(profile, 'pnpm-workspace.yaml'), 'utf8').catch(() => '')
  return /^\s*['"]?@local\/dsh-pixverse['"]?\s*:/m.test(yaml)
}

// 面板仅能查询运行状态或重试初始化，不能借此触发生成。
function startBridge(ctx, config, history, ready, voiceState) {
  const legacy = legacyInstall()
  const verifyLatest = legacyLookup(config, history)
  const clientLogs = []
  let lastClientVersion = null
  function recordClientLog(message) {
    clientLogs.push({ at: new Date().toISOString(), message: String(message).slice(0, 2000) })
    if (clientLogs.length > 40) clientLogs.shift()
  }
  const reply = (status, value) => Response.json(value, {
    status, headers: { 'cache-control': 'no-store' },
  })
  const routes = {
    preferences:['GET','POST'], budget: ['GET','POST'], 'card-template': ['GET'], 'card-voices': ['GET'], 'card-asset': ['POST'], state: ['GET'],
    runtime: ['GET', 'POST'],
    key: ['GET', 'POST', 'DELETE'], region: ['POST'], log: ['GET', 'POST'],
    client: ['GET'], showcase: ['GET'], refresh: ['POST'],
  }
  for (const [name, methods] of Object.entries(routes)) {
    ctx.connection.fetch.register({
      path: '/api/pixverse/' + name, methods,
      requestBody: name === 'card-asset' ? 'streaming' : 'buffered',
      fetch: handle,
    })
  }

  // 限定当前宿主的面板操作。
  async function handle(req) {
    try {
      await ready
      const url = new URL(req.url)
      if(url.pathname==='/api/pixverse/preferences'){
        const sid=url.searchParams.get('session')
        if(req.method==='GET'){
          if(sid){
            const project=await config.projects.watch(sid,req.signal)
            return reply(200,project?{project}:{project:null,defaults:config.projects.defaults()})
          }
          return reply(200,{defaults:config.projects.defaults()})
        }
        if(req.headers.get('X-PixVerse-Action')!=='preferences')return reply(403,{})
        const body=await req.json()
        if(body.action==='settings'&&!sid)return reply(200,{defaults:config.projects.save(body.choices)})
        const scope=cardScope(await platformConnection(config))
        return reply(200,await config.projects.respond(sid,scope,body,req.signal))
      }
      if (url.pathname === '/api/pixverse/budget') {
        const sid = url.searchParams.get('session') || null
        if (sid && sid.length>512) return reply(400,{})
        const connection = await platformConnection(config)
        const scope = historyScope(connection)
        if (req.method==='GET') return reply(200,config.budgets.read(scope,sid))
        const body = await req.json()
        if (body.scope!==cardScope(connection) || req.headers.get('X-PixVerse-Action')!=='budget') return reply(409,{error:'连接已变化，请刷新。'})
        if (body.mode!=='once' && (config.budgets.busy(sid,body.mode==='day'||config.budgets.read(scope,sid).mode==='day') || body.confirmed!==true || (body.risky && body.riskAccepted!==true))) {
          return reply(409,{error:'请先完成或取消当前授权。'})
        }
        return reply(200,config.budgets.configure(scope,sid,body,body.revision))
      }
      if (url.pathname === '/api/pixverse/runtime') {
        if (req.method === 'POST' && runtimeStatus().phase === 'failed') {
          await runtimePath().catch(() => null)
          if (runtimeStatus().phase === 'ready') accountCache = { at: 0, value: null, error: null }
        }
        return reply(200, runtimeStatus())
      }
      if (url.pathname === '/api/pixverse/card-template' && req.method === 'GET') {
        const id = Number(url.searchParams.get('id'))
        const duration = Number(url.searchParams.get('duration'))
        const quality = url.searchParams.get('quality')
        if (!Number.isSafeInteger(id) || id < 1 || !Number.isInteger(duration) ||
            duration < 1 || duration > 15 || !QUALITIES.includes(quality)) return reply(400, {})
        const connection = await platformConnection(config)
        const durations = await templateLengths(config, id, req.signal, connection)
        // A 5s catalog entry can also accept 8s. Block only an explicit duration rejection.
        let invalidDuration = false
        if (durations.length && !durations.includes(duration)) {
          try {
            await apiQuote(config, { mode: 'template', templateId: id, duration, quality, effectLength: durations },
              req.signal, connection)
          } catch (error) {
            if (error.field !== 'duration') throw error
            invalidDuration = true
          }
        }
        return reply(200, { durations, invalidDuration, scope: cardScope(connection) })
      }
      if (url.pathname === '/api/pixverse/card-voices' && req.method === 'GET') {
        const scene=url.searchParams.get('scene')
        if(!['avatar','lip_sync'].includes(scene))return reply(400,{})
        const connection = await platformConnection(config)
        const voices = await sceneVoices(config, scene, connection, req.signal)
        return reply(200, { scope: cardScope(connection), voices: voices.map(({name,type}) => ({name,type})) })
      }
      if (url.pathname === '/api/pixverse/card-asset' && req.method === 'POST') {
        return await stageFile(req,config,reply)
      }
      if (url.pathname === '/api/pixverse/state' && req.method === 'GET') {
        const summary = await accountSummary(config)
        const region = await currentRegion(config)
        const all = await history.list()
        // A task belongs to the region it was submitted under; do not show or
        // refresh another region's ids against this key.
        const key = await keyStatus(config)
        const owner = await panelOwner(config, region, key, summary)
        const checkingHistory = Boolean(summary.account && owner &&
          verifyLatest(all.filter(row => row.createdAt), region, owner))
        const tasks = []
        for (const task of all) {
          if ((task.region ?? 'global') !== region) continue
          const eligible = belongsTo(task, owner)
          if (!eligible && (task.accountId || task.historyScope)) continue
          // Legacy region-only records remain in the existing task list.
          // Never promote an unattributed record on Home.
          const { historyScope: privateScope, ...row } = task
          tasks.push(eligible ? row : { ...row, homeEligible: false })
        }
        return reply(200, {
          region, generationPreferences:config.projects.defaults(),
          configuredRegion: REGIONS.has(config.region) ? config.region : 'global',
          storedRegion: await storedRegion(config),
          tasks,
          account: summary.account,
          accountError: summary.error,
          runtime: runtimeStatus(), legacyInstall: await legacy,
          voiceRevision: voiceState.revision,
          cardScope: key.configured && owner?.scope ? createHash('sha256').update('card-v1:'+owner.scope).digest('hex').slice(0,20) : undefined,
          key, checkingHistory, historyAccountId: owner?.accountId,
        })
      }
      if (url.pathname === '/api/pixverse/key' && req.method === 'GET') {
        return reply(200, { ...(await keyStatus(config)), region: await currentRegion(config) })
      }
      if (url.pathname === '/api/pixverse/key' && req.method === 'POST') {
        const body = await req.text()
        let parsed
        try {
          parsed = JSON.parse(body)
        } catch {
          return reply(400, { error: 'invalid JSON body' })
        }
        const value = typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : ''
        if (value.length < 8 || value.length > 400 || /[^\x21-\x7e]/.test(value)) {
          return reply(400, { error: 'API key must be 8-400 printable characters without spaces' })
        }
        config.budgets.invalidate()
        await mkdir(dirname(keyFilePath(config)), { recursive: true })
        await writeFile(keyFilePath(config), value, { mode: 0o600 })
        const probes = [await probeKey(value, 'global')]
        if (probes[0].code !== 'RUNTIME_UNAVAILABLE') probes.push(await probeKey(value, 'cn'))
        const winner = probes.find(probe => probe.ok)
        if (winner !== undefined) await writeRegion(config, winner.region)
        accountCache = { at: 0, value: null, error: null }
        return reply(200, {
          ok: true,
          ...(await keyStatus(config)),
          detected: winner?.region ?? null,
          probes,
          region: await currentRegion(config),
        })
      }
      if (url.pathname === '/api/pixverse/region' && req.method === 'POST') {
        const body = await req.text()
        let parsed
        try {
          parsed = JSON.parse(body)
        } catch {
          return reply(400, { error: 'invalid JSON body' })
        }
        if (!REGIONS.has(parsed.region)) {
          return reply(400, { error: 'region must be global or cn' })
        }
        config.budgets.invalidate()
        await writeRegion(config, parsed.region)
        accountCache = { at: 0, value: null, error: null }
        return reply(200, { ok: true, region: parsed.region, account: (await accountSummary(config)).account })
      }
      if (url.pathname === '/api/pixverse/key' && req.method === 'DELETE') {
        config.budgets.invalidate()
        try {
          await unlink(keyFilePath(config))
        } catch {
          // already absent
        }
        accountCache = { at: 0, value: null, error: null }
        return reply(200, { ok: true, ...(await keyStatus(config)) })
      }
      if (url.pathname === '/api/pixverse/log' && req.method === 'POST') {
        const body = await req.text()
        let message
        try {
          message = JSON.parse(body).message ?? body
        } catch {
          message = body
        }
        const match = /^client-loaded\s+(\S+)$/.exec(String(message))
        if (match !== null) lastClientVersion = match[1]
        recordClientLog(message)
        return reply(200, { ok: true })
      }
      if (url.pathname === '/api/pixverse/client' && req.method === 'GET') {
        return reply(200, { clientVersion: lastClientVersion })
      }
      if (url.pathname === '/api/pixverse/log' && req.method === 'GET') {
        return reply(200, { logs: clientLogs })
      }
      if (url.pathname === '/api/pixverse/showcase' && req.method === 'GET') {
        return reply(200, await showcaseData())
      }
      if (url.pathname === '/api/pixverse/refresh' && req.method === 'POST') {
        const id = Number(url.searchParams.get('id'))
        if (!Number.isInteger(id)) {
          return reply(400, { error: 'invalid id' })
        }
        const connection = await platformConnection(config)
        const requestedType = url.searchParams.get('idType')
        if (requestedType && !['video','task'].includes(requestedType)) {
          return reply(400, { error:'invalid task type' })
        }
        const entry = history.get(id, connection, requestedType)
        if (!entry) {
          return reply(history.hasId(id) ? 409 : 404, { error:'task not uniquely matched in this account and region', videoId:id })
        }
        const idType = inferIdType(entry)
        let patch
        if (idType === 'task') {
          const value = await apiTemplateResult(config, id, undefined, connection)
          patch = { status: value.status, url: value.urls[0] ?? '', urls: value.urls, credits: value.credits ?? entry.credits }
        } else {
          patch = await apiTask(config, id, undefined, connection)
        }
        history.update(entry, { ...patch, ...historyOwner(connection) })
        return reply(200, { videoId: id, idType, ...patch })
      }
      return reply(404, { error: 'not found' })
    } catch (error) {
      return reply(500, { error: error instanceof Error ? error.message : String(error) })
    }
  }
}

const projectIdField={type:'string',description:'ID from pixverse_project for the current production. Reuse across shots and follow-up turns.'}

// Never interrupt a quote or generation to set up preferences. Conversational
// questions about the brief are expected before the first setup.
function pastIntake(turn) {
  if(!turn)return false
  for(let i=turn.turnSeq+1;i<turn.session.seq;i++){
    const event=turn.session.eventAt(i)
    if(event?.type!=='tool/call')continue
    if(['pixverse_quote','pixverse_generate_video','pixverse_generate_batch',
      'pixverse_recreate_example'].includes(event.data?.name))return true
  }
  return false
}

// A request to discuss requirements cannot authorize a production run.
// A bare "continue" retains that restriction until the user changes the task.
function briefOnly(turn,quote=false){
  if(!turn)return false
  const text=data=>Array.isArray(data?.content)?data.content.filter(b=>b.type==='text').map(b=>b.text).join(' ').trim():''
  const continuation=/^(?:继续(?:吧|一下)?|continue|go on)[。.!！\s]*$/i
  const limited=/(?:只(?:做|收集|确认|讨论|整理)?(?:创作)?需求(?:确认)?|仅(?:做|收集|确认|讨论|整理)?(?:创作)?需求|(?:先|暂时)?(?:不要|不做|不|禁止)(?:报价[、，, ]*(?:不要|不)?)?生成(?:视频|或扣费|和扣费|[、，,。 ]|$)|\b(?:brief only|do not generate|no generation)\b)/i
  let msg=text(turn.humanMessage)
  if(msg.includes('PV1:'))return false
  if(continuation.test(msg)){
    for(let i=turn.turnSeq-1;i>=0;i--){
      const event=turn.session.eventAt(i)
      if(event?.type!=='user/message'||event.data?.source?.kind!=='user')continue
      msg=text(event.data)
      if(!continuation.test(msg))break
    }
  }
  if(quote)return /(?:不(?:要)?|禁止|暂不)报价|(?:只|仅)(?:做|确认|收集)?(?:创作)?需求|no quot(?:e|ing)/i.test(msg)
  return limited.test(msg)
}

async function chooseProject(ctx,config,exec,connection,tasks,args,explicit=false) {
  const sid=sessionId(exec)
  if(!sid){
    if(explicit||args.projectId)throw new PreflightError('NO_SESSION','需要当前会话才能使用项目偏好。')
    return {tasks}
  }
  const turn=activeUserTurn(exec)
  const turnId=turn?.turnSeq??exec.agent.session.seq??randomUUID()
  const verify=async()=>{
    ensureRecipeLive(exec.signal)
    ensureRecipeConnection(connection,await platformConnection(config))
    if(turn&&activeUserTurn(exec)?.turnSeq!==turnId)throw new PreflightError('TARGET_CHANGED','当前任务已变化，未提交。')
  }
  async function native(view){
    if(!ctx.userQuestions?.ask)throw new PreflightError('NO_ANSWERER','无法确认项目偏好，未提交。')
    const actual=resolvePlan(view,view.defaults)
    const approve='保存自动偏好',id='pixverse-project'
    const summary=[actual.model.toUpperCase(),actual.quality,actual.generateAudio?'镜头有声':'镜头无声'].join(' · ')
    const answer=await ctx.userQuestions.ask({agent:exec.agent,signal:exec.signal,questions:[{
      id,header:'生成偏好',question:'首次设置生成偏好，保存后新项目不再询问。',
      detail:'自动模式本次推荐 '+summary+'。也可输入 V7 720p 无声，保存为通用偏好。可在 PixVerse 设置中修改。',
      options:[{label:approve},{label:'取消'}],
    }]})
    const item=answer?.answers?.[0]
    if(answer?.answers?.length===1&&item?.id===id&&Array.isArray(item.selected)){
      if(item.selected.length===1&&item.selected[0]===approve&&item.custom===undefined)return view.defaults
      const parsed=!item.selected.length&&/^v([67])\s+(720p|1080p)\s+(有声|无声)$/i.exec(item.custom?.trim()??'')
      if(parsed)return {model:'v'+parsed[1],quality:parsed[2].toLowerCase(),audio:parsed[3]==='有声'?'on':'off'}
    }
    throw new PreflightError('DECLINED','已取消生成偏好设置，未提交。')
  }
  const selected=await config.projects.select({sid,scope:cardScope(connection),turn:turnId,explicit,
    projectId:args.projectId,args,tasks,late:explicit&&pastIntake(turn),signal:exec.signal,verify,native,enablePanel:config.enablePanel})
  await verify()
  return explicit||selected.tasks?selected:{...selected,tasks:applyPlan(tasks,selected.actual)}
}

export function apply(ctx, rawConfig = {}) {
  const config = normalizeConfig(rawConfig)
  const history = createHistory(config)
  const ready = history.load()
  config.projects=createProjects(join(dirname(expandHome(config.historyFile)),'pixverse-preferences.sqlite'))
  config.budgets=createBudgetBook(join(dirname(expandHome(config.historyFile)), 'pixverse-budget.sqlite'))
  const voiceState = { revision: 0 }
  if (config.enablePanel) {
    ctx.inject(['connection'], scope => startBridge(scope, config, history, ready, voiceState))
  }

  // One routing rule keeps the typed tools and direct CLI use from
  // duplicating work or spending credits twice on the same request.
  ctx.systemPrompt.section({
    name: 'pixverse:routing',
    order: 3050,
    text: [
      'When the user sends a PixVerse PV1: card, call pixverse_recreate_example exactly once with only the SC-xx or PV-xx caseId from its first line. Never reconstruct its parameters or issue separate uploads or submissions. Report every returned videoIds entry.',
      'For a new production, clarify missing creative details conversationally in the user’s language. Ask in chat about subject, message, format, final length, style, music, narration and captions only as needed. Do not turn the creative brief into a plugin form, repeat answered questions or ask for model settings in chat. If the user delegates creative choices, make them.',
      'For requirements-only conversations, stay in chat. Do not call pixverse_project, quote or generation tools. A short continue after a brief-only request keeps those limits. Never say the creative brief failed or needs approval because a preference was skipped.',
      'When the user actually wants to produce a new video and the brief is clear, call pixverse_project before storyboarding to resolve saved generation preferences. Only first-time users see a setup card. Do not ask for preference confirmation again or pause for a recap. Use projectId across shots and follow-ups. Final runtime is not clip duration. Music, narration and captions are separate from clip audio. Respect planning-only requests. A planningOnly result means continue with the brief or storyboard in chat without generating, asking again or charging. Stop paid actions on cancellation. Skip setup for quotes, standalone shots, edits, existing projects and manual creation cards.',
      'Before making ANY statement about fees, confirmation, or whether credits will be spent, check pixverse_budget(action=status). Only quoting is free. Never promise a second confirmation or say generation will not charge when an allowance is active. In that case explain BEFORE submission that generation will use the authorized daily or session budget automatically. No extra approval question is needed.',
      'Use billingNotice in the user’s language. A quote is an estimate. An automatic budget check is NOT a new user confirmation. After submission report the authorization source, credits from the provider receipts and remaining budget. Never call estimated totalCredits the actual charge, and never say the user confirmed an amount they did not confirm. Preserve requested durations.',
      'After planning, check budget and quotes. If already authorized and covered, proceed without another question. Only request more if the planned charge exceeds the available allowance. Without prior authorization use the normal fee card.',
      'V7 does not support negativePrompt. Omit it for V7 and describe desired visuals in the positive prompt.',
      'Use pixverse_budget(action=request,mode=session or day,limit=total credits) before generation only for an explicit budget request. Never infer authorization from a prompt. The user must approve in DSH. If a budget pauses or runs out, stop paid actions and report the required amount. Do not repeat a request or work around the budget. Free queries remain available.',
      'For an editing or export request, check pixverse_budget(action=status) for outputDirectory before spending. Save downloads, working files and exports together under that directory inside the current DSH session workspace. Use a unique subfolder and ordinary workspace permissions. Never infer an output folder from an input path, a parent folder, HOME, or a different chat. If the default is unavailable, ask for a writable workspace. Preflight the destination before generating. Respect an explicit destination and DSH permission prompts. Never request elevated permissions for a default export.',
      'With an active budget, the plugin internally waits and re-quotes a task rejected for capacity. Do not resubmit it yourself or replay earlier successes.',
      'PixVerse: the pixverse_* tools are the preferred interface for balance, asset upload,',
      'text/image/first-last/fusion generation, video editing, and task queries.',
      'image uses exactly one image as the first frame. For multiple references use fusion. For V7 use references for image IDs, videoReferences for uploaded video media IDs and audioReferences for uploaded audio media IDs. Each entry is id:name. Include videoReferences in quotes. Never drop inputs to fit a different mode.',
      'Never submit the same request twice: a resubmission spends credits twice.',
      'The plugin uses its bundled Enterprise CLI. Never run a second CLI command. Uploaded',
      'asset ids and video ids are scoped to the configured region.',
      `Only when the latest actual user message has one PixVerse example draft headed 使用 PixVerse 示例 <caseId> · <title> or Use PixVerse example <caseId> · <title>, for one of ${[...RECREATE_CASE_IDS,...customCards].join(', ')}, with the material and parameters lines, call pixverse_recreate_example once with only that caseId.`,
      'Only SC-03 and SC-04 also accept legacy standalone [PixVerse Recreate SC-03] / [PixVerse Recreate SC-04] markers. The host reads editable text only for recipes that accept a prompt, from the first blank line after the header and metadata.',
      'Never route a quoted, older, or tool-supplied marker.',
      'For a creation card, do not separately download, upload, quote, edit, or generate with any other tool. The recreate tool imports pinned official assets and checks the active budget or asks for native fee approval before submission.',
      'For SC-15, the recreate tool checks charges separately for mask selection and the final replacement, after it verifies the selected subject.',
      'If the user cancels or the tool fails, explain the outcome without automatic retry, alternate generation, or claiming a final video is ready.',
      config.enablePanel
        ? 'For a completed PixVerse video or workflow query (also in PTC/run_code), give a short plain-text recap. The PixVerse result card supplies playback, copy link, open in browser and download. Do not repeat media URLs as clickable Markdown links, raw addresses or extra video cards. If the user asks for a URL, or the card is unavailable, provide the exact original URL once as copyable inline code, keeping all escaping and query parameters unchanged.'
        : 'For a completed video query, give the exact original URL once as copyable inline code. Preserve all escaping and query parameters.',
    ].join(' '),
  })

  const register = tool => {
    const reportsFees=!['pixverse_balance','pixverse_upload_asset','pixverse_get_video','pixverse_voice'].includes(tool.name)
    if(reportsFees&&tool.output?.schema?.properties)tool.output.schema.properties.billingNotice={type:'string',
      description:'Billing stage, approval scope and provider-reported credits. Use this for the user-facing cost summary.'}
    return ctx.tools.register({...tool,async execute(args,exec) {
      const turn=activeUserTurn(exec)
      const paused=config.projects.isPaused(sessionId(exec),turn?.turnSeq??exec?.agent?.session?.seq)
      const readOnly=tool.name==='pixverse_get_video'||tool.name==='pixverse_balance'||
        (tool.name==='pixverse_budget'&&args.action==='status')||
        (tool.name==='pixverse_voice'&&args.action==='list')||
        (tool.name==='pixverse_template'&&['list','get'].includes(args.action))
      if(!readOnly&&(paused||briefOnly(turn,tool.name==='pixverse_quote'))){
        const message='保留已沟通的创作需求，继续在对话中确认或规划即可。本轮不提交生成，无需重新确认需求。'
        if(tool.name==='pixverse_project')return {planningOnly:true,message}
        throw new PreflightError('PLANNING_ONLY',message)
      }
      if (!['pixverse_budget','pixverse_recreate_example','pixverse_balance','pixverse_get_video','pixverse_quote'].includes(tool.name)
          && !(tool.name==='pixverse_template' && args.action!=='generate') && userCard(exec)?.text.includes('PV1:')) {
        throw new PreflightError('CARD_REQUIRED','创作卡只允许用 pixverse_recreate_example 读取原始参数，未提交')
      }
      const charges=[]
      const value=await chargeReports.run(charges,()=>tool.execute(args,exec))
      return charges.length?{billingNotice:receiptNotice(charges),...value}:value
    }})
  }
  const record = async task => {
    const saved = await ready.then(() => history.record(task)).catch(() => false)
    if (saved) return
    const label = task.idType === 'task' ? '任务 ID' : '视频 ID'
    const accepted = {videoId:task.videoId, idType:task.idType, region:task.region, credits:task.credits}
    throw new PreflightError('HISTORY_WRITE_FAILED',
      '平台已受理，'+label+' '+task.videoId+'。本地历史保存失败，请保留此 ID 查询，勿重新提交。',
      { accepted, historySaved:false, unknown:false })
  }

  const submitRecordedGeneration = async ({ endpoint, payload, mode, prompt }, signal, accept) => {
    const connection = await platformConnection(config)
    const value = await apiSubmit(config, endpoint, payload, signal, connection)
    accept?.(value)
    const createdAt = new Date().toISOString()
    const originalInputs = await submittedOriginalInputs(config, connection, payload)
    await record({
      ...historyOwner(connection),
      videoId: value.videoId,
      idType: 'video',
      kind: 'generate',
      mode,
      prompt,
      status: 'submitted',
      credits: value.credits,
      region: connection.region,
      createdAt,
      generationParams: submittedGenerationParams(payload),
      originalInputs,
    })
    return { ...value, region: connection.region }
  }

  register({
    name:'pixverse_budget',
    description:'Read outputDirectory for workspace-local editing and export. Check PixVerse spending or request an explicitly specified total budget. Native user approval is mandatory. Daily renewal and unquoted spending are off by default. Use status for reads.',
    parameters:objectSchema({
      action:{type:'string',enum:['status','request']},
      mode:{type:'string',enum:['session','day']},
      limit:{type:'integer',minimum:1,description:'Total credit ceiling including prior usage in this budget.'},
    },['action']),
    output:{schema:{type:'object',additionalProperties:true},render:(_args,value)=>text(value)},
    presentCall:()=>({card:'generic',title:'PixVerse · 积分预算',kind:'execute'}),
    presentResult:(_args,result)=>({card:'generic',title:'PixVerse · 积分预算',content:summaryContent(result.content)}),
    async execute(args,exec){
      const connection=await platformConnection(config)
      const access=spending(ctx,config,exec,connection)
      if(!access) throw new PreflightError('NO_SESSION','需要已建立的会话才能设置预算。')
      const describe=async status=>({billingNotice:spendingNotice(status),...status,outputDirectory:await workspaceOutput(exec)})
      if(args.action==='status')return describe(access.status())
      if(args.action!=='request') throw new Error('Invalid budget action')
      if(!ctx.userQuestions?.ask)throw new PreflightError('NO_ANSWERER','无法发起预算授权。')
      return describe(await access.request({mode:args.mode,limit:args.limit}))
    },
  })

  register({
    name: 'pixverse_balance',
    description: 'Read the PixVerse account credit balance for the configured region and key. Free query, no generation.',
    parameters: objectSchema({}),
    output: {
      schema: objectSchema({
        region: { type: 'string', description: 'Configured region.' },
        accountId: { type: 'integer', description: 'PixVerse account id.' },
        credits: { type: 'integer', description: 'Remaining package credits.' },
        traceId: { type: 'string', description: 'Ai-trace-id of the request.' },
      }, ['region', 'accountId', 'credits', 'traceId']),
      render: (_args, value) => text(value),
    },
    presentCall: () => ({ card: 'generic', title: 'PixVerse · check balance', kind: 'fetch' }),
    presentResult: (_args, result) => ({ card: 'generic', title: 'PixVerse · balance', content: summaryContent(result.content) }),
    async execute(_args, exec) {
      const region = await currentRegion(config)
      const value = await apiBalance(config, exec.signal)
      return { region, ...value }
    },
  })

  register({
    name: 'pixverse_upload_asset',
    description: 'Upload a local image or a video/audio file to PixVerse and return its upload id. Uploads are free and are required before referencing local files in generation.',
    parameters: objectSchema({
      kind: { type: 'string', enum: ['image', 'media'], description: 'image for pictures, media for video or audio.' },
      path: { type: 'string', description: 'Absolute path, or a ~ path, of the local file.' },
    }, ['kind', 'path']),
    output: {
      schema: objectSchema({
        kind: { type: 'string' },
        id: { type: 'integer', description: 'img_id for image uploads, media_id for media uploads.' },
        url: { type: 'string', description: 'Public URL of the uploaded asset.' },
        traceId: { type: 'string', description: 'Ai-trace-id of the upload request.' },
      }, ['kind', 'id', 'url', 'traceId']),
      render: (_args, value) => text(value),
    },
    presentCall: args => ({
      card: 'generic',
      title: `PixVerse · upload ${args.kind ?? 'asset'}`,
      kind: 'fetch',
      rawInput: args.path,
    }),
    async execute(args, exec) {
      const absolute = expandHome(args.path)
      try {
        await access(isAbsolute(absolute) ? absolute : join(process.cwd(), absolute))
      } catch {
        throw new Error(`local file not readable: ${absolute}`)
      }
      const value = await apiUpload(config, args.kind, absolute, exec.signal)
      return { kind: args.kind, ...value }
    },
  })

  register({
    name:'pixverse_project',
    description:'Only for a new production, never for a requirements-only conversation. Resolve global preferences after the conversation and before storyboarding. Saved preferences apply silently. Only unset defaults trigger setup. This does not generate media or authorize fees.',
    parameters:objectSchema({
      aspectRatio:{type:'string',enum:projectRatios,description:'Aspect ratio agreed in chat, if specified.'},
      model:{type:'string',enum:['v6','v7']},
      quality:{type:'string',enum:['720p','1080p']},
      generateAudio:{type:'boolean',description:'Recommend generated clip audio separately from music added in editing.'},
    }),
    output:{schema:{type:'object',additionalProperties:true},render:(_args,value)=>text(value)},
    presentCall:()=>({card:'generic',title:'PixVerse · 生成偏好',kind:'read'}),
    presentResult:(_args,result)=>({card:'generic',title:'PixVerse · 生成偏好',content:summaryContent(result.content)}),
    async execute(args,exec){
      const connection=await platformConnection(config)
      const project=await chooseProject(ctx,config,exec,connection,[],args,true)
      if(project.planningOnly)return project
      return {projectId:project.projectId,...project.actual}
    },
  })

  register({
    name: 'pixverse_generate_video',
    description: 'Submit one PixVerse video generation task and return its video_id immediately. This spends credits and does not poll; query with pixverse_get_video. modes: text (prompt only), image (one uploaded imageId), first_last (firstFrameImageId and lastFrameImageId), fusion (prompt with references like "123:person" and @person mentions). Defaults: model v6, quality 720p, duration 5s, audio off; state a different model or generateAudio in the conversation when needed.',
    parameters: objectSchema({
      projectId:projectIdField,
      mode: { type: 'string', enum: ['text', 'image', 'first_last', 'fusion'], description: 'Generation mode.' },
      prompt: { type: 'string', description: 'Positive prompt. Required except for image mode, where it is optional.' },
      imageId: { type: 'integer', description: 'Uploaded img_id for image mode.' },
      firstFrameImageId: { type: 'integer', description: 'Uploaded first-frame img_id for first_last mode.' },
      lastFrameImageId: { type: 'integer', description: 'Uploaded last-frame img_id for first_last mode.' },
      ...referenceSchema,
      references: {
        type: 'array',
        items: { type: 'string' },
        description: 'Fusion references, one per asset, formatted "<imgId>:<refName>". Mention them in the prompt as @refName followed by a space.',
      },
      duration: { type: 'integer', description: 'Seconds; platform limits depend on the model.' },
      quality: { type: 'string', enum: QUALITIES, description: 'Output resolution.' },
      model: { type: 'string', description: 'PixVerse model id; defaults to v6.' },
      aspectRatio: { type: 'string', enum: ASPECT_RATIOS, description: 'Output aspect ratio.' },
      negativePrompt: { type: 'string', description: 'V6 only. Omit for V7.' },
      seed: { type: 'integer', description: 'Optional seed.' },
      generateAudio: { type: 'boolean', description: 'Generate audio for the output; maps to generate_audio_switch. Omit to keep the platform default (off); true and false are sent explicitly.' },
    }, ['mode']),
    output: {
      schema: objectSchema({
        mode: { type: 'string' },
        videoId: { type: 'integer' },
        credits: { type: 'integer' },
        region: { type: 'string' },
        traceId: { type: 'string', description: 'Ai-trace-id of the generation request.' },
      }, ['mode', 'videoId', 'credits', 'region', 'traceId']),
      render: (_args, value) => text(value),
    },
    presentCall: args => ({
      card: 'generic',
      title: `PixVerse · ${args.mode ?? 'generate'} video`,
      kind: 'execute',
      rawInput: args.prompt ?? args.imageId ?? args.references,
    }),
    presentResult: (args, result) => ({
      card: 'generic',
      title: args.mode === 'image' ? 'PixVerse · image to video' : `PixVerse · ${args.mode ?? 'text'} to video`,
      content: summaryContent(result.content),
    }),
    async execute(args, exec) {
      const connection=await platformConnection(config)
      const plan=await chooseProject(ctx,config,exec,connection,[args],args)
      args=plan.tasks[0]
      const { endpoint, payload, prompt } = buildGenerationRequest(args)
      const value = await runConfirmed(ctx, config, exec, {
        scene: `生成 ${args.mode}`,
        quote: {
          mode: QUOTE_MODE[args.mode], videoReferences: payload.video_references,
          model: payload.model,
          quality: args.quality ?? '720p',
          duration: args.duration ?? 5,
          generateAudio: args.generateAudio,
          materials: args.mode === 'image'
            ? [`img ${args.imageId}`]
            : args.mode === 'first_last'
              ? [`img ${args.firstFrameImageId}`, `img ${args.lastFrameImageId}`]
              : args.mode === 'fusion'
                ? referenceLabels(payload)
                : [],
        },
        params: { endpoint, payload },
        run: () => submitRecordedGeneration({ endpoint, payload, mode: args.mode, prompt }, exec.signal),
      },connection)
      return { mode: args.mode, ...value }
    },
  })

  register({
    name: 'pixverse_recreate_example',
    description: 'Execute one PixVerse PV1 creation card or official example from the latest user draft with its material and parameters lines. Imports the pinned originals and uses any editable text from that draft. Covered tasks submit automatically and incur charges within the active budget. Otherwise ask for native approval. SC-15 selection and replacement are billed separately.',
    parameters: objectSchema({
      caseId: { type: 'string', enum: [...RECREATE_CASE_IDS,...customCards], description: 'Case ID from the actual user marker. The host reads the original message directly.' },
    }, ['caseId']),
    output: {
      schema: objectSchema({
        caseId: { type: 'string' },
        mode: { type: 'string' },
        videoId: { type: 'integer' },
        credits: { type: 'integer' },
        videoIds: {type:'array',items:{type:'integer'}},
        maskCredits: { type: 'number', description: 'Reported credits for the separately approved mask-selection step, when present.' },
        region: { type: 'string' },
        traceId: { type: 'string' },
      }, ['caseId', 'mode', 'videoId', 'credits', 'region', 'traceId']),
      render: (_args, value) => text(value),
    },
    presentCall: () => ({ card: 'generic', title: 'PixVerse · 复刻示例', kind: 'execute' }),
    presentResult: (_args, result) => ({ card: 'generic', title: 'PixVerse · 复刻示例', content: summaryContent(result.content) }),
    async execute(args, exec) {
      const { batch, owner, value, prompt, kind, historyMode, generationParams, originalInputs, maskSelection } = await executeRecreateRecipe(ctx, config, args, exec, record)
      if (batch) return {...value,videoIds:batch.map(item=>item.videoId),credits:batch.reduce((sum,item)=>sum+item.credits,0)}
      await record({
        ...owner,
        videoId: value.videoId,
        idType: 'video',
        kind,
        mode: historyMode,
        showcaseId: value.caseId.startsWith('SC-') ? value.caseId : undefined,
        prompt,
        status: 'submitted',
        credits: value.credits,
        region: value.region,
        createdAt: new Date().toISOString(),
        generationParams,
        originalInputs,
        maskSelection,
      })
      return value
    },
  })

  register({
    name: 'pixverse_edit_video',
    description: 'Submit one PixVerse video editing task and return its video_id immediately. This spends credits and does not poll. operations: extend (needs prompt), expand (needs aspectRatio), upscale, mimic (needs imageId), sound_effect (needs soundEffectContent), swap (needs keyframeId, maskId and imageId). Provide exactly one source. extend also accepts generateAudio; other operations do not forward it.',
    parameters: objectSchema({
      operation: { type: 'string', enum: ['extend', 'expand', 'upscale', 'mimic', 'sound_effect', 'swap'], description: 'Editing operation.' },
      sourceVideoId: { type: 'integer', description: 'A previously generated video_id.' },
      sourceMediaId: { type: 'integer', description: 'A media_id from uploading a video.' },
      prompt: { type: 'string', description: 'Editing prompt for extend.' },
      imageId: { type: 'integer', description: 'Uploaded img_id for mimic or swap.' },
      keyframeId: { type: 'integer', description: 'Keyframe id returned by pixverse_mask, for swap.' },
      maskId: { type: 'string', description: 'Mask id returned by pixverse_mask, for swap.' },
      aspectRatio: { type: 'string', description: 'Target aspect ratio for expand, for example 16:9.' },
      soundEffectContent: { type: 'string', description: 'Sound description for sound_effect.' },
      originalSound: { type: 'boolean', description: 'Keep the original audio track for sound_effect.' },
      quality: { type: 'string', enum: QUALITIES, description: 'Output resolution for extend, expand, mimic, and swap. Not applicable to upscale or sound_effect.' },
      duration: { type: 'integer', description: 'Extension length in seconds for extend.' },
      model: { type: 'string', description: 'Model id for extend.' },
      generateAudio: { type: 'boolean', description: 'Generate audio for extend only; maps to generate_audio_switch. Omit to keep the platform default (off); true and false are sent explicitly.' },
      seed: { type: 'integer', description: 'Optional seed.' },
    }, ['operation']),
    output: {
      schema: objectSchema({
        operation: { type: 'string' },
        videoId: { type: 'integer' },
        credits: { type: 'integer' },
        region: { type: 'string' },
        traceId: { type: 'string', description: 'Ai-trace-id of the edit request.' },
      }, ['operation', 'videoId', 'credits', 'region', 'traceId']),
      render: (_args, value) => text(value),
    },
    presentCall: args => ({
      card: 'generic',
      title: `PixVerse · ${(args.operation ?? 'edit').replace('_', ' ')} video`,
      kind: 'edit',
      rawInput: args.prompt ?? args.soundEffectContent,
    }),
    async execute(args, exec) {
      const operationLabel = EDIT_OPERATIONS.get(args.operation)
      if (operationLabel === undefined) throw new Error(`unsupported operation: ${args.operation}`)
      const source = sourcePayload(args)
      const prompt = (args.prompt ?? '').trim()
      let endpoint
      let payload
      switch (args.operation) {
        case 'extend':
          if (prompt === '') throw new Error('prompt is required for extend')
          endpoint = 'video/extend/generate'
          payload = { ...source, ...generationPayload({ ...args, prompt }) }
          break
        case 'expand':
          if (!args.aspectRatio) throw new Error('aspectRatio is required for expand')
          endpoint = 'video/expand/generate'
          payload = { ...source, aspect_ratio: args.aspectRatio, quality: args.quality ?? '720p' }
          break
        case 'upscale':
          endpoint = 'video/upscale/generate'
          payload = compact({ ...source, seed: args.seed })
          break
        case 'mimic':
          if (args.imageId === undefined) throw new Error('imageId is required for mimic')
          endpoint = 'video/mimic/generate'
          payload = { ...source, img_id: positiveInteger(args.imageId, 'imageId'), quality: args.quality ?? '720p' }
          break
        case 'sound_effect':
          if (!args.soundEffectContent) throw new Error('soundEffectContent is required for sound_effect')
          endpoint = 'video/sound_effect/generate'
          payload = compact({
            ...source,
            sound_effect_content: args.soundEffectContent,
            original_sound_switch: args.originalSound === undefined ? undefined : args.originalSound === true,
            seed: args.seed,
          })
          break
        case 'swap': {
          if (args.keyframeId === undefined) throw new Error('keyframeId is required for swap')
          if (!args.maskId) throw new Error('maskId is required for swap')
          if (args.imageId === undefined) throw new Error('imageId is required for swap')
          endpoint = 'video/swap/generate'
          payload = {
            ...source,
            keyframe_id: args.keyframeId,
            mask_id: String(args.maskId),
            img_id: positiveInteger(args.imageId, 'imageId'),
            quality: args.quality ?? '540p',
            ...compact({ seed: args.seed }),
          }
          break
        }
        default:
          throw new Error(`unsupported operation: ${args.operation}`)
      }
      const connection = await platformConnection(config)
      const value = await runScenarioConfirmed(ctx, config, exec, operationLabel, connection, args.operation === 'sound_effect' ? 'sound' : args.operation, payload,
        () => apiSubmit(config, endpoint, payload, exec.signal, connection))
      const { region } = connection
      await record({
        ...historyOwner(connection),
        videoId: value.videoId,
        idType: 'video',
        kind: 'edit',
        mode: args.operation,
        prompt,
        status: 'submitted',
        credits: value.credits,
        region,
        createdAt: new Date().toISOString(),
      })
      return { operation: args.operation, ...value, region }
    },
  })

  register({
    name: 'pixverse_quote',
    description: 'Get free credit estimates for one or more planned tasks. Returns per-item credits, the total estimate, and availability; a failed or unsupported quote is reported explicitly, never as 0. Does not confirm or submit anything.',
    parameters: objectSchema({
      projectId:projectIdField,
      tasks: {
        type: 'array',
        items: objectSchema({
          mode: { type: 'string', enum: ['t2v', 'i2v', 'f2v', 'fusion', 'template'], description: 'Quote mode; template requires templateId.' },
          model: { type: 'string', description: 'PixVerse model id; defaults to v6.' },
          quality: { type: 'string', enum: QUALITIES, description: 'Output resolution; defaults to 720p.' },
          duration: { type: 'integer', description: 'Seconds; defaults to 5.' },
          generateAudio: { type: 'boolean', description: 'Audio switch used by the quote; omit for the platform default (off).' },
          ...referenceSchema,
          templateId: { type: 'integer', description: 'Template id for mode=template.' },
        }, ['mode']),
        description: 'Planned tasks to estimate, in order.',
      },
    }, ['tasks']),
    output: {
      schema: objectSchema({
        items: {
          type: 'array',
          items: objectSchema({
            index: { type: 'integer' },
            scene: { type: 'string' },
            supported: { type: 'boolean' },
            credits: { type: 'integer' },
            can_generate: { type: 'boolean' },
            error: { type: 'string' },
            traceId: { type: 'string' },
          }, ['index', 'scene', 'supported']),
        },
        totalCredits: { type: 'integer' },
        allSupported: { type: 'boolean' },
        traceId: { type: 'string' },
      }, ['items', 'totalCredits', 'allSupported', 'traceId']),
      render: (_args, value) => text(value),
    },
    presentCall: () => ({ card: 'generic', title: 'PixVerse · quote', kind: 'read' }),
    presentResult: (_args, result) => ({ card: 'generic', content: summaryContent(result.content) }),
    async execute(args, exec) {
      const tasks = Array.isArray(args.tasks) ? args.tasks : []
      if (tasks.length === 0) throw new Error('tasks must contain at least one quote')
      const connection=await platformConnection(config)
      let quotes=tasks
      if(args.projectId){
        const modes={t2v:'text',i2v:'image',f2v:'first_last',fusion:'fusion'}
        if(tasks.some(t=>!Object.hasOwn(modes,t.mode)))throw Error('Unsupported project quote mode')
        const plan=await chooseProject(ctx,config,exec,connection,tasks.map(t=>({...t,mode:modes[t.mode]})),args)
        quotes=plan.tasks.map((t,i)=>({...t,mode:tasks[i].mode}))
      }
      const items = []
      let totalCredits = 0
      let traceId = ''
      for (const [index, task] of quotes.entries()) {
        try {
          const value = await apiQuote(config, quoteTaskFromArgs(task), exec.signal,connection)
          if (typeof value.credits !== 'number' || !Number.isFinite(value.credits) || value.credits < 0) {
            throw new Error('报价缺失或非法')
          }
          if (value.can_generate !== true) throw new Error('当前余额或权益不可用')
          traceId = value.traceId
          items.push({ index, scene: task.mode, supported: true, credits: value.credits, can_generate: value.can_generate, traceId: value.traceId })
          totalCredits += value.credits
        } catch (error) {
          items.push({ index, scene: task.mode, supported: false, error: String(error?.message ?? error) })
        }
      }
      const allSupported=items.every(item=>item.supported)
      ensureRecipeConnection(connection,await platformConnection(config))
      const status=spending(ctx,config,exec,connection)?.status()
      return {billingNotice:spendingNotice(status,allSupported?totalCredits:null),items,totalCredits,allSupported,traceId}
    },
  })

  register({
    name: 'pixverse_generate_batch',
    description: 'Submit a fixed batch plan: quote every task, then submit sequentially. With an active budget, covered tasks charge automatically without another confirmation. Otherwise ask for approval once. Use billingNotice for the receipt total. Do not retry failures automatically. Supports text, image, first_last and fusion tasks.',
    parameters: objectSchema({
      projectId:projectIdField,
      tasks: {
        type: 'array',
        items: objectSchema({
          mode: { type: 'string', enum: ['text', 'image', 'first_last', 'fusion'], description: 'Generation mode.' },
          prompt: { type: 'string', description: 'Positive prompt; optional for image mode.' },
          imageId: { type: 'integer', description: 'Uploaded img_id for image mode.' },
          firstFrameImageId: { type: 'integer', description: 'Uploaded first-frame img_id for first_last mode.' },
          lastFrameImageId: { type: 'integer', description: 'Uploaded last-frame img_id for first_last mode.' },
          ...referenceSchema,
          references: { type: 'array', items: { type: 'string' }, description: 'Fusion references, one per asset, "<imgId>:<refName>".' },
          model: { type: 'string', description: 'PixVerse model id; defaults to v6.' },
          quality: { type: 'string', enum: QUALITIES, description: 'Output resolution; defaults to 720p.' },
          duration: { type: 'integer', description: 'Seconds; defaults to 5.' },
          aspectRatio: { type: 'string', enum: ASPECT_RATIOS, description: 'Output aspect ratio.' },
          negativePrompt: { type: 'string', description: 'V6 only. Omit for V7.' },
          seed: { type: 'integer', description: 'Optional seed.' },
          generateAudio: { type: 'boolean', description: 'Audio switch; omit for the platform default (off).' },
        }, ['mode']),
        description: 'Fixed tasks in submission order.',
      },
    }, ['tasks']),
    output: {
      schema: objectSchema({
        status: { type: 'string' },
        totalCredits: { type: 'integer', description:'Estimated total. See billingNotice for the actual receipt total.' },
        region: { type: 'string' },
        items: {
          type: 'array',
          items: objectSchema({
            videoId: { type: 'integer' },
            credits: { type: 'integer' },
            mode: { type: 'string' },
            traceId: { type: 'string' },
          }, ['videoId', 'credits', 'mode', 'traceId']),
        },
      }, ['status', 'totalCredits', 'region', 'items']),
      render: (_args, value) => text(value),
    },
    presentCall: () => ({ card: 'generic', title: 'PixVerse · batch generate', kind: 'execute' }),
    presentResult: (_args, result) => ({ card: 'generic', content: summaryContent(result.content) }),
    async execute(args, exec) {
      const tasks = Array.isArray(args.tasks) ? args.tasks : []
      if (tasks.length === 0) throw new Error('tasks must contain at least one generation')
      const connection=await platformConnection(config)
      const plan=await chooseProject(ctx,config,exec,connection,tasks,args)
      const accept = uniqueBatchReceipts()
      const plans = plan.tasks.map((task, index) => {
        const { endpoint, payload, prompt } = buildGenerationRequest(task)
        return {
          id: `task-${index + 1}`,
          scene: `生成 ${task.mode}`,
          quote: {
            mode: QUOTE_MODE[task.mode], videoReferences: payload.video_references,
            model: payload.model,
            quality: task.quality ?? '720p',
            duration: task.duration ?? 5,
            generateAudio: task.generateAudio,
            materials: task.mode === 'image'
              ? [`img ${task.imageId}`]
              : task.mode === 'first_last'
                ? [`img ${task.firstFrameImageId}`, `img ${task.lastFrameImageId}`]
                : task.mode === 'fusion'
                  ? referenceLabels(payload)
                  : [],
          },
          params: { endpoint, payload },
          run: () => submitRecordedGeneration({ endpoint, payload, mode: task.mode, prompt }, exec.signal, accept),
        }
      })
      let outcome
      try {
        outcome = await runConfirmedBatch(ctx, config, exec, plans,connection)
      } catch (error) {
        const detail = error instanceof PreflightError ? error.detail : undefined
        const hasStructured = detail !== undefined && (Array.isArray(detail.submitted) || detail.failed !== undefined || Array.isArray(detail.notSubmitted))
        if (error instanceof PreflightError && hasStructured) {
          const committed = (detail.submitted ?? [])
            .map(item => `${item.id} video=${item.result?.videoId ?? '-'} trace=${item.result?.traceId ?? '-'}`)
            .join('; ')
          const failed = detail.failed
            ? `${detail.failed.id}（${({ not_submitted: '未提交', rejected: '服务端拒绝' })[detail.failed.submissionState] ?? '结果未知'}${detail.failed.traceId ? ` trace=${detail.failed.traceId}` : ''}，不自动重试）`
            : '无'
          const remaining = Array.isArray(detail.notSubmitted) && detail.notSubmitted.length > 0 ? detail.notSubmitted.join(', ') : '无'
          throw new PreflightError(error.code, `${error.message}｜已提交：${committed}｜失败：${failed}｜未提交：${remaining}`, error.detail)
        }
        throw error
      }
      const region = outcome.submitted[0].result.region
      const items = outcome.submitted.map((entry, index) => {
        const value = entry.result
        return { videoId: value.videoId, credits: value.credits, mode: tasks[index].mode, traceId: value.traceId }
      })
      return { status: 'submitted', totalCredits: outcome.totalCredits, region, items }
    },
  })

  register({
    name: 'pixverse_get_video',
    description: 'Query one PixVerse video task once and return its status and output URL when ready. Never regenerates and never polls.',
    parameters: objectSchema({
      videoId: { type: 'integer', description: 'The video_id returned by a generation or edit call.' },
    }, ['videoId']),
    output: {
      schema: objectSchema({
        videoId: { type: 'integer' },
        status: { type: 'string', description: 'Platform task status.' },
        url: { type: 'string', description: 'Output URL, empty while the task is still running.' },
        credits: { type: 'integer', description: 'Credits reported for the task.' },
        traceId: { type: 'string', description: 'Ai-trace-id of the query request.' },
        poster: { type: 'string', description: 'Poster URL when the Platform explicitly returned one.' },
        failureReason: { type: 'string', description: 'Failure reason when the Platform explicitly returned one.' },
        receipt: VIDEO_RECEIPT_SCHEMA,
      }, ['videoId', 'status', 'url', 'credits', 'traceId']),
      render: (_args, value) => text(value),
    },
    presentCall: args => ({
      card: 'generic',
      title: `PixVerse · query video ${args.videoId ?? ''}`.trim(),
      kind: 'read',
    }),
    presentResult: (args, result) => presentVideoQuery(args, result, false, config.enablePanel),
    async execute(args, exec) {
      const id = positiveInteger(args.videoId, 'videoId')
      const connection = await platformConnection(config)
      const task = await apiTask(config, id, exec.signal, connection)
      const { traceId, ...patch } = task
      await ready
      const record = history.get(id, connection, 'video')
      const receipt = await videoReceiptMetadata(record, connection.region, 'video')
      if (record && (record.region ?? 'global') === connection.region && inferIdType(record) === 'video') history.update(record, patch)
      return compact({ videoId: id, ...patch, traceId, receipt })
    },
  })

  register({
    name: 'pixverse_template',
    description: 'Work with PixVerse video templates. actions: list (browse public templates and their metadata), generate (submit a standard or workflow template once and return video_id or task_id), get (query one workflow task once).',
    parameters: objectSchema({
      action: { type: 'string', enum: ['list', 'generate', 'get'], description: 'Template operation.' },
      templateId: { type: 'integer', description: 'Template id for generate, or one template for get/list.' },
      mode: { type: 'string', enum: ['standard', 'workflow'], description: 'List filter.' },
      page: { type: 'integer', description: 'List page, 1-based.' },
      pageSize: { type: 'integer', enum: [10, 20, 50, 100], description: 'List page size.' },
      imageIds: { type: 'array', items: { type: 'integer' }, description: 'Uploaded image ids for a standard template.' },
      prompt: { type: 'string', description: 'Prompt for a standard text template.' },
      model: { type: 'string', description: 'Requested model. A template can override it. Do not report this as the executed model.' },
      duration: { type: 'integer', description: 'Duration for a standard template. The platform may override this with a template-level fixed duration; see effectLength in list results.' },
      quality: { type: 'string', enum: QUALITIES, description: 'Output resolution.' },
      aspectRatio: { type: 'string', enum: ASPECT_RATIOS, description: 'Aspect ratio for a text template.' },
      negativePrompt: { type: 'string', description: 'V6 only. Omit for V7.' },
      seed: { type: 'integer', description: 'Optional seed.' },
      inputs: {
        type: 'array',
        items: { type: 'object', additionalProperties: true },
        description: 'Workflow inputs, one object per declared input_key.',
      },
      taskId: { type: 'integer', description: 'Workflow task id for get.' },
    }, ['action']),
    output: {
      schema: objectSchema({
        action: { type: 'string' },
        videoId: { type: 'integer' },
        taskId: { type: 'integer' },
        credits: { type: 'integer' },
        status: { type: 'string' },
        urls: { type: 'array', items: { type: 'string' } },
        traceId: { type: 'string', description: 'Ai-trace-id of the final request that produced this response.' },
        receipt: VIDEO_RECEIPT_SCHEMA,
        templates: {
          type: 'array',
          items: objectSchema({
            templateId: { type: 'integer' },
            name: { type: 'string' },
            mode: { type: 'string' },
            type: { type: 'integer' },
            effectLength: { type: 'array', items: { type: 'integer' }, description: 'Template output durations in seconds; the platform may enforce a fixed duration for is_fixed_duration templates, overriding the submitted value.' },
            qualities: { type: 'array', items: { type: 'string' }, description: 'Supported output resolutions for this template.' },
            inputLimit: {
              type: 'array',
              description: 'Workflow input fields; empty for standard templates.',
              items: objectSchema({
                inputKey: { type: 'string' },
                contentType: { type: 'string' },
                name: { type: 'string' },
                text: { type: 'string' },
                minDuration: { type: 'number' },
                maxDuration: { type: 'number' },
                maxSize: { type: 'integer' },
              }, ['contentType']),
            },
          }, ['templateId', 'name', 'mode', 'type']),
        },
      }, ['action']),
      render: (_args, value) => text(value),
    },
    presentCall: args => ({ card: 'generic', title: `PixVerse · template ${args.action ?? ''}`.trim(), kind: 'read' }),
    presentResult: (args, result) => presentVideoQuery(args, result, true, config.enablePanel),
    async execute(args, exec) {
      if (args.action === 'list') {
        const { items, traceId } = await apiTemplateList(config, {
          templateIds: args.templateId === undefined ? undefined : [args.templateId],
          mode: args.mode,
          page: args.page,
          pageSize: args.pageSize,
        }, exec.signal)
        return { action: 'list', videoId: 0, taskId: 0, credits: 0, status: '', urls: [], traceId, templates: items.map(normalizeTemplate) }
      }
      if (args.action === 'get') {
        if (args.taskId === undefined) throw new Error('taskId is required for get')
        const id = positiveInteger(args.taskId, 'taskId')
        const connection = await platformConnection(config)
        const value = await apiTemplateResult(config, id, exec.signal, connection)
        await ready
        const entry = history.get(id, connection, 'task')
        const receipt = await videoReceiptMetadata(entry, connection.region, 'task')
        return compact({ action: 'get', videoId: 0, ...value, credits: value.credits ?? entry?.credits, templates: [], receipt })
      }
      if (args.templateId === undefined) throw new Error('templateId is required for generate')
      let submitted
      const value = await apiTemplateGenerate(config, args, exec.signal, plan => runConfirmed(ctx, config, exec, {
        ...plan, run: async () => { submitted = await platformConnection(config); return plan.run(submitted) },
      }))
      const region = submitted.region
      await record({
        ...historyOwner(submitted),
        videoId: value.kind === 'workflow' ? value.taskId : value.videoId,
        idType: value.kind === 'workflow' ? 'task' : 'video',
        kind: 'template',
        mode: value.kind,
        prompt: args.prompt ?? '',
        status: 'submitted',
        credits: value.credits,
        region,
        createdAt: new Date().toISOString(),
      })
      return { action: 'generate', videoId: value.videoId ?? 0, taskId: value.taskId ?? 0, credits: value.credits, status: 'submitted', traceId: value.traceId, urls: [], templates: [] }
    },
  })

  register({
    name: 'pixverse_agent',
    description: 'Submit one PixVerse agent task and return its video_id immediately. kind: mv (music video, needs audioMediaId and optional imageId/mvStyle/lyrics).',
    parameters: objectSchema({
      kind: { type: 'string', enum: ['mv'], description: 'Agent kind; only mv (music video) is supported.' },
      lipSync: { type: 'boolean', description: 'Enable lip sync.' },
      caption: { type: 'boolean', description: 'Enable captions.' },
      quality: { type: 'string', enum: ['720p', '1080p'], description: 'Output resolution.' },
      aspectRatio: { type: 'string', description: 'Aspect ratio.' },
      audioMediaId: { type: 'integer', description: 'Uploaded audio media id for mv.' },
      imageId: { type: 'integer', description: 'Character image for mv.' },
      styleImageId: { type: 'integer', description: 'Style image for mv with mvStyle=Custom.' },
      mvStyle: { type: 'string', description: 'MV style, validated by the platform.' },
      musicStyle: { type: 'string', description: 'Music style.' },
      mvPrompt: { type: 'string', description: 'MV prompt.' },
      lyricText: { type: 'string', description: 'Lyrics text.' },
      preserveOutfit: { type: 'boolean', description: 'Keep the reference outfit for mv.' },
      seed: { type: 'integer', description: 'Optional seed.' },
    }, ['kind']),
    output: {
      schema: objectSchema({
        kind: { type: 'string' },
        videoId: { type: 'integer' },
        credits: { type: 'integer' },
        region: { type: 'string' },
        traceId: { type: 'string', description: 'Ai-trace-id of the agent request.' },
      }, ['kind', 'videoId', 'credits', 'region', 'traceId']),
      render: (_args, value) => text(value),
    },
    presentCall: args => ({ card: 'generic', title: `PixVerse · agent ${args.kind ?? ''}`.trim(), kind: 'execute' }),
    presentResult: (_args, result) => ({ card: 'generic', content: summaryContent(result.content) }),
    async execute(args, exec) {
      const payload = agentMvPayload(args)
      const connection = await platformConnection(config)
      const value = await runScenarioConfirmed(ctx, config, exec, '音乐 MV', connection, 'musicMv', payload,
        () => apiSubmit(config, 'video/music_mv_agent/generate', payload, exec.signal, connection))
      const { region } = connection
      await record({
        ...historyOwner(connection),
        videoId: value.videoId,
        idType: 'video',
        kind: 'agent',
        mode: args.kind,
        prompt: args.mvPrompt ?? '',
        status: 'submitted',
        credits: value.credits,
        region,
        createdAt: new Date().toISOString(),
      })
      return { kind: 'mv', ...value, region }
    },
  })

  register({
    name: 'pixverse_voice',
    description: 'Manage PixVerse TTS voices. actions: list (system and custom voices, one page), create (clone a voice from an uploaded audio under 30s), delete (remove one explicitly named custom voice).',
    parameters: objectSchema({
      action: { type: 'string', enum: ['list', 'create', 'delete'], description: 'Voice operation.' },
      page: { type: 'integer', description: 'List page, 1-based.' },
      pageSize: { type: 'integer', enum: [10, 20, 50, 100], description: 'List page size.' },
      speakerType: { type: 'string', enum: ['system', 'custom', 'all'], description: 'List filter.' },
      scene: { type: 'string', enum: ['avatar', 'lip_sync'], description: 'List filter.' },
      name: { type: 'string', description: 'Custom voice name for create.' },
      audioMediaId: { type: 'integer', description: 'Uploaded audio media id for create.' },
      speakerId: { type: 'string', description: 'Custom voice id for delete.' },
    }, ['action']),
    output: {
      schema: objectSchema({
        action: { type: 'string' },
        total: { type: 'integer' },
        voices: {
          type: 'array',
          items: objectSchema({
            speakerId: { type: 'string' },
            name: { type: 'string' },
            type: { type: 'string' },
          }, ['speakerId', 'name', 'type']),
        },
        speakerId: { type: 'string' },
        deleted: { type: 'boolean' },
        traceId: { type: 'string', description: 'Ai-trace-id of the voice request.' },
      }, ['action']),
      render: (_args, value) => text(value),
    },
    presentCall: args => ({ card: 'generic', title: `PixVerse · voices ${args.action ?? ''}`.trim(), kind: args.action === 'list' ? 'read' : 'execute' }),
    presentResult: (_args, result) => ({ card: 'generic', content: summaryContent(result.content) }),
    async execute(args, exec) {
      if (args.action === 'list') {
        const value = await apiVoiceList(config, args, exec.signal)
        return { action: 'list', total: value.total, voices: value.voices, traceId: value.traceId, speakerId: '', deleted: false }
      }
      if (args.action === 'create') {
        const connection = await platformConnection(config)
        const access=spending(ctx,config,exec,connection)
        if(access && access.status().mode!=='once')throw new PreflightError('BUDGET_PAUSED','创建音色无法报价，请关闭预算后单独确认。')
        const { name, audioMediaId } = args
        const value = await confirmUnquotedPlan({
          scene: '创建自定义音色 · 音频 ' + positiveInteger(audioMediaId, 'audioMediaId'),
          target: () => confirmationTarget(config, connection),
          ask: request => ctx.userQuestions.ask({ ...request, agent: exec.agent, signal: exec.signal }),
          submit: () => approval.run(connection, () => apiVoiceCreate(config, { name, audioMediaId }, exec.signal)),
          signal: exec.signal,
        })
        voiceState.revision++
        return { action: 'create', total: 0, voices: [], speakerId: value.speakerId, deleted: false, traceId: value.traceId }
      }
      if (args.action !== 'delete') throw new Error('Invalid voice action')
      const value = await apiVoiceDelete(config, args.speakerId, exec.signal)
      voiceState.revision++
      return { action: 'delete', total: 0, voices: [], speakerId: value.speakerId, deleted: true, traceId: value.traceId }
    },
  })

  register({
    name: 'pixverse_mask',
    description: 'Request the keyframe and selectable masks for one source video. Returns keyframeId, keyframeUrl, the masks (maskId, name, url) needed by the swap operation, and the credits the server charged for this mask selection. Mask selection is a paid request, not a free query. Does not submit generation.',
    parameters: objectSchema({
      sourceVideoId: { type: 'integer', description: 'A previously generated video_id.' },
      sourceMediaId: { type: 'integer', description: 'A media_id from uploading a video.' },
      keyframeId: { type: 'integer', description: 'Optional keyframe index to refine the selection.' },
    }, []),
    output: {
      schema: objectSchema({
        keyframeId: { type: 'integer' },
        keyframeUrl: { type: 'string' },
        credits: { type: 'integer', description: 'Credits charged by the server for this mask selection; when the server omits credits this returns 0 by the existing convention, which does not confirm the request was free.' },
        traceId: { type: 'string', description: 'Ai-trace-id of the mask selection request.' },
        masks: {
          type: 'array',
          items: objectSchema({
            maskId: { type: 'string' },
            name: { type: 'string' },
            url: { type: 'string' },
          }, ['maskId', 'name', 'url']),
        },
      }, ['keyframeId', 'keyframeUrl', 'masks', 'credits', 'traceId']),
      render: (_args, value) => text(value),
    },
    presentCall: () => ({ card: 'generic', title: 'PixVerse · select mask', kind: 'execute' }),
    presentResult: (_args, result) => ({ card: 'generic', content: summaryContent(result.content) }),
    async execute(args, exec) {
      const payload = maskPayload(args)
      const connection = await platformConnection(config)
      return runScenarioConfirmed(ctx, config, exec, '选遮罩（仅识别候选区域）', connection, 'mask', payload,
        () => apiMask(config, payload, exec.signal, connection))
    },
  })

  register({
    name: 'pixverse_lipsync',
    description: 'Submit one 口型同步/视频数字人 task: animate a source video to match a TTS speaker or uploaded audio. Returns video_id immediately. Provide exactly one source (sourceVideoId or sourceMediaId). This spends credits.',
    parameters: objectSchema({
      sourceVideoId: { type: 'integer', description: 'A previously generated video_id.' },
      sourceMediaId: { type: 'integer', description: 'A media_id from uploading a video.' },
      lipSyncTTSSpeakerId: { type: 'string', description: 'TTS speaker id from pixverse_voice list, or "auto". Discover voices with pixverse_voice action=list. Mutually exclusive with audioMediaId.' },
      lipSyncTTSContent: { type: 'string', description: 'Text for TTS to generate the lip-sync audio. Server enforces a character limit (200 default; 1000 on custom voices). Mutually exclusive with audioMediaId.' },
      audioMediaId: { type: 'integer', description: 'Uploaded audio media_id to drive the lip animation. Mutually exclusive with lipSyncTTSSpeakerId+lipSyncTTSContent.' },
      lipSyncTTSSpeed: { type: 'number', enum: [0.8, 1, 1.2], description: 'TTS speech speed. Ignored when audioMediaId is supplied. Defaults to 1 when omitted.' },
      subtitle: { type: 'boolean', description: 'Enable subtitles for the output video.' },
      webhookId: { type: 'string', description: 'Optional webhook id for async callback.' },
    }, []),
    output: {
      schema: objectSchema({
        videoId: { type: 'integer' },
        credits: { type: 'integer' },
        region: { type: 'string' },
        traceId: { type: 'string', description: 'Ai-trace-id of the lip sync request.' },
      }, ['videoId', 'credits', 'region', 'traceId']),
      render: (_args, value) => text(value),
    },
    presentCall: () => ({ card: 'generic', title: 'PixVerse · 口型同步/视频数字人', kind: 'execute' }),
    presentResult: (_args, result) => ({ card: 'generic', content: summaryContent(result.content) }),
    async execute(args, exec) {
      const payload = lipSyncPayload(args)
      const connection = await platformConnection(config)
      const value = await runScenarioConfirmed(ctx, config, exec, '口型同步', connection, 'lipsync', payload,
        () => apiSubmit(config, 'video/lip_sync/generate', payload, exec.signal, connection))
      const { region } = connection
      await record({
        ...historyOwner(connection),
        videoId: value.videoId,
        idType: 'video',
        kind: 'lipsync',
        mode: 'lip_sync',
        prompt: args.lipSyncTTSContent ?? '',
        status: 'submitted',
        credits: value.credits,
        region,
        createdAt: new Date().toISOString(),
      })
      return { ...value, region }
    },
  })

  register({
    name: 'pixverse_avatar',
    description: 'Submit one 图片数字人 task: create a digital human video from an image, TTS speaker id and text or uploaded audio. Returns video_id immediately. This spends credits.',
    parameters: objectSchema({
      prompt: { type: 'string', description: 'Optional prompt describing the avatar scene. TTS content has a 200-character server limit.' },
      imageId: { type: 'integer', description: 'Uploaded img_id for the avatar character.' },
      quality: { type: 'string', enum: QUALITIES, description: 'Output resolution.' },
      audioMediaId: { type: 'integer', description: 'Uploaded audio media_id for the avatar voice-over. Mutually exclusive with lipSyncTTSSpeakerId+lipSyncTTSContent.' },
      lipSyncTTSSpeakerId: { type: 'string', description: 'TTS speaker id from pixverse_voice list. Discover voices with pixverse_voice action=list.' },
      lipSyncTTSContent: { type: 'string', description: 'Text for TTS to generate the avatar voice-over. Use 30–200 characters in all regions.' },
      lipSyncTTSSpeed: { type: 'number', enum: [0.8, 1, 1.2], description: 'TTS speech speed. Ignored when audioMediaId is supplied. Defaults to 1 when omitted.' },
      subtitle: { type: 'boolean', description: 'Enable subtitles for the avatar video.' },
      webhookId: { type: 'string', description: 'Optional webhook id for async callback.' },
    }, ['imageId']),
    output: {
      schema: objectSchema({
        kind: { type: 'string' },
        videoId: { type: 'integer' },
        credits: { type: 'integer' },
        region: { type: 'string' },
        traceId: { type: 'string', description: 'Ai-trace-id of the avatar request.' },
      }, ['kind', 'videoId', 'credits', 'region', 'traceId']),
      render: (_args, value) => text(value),
    },
    presentCall: () => ({ card: 'generic', title: 'PixVerse · 图片数字人', kind: 'execute' }),
    presentResult: (_args, result) => ({ card: 'generic', content: summaryContent(result.content) }),
    async execute(args, exec) {
      const payload = avatarPayload(args)
      const connection = await platformConnection(config)
      if (payload.audio_media_id === undefined) validateAvatarSpeech(payload.lip_sync_tts_content)
      const value = await runScenarioConfirmed(ctx, config, exec, '图片数字人', connection, 'avatar', payload,
        () => apiSubmit(config, 'video/avatar/generate', payload, exec.signal, connection))
      const { region } = connection
      await record({
        ...historyOwner(connection),
        videoId: value.videoId,
        idType: 'video',
        kind: 'avatar',
        mode: 'avatar',
        prompt: args.prompt ?? '',
        status: 'submitted',
        credits: value.credits,
        region,
        createdAt: new Date().toISOString(),
      })
      return { kind: 'avatar', ...value, region }
    },
  })

}
