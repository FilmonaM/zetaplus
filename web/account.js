// This file is loaded before app.js. Functions that access the training state
// execute only after app.js has initialized.
const freshProgress=()=>({goal:60,dur:120,ops:[0,1,2,3],mode:0,runs:[],facts:[],quant:[],solved:{},notes:{},draft:{},days:{},xp:0,lang:0})
const readStored=key=>{try{return JSON.parse(localStorage.getItem(key)||'null')}catch{return null}}
const copyState=x=>JSON.parse(JSON.stringify(x))
let account=null,rev=null,dirty=false,conflict=false,syncLabel='Guest · this browser',syncTimer=null,inFlight=null
const accountKey=id=>'zp3:user:'+id
const client=()=>window.zetaClient
function replaceProgress(next){
  stop();worker?.terminate();Q=null
  Object.keys(s).forEach(k=>delete s[k])
  Object.assign(s,freshProgress(),copyState(next||{}))
  go(0)
}
function cacheProgress(){
  if(account)localStorage.setItem(accountKey(account.id),JSON.stringify({state:s,rev,dirty}))
  else localStorage.setItem('zp3',JSON.stringify(s))
}
function persistProgress(){
  if(account)dirty=true
  try{cacheProgress()}catch(e){syncLabel='Browser storage full · download a backup'}
  if(account&&!conflict){
    clearTimeout(syncTimer)
    syncLabel='Changes pending'
    syncTimer=setTimeout(()=>flushProgress(),900)
  }
}
function accountInitial(){return account?esc((account.email||'U')[0].toUpperCase()):'G'}
function accountMessage(value){const el=document.getElementById('account-message');if(el)el.textContent=value}
function setSync(value){syncLabel=value;accountMessage(value)}
async function cloudRow(id){let {data,error}=await client().from('zetaplus_progress').select('state,revision').eq('user_id',id).maybeSingle();if(error)throw error;return data}
async function flushProgress(){
  clearTimeout(syncTimer)
  if(inFlight)return inFlight
  if(!account||!dirty||conflict)return !conflict
  const id=account.id,base=rev,state=copyState(s),snapshot=JSON.stringify(state)
  setSync('Saving…')
  inFlight=(async()=>{
    try{
      const row={user_id:id,state,revision:base===null?0:base+1,updated_at:new Date().toISOString()}
      const result=base===null
        ?await client().from('zetaplus_progress').insert(row).select('revision').single()
        :await client().from('zetaplus_progress').update(row).eq('user_id',id).eq('revision',base).select('revision').maybeSingle()
      if(account?.id!==id)return false
      if(result.error?.code==='23505'||(!result.error&&!result.data)){
        conflict=true;setSync('Sync conflict · resolve in your account panel');return false
      }
      if(result.error)throw result.error
      rev=result.data.revision;dirty=JSON.stringify(s)!==snapshot
      cacheProgress()
      setSync(dirty?'Changes pending':'Cloud saved')
      return true
    }catch(e){setSync('Unable to sync · your local copy is retained');return false}
  })()
  try{return await inFlight}finally{
    inFlight=null
    // A save may have captured a snapshot immediately before another edit.
    if(account?.id===id&&dirty&&!conflict&&syncLabel==='Changes pending')syncTimer=setTimeout(flushProgress,300)
  }
}
function lockApp(lock){document.querySelector('main').inert=lock;document.querySelector('header').inert=lock}
async function loadAccount(user){
  if(account?.id===user.id)return
  lockApp(true)
  try{
    let row,local=readStored(accountKey(user.id))
    try{row=await cloudRow(user.id)}catch(e){if(!local)throw e;row=undefined}
    if(row?.state)row.state=cleanBackup(row.state)
    account=user
    let localPending=local?.dirty===true
    if(row===undefined){
      rev=local.rev;dirty=localPending;conflict=false;replaceProgress(local.state);setSync('Offline · using your account’s local copy')
    }else if(localPending){
      rev=local.rev;dirty=true;conflict=(row?.revision??null)!==rev;replaceProgress(local.state)
      setSync(conflict?'Sync conflict · resolve in account panel':'Changes pending')
      if(!conflict)flushProgress()
    }else{
      rev=row?.revision??null;dirty=false;conflict=false;replaceProgress(row?.state?cleanBackup(row.state):freshProgress());setSync(row?'Cloud saved':'Account ready')
    }
    cacheProgress();header()
  }finally{lockApp(false)}
}
async function initAccount(){
  if(!client())return
  lockApp(true)
  try{
    client().auth.onAuthStateChange((event,session)=>{
      if(event==='PASSWORD_RECOVERY')setTimeout(()=>accountPanel('recovery'),0)
      if(event==='SIGNED_OUT'&&account)setTimeout(exitAccount,0)
    })
    const {data,error}=await client().auth.getSession()
    if(error)throw error
    if(data.session)await loadAccount(data.session.user)
  }catch(e){syncLabel='Account unavailable · sign in again';console.warn(e.message)}
  finally{lockApp(false)}
}
function exitAccount(){
  clearTimeout(syncTimer);account=null;rev=null;dirty=false;conflict=false;setSync('Guest · this browser');replaceProgress(readStored('zp3')||freshProgress())
}
const backup=()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(s,null,2)],{type:'application/json'}))
  a.download='zetaplus-progress.json';a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function panelMarkup(title,content){
  const d=$('dialog');if(d.open)d.close()
  ask(title,content)
}
function accountPanel(view='main'){
  if(view==='recovery'&&client()){
    panelMarkup('Set a new password','<form class="stack" id="auth-form"><label>New password<input class="field" id="password" type="password" required minlength="8" autocomplete="new-password"></label><p id="account-message"></p><button class="primary">Update password</button></form>')
    $('#auth-form').onsubmit=async e=>{e.preventDefault();let {error}=await client().auth.updateUser({password:$('#password').value});if(error)accountMessage(error.message);else{closeD();accountPanel()}}
    return
  }
  if(account){
    panelMarkup('Your account','<p>'+esc(account.email||'Signed in')+'</p><p>Level '+(1+Math.floor(s.xp/250))+' · '+s.xp+' XP · '+streak()+' day streak</p><p id="account-message">'+esc(syncLabel)+'</p>'+btn('Sync now','manualSync()','primary')+(conflict?btn('Resolve sync conflict','conflictPanel()'):'')+btn('Download progress backup','backup()')+btn('Import progress backup','importPanel()')+btn('Sign out','logoutAccount()'))
    return
  }
  if(!client()){
    panelMarkup('Guest profile','<p>Level '+(1+Math.floor(s.xp/250))+' · '+s.xp+' XP</p><p>Account service has not been configured. Your progress stays in this browser.</p>'+btn('Download progress backup','backup()')+btn('Import progress backup','importPanel()'))
    return
  }
  let signup=view==='signup',reset=view==='reset'
  panelMarkup(signup?'Create account':reset?'Reset password':'Sign in','<form id="auth-form" class="stack"><label>Email<input class="field" id="email" type="email" autocomplete="email" required></label>'+(reset?'':'<label>Password<input class="field" id="password" type="password" required minlength="'+(signup?8:1)+'" autocomplete="'+(signup?'new-password':'current-password')+'"></label>')+'<p id="account-message" role="status"></p><button class="primary">'+(signup?'Create account':reset?'Send reset link':'Sign in')+'</button></form>'+btn(signup||reset?'Back to sign in':'Create account',"accountPanel('"+(signup||reset?'main':'signup')+"')")+(!reset&&!signup?btn('Forgot password?', "accountPanel('reset')",'plain'):'')+btn('Continue as guest','closeD()')+btn('Download guest progress backup','backup()','plain')+btn('Import progress backup','importPanel()','plain'))
  $('#auth-form').onsubmit=async e=>{
    e.preventDefault()
    const form=e.currentTarget,button=form.querySelector('button')
    button.disabled=true;accountMessage('Working…')
    try{
      const email=$('#email').value.trim(),password=$('#password')?.value,redirectTo=location.origin+'/'
      if(reset){let {error}=await client().auth.resetPasswordForEmail(email,{redirectTo});if(error)throw error;accountMessage('Check your email for the reset link.');return}
      let {data,error}=signup?await client().auth.signUp({email,password,options:{emailRedirectTo:redirectTo}}):await client().auth.signInWithPassword({email,password})
      if(error)throw error
      if(!data.session){accountMessage('Check your email to confirm the account before signing in.');return}
      await loadAccount(data.session.user);closeD();accountPanel()
    }catch(e){accountMessage(e.message||'Unable to complete sign-in.')}
    finally{button.disabled=false}
  }
}
async function manualSync(){
  if(conflict){conflictPanel();return}
  if(dirty){await flushProgress();accountPanel();return}
  try{let row=await cloudRow(account.id);if(row){rev=row.revision;replaceProgress(cleanBackup(row.state));cacheProgress()}setSync('Cloud saved');accountPanel()}catch(e){accountMessage(e.message)}
}
function conflictPanel(){
  panelMarkup('Resolve sync conflict','<p>Another device updated your account. Your local changes are still on this device. Download a backup before choosing which version to keep.</p>'+btn('Download local backup','backup()','primary')+btn('Load cloud version','resolveConflict(false)')+btn('Replace cloud with this device','resolveConflict(true)')+btn('Cancel','accountPanel()','plain'))
}
async function resolveConflict(keepLocal){
  if(!confirm(keepLocal?'Replace the account’s current cloud progress with this device’s progress?':'Replace this device’s account progress with the cloud version?'))return
  try{
    let row=await cloudRow(account.id)
    rev=row?.revision??null;conflict=false
    if(keepLocal){dirty=true;cacheProgress();await flushProgress()}
    else{dirty=false;replaceProgress(row?.state?cleanBackup(row.state):freshProgress());cacheProgress();setSync('Cloud loaded')}
    accountPanel()
  }catch(e){accountMessage(e.message)}
}
async function logoutAccount(){
  if(dirty&&!conflict)await flushProgress()
  if(dirty&&!confirm('Some progress has not reached the cloud. It will stay on this browser under your account. Sign out anyway?'))return
  const {error}=await client().auth.signOut({scope:'local'})
  if(error){accountMessage(error.message);return}
  closeD();exitAccount()
}
window.addEventListener('online',()=>{if(account&&dirty&&!conflict)flushProgress()})
