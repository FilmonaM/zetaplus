import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import fs from 'node:fs'
function harness(){
  const storage=new Map(), rows=new Map()
  const clone=x=>JSON.parse(JSON.stringify(x))
  const fake={from(){let kind='read',payload,filters={};const q={
    select(){return q},eq(k,v){filters[k]=v;return q},
    insert(v){kind='insert';payload=clone(v);return q},
    update(v){kind='update';payload=clone(v);return q},
    async maybeSingle(){let k=filters.user_id??payload.user_id,r=rows.get(k)
      if(kind==='read')return {data:r?clone(r):null,error:null}
      if(kind==='update'){if(!r||r.revision!==filters.revision)return {data:null,error:null};rows.set(k,payload);return {data:{revision:payload.revision},error:null}}
      throw Error('unexpected query')},
    async single(){if(rows.has(payload.user_id))return {error:{code:'23505'}};rows.set(payload.user_id,payload);return {data:{revision:payload.revision},error:null}}
  };return q}}
  const ctx=vm.createContext({console,setTimeout,clearTimeout,window:{zetaClient:fake,addEventListener(){}},document:{getElementById(){},querySelector(){return {inert:false}}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},stop(){},go(){},header(){}})
  vm.runInContext(fs.readFileSync('web/account.js','utf8')+'\n'+fs.readFileSync('web/import.js','utf8')+'\nconst s=freshProgress();let worker=null,Q=null;const qs=Array(16);',ctx)
  return {run:src=>vm.runInContext(src,ctx),storage,rows}
}
test('account-specific cloud save and user isolation with mocked Supabase',async()=>{
  const h=harness()
  h.run('s.xp=99;persistProgress()')
  await h.run("loadAccount({id:'a',email:'a@example.com'})")
  assert.equal(h.run('s.xp'),0)
  h.run('s.xp=10;persistProgress()')
  assert.equal(await h.run('flushProgress()'),true)
  assert.equal(h.rows.get('a').state.xp,10)
  h.run('exitAccount()')
  assert.equal(h.run('s.xp'),99)
  await h.run("loadAccount({id:'b',email:'b@example.com'})")
  assert.equal(h.run('s.xp'),0)
  h.run('exitAccount()')
  await h.run("loadAccount({id:'a',email:'a@example.com'})")
  assert.equal(h.run('s.xp'),10)
})
test('conflicting remote revision preserves pending local data',async()=>{
  const h=harness()
  await h.run("loadAccount({id:'a',email:'a@example.com'})")
  h.run('s.xp=1;persistProgress()');await h.run('flushProgress()')
  const other=h.rows.get('a');other.revision++;other.state.xp=8
  h.run('s.xp=4;persistProgress()')
  assert.equal(await h.run('flushProgress()'),false)
  assert.equal(h.run('conflict'),true)
  assert.equal(h.rows.get('a').state.xp,8)
  assert.equal(JSON.parse(h.storage.get('zp3:user:a')).state.xp,4)
})
test('rejects malformed and injected progress data',()=>{
  const h=harness()
  assert.equal(h.run('cleanBackup(freshProgress()).goal'),60)
  assert.throws(()=>h.run("cleanBackup({...freshProgress(),runs:[{date:'<img onerror=bad()>'}]})"))
  assert.throws(()=>h.run("cleanBackup({...freshProgress(),notes:{'__proto__x':'bad'}})"))
})
