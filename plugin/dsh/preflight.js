// 费用预估与真实用户确认核心：报价、确认、复核、逐条提交全部由调用方注入。
// 模块不联网、不保存授权；确认只对本次固定的完整计划有效。

// Only an explicit capacity rejection is safe to resubmit. A timeout,
// malformed receipt or otherwise unknown delivery must stop the sequence.
const capacityDelays = [5000, 10000, 20000, 30000, 45000, 60000]
function waitForSlot(ms,signal) {
  return new Promise((resolve,reject)=>{
    const finish=()=>{signal?.removeEventListener('abort',abort);resolve()}
    const timer=setTimeout(finish,ms)
    const abort=()=>{clearTimeout(timer);reject(new PreflightError('ABORTED','已取消排队。'))}
    if(signal?.aborted)abort()
    else signal?.addEventListener('abort',abort,{once:true})
  })
}
export const capacityRejected=error=>error?.submissionState==='rejected' &&
  String(error.code)==='500044' && !error.detail?.accepted

export const PREFLIGHT_TTL_MS = 5 * 60 * 1000
export const APPROVE_LABEL = '确认提交'
export const REJECT_LABEL = '取消本次操作（提交此选择不会扣费）'
export const QUESTION_ID = 'preflight-approval'

export class PreflightError extends Error {
  constructor(code, message, detail) {
    super(message)
    this.name = 'PreflightError'
    this.code = code
    this.detail = detail
  }
}

function stable(value) {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`
  if (value !== null && typeof value === 'object') {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stable(value[key])}`).join(',')}}`
  }
  return JSON.stringify(value)
}

// 绑定完整计划：报价参数、实际提交参数、素材与当前地域/目标。
function fingerprint(target, tasks) {
  return stable({
    target,
    tasks: tasks.map(task => ({ id: task.id, scene: task.scene, quote: task.quote, params: task.params, target: task.target })),
  })
}

function ensureLive(signal, submitted = []) {
  if (signal?.aborted) {
    throw new PreflightError('ABORTED', '请求已取消，未继续提交', { submitted })
  }
}

async function quoteAll(quote, tasks, signal) {
  const items = []
  for (const task of tasks) {
    ensureLive(signal)
    let result
    try {
      result = await quote(task)
    } catch (error) {
      throw new PreflightError('QUOTE_FAILED', `费用暂不可预估，未提交（${task.scene ?? task.id}）：${error?.message ?? '报价失败'}`, {unavailable:error?.quoteUnavailable===true})
    }
    if (result === null || typeof result !== 'object') {
      throw new PreflightError('QUOTE_INVALID', `费用暂不可预估，未提交（${task.scene ?? task.id}）：报价响应无效`)
    }
    if (typeof result.credits !== 'number' || !Number.isFinite(result.credits) || result.credits < 0) {
      throw new PreflightError('QUOTE_INVALID', `费用暂不可预估，未提交（${task.scene ?? task.id}）：报价缺失或非法`)
    }
    if (result.can_generate !== true) {
      throw new PreflightError('QUOTE_UNAVAILABLE', `当前余额或权益不可用，未提交（${task.scene ?? task.id}）`)
    }
    items.push({ credits: result.credits, traceId: result.traceId ?? '' })
  }
  return items
}

function describe(task, credits) {
  const quote = task.quote ?? {}
  const parts = [task.scene ?? task.id]
  if (quote.model !== undefined) parts.push(`模型 ${quote.model}`)
  if (quote.duration !== undefined) parts.push(`${quote.duration}s`)
  if (quote.quality !== undefined) parts.push(quote.quality)
  if (quote.aspectRatio !== undefined) parts.push(quote.aspectRatio)
  if (quote.generateAudio === true) parts.push('音频开启')
  else if (quote.generateAudio === false) parts.push('音频关闭')
  else if (quote.input === undefined) parts.push('音频未指定（默认关闭）')
  if (quote.templateId !== undefined) parts.push(`模板 ${quote.templateId}`)
  if (Array.isArray(quote.materials) && quote.materials.length > 0) parts.push(`素材 ${quote.materials.join('、')}`)
  parts.push(`预计 ${credits} 积分`)
  return parts.join(' · ')
}

function buildDetail(target, tasks, items) {
  const total = items.reduce((sum, item) => sum + item.credits, 0)
  const lines = [`本次将提交 ${tasks.length} 个任务（预计费用，非最终扣费）`, `地域：${target.region ?? 'global'}`]
  tasks.forEach((task, index) => lines.push(`${index + 1}. ${describe(task, items[index].credits)}`))
  lines.push(`合计预计：${total} 积分`)
  return { text: lines.join('\n'), total }
}

function chose(answer, label) {
  if (answer === null || typeof answer !== 'object') return false
  const items = Array.isArray(answer.answers) ? answer.answers : []
  if (items.length !== 1) return false
  const item = items[0]
  if (item?.id !== QUESTION_ID) return false
  if (!Array.isArray(item.selected) || item.selected.length !== 1) return false
  if (item.selected[0] !== label) return false
  if (item.custom !== undefined) return false
  return true
}

function requireApproval(answer) {
  if (chose(answer, APPROVE_LABEL)) return
  if (chose(answer, REJECT_LABEL)) throw new PreflightError('DECLINED', '用户已在确认卡中选择取消：这一步未提交，也没有为这一步扣除积分；此前已完成的步骤以其回执为准。这是用户的主动选择，不是故障；请如实告知并且不要自动重试。')
  throw new PreflightError('INVALID_ANSWER', '未获得有效的费用确认，本步骤未提交。请核对确认结果，不要自动重试。')
}

// 未提交、明确拒绝和未知分别保留；网络异常和缺少回执均不推测为安全可重试。
function submissionFailure(error) {
  const state = ['not_submitted', 'rejected'].includes(error?.submissionState)
    ? error.submissionState : 'unknown'
  const summary = {
    not_submitted: '本次未提交，不会产生本次生成费用。请修正后重新确认',
    rejected: '服务端已拒绝本次提交，请核对原因与积分记录，勿自动重试',
    unknown: '受理及扣费结果未知，请先核对任务记录和积分，勿重复提交',
  }[state]
  return {
    submissionState: state, unknown: state === 'unknown', stage: error?.stage,
    code: error?.code, traceId: error?.traceId ?? '',
    message: summary + '。' + (error?.message ?? '提交失败'),
  }
}

/** Explicit approval for a single legacy operation without a live estimate. */
export async function confirmUnquotedPlan({
  scene, target, ask, submit, signal, now = () => Date.now(), ttlMs = PREFLIGHT_TTL_MS,
}) {
  if (typeof target !== 'function' || typeof ask !== 'function' || typeof submit !== 'function') {
    throw new PreflightError('MISSING_DEPENDENCY', '当前会话无法确认费用，未提交')
  }
  ensureLive(signal)
  const initial = await target()
  ensureLive(signal)
  const started = now()
  let answer
  try {
    answer = await ask({
      questions: [{
        id: QUESTION_ID,
        question: '本次费用未知，确认提交？',
        header: '确认费用',
        detail: `操作：${scene}\n区域：${initial.region}\n当前无法取得费用预估。提交后可能扣除积分，实际以平台记录为准。`,
        options: [{ label: APPROVE_LABEL }, { label: REJECT_LABEL }],
        intent: { kind: 'approval', approve: APPROVE_LABEL, reject: REJECT_LABEL },
      }],
    })
  } catch (error) {
    throw new PreflightError('ASK_FAILED', `未获得用户确认，未提交：${error?.message ?? '确认失败'}`)
  }
  ensureLive(signal)
  requireApproval(answer)
  if (now() - started > ttlMs) throw new PreflightError('EXPIRED', '本次确认已过期，请重新发起，未提交')
  const current = await target()
  ensureLive(signal)
  if (now() - started > ttlMs) throw new PreflightError('EXPIRED', '本次确认已过期，请重新发起，未提交')
  if (stable(current) !== stable(initial)) throw new PreflightError('TARGET_CHANGED', '地域、地址或账号目标已变化，未提交，请重新确认')
  try {
    return await submit()
  } catch (error) {
    const failure = submissionFailure(error)
    throw new PreflightError(signal?.aborted ? 'ABORTED' : 'PARTIAL', failure.message, failure)
  }
}

/**
 * 报价、确认、复核并逐条提交一批固定任务。
 * target() 每次返回当前 { region, baseUrl, accountId }，用于确认前后身份复核；
 * signal 贯穿报价、确认与提交；once 确认只对当前完整计划有效。
 */
export async function confirmPlan({
  tasks, target, region, quote, ask, beforeSubmit, submit, budget, waitForCapacity = waitForSlot,
  now = () => Date.now(), ttlMs = PREFLIGHT_TTL_MS, maxReconfirm = 1, signal,
}) {
  if (!Array.isArray(tasks) || tasks.length === 0) throw new PreflightError('NO_TASKS', '没有可提交的任务')
  if (typeof quote !== 'function' || typeof ask !== 'function' || typeof submit !== 'function') {
    throw new PreflightError('MISSING_DEPENDENCY', '确认流程缺少报价、确认或提交能力，未提交')
  }
  const readTarget = typeof target === 'function' ? target : async () => ({ region })
  ensureLive(signal)
  const initialTarget = await readTarget()
  const snapshot = fingerprint(initialTarget, tasks)
  const quotedAt = now()
  const initial = budget?.status()
  if(budget?.busy())throw new PreflightError('BUDGET_BUSY','请先完成当前授权。')
  let items, grantId
  let expectedId=initial?.id
  function ensureGrant(){
    if(budget && (budget.busy()||budget.status().id!==expectedId))
      throw new PreflightError('BUDGET_CHANGED','预算正在调整或已变化，请重新发起。')
  }
  try {
    items = await quoteAll(quote, tasks, signal)
  } catch (error) {
    // Only a transport outage qualifies. Business errors, malformed responses,
    // unsupported combinations and insufficient credits never imply consent.
    if (!initial?.risky || tasks.length !== 1 || !error.detail?.unavailable) throw error
    grantId = initial.id
    items = [{ credits:null }]
  }
  let reconfirms = 0
  while (items[0].credits !== null) {
    ensureGrant()
    const detail = buildDetail(initialTarget, tasks, items)
    const question = {
      id: QUESTION_ID,
      question: `确认提交这 ${tasks.length} 个任务？`,
      header: '确认费用',
      detail: detail.text,
      options: [{ label: APPROVE_LABEL }, { label: REJECT_LABEL }],
      intent: { kind: 'approval', approve: APPROVE_LABEL, reject: REJECT_LABEL },
    }
    let decision
    try {
      decision = budget ? await budget.authorize(question,detail) : {answer:await ask({questions:[question]})}
    } catch (error) {
      if (error instanceof PreflightError) throw error
      throw new PreflightError('ASK_FAILED', `未获得用户确认，未提交：${error?.message ?? '确认失败'}`)
    }
    ensureLive(signal)
    expectedId = grantId = decision.id
    if (!grantId) requireApproval(decision.answer)
    if (now() - quotedAt > ttlMs) throw new PreflightError('EXPIRED', '本次确认已过期，请重新发起，未提交')

    const currentTarget = await readTarget()
    if (fingerprint(currentTarget, tasks) !== snapshot) {
      throw new PreflightError('TARGET_CHANGED', '地域、地址或账号目标已变化，未提交，请重新确认')
    }
    const next = await quoteAll(quote, tasks, signal)
    const unchanged = next.every((item, index) => item.credits === items[index].credits)
    if (unchanged) {
      items = next
      break
    }
    if (reconfirms >= maxReconfirm) {
      throw new PreflightError('REQUOTE_CHANGED', '预计费用仍在变化，无法锁定本次批准，未提交')
    }
    reconfirms++
    items = next
  }

  ensureGrant()
  const reservation = grantId ? budget.reserve(grantId,items.map(item=>item.credits)) : null
  try {
    return await submitPlan({tasks, readTarget, beforeSubmit, signal, now, quotedAt, ttlMs, snapshot, items, submit, reservation, quote, waitForCapacity, ensureGrant})
  } finally {
    reservation?.release()
  }
}

async function submitPlan({tasks, readTarget, beforeSubmit, signal, now, quotedAt, ttlMs, snapshot, items, submit, reservation, quote, waitForCapacity, ensureGrant}) {
  const submitted = []
  let retry=0
  for (let index = 0; index < tasks.length;) {
    const task = tasks[index]
    const remaining = () => tasks.slice(index).map(item => item.id)
    if (signal?.aborted) {
      throw new PreflightError('ABORTED', '请求已取消，后续任务未提交', { abortedIndex: index, submitted, notSubmitted: remaining() })
    }
    if (now() - quotedAt > ttlMs) {
      throw new PreflightError('EXPIRED', '本次确认已过期，后续任务未提交', { abortedIndex: index, submitted, notSubmitted: remaining() })
    }
    // No network submission has started for this item. Even when the
    // connection guard throws, earlier accepted IDs belong to the result.
    let current
    try {
      if(retry){
        // Keep the existing reservation. Do not re-run accepted batch items,
        // and never use a previous approval for a different price or account.
        const delay=capacityDelays[retry-1]
        if(now()-quotedAt+delay>=ttlMs)throw new PreflightError('EXPIRED','批准即将过期，已停止排队。')
        reservation.waiting(true)
        await waitForCapacity(delay,signal)
        ensureLive(signal)
        ensureGrant()
        reservation.check()
        beforeSubmit?.(task)
        if(now()-quotedAt>=ttlMs)throw new PreflightError('EXPIRED','排队超时，已停止提交。')
        if(fingerprint(await readTarget(),tasks)!==snapshot)
          throw new PreflightError('TARGET_CHANGED','排队期间账号或参数已变化。')
        const [fresh]=await quoteAll(quote,[task],signal)
        if(fresh.credits!==items[index].credits)
          throw new PreflightError('REQUOTE_CHANGED','排队期间报价发生变化，请核对后重新发起。')
        items[index]=fresh
        ensureGrant()
        reservation.waiting(false)
      }
      current = await readTarget()
      beforeSubmit?.(task)
      reservation?.check()
    } catch (error) {
      throw new PreflightError(error?.code || 'TARGET_CHANGED',
        (error instanceof PreflightError?error.message:'当前连接或请求已变化，请重新核对。')+'剩余条目未发送。', {
          abortedIndex: index, submitted, notSubmitted: remaining(), unknown: false,
        })
    }
    if (signal?.aborted) {
      throw new PreflightError('ABORTED', '请求已取消，后续任务未提交', { abortedIndex: index, submitted, notSubmitted: remaining() })
    }
    if (now() - quotedAt > ttlMs) {
      throw new PreflightError('EXPIRED', '本次确认已过期，后续任务未提交', { abortedIndex: index, submitted, notSubmitted: remaining() })
    }
    if (fingerprint(current, tasks) !== snapshot) {
      throw new PreflightError('TARGET_CHANGED', '地域、地址或账号目标已变化，后续任务未提交', { abortedIndex: index, submitted, notSubmitted: remaining() })
    }
    try {
      const result = await submit(task, reservation)
      submitted.push({ id: task.id, scene: task.scene ?? '', credits: items[index].credits, result })
      index++
      retry=0
    } catch (error) {
      if(reservation && items[index].credits!==null && capacityRejected(error)){
        if(signal?.aborted)throw new PreflightError('ABORTED','已取消，本项被明确拒绝，后续未发送。',
          {abortedIndex:index,submitted,notSubmitted:remaining(),unknown:false})
        if(retry<capacityDelays.length){
          retry++
          continue
        }
      }
      // The platform returned a valid ID. Local persistence is a separate step:
      // stop the batch without classifying an accepted task as failed or unknown.
      if (error instanceof PreflightError && error.code === 'HISTORY_WRITE_FAILED' && error.detail?.accepted) {
        submitted.push({ id:task.id, scene:task.scene ?? '', credits:items[index].credits,
          result:error.detail.accepted, historySaved:false })
        throw new PreflightError(error.code, error.message, {
          submitted, historySaved:false, unknown:false, notSubmitted:tasks.slice(index+1).map(item=>item.id),
        })
      }
      if (signal?.aborted) {
        throw new PreflightError('ABORTED', '提交过程已取消，当前任务结果未知，后续任务未提交', {
          abortedIndex: index,
          unknown: true,
          submitted,
          failed: { index, id: task.id, message: String(error?.message ?? 'cancelled'), unknown: true, traceId: error?.traceId ?? '' },
          notSubmitted: tasks.slice(index + 1).map(item => item.id),
        })
      }
      const failed = { index, id: task.id, ...submissionFailure(error) }
      const prefix = tasks.length > 1 ? '第 ' + (index + 1) + ' 项，后续未发送，勿整批重试。' : ''
      throw new PreflightError('PARTIAL', prefix + failed.message, {
        submitted, failed, submissionState: failed.submissionState,
        notSubmitted: tasks.slice(failed.submissionState === 'not_submitted' ? index : index + 1).map(item => item.id),
        unknown: failed.unknown,
      })
    }
  }
  const totalCredits = items[0].credits===null ? submitted[0].result?.credits ?? null : items.reduce((sum, item) => sum + item.credits, 0)
  return { status: 'submitted', submitted, totalCredits, items }
}
