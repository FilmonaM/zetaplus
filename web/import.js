// Import only known training data, with validated fields. Never load executable HTML.
function cleanBackup(v) {
  if(!v||typeof v!=='object')throw Error('Invalid progress file')
  const num=(x,min,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max
  const integer=(x,min,max)=>num(x,min,max)&&Number.isInteger(x)
  const array=(x,f,limit=100000)=>Array.isArray(x)&&x.length<=limit&&x.every(f)
  const dict=(x,key,f)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.entries(x).every(([k,y])=>key.test(k)&&f(y))
  const date=/^\d{4}-\d{1,2}-\d{1,2}$/,percent=/^(?:\d{1,3}%|—)$/
  const n=freshProgress()
  if(!integer(v.goal,10,150)||![30,60,120,300].includes(v.dur)||!array(v.ops,x=>integer(x,0,3),4)||!v.ops.length||new Set(v.ops).size!==v.ops.length||!integer(v.mode,0,2)||!integer(v.lang,0,1)||!integer(v.xp,0,1e12))throw Error('Invalid training settings')
  Object.assign(n,{goal:v.goal,dur:v.dur,ops:v.ops,mode:v.mode,lang:v.lang,xp:v.xp})
  if(integer(v.focus,0,3))n.focus=v.focus
  if(!array(v.runs,x=>x&&integer(x.score,0,1e6)&&integer(x.dur,1,300)&&typeof x.date==='string'&&date.test(x.date)&&integer(x.mode,0,2)&&integer(x.goal,10,150)&&typeof x.ops==='string'&&/^[0-3]{1,4}$/.test(x.ops)&&typeof x.clean==='string'&&percent.test(x.clean)&&typeof x.fast==='string'&&percent.test(x.fast)))throw Error('Invalid session history')
  n.runs=v.runs.map(({score,dur,date,mode,goal,ops,clean,fast})=>({score,dur,date,mode,goal,ops,clean,fast}))
  if(!array(v.facts,x=>x&&integer(x.x,0,1e7)&&integer(x.y,1,1e7)&&integer(x.o,0,3)&&integer(x.v,0,1e7)&&num(x.t,0,1e7)&&num(x.p,0,120)&&typeof x.ok==='boolean',3000))throw Error('Invalid arithmetic history')
  n.facts=v.facts.map(({x,y,o,v,t,p,ok,err})=>({x,y,o,v,t,p,ok,err:!!err}))
  if(!array(v.quant,x=>x&&integer(x.i,0,qs.length-1)&&typeof x.ok==='boolean'&&num(x.time,0,1e9)))throw Error('Invalid quant history')
  n.quant=v.quant.map(({i,ok,time,help})=>({i,ok,time,help:!!help}))
  if(!dict(v.solved,/^\d{1,3}$/,x=>x===true)||!dict(v.notes,/^\d{1,3}--?\d{1,3}$/,x=>typeof x==='string')||!dict(v.draft,/^\d{1,3}-[01]$/,x=>typeof x==='string')||!dict(v.days,date,x=>dict(x,/^(a|b|c|q|practice)$/,y=>y===true)))throw Error('Invalid notes or daily data')
  Object.assign(n,{solved:v.solved,notes:v.notes,draft:v.draft,days:v.days})
  return n
}
function importPanel(){
  panelMarkup('Import progress','<p>Import an older ZetaPlus backup. This replaces the currently selected guest or account progress. Download a backup first.</p><textarea id="import-data" rows=6 placeholder="Paste progress JSON"></textarea><input id="backup-file" type="file" accept=".json,application/json"><p id="account-message"></p>'+btn('Download current backup','backup()')+btn('Import progress','importProgress()','primary'))
  $('#backup-file').onchange=async e=>{const f=e.target.files[0];if(f){if(f.size>5*1024*1024){accountMessage('File is too large.');return}$('#import-data').value=await f.text()}}
}
function importProgress(){
  try{
    const next=cleanBackup(JSON.parse($('#import-data').value))
    if(!confirm('Replace all current progress with this backup?'))return
    replaceProgress(next);persistProgress();closeD();accountPanel()
  }catch(e){accountMessage(e.message)}
}
