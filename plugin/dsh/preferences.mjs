// Project choices and fee authorization have independent lifetimes.
// Persist only resolved settings and opaque identifiers, never briefs or API keys.
import { DatabaseSync } from 'node:sqlite'
import { chmodSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { randomUUID } from 'node:crypto'
import { PreflightError } from './preflight.js'

const factory = {model:'auto',quality:'auto',audio:'auto'}
const invalid = message => { throw new PreflightError('PREFERENCES_INVALID',message) }
const stopped = () => new PreflightError('ABORTED','当前操作已中断，创作需求仍保留在对话中。未提交生成。')
const deferred = reason => ({planningOnly:true,reason,
  message:'通用偏好尚未保存。请继续在对话中整理需求或分镜，无需重新确认需求。本轮不要报价、生成或扣费。'})

export function preferences(value) {
  const {model,quality,audio}=value??{}
  if(!['auto','v6','v7'].includes(model)||!['auto','720p','1080p'].includes(quality)||
    !['auto','on','off'].includes(audio))invalid('生成偏好无效。')
  return {model,quality,audio}
}

// Creative details stay in the conversation, not in shared preferences.
export const projectRatios=['16:9','9:16','1:1','4:3','3:4','2:3','3:2','21:9']
function recommendation(args={}){
  const model=String(args.model??'v7').trim().toLowerCase()
  const quality=args.quality??'720p'
  if(!['v6','v7'].includes(model)||!['720p','1080p'].includes(quality))invalid('请检查生成偏好。')
  return {model,quality,generateAudio:args.generateAudio===true}
}

export function planOptions(tasks) {
  if(!Array.isArray(tasks)||!tasks.length||tasks.length>100)invalid('请提供 1 至 100 个镜头。')
  const requires6=tasks.some(t=>t.mode==='first_last'||t.duration<3||['360p','540p'].includes(t.quality))
  const requires7=tasks.some(t=>t.duration>15||t.references?.length>7||t.videoReferences?.length||t.audioReferences?.length)
  if(requires6&&requires7)invalid('镜头无法共用一种模型，请将首尾帧与 V7 专属素材分组。')
  if(tasks.some(t=>t.duration!=null&&(!Number.isInteger(t.duration)||t.duration<1||t.duration>60)))
    invalid('请检查镜头时长。')
  return {forced:requires6?'v6':requires7?'v7':null}
}

export function resolvePlan(plan,choices) {
  const {model,quality,audio}=preferences(choices)
  const actual={
    model:model==='auto'?plan.recommended.model:model,
    quality:quality==='auto'?plan.recommended.quality:quality,
    generateAudio:audio==='auto'?plan.recommended.generateAudio:audio==='on',
  }
  if(plan.forced&&plan.forced!==actual.model)invalid('此镜头组合需要 '+plan.forced.toUpperCase()+'，请调整偏好。')
  return actual
}

export function applyPlan(tasks,actual){
  const {aspectRatio,...settings}=actual
  const result=tasks.map(t=>({...t,...settings,...(aspectRatio&&['text','fusion'].includes(t.mode)?{aspectRatio}:{})}))
  const {forced}=planOptions(result)
  if(forced&&forced!==actual.model)invalid('本项目的模型无法处理这些镜头，请先调整项目偏好。')
  return result
}

export function createProjects(file,{displayTimeout=3500,choiceTimeout=300000}={}) {
  const pending=new Map(), listeners=new Map(), running=new Map(), paused=new Map()
  function storage(fn) {
    mkdirSync(dirname(file),{recursive:true,mode:0o700})
    const db=new DatabaseSync(file)
    try{
      chmodSync(file,0o600)
      db.exec('PRAGMA busy_timeout=2000; CREATE TABLE IF NOT EXISTS prefs (k TEXT PRIMARY KEY, v TEXT NOT NULL)')
      return fn(db)
    }finally{db.close()}
  }
  function read(k){
    const json=storage(db=>db.prepare('SELECT v FROM prefs WHERE k=?').get(k)?.v)
    return json?JSON.parse(json):null
  }
  function write(k,value){
    storage(db=>db.prepare('INSERT OR REPLACE INTO prefs VALUES (?,?)').run(k,JSON.stringify(value)))
    return value
  }
  // Presence of the defaults record is the setup flag. All-auto is a valid
  // explicit choice. Old per-project snapshots do not set global defaults.
  const defaults=()=>{
    const saved=read('defaults')
    return {...preferences(saved??factory),configured:saved!==null}
  }
  function save(value){
    const settings=write('defaults',preferences(value))
    // A different open dialog must not overwrite a newer settings decision.
    for(const request of pending.values())request.finish(settings)
    for(const sid of listeners.keys())notify(sid)
    return {...settings,configured:true}
  }
  const changed=()=>invalid('项目、会话或连接已变化，请重新发起。')
  function notify(sid){
    for(const wake of [...(listeners.get(sid)??[])])wake()
  }
  // Long polling keeps the native composer available even with the sidebar closed.
  async function watch(sid,signal){
    if(!sid||sid.length>512)changed()
    if(defaults().configured)return null
    if(!pending.has(sid)&&!signal?.aborted){
      await new Promise(resolve=>{
        if(!listeners.has(sid))listeners.set(sid,new Set())
        const list=listeners.get(sid)
        const done=()=>{
          clearTimeout(timer)
          list.delete(done)
          if(!list.size)listeners.delete(sid)
          signal?.removeEventListener('abort',done)
          resolve()
        }
        const timer=setTimeout(done,12000)
        list.add(done)
        signal?.addEventListener('abort',done,{once:true})
      })
    }
    const request=pending.get(sid)
    if(!request||signal?.aborted)return null
    return request.view
  }
  async function respond(sid,scope,{id,action,choices}){
    const req=pending.get(sid)
    if(!req||req.scope!==scope||req.view.id!==id)changed()
    if(action==='shown'){req.seen();return {shown:true}}
    if(action==='cancel'){req.finish(deferred('dismissed'));return {cancelled:true}}
    if(action!=='confirm'||defaults().configured)changed()
    // Saving resolves any other open setup screens with the same global choice.
    return {confirmed:true,defaults:save(choices)}
  }
  function dialog(sid,request,signal){
    return new Promise((resolve,reject)=>{
      const finish=(value,error)=>{
        if(pending.get(sid)!==request)return
        pending.delete(sid)
        clearTimeout(fallback)
        clearTimeout(expiry)
        signal?.removeEventListener('abort',abort)
        if(error)reject(error)
        else resolve(value)
      }
      const abort=()=>finish(null,stopped())
      const fallback=setTimeout(()=>finish(deferred('not_visible')),displayTimeout)
      const expiry=setTimeout(()=>finish(deferred('timed_out')),choiceTimeout)
      Object.assign(request,{seen:()=>clearTimeout(fallback),finish})
      pending.set(sid,request)
      if(signal?.aborted)return abort()
      signal?.addEventListener('abort',abort,{once:true})
      notify(sid)
    })
  }
  async function select({sid,scope,turn,args,tasks,projectId,explicit,late=false,signal,verify,native,enablePanel}){
    const ns=JSON.stringify([scope,sid])
    const turnKey=ns+':turn:'+turn
    const key=id=>ns+':project:'+id
    if(paused.get(sid)?.turn===turn){
      if(explicit)return paused.get(sid).result
      throw new PreflightError('PLANNING_ONLY',paused.get(sid).result.message)
    }
    const previous=read(turnKey)
    if(projectId){
      const selected=read(key(projectId))
      if(!selected)changed()
      applyPlan(tasks,selected.actual)
      return selected
    }
    if(previous)return previous
    const current=running.get(ns)
    if(current){
      if(current.turn===turn){
        const result=await current.promise
        if(!explicit&&result.planningOnly)throw new PreflightError('PLANNING_ONLY',result.message)
        return result
      }
      invalid('请先完成当前项目的偏好确认。')
    }
    // Generation and quote tools never start preference setup. Standalone
    // shots retain their explicit parameters and use defaults only for omissions.
    if(!explicit){
      const base=defaults()
      return {tasks:tasks.map(t=>({
        ...t,
        ...(t.model==null&&base.model!=='auto'?{model:base.model}:{}),
        ...(t.quality==null&&base.quality!=='auto'?{quality:base.quality}:{}),
        ...(t.generateAudio==null&&base.audio!=='auto'?{generateAudio:base.audio==='on'}:{}),
      }))}
    }
    const work=async()=>{
      let base=defaults()
      const view={recommended:recommendation(args),defaults:base,id:randomUUID()}
      if(!base.configured&&!late){
        let selected
        if(enablePanel)selected=await dialog(sid,{scope,view},signal)
        if(selected?.planningOnly){
          paused.set(sid,{turn,result:selected})
          return selected
        }
        if(!selected&&!defaults().configured){
          const choices=await native(view)
          await verify()
          if(signal?.aborted)throw stopped()
          if(!defaults().configured)selected=save(choices)
        }
        base=selected??defaults()
      }
      if(signal?.aborted)throw stopped()
      await verify()
      const actual=resolvePlan(view,base)
      if(args?.aspectRatio){
        if(!projectRatios.includes(args.aspectRatio))invalid('成片画幅无效。')
        actual.aspectRatio=args.aspectRatio
      }
      const result={projectId:randomUUID(),actual}
      write(key(result.projectId),result)
      write(turnKey,result)
      return result
    }
    const promise=work()
    running.set(ns,{turn,promise})
    try{
      const result=await promise
      if(!explicit&&result.planningOnly)throw new PreflightError('PLANNING_ONLY',result.message)
      return result
    }catch(e){
      if(e.code==='ABORTED'||e.code==='DECLINED')paused.set(sid,{turn,result:deferred('interrupted')})
      throw e
    }finally{running.delete(ns)}
  }
  return {select,defaults,save,watch,respond,isPaused:(sid,turn)=>paused.has(sid)&&paused.get(sid).turn===turn}
}
