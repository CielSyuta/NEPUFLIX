const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const dir='nepu-lounge/';
let connect,feed,close,ready,fail,lines=[];
const loaded=new Promise((resolve,reject)=>{ready=resolve;fail=reject});
const env={WebAssembly,URL,atob,TextDecoder,TextEncoder,setTimeout,clearTimeout,performance,console,
  chrome:{runtime:{id:'test',getURL:file=>file,onConnect:{addListener:f=>connect=f}}},
  location:{href:'chrome-extension://test/voice-worker.js'},
  fetch:async file=>({ok:true,arrayBuffer:()=>fs.readFileSync(dir+file)}),
  importScripts:file=>run(file)};
env.self=env;vm.createContext(env,{codeGeneration:{strings:false,wasm:true}});
const run=file=>vm.runInContext(fs.readFileSync(dir+file,'utf8'),env,{filename:file});
run('voice-worker.js');
const port={name:'nl-english',sender:{id:'test',url:'https://nepu.io/show/test'},onMessage:{addListener:f=>feed=f},
  onDisconnect:{addListener:f=>close=f},postMessage:m=>{
    if(m.type==='ready')ready();
    if(m.type==='error')fail(new Error('engine failed'));
    if(m.done&&m.text)lines.push(m.text);
  }};
(async()=>{
  connect(port);
  try{await loaded}catch(e){await run('loadEnglish()');throw e}
  const wav=fs.readFileSync('tests/sample.wav');
  const start=wav.indexOf('data')+8;
  const samples=new Int16Array(wav.buffer,wav.byteOffset+start,(wav.length-start)/2);
  for(let i=0;i<samples.length;i+=2048)feed({type:'pcm',epoch:0,samples:Array.from(samples.subarray(i,i+2048))});
  for(let i=0;i<20;i++)feed({type:'pcm',epoch:0,samples:Array(2048).fill(0)});
  console.log('Recognized:',lines);
  assert.match(lines.join(' '),/one two three|welcome|english|this is a test/i);
  feed({type:'reset',epoch:1});close();
  console.log('Offline English speech recognition passed with dynamic JS compilation disabled.');
})().catch(e=>{console.error(e.stack);process.exitCode=1});
