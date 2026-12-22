/* Only an explicit CC action in a Nepu tab opens a port. All audio is transient.
   The speech runtime and files are private to the extension service worker. */
'use strict';
importScripts('speech/engine.js');
const files=[
  'am/final.mdl','conf/mfcc.conf','conf/model.conf','graph/disambig_tid.int',
  'graph/Gr.fst','graph/HCLr.fst','graph/phones/word_boundary.int',
  'ivector/final.dubm','ivector/final.ie','ivector/final.mat','ivector/global_cmvn.stats',
  'ivector/online_cmvn.conf','ivector/splice.conf'
];
let engine;
async function localFile(path){
  const res=await fetch(chrome.runtime.getURL('speech/'+path));
  if(!res.ok)throw Error('Missing speech resource');
  return new Uint8Array(await res.arrayBuffer());
}
async function loadEnglish(){
  const vosk=await LoadVosk({wasmBinary:await localFile('engine.wasm'),print:()=>{},printErr:()=>{}});
  vosk.SetLogLevel(-1);
  for(const name of ['','/am','/conf','/graph','/graph/phones','/ivector'])vosk.FS.mkdir('/en'+name);
  for(const file of files)vosk.FS.writeFile('/en/'+file,await localFile('en/'+file));
  const model=new vosk.Model('/en');
  return {vosk,model};
}
chrome.runtime.onConnect.addListener(port=>{
  if(port.name!=='nl-english' || port.sender?.id!==chrome.runtime.id ||
    !(globalThis.nfDomains?.some(h=>port.sender?.url?.startsWith('https://'+h+'/'))) && !/^https:\/\/(?:[\w-]+\.)*nepu\.(?:io|to)\//i.test(port.sender?.url||'')){port.disconnect();return}
  let closed=false,recognizer,vosk,model,buf,epoch=0;
  const reply=message=>{if(!closed)try{port.postMessage(message)}catch{cleanup()}};
  function cleanup(){
    if(closed)return;
    closed=true;
    recognizer?.delete();
    if(buf)vosk._free(buf);
    recognizer=null;
  }
  function reset(){
    recognizer?.delete();
    recognizer=new vosk.Recognizer(model,16000);
  }
  port.onDisconnect.addListener(cleanup);
  port.onMessage.addListener(msg=>{
    if(closed || !recognizer)return;
    try{
      if(msg.type==='reset'){epoch=msg.epoch;reset();return}
      if(msg.type!=='pcm' || msg.epoch!==epoch || !Array.isArray(msg.samples) || msg.samples.length>4096)return;
      vosk.HEAPF32.set(msg.samples,buf/4);
      const done=recognizer.AcceptWaveform(buf,msg.samples.length);
      const result=JSON.parse(done?recognizer.Result():recognizer.PartialResult());
      reply({type:'caption',epoch,done,text:(done?result.text:result.partial)||''});
    }catch{reply({type:'error'});cleanup()}
  });
  if(!engine)engine=loadEnglish().catch(error=>{engine=null;throw error});
  engine.then(loaded=>{
    if(closed)return;
    ({vosk,model}=loaded);
    buf=vosk._malloc(4096*4);
    if(!buf)throw Error('Caption memory unavailable');
    reset();reply({type:'ready'});
  }).catch(()=>{reply({type:'error'});cleanup()});
});
