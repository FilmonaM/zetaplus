onmessage=async ({data:{lang,src,tests}})=>{
try{
if(lang)importScripts('cpp.js');else importScripts('skulpt.min.js','skulpt-stdlib.js')
postMessage('ready')
for(let input of tests){
let out='',lines=input.split('\n'),write=x=>{out+=x;if(out.length>5000)throw Error('Output limit exceeded')}
if(lang)JSCPP.run(src,input+'\n',{stdio:{write}})
else{
Sk.configure({__future__:Sk.python3,output:write,inputfun:()=>Promise.resolve(lines.shift()??''),inputfunTakesPrompt:true,read:f=>{if(!Sk.builtinFiles.files[f])throw Error('Module unavailable');return Sk.builtinFiles.files[f]}})
await Sk.misceval.asyncToPromise(()=>Sk.importMainWithBody('<stdin>',false,src,true))}
postMessage({out:out.trim()})
}
}catch(e){postMessage({error:String(e).slice(0,1200)})}}
