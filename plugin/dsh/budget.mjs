// A local, account-bound spending authorization. No API keys or prompts are persisted.
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, chmodSync } from 'node:fs'
import { dirname } from 'node:path'
import { randomUUID } from 'node:crypto'
import { PreflightError, PREFLIGHT_TTL_MS, REJECT_LABEL } from './preflight.js'

const fail = (code, message) => { throw new PreflightError(code, message) }
const changed = () => fail('BUDGET_CHANGED', '预算、会话或账号已变化，请重新确认。')
const busy = () => fail('BUDGET_BUSY', '已有授权或未结算的任务，请先核对预算。')
const nextDay = now => {
  const date = new Date(now)
  return date.setHours(24, 0, 0, 0)
}
const held = grant => Object.values(grant.holds).reduce((n, item) => n + item.amount, 0)
const available = grant => Math.max(0, grant.limit - grant.used - held(grant))
const belongs = (grant, sid) => grant && (grant.mode === 'day' || (sid && grant.sid === sid))
const keyFor = sid => 'session:' + sid

export function validateBudget({mode, limit, renew = false, risky = false}, sid) {
  if (!['session', 'day'].includes(mode) || (mode === 'session' && !sid) ||
      !Number.isSafeInteger(limit) || limit < 1 || typeof renew !== 'boolean' ||
      typeof risky !== 'boolean' || (renew && mode !== 'day')) {
    fail('BUDGET_INVALID', '请选择有效范围和正整数积分额度。')
  }
  return {mode, limit, renew, risky}
}

// Transactions never span a network call. Reservations survive crashes, including
// the interval between a platform accepting a write and returning its receipt.
export function createBudgetBook(file, clock = Date.now) {
  // A day grant replaces every session grant. Only that transition needs
  // exclusion across sessions. Each in-flight question owns its own lock.
  const pending = new Map()
  const isBusy=(sid,shared=false)=>pending.has(sid) ||
    [...pending.values()].some(lock=>shared || lock.shared)
  const localRevision=(state,sid)=>Math.max(state.sharedRevision,
    state.sessionRevisions[keyFor(sid)]??0)
  function transact(scope, fn, bind=false) {
    mkdirSync(dirname(file), {recursive:true, mode:0o700})
    const db = new DatabaseSync(file)
    try {
      chmodSync(file, 0o600)
      db.exec('PRAGMA busy_timeout=2000; CREATE TABLE IF NOT EXISTS budget (id INTEGER PRIMARY KEY, data TEXT NOT NULL); BEGIN IMMEDIATE')
      const raw = db.prepare('SELECT data FROM budget WHERE id=1').get()?.data
      const state = raw ? JSON.parse(raw) : {scope, grants:{}, revision:0}
      state.sharedRevision ??= state.revision
      state.sessionRevisions ??= {}
      const now = clock()
      if (state.scope !== scope) {
        if (!bind) changed()
        state.grants = {}
        state.scope = scope
        state.sharedRevision=++state.revision
        state.sessionRevisions={}
      }
      const day = state.grants.day
      if (day && now >= day.until && !day.blocked && !Object.keys(day.holds).length) {
        if (day.renew) Object.assign(day, {used:0,receipts:{}, until:nextDay(now), id:randomUUID()})
        else delete state.grants.day
        state.sharedRevision=++state.revision
      }
      const result = fn(state, now)
      const data = JSON.stringify(state)
      if (data !== raw) db.prepare('INSERT OR REPLACE INTO budget VALUES (1, ?)').run(data)
      db.exec('COMMIT')
      return result
    } finally { db.close() }
  }
  function read(scope, sid) {
    return transact(scope, state => {
      const {grants,revision}=state
      const g = grants.day || grants[keyFor(sid)]
      const common = {revision, otherSessions:Object.keys(grants).filter(k=>k!=='day' && k!==keyFor(sid)).length,
        localRevision:localRevision(state,sid), pending:isBusy(sid), sharedBusy:isBusy(sid,true)}
      if (!belongs(g,sid)) return {...common, mode:'once'}
      const {mode,limit,used,until,renew,risky,blocked,id} = g
      return {...common, mode,limit,used,until,renew,risky,blocked,id,
        waiting:Object.values(g.holds).some(h=>h.waiting),
        reserved:held(g),remaining:available(g),inFlight:Object.keys(g.holds).length}
    },true)
  }
  function configure(scope, sid, options, revision) {
    transact(scope, (state,now) => {
      const all = state.grants
      const shared=options.mode==='day'||!!all.day
      if (!Number.isSafeInteger(revision) || revision>state.revision ||
          revision<(shared?state.revision:localRevision(state,sid))) changed()
      const current = all.day || all[keyFor(sid)]
      if (options.mode === 'once') {
        if (current) delete all[current.mode === 'day' ? 'day' : keyFor(sid)]
      } else {
        const setting = validateBudget(options,sid)
        const replacing = setting.mode==='day' ? Object.values(all) : [current].filter(Boolean)
        if (replacing.some(item=>item.blocked || Object.keys(item.holds).length)) busy()
        if (setting.mode==='day' || all.day) state.grants = {}
        const used = current?.mode===setting.mode ? current.used : 0
        if (setting.limit < used) fail('BUDGET_INVALID','总额度不能低于已使用积分。')
        state.grants[setting.mode==='day'?'day':keyFor(sid)] = {
          ...setting, id:randomUUID(), sid:setting.mode==='session'?sid:null, used,
          receipts:current?.mode===setting.mode?current.receipts??{}:{},
          holds:{}, until:setting.mode==='day'?nextDay(now):null, blocked:false,
        }
      }
      state.revision++
      if(shared){
        state.sharedRevision=state.revision
        state.sessionRevisions={}
      }else state.sessionRevisions[keyFor(sid)]=state.revision
    })
    return read(scope,sid)
  }
  function reserve(scope,sid,id,amounts) {
    const token=randomUUID()
    const find=state=>{
      const g=state.grants.day || state.grants[keyFor(sid)]
      if (!belongs(g,sid) || g.id!==id) changed()
      return g
    }
    transact(scope, (state,now)=>{
      const g=find(state)
      if (g.blocked || (g.until && now>=g.until) || Object.values(g.holds).some(h=>h.unknown)) busy()
      const unknown=amounts[0]===null
      if (unknown && (!g.risky || amounts.length!==1 || Object.keys(g.holds).length)) busy()
      if (!unknown && !amounts.every(n=>Number.isSafeInteger(n)&&n>=0)) fail('QUOTE_INVALID','报价无效，未提交。')
      const amount=unknown?available(g):amounts.reduce((n,a)=>n+a,0)
      if (!available(g) || amount>available(g)) fail('BUDGET_LIMIT','剩余 '+available(g)+' 积分，请追加额度后继续。')
      g.holds[token]={amount,unknown}
    })
    function check(){
      transact(scope,(state,now)=>{
        const g=find(state)
        if (!g.holds[token] || g.blocked || (g.until && now>=g.until) || g.used+held(g)>g.limit) changed()
      })
    }
    let index=0
    let settling=false
    function settle(cost, uncertain=false, receipt) {
      settling=true
      let snapshot
      try { transact(scope,state=>{
        const g=find(state)
        const hold=g.holds[token]
        if (!hold) changed()
        const amount=hold.unknown?hold.amount:amounts[index]
        hold.amount-=amount
        const known=Number.isSafeInteger(cost)&&cost>=0
        g.used+=known?cost:amount
        if(receipt && known){
          const receipts=g.receipts??={}
          if(Object.hasOwn(receipts,receipt))g.blocked=true
          receipts[receipt]=cost
        }
        if (uncertain || !known || g.used>g.limit) g.blocked=true
        if (index+1===amounts.length || hold.unknown) delete g.holds[token]
        snapshot={mode:g.mode,remaining:available(g),blocked:g.blocked}
      }) } catch(error) {
        // A user may revoke while the worker is running. Preserve its accepted
        // task ID, without attributing its cost to a replacement authorization.
        if(error.code!=='BUDGET_CHANGED')throw error
      }
      index++
      settling=false
      return snapshot
    }
    function release(){
      if(settling)return // Never discard an unrecorded charge after a storage failure.
      try { transact(scope,state=>{
        const g=state.grants.day||state.grants[keyFor(sid)]
        if (g?.id===id) delete g.holds[token]
      }) } catch(error) { if(error.code!=='BUDGET_CHANGED')throw error }
    }
    function waiting(value){
      transact(scope,state=>{
        const hold=find(state).holds[token]
        if(!hold)changed()
        hold.waiting=value
      })
    }
    return {check,settle,release,waiting}
  }
  // Later task reads may report a higher cost than submission. A lower value
  // (often zero while processing) is not evidence that a refund has cleared.
  function observe(scope,receipt,cost){
    if(!Number.isSafeInteger(cost)||cost<0)return
    try {
      transact(scope,({grants})=>{
        for(const g of Object.values(grants)){
          const previous=g.receipts?.[receipt]
          if(previous===undefined||cost<=previous)continue
          g.used+=cost-previous
          g.receipts[receipt]=cost
          if(g.used>g.limit)g.blocked=true
        }
      })
    }catch(error){
      if(error.code!=='BUDGET_CHANGED')throw error
    }
  }
  async function exclusive(sid,shared,run){
    if(isBusy(sid,shared))busy()
    const lock={shared}
    pending.set(sid,lock)
    const share=()=>{
      if(pending.size!==1)busy()
      lock.shared=true
    }
    try{return await run(share)}finally{pending.delete(sid)}
  }
  return {read,configure,reserve,observe,exclusive,invalidate:()=>transact(null,()=>{},true),busy:isBusy}
}

// A quote, an authorization and a provider receipt are separate facts.
function budgetName(mode){
  return mode==='day'?'单日预算':'会话预算'
}
export function spendingNotice(status,estimate){
  const quote=estimate===undefined?'':estimate===null?'本次报价不完整，未提交生成。':
    '本次仅查询报价，预计 '+estimate+' 积分，尚未提交生成。'
  if(!status||status.mode==='once')return quote+'当前按次确认，提交生成前需要用户确认费用。'
  const name=budgetName(status.mode)
  const balance=name+'剩余 '+status.remaining+' 积分。'
  if(status.blocked||status.pending)return quote+balance+'自动提交已暂停或正在等待授权。'
  if(!status.remaining||(estimate!=null&&estimate>status.remaining))return quote+balance+'额度不足，不能自动提交本次请求。'
  return quote+balance+'报价查询免费。已授权范围内的生成会自动提交并按平台回执计费，不再逐次询问。'
}

export function receiptNotice(rows){
  const last=rows.at(-1)
  const source=last?.mode?('已按'+budgetName(last.mode)+'自动提交'):'已提交'
  const known=rows.every(r=>Number.isSafeInteger(r.cost)&&r.cost>=0)
  const total=known?'平台回执合计 '+rows.reduce((sum,r)=>sum+r.cost,0)+' 积分。':'平台回执费用不明，请核对账单。'
  const remaining=last?.mode?budgetName(last.mode)+'剩余 '+last.remaining+' 积分。':''
  return source+' '+rows.length+' 项。'+total+remaining+(last?.blocked?'后续自动提交已暂停。':'')
}

export const budgetNotice = '授权范围内可自动生成和编辑，实际扣费以平台回执为准。无法报价时默认暂停；扣费不明或超额会停止自动提交。'
export const riskNotice = '允许无法报价的单笔生成。该笔可能超过剩余额度，超额或扣费未知后才会停止。'
const sessionChoice='设置本次会话预算',dayChoice='设置单日预算'
function single(answer,id){
  const item=answer?.answers?.[0]
  if(answer?.answers?.length!==1 || item?.id!==id || !Array.isArray(item.selected) || item.selected.length!==1 || item.custom!==undefined)
    fail('INVALID_ANSWER','未收到明确的单项确认，未授权。')
  return item.selected[0]
}

export function budgetAccess(book,scope,sid,ask,verify,region){
  const status=()=>book.read(scope,sid)
  async function grant(settings, expected, summary=''){
    const started=Date.now()
    const opts=validateBudget(settings,sid)
    const label=opts.mode==='day'?'所有会话，至本地午夜':'仅本次会话'
    const detail=[summary,region+' · '+label+' · 总额度 '+opts.limit+' 积分',
      opts.renew?'每日零点自动恢复，直至关闭。':'',budgetNotice,
      opts.mode==='day'&&expected.otherSessions?'此授权会替换其他会话预算。':'',
      expected.mode==='day'&&opts.mode==='session'?'此授权会关闭共享单日预算。':'',
      opts.risky?riskNotice:''].filter(Boolean).join('\n')
    for(const risky of opts.risky?[false,true]:[false]){
      const id=risky?'pixverse-risk':'pixverse-authorize'
      const approve=risky?'我接受超额风险':'确认授权',reject='取消'
      const answer=await ask({questions:[{id,header:'PixVerse 积分预算',question:risky?riskNotice:'允许在额度内自动提交？',
        detail,options:[{label:approve},{label:reject}],intent:{kind:'approval',approve,reject}}]})
      if(single(answer,id)!==approve)fail('DECLINED','预算授权已取消，未提交。')
    }
    await verify()
    if(Date.now()-started>PREFLIGHT_TTL_MS) fail('EXPIRED','授权已过期，未生效。')
    return book.configure(scope,sid,opts,expected.revision)
  }
  function check(g,total){
    if(g.blocked)fail('BUDGET_PAUSED','自动提交已暂停，请核对任务和账单后关闭或重新授权。')
    if(total>g.remaining || !g.remaining)fail('BUDGET_LIMIT','本次预计 '+total+' 积分，预算剩余 '+g.remaining+'。请在生成设置中提高总额度或停止生成。')
    return g.id
  }
  return {
    status,
    busy:()=>book.busy(sid),
    request:opts=>book.exclusive(sid,opts.mode==='day'||status().mode==='day',()=>{
      const current=status()
      if(current.mode===opts.mode&&current.limit===opts.limit)return current
      return grant(opts,current)
    }).then(status),
    async authorize(question,detail){
      if(book.busy(sid))busy()
      const g=status()
      if(g.mode!=='once')return {id:check(g,detail.total)}
      return book.exclusive(sid,false,async share=>{
        const started=Date.now()
        const q={...question,options:[...question.options,
          {label:sessionChoice,description:'只在当前对话内自动提交，本次计入预算。'},
          {label:dayChoice,description:'所有对话共用，默认本地零点到期。'}]}
        delete q.intent // the native binary approval layout only renders two choices
        const answer=await ask({questions:[q]})
        const choice=single(answer,q.id)
        if(Date.now()-started>PREFLIGHT_TTL_MS)fail('EXPIRED','本次确认已过期，未提交。')
        if(status().localRevision!==g.localRevision)changed()
        if(choice===REJECT_LABEL)fail('DECLINED','已取消提交，未扣费。')
        if(![sessionChoice,dayChoice].includes(choice))return {answer}
        const day=choice===dayChoice
        if(day)share()
        const expected=status()
        const id='pixverse-amount',cancel='取消'
        const amountLabel=n=>'授权 '+n+' 积分'
        const presets=[500,1000,2000,5000].filter(n=>n>=detail.total)
        const scopeText=day?'所有会话共用，今晚零点到期，不自动恢复':'仅本次会话'
        const entry=await ask({questions:[{id,header:'积分预算',
          question:'选择总额度并授权，本次预计 '+detail.total+' 积分计入额度',
          detail:[detail.text,region+' · '+scopeText,
            day&&expected.otherSessions?'将替换其他会话预算，重新计额。':'',
            budgetNotice,'也可输入自定义整数额度。提交即授权并执行当前任务。'].filter(Boolean).join('\n'),
          options:[...presets.map(n=>({label:amountLabel(n)})),{label:cancel}]}]})
        const item=entry?.answers?.[0]
        if(entry?.answers?.length!==1||item?.id!==id||!Array.isArray(item.selected))
          fail('INVALID_ANSWER','未收到明确授权。')
        let raw
        if(typeof item.custom==='string'&&!item.selected.length)raw=item.custom.trim()
        else{
          const label=single(entry,id)
          if(label===cancel)fail('DECLINED','预算授权已取消，未提交。')
          raw=String(presets.find(n=>amountLabel(n)===label))
        }
        if(!/^[1-9]\d*$/.test(raw)||!Number.isSafeInteger(Number(raw))||Number(raw)<detail.total)
          fail('BUDGET_INVALID','请输入不低于本次报价的正整数额度，未授权。')
        await verify()
        if(Date.now()-started>PREFLIGHT_TTL_MS)fail('EXPIRED','授权已过期，未生效。')
        const approved=book.configure(scope,sid,{mode:day?'day':'session',limit:Number(raw)},expected.revision)
        return {id:check(approved,detail.total)}
      })
    },
    reserve:(id,amounts)=>book.reserve(scope,sid,id,amounts),
  }
}
