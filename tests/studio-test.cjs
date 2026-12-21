const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{test}=require('node:test');
const {JSDOM}=require('jsdom');
const read=n=>fs.readFileSync('nepu-lounge/'+n,'utf8');
test('Continuation screen retains the original action and never invokes it automatically',async t=>{
  const w=new JSDOM('<title>Page not found</title><h1>404</h1><a href="/">Homepage Go</a>',{url:'https://nepu.io/show/test',runScripts:'outside-only'}).window;
  t.after(()=>w.close());const a=w.document.querySelector('a');let count=0;a.onclick=e=>{e.preventDefault();count++};
  w.eval(read('recovery.js'));assert.equal(w.document.documentElement.dataset.nfRecovery,'continue');
  assert.equal(w.document.querySelector('[data-nf-continue]'),a);assert.equal(count,0);a.click();assert.equal(count,1);
});
test('A normal title with 404 in its description keeps its native layout',t=>{
  const w=new JSDOM('<h1>Room 404</h1><p>Page not found in a novel</p>',{runScripts:'outside-only'}).window;
  t.after(()=>w.close());w.eval(read('recovery.js'));assert.equal(w.document.querySelector('#nf-recovery'),null);
});
test('Offline app boot offers status and retry. A successful retry opens the normal homepage',async()=>{
  let fail=true,opened='';
  const w=new JSDOM(read('launch.html')).window;
  try{
    vm.runInNewContext(read('launch.js'),{document:w.document,URL,AbortSignal,location:{replace:s=>opened=s},fetch:async url=>{
      if(url==='build.json')return {json:async()=>JSON.parse(read('build.json'))};
      if(fail)throw Error('Disconnected');return {status:403,ok:false};
    }});
    await new Promise(r=>setImmediate(r));assert.equal(w.document.querySelector('section').hidden,false);
    assert.match(w.document.body.className,/offline/);assert.equal(w.document.querySelector('a').href,'https://rar.to/');
    fail=false;await w.document.querySelector('button').onclick();assert.equal(opened,'https://nepu.io/#nepu-lounge');
  }finally{w.close()}
});
test('Cache removal preserves all viewer and cursor keys',async()=>{
  const w=new JSDOM('',{runScripts:'outside-only',url:'https://nepu.io/'}).window;
  try{
    const rows={'nepu-lounge-desk-v1:https://nepu.io/movies':{},'nepu-lounge-desk-v1:position:You':{},'nepu-lounge-v1':{},'nepuflix-studio-v1':{}};
    w.chrome={storage:{local:{get:async()=>rows,remove:async keys=>keys.forEach(k=>delete rows[k])}}};
    w.eval(read('desk.js'));await w.__nlDesk({loading(){}}).clearCache();
    assert.deepEqual(Object.keys(rows),['nepu-lounge-desk-v1:position:You','nepu-lounge-v1','nepuflix-studio-v1']);
  }finally{w.close()}
});
