import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { generationOptions,modelOptions } from '../adapter.mjs'
import { createProjects,applyPlan,planOptions } from '../preferences.mjs'

function setup(t){
  const dir=mkdtempSync(join(tmpdir(),'pv-project-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const file=join(dir,'prefs.sqlite'),projects=createProjects(file)
  const request={args:{aspectRatio:'16:9',quality:'1080p',generateAudio:true},
    tasks:[],explicit:true,scope:'key',sid:'A',turn:1,enablePanel:true,verify:async()=>{},native:()=>assert.fail('duplicate prompt')}
  return {request,projects,file,defaults:projects.defaults()}
}

test('model options and CLI adapter strip negative prompts on all V7 paths only',()=>{
  for(const model of ['V7','v7',' gaze ',' V7 ']){
    assert(!('negative_prompt' in modelOptions({model,negativePrompt:'blur'})))
    for(const kind of ['text','img','fusion','extend','transition','template']){
      const input={model,negative_prompt:'blur',negativePrompt:'blur',seed:3,generate_audio_switch:false}
      if(kind==='template')input.template_id=11
      const {params}=generationOptions('video/'+kind+'/generate',input)
      assert(!('negative_prompt' in params||'negativePrompt' in params))
      assert.equal(input.negative_prompt,'blur')
      assert.equal(params.audio,false)
      assert.equal(params.seed,3)
    }
  }
  assert.equal(modelOptions({model:'v6',negativePrompt:'blur'}).negative_prompt,'blur')
})

test('one decision covers all shots, persists across restarts, and is isolated by session and account',async t=>{
  const {projects,request,file,defaults}=setup(t)
  const choices={...defaults,model:'v6',audio:'off'}
  const start=projects.select(request)
  const second=projects.select(request)
  const view=await projects.watch('A')
  assert(!('brief' in view))
  for(const field of ['duration','seconds','count','total','credits','budget','tasks'])assert(!(field in view))
  const post={id:view.id,choices,action:'confirm'}
  await assert.rejects(projects.respond('B','key',post))
  await assert.rejects(projects.respond('A','other',post))
  await assert.rejects(projects.respond('A','key',{...post,action:'quote'}))
  await projects.respond('A','key',post)
  const result=await start
  assert.deepEqual(await second,result)
  assert.equal(result.actual.aspectRatio,'16:9')
  assert.equal(result.actual.generateAudio,false)
  await assert.rejects(projects.respond('A','key',post))
  projects.save(defaults)
  const restored=createProjects(file)
  assert.deepEqual(await restored.select({...request,turn:2,projectId:result.projectId,tasks:[{mode:'text'}]}),{projectId:result.projectId,actual:result.actual})
  await assert.rejects(restored.select({...request,sid:'B',projectId:result.projectId}))
  await assert.rejects(restored.select({...request,scope:'other',projectId:result.projectId}))
  const next=await restored.select({...request,turn:3})
  assert.equal(next.actual.model,'v7')
  assert.notEqual(next.projectId,result.projectId)
})

test('declined project or aborted request never falls through to a submission',async t=>{
  const {projects,request}=setup(t)
  const first=projects.select(request)
  const view=await projects.watch('A')
  await projects.respond('A','key',{action:'cancel',id:view.id})
  assert.equal((await first).reason,'dismissed')
  assert.equal((await projects.select(request)).planningOnly,true)
  await assert.rejects(projects.select({...request,explicit:false}),{code:'PLANNING_ONLY'})
  const ctrl=new AbortController()
  const request2=projects.select({...request,turn:2,signal:ctrl.signal})
  ctrl.abort()
  await assert.rejects(request2,{code:'ABORTED'})
})

test('incompatible choices never discard an input or silently downgrade a locked project',t=>{
  const {defaults,projects}=setup(t)
  const mixed=[{mode:'fusion',videoReferences:['3:move']}]
  assert.throws(()=>applyPlan(mixed,{model:'v6',quality:'720p'}))
  assert.throws(()=>applyPlan([{mode:'first_last'}],{model:'v7'}))
  assert.throws(()=>planOptions([...mixed,{mode:'first_last'}]))
  assert.throws(()=>projects.save({...defaults,audio:'silent'}))
  assert.deepEqual(projects.defaults(),defaults)
})

test('saving auto counts as configured, even in a new session and after restart',async t=>{
  const {projects,request,file,defaults}=setup(t)
  assert.equal(defaults.configured,false)
  const start=projects.select(request)
  const view=await projects.watch('A')
  await projects.respond('A','key',{action:'confirm',id:view.id,choices:defaults})
  const initial=await start
  assert(!('brief' in initial))
  const restored=createProjects(file)
  assert.equal(restored.defaults().configured,true)
  const next=await restored.select({...request,sid:'B',turn:3,args:{model:'v6'},enablePanel:false})
  assert.equal(next.actual.model,'v6')
  assert.equal(await restored.watch('B'),null)
})

test('old ask-policy defaults are respected, while prior project-only choices do not count',async t=>{
  const {projects,request,file}=setup(t)
  await projects.select({...request,late:true})
  assert.equal(projects.defaults().configured,false)
  const db=new DatabaseSync(file)
  db.prepare('INSERT INTO prefs VALUES (?,?)').run('defaults',JSON.stringify({policy:'ask',model:'v6',quality:'720p',audio:'off'}))
  db.close()
  const r=await projects.select({...request,turn:2,enablePanel:false})
  assert.equal(r.actual.model,'v6')
  assert.equal(r.actual.generateAudio,false)
})

test('no late dialog for a direct call or a batch',async t=>{
  const {projects,request}=setup(t)
  const shots=[{mode:'text',quality:'1080p',model:'v7'},{mode:'image',quality:'720p',model:'v6'}]
  const r=await projects.select({...request,tasks:shots,explicit:false,enablePanel:false})
  assert.deepEqual(r.tasks,shots)
})

test('manual settings and native first-use choices suppress future prompts',async t=>{
  const {projects,request,defaults}=setup(t)
  projects.save({...defaults,quality:'720p',audio:'off'})
  const r=await projects.select(request)
  assert.equal(r.actual.quality,'720p')
  assert.equal(r.actual.generateAudio,false)
  const second=setup(t)
  let calls=0
  const native=async()=>{calls++;return second.defaults}
  for(const turn of [1,2]){
    await second.projects.select({...second.request,turn,enablePanel:false,native})
  }
  assert.equal(calls,1)
})

test('poll alone is not display confirmation, hidden or expired setup stays planning-only',async t=>{
  for(const shown of [false,true]){
    const {file,request}=setup(t)
    const projects=createProjects(file,{displayTimeout:30,choiceTimeout:80})
    const start=projects.select(request)
    const view=await projects.watch('A')
    if(shown)await projects.respond('A','key',{id:view.id,action:'shown'})
    const result=await start
    assert.equal(result.reason,shown?'timed_out':'not_visible')
    assert.equal(result.planningOnly,true)
    assert.equal(projects.defaults().configured,false)
    await assert.rejects(projects.select({...request,explicit:false}),{code:'PLANNING_ONLY'})
    await assert.rejects(projects.respond('A','key',{id:view.id,action:'confirm',choices:projects.defaults()}))
  }
})
