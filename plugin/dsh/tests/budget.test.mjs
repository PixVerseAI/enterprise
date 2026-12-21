import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createBudgetBook, budgetAccess } from '../budget.mjs'
import { confirmPlan } from '../preflight.js'

function setup(t, replies=[]) {
  const dir=mkdtempSync(join(tmpdir(),'pixverse-budget-'))
  t.after(()=>rmSync(dir,{force:true,recursive:true}))
  const file=join(dir,'book.sqlite')
  let now=new Date(2026,11,21,23,58).getTime()
  const open=()=>createBudgetBook(file,()=>now)
  const book=open(), asked=[]
  const ask=async({questions:[q]})=>{
    asked.push(q)
    const next=replies.shift()
    if(typeof next==='function')return next(q)
    return {answers:[{id:q.id,selected:[next]}]}
  }
  const budget=budgetAccess(book,'cn','a',ask,async()=>{},'cn')
  const set=opts=>book.configure('cn','a',{mode:'session',limit:10,...opts},budget.status().revision)
  const reserve=(...amounts)=>budget.reserve(budget.status().id,amounts)
  const run=(opts={})=>confirmPlan({
    tasks:[{id:'a'}],region:'cn',budget,ask,quote:()=>({credits:5,can_generate:true}),
    submit:(_,r)=>{r?.settle(5);return {credits:5}},...opts,
  })
  return {book,budget,open,asked,set,reserve,run,midnight:()=>{now+=180000}}
}

test('first fee card grants once, accounts for the current job, stops at limit',async t=>{
  const f=setup(t,['设置本次会话预算',q=>({answers:[{id:q.id,selected:[],custom:'10'}]})])
  await f.run()
  await f.run()
  await assert.rejects(f.run(),{code:'BUDGET_LIMIT'})
  assert.equal(f.asked.length,2)
  assert.match(f.asked[1].detail,/无法报价/)
  assert.equal(f.open().read('cn','a').used,10)
  assert.equal(f.book.read('cn','b').mode,'once')
  assert.equal(f.set({limit:15}).remaining,5)
})

test('native grant excludes a concurrent fee card and cancellation does not authorize',async t=>{
  let resolve
  const f=setup(t,[()=>new Promise(done=>{resolve=done})])
  const pending=f.budget.request({mode:'session',limit:10})
  await assert.rejects(f.run(),{code:'BUDGET_BUSY'})
  resolve({answers:[{id:'pixverse-authorize',selected:['取消']}]})
  await assert.rejects(pending,{code:'DECLINED'})
  assert.equal(f.asked.length,1)
  assert.equal(f.budget.status().mode,'once')
})

test('daily replacement shares credits and expires unless renewal was enabled',t=>{
  for(const renew of [false,true]){
    const f=setup(t)
    const old=f.set({})
    const day=f.set({mode:'day',renew})
    assert.throws(()=>f.budget.reserve(old.id,[2]),{code:'BUDGET_CHANGED'})
    f.reserve(4).settle(4)
    assert.equal(f.book.read('cn','b').remaining,6)
    f.midnight()
    const next=f.budget.status()
    assert.equal(next.mode,renew?'day':'once')
    assert.notEqual(next.id,day.id)
    if(renew)assert.equal(next.remaining,10)
  }
})

test('independent workers share reservations, release unsubmitted tasks, invalidate on key change',t=>{
  const f=setup(t)
  const grant=f.set({mode:'day'})
  const hold=f.reserve(4,5)
  assert.throws(()=>f.open().reserve('cn','b',grant.id,[2]),{code:'BUDGET_LIMIT'})
  hold.settle(3)
  hold.release()
  assert.equal(f.budget.status().remaining,7)
  const stale=f.reserve(2)
  assert.equal(f.open().read('global','a').mode,'once')
  assert.throws(stale.check,{code:'BUDGET_CHANGED'})
  stale.release()
  assert.equal(f.budget.status().mode,'once')
})

test('uncertain charge halts a batch, including across automatic renewal',async t=>{
  const f=setup(t)
  f.set({mode:'day',renew:true})
  let writes=0
  await assert.rejects(f.run({tasks:[{id:'a'},{id:'b'}],submit:(_,r)=>{writes++;r.settle(undefined);return {}}}),
    e=>e.detail.submitted.length===1&&e.detail.notSubmitted[0]==='b')
  f.midnight()
  assert.equal(writes,1)
  assert.equal(f.budget.status().blocked,true)
  assert.throws(()=>f.set({limit:20}),{code:'BUDGET_BUSY'})
  assert.equal(f.set({mode:'once'}).mode,'once')
})

test('unquoted exception requires two approvals and only allows one isolated transport failure',async t=>{
  const f=setup(t,['确认授权','我接受超额风险'])
  await f.budget.request({mode:'session',limit:10,risky:true})
  assert.equal(f.asked.length,2)
  const quote=()=>{throw Object.assign(Error('timeout'),{quoteUnavailable:true})}
  await assert.rejects(f.run({quote,tasks:[{id:'a'},{id:'b'}]}),{code:'QUOTE_FAILED'})
  await assert.rejects(f.run({quote:()=>({can_generate:false,credits:5})}),{code:'QUOTE_UNAVAILABLE'})
  await assert.rejects(f.run({quote:()=>null}),{code:'QUOTE_INVALID'})
  const hold=f.reserve(1)
  await assert.rejects(f.run({quote}),{code:'BUDGET_BUSY'})
  hold.release()
  await f.run({quote,submit:(_,r)=>{assert.throws(()=>f.reserve(1));r.settle(12);return {credits:12}}})
  assert.equal(f.budget.status().used,12)
  assert.equal(f.budget.status().blocked,true)
})

test('repricing cannot exceed the budget or use a replacement authorization',async t=>{
  const f=setup(t)
  f.set({})
  let n=0
  await assert.rejects(f.run({quote:()=>({credits:++n===1?5:11,can_generate:true})}),{code:'BUDGET_LIMIT'})
  await assert.rejects(f.run({quote:()=>{f.set({limit:20});return {credits:2,can_generate:true}}}),{code:'BUDGET_CHANGED'})
  assert.equal(f.budget.status().used,0)
})

test('normal approval remains single use and cannot be inferred from text',async t=>{
  const f=setup(t,['确认提交','全权操作'])
  await f.run()
  await assert.rejects(f.run())
  assert.equal(f.budget.status().mode,'once')
  assert.equal(f.asked.length,2)
})

test('later workflow cost is counted exactly once, separately from equal video IDs',t=>{
  const f=setup(t)
  f.set({})
  f.reserve(5).settle(5,false,'task:51')
  f.book.observe('cn','video:51',90)
  f.book.observe('cn','task:51',0)
  assert.equal(f.budget.status().remaining,5)
  f.set({limit:20})
  f.book.observe('cn','task:51',470)
  f.book.observe('cn','task:51',470)
  assert.equal(f.budget.status().used,470)
  assert.equal(f.budget.status().blocked,true)
})

test('a pending session grant does not block another grant, charge, or revision',async t=>{
  const f=setup(t)
  const original=f.set({})
  let answer
  const b=budgetAccess(f.book,'cn','b',()=>new Promise(done=>{answer=done}),async()=>{},'cn')
  const request=b.request({mode:'session',limit:100})
  assert.equal(b.status().pending,true)
  assert.equal(f.budget.status().pending,false)
  assert.equal(f.budget.status().sharedBusy,true)
  await f.run()
  f.set({limit:20})
  answer({answers:[{id:'pixverse-authorize',selected:['确认授权']}]})
  assert.equal((await request).remaining,100)
  assert.equal(f.budget.status().remaining,15)
  assert.throws(()=>f.book.configure('cn','a',{mode:'once'},original.revision),{code:'BUDGET_CHANGED'})
  assert.throws(()=>f.book.configure('cn','c',{mode:'day',limit:100},original.revision),{code:'BUDGET_CHANGED'})
})

test('shared authorization still excludes conflicting grants and same-session calls',async t=>{
  let answer
  const f=setup(t,[()=>new Promise(done=>{answer=done})])
  const b=budgetAccess(f.book,'cn','b',()=>assert.fail('duplicate'),async()=>{},'cn')
  const request=f.budget.request({mode:'day',limit:50})
  assert.equal(b.status().pending,true)
  await assert.rejects(b.request({mode:'session',limit:20}),{code:'BUDGET_BUSY'})
  answer({answers:[{id:'pixverse-authorize',selected:['取消']}]})
  await assert.rejects(request,{code:'DECLINED'})
  assert.equal(b.status().pending,false)
})

test('daily fee choice discloses replacement before amount approval and cannot silently accept custom text',async t=>{
  for(const [choice,reason] of [['取消','DECLINED'],['anything','BUDGET_INVALID'],['授权 1 积分','BUDGET_INVALID']]){
    const f=setup(t,['设置单日预算',choice])
    f.book.configure('cn','b',{mode:'session',limit:30},f.budget.status().revision)
    await assert.rejects(f.run(),{code:reason})
    assert.match(f.asked[1].detail,/替换其他会话/)
    assert.equal(f.budget.status().mode,'once')
    assert.equal(f.book.read('cn','b').limit,30)
  }
})

const full=()=>Object.assign(Error('500044'),{code:500044,submissionState:'rejected'})

test('retry just the rejected item, retaining reservations without a second approval',async t=>{
  const f=setup(t)
  f.set({limit:15})
  const seen=[],delays=[]
  let n=0
  const result=await f.run({
    tasks:['a','b','c'].map(id=>({id})),
    waitForCapacity:async ms=>{
      delays.push(ms)
      assert.equal(f.budget.status().waiting,true)
      assert.equal(f.budget.status().reserved,10)
      assert.equal(f.budget.status().used,5)
      assert.throws(()=>f.reserve(1),{code:'BUDGET_LIMIT'})
    },
    submit:async({id},r)=>{
      seen.push(id)
      if(id==='b'&&n++<2)throw full()
      r.settle(5)
      return {videoId:seen.length}
    },
  })
  assert.deepEqual(seen,['a','b','b','b','c'])
  assert.deepEqual(delays,[5000,10000])
  assert.equal(result.submitted.length,3)
  assert.equal(f.budget.status().used,15)
  assert.equal(f.budget.status().waiting,false)
  assert.equal(f.asked.length,0)
})

test('capacity delay rechecks quote, revocation, cancellation, identity and expiry',async t=>{
  for(const [change,code] of Object.entries({price:'REQUOTE_CHANGED',revoke:'BUDGET_CHANGED',
    cancel:'ABORTED',target:'TARGET_CHANGED',expire:'EXPIRED'})){
    const f=setup(t),ctrl=new AbortController()
    f.set({})
    let n=0,price=5,region='cn',time=0
    await assert.rejects(f.run({
      now:()=>time,signal:ctrl.signal,target:()=>({region}),
      tasks:[{id:'first'},{id:'second'}],
      quote:()=>({credits:price,can_generate:true}),
      waitForCapacity:async()=>{
        if(change==='price')price++
        if(change==='revoke')f.set({mode:'once'})
        if(change==='cancel')ctrl.abort()
        if(change==='target')region='global'
        if(change==='expire')time=310000
      },
      submit:(_,r)=>{if(++n===1){r.settle(5);return {videoId:42}}throw full()},
    }),e=>e.code===code&&e.detail.submitted[0].result.videoId===42&&
      e.detail.notSubmitted.join()==='second'&&!e.detail.unknown)
    assert.equal(n,2)
    assert.equal(f.budget.status().reserved??0,0)
  }
})

test('bounded retries exclude unquoted, ambiguous and non-capacity failures',async t=>{
  for(const kind of ['rejected','unknown','unquoted','other']){
    const f=setup(t)
    f.set({risky:true})
    let n=0
    await assert.rejects(f.run({
      waitForCapacity:async()=>{},
      quote:()=>{if(kind==='unquoted')throw Object.assign(Error('timeout'),{quoteUnavailable:true})
        return {credits:5,can_generate:true}},
      submit:()=>{n++;const e=full()
        if(kind==='unknown')e.submissionState='unknown'
        if(kind==='other')e.code=400012
        throw e},
    }),{code:'PARTIAL'})
    assert.equal(n,kind==='rejected'?7:1)
    assert.equal(f.budget.status().inFlight,0)
  }
})

test('quote and automatic receipt describe the same five-shot example without implying manual approval',async t=>{
  const {receiptNotice,spendingNotice}=await import('../budget.mjs')
  const f=setup(t)
  f.set({mode:'day',limit:5000})
  assert.match(spendingNotice(f.budget.status(),960),/预计 960 积分，尚未提交生成.*单日预算剩余 5000.*自动提交/)
  const hold=f.reserve(192,192,192,192,192)
  const charges=Array.from({length:5},()=>({...hold.settle(192),cost:192}))
  assert.equal(receiptNotice(charges),'已按单日预算自动提交 5 项。平台回执合计 960 积分。单日预算剩余 4040 积分。')
  assert.match(spendingNotice(f.budget.status(),4041),/额度不足/)
  assert.match(spendingNotice({mode:'once'},8),/提交生成前需要用户确认费用/)
  assert.match(receiptNotice([{mode:'session',cost:undefined,remaining:20,blocked:true}]),/费用不明.*暂停/)
})
