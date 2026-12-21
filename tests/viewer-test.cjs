const {JSDOM}=require('jsdom'),fs=require('fs'),vm=require('vm');
const {test}=require('node:test'),assert=require('node:assert/strict');
const read=n=>fs.readFileSync('nepu-lounge/'+n,'utf8');
const files=JSON.parse(read('manifest.json')).content_scripts[0].js;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function boot(t,store={},friday=false,custom=true){
 const html='<header><input id="search-input"></header><main><h2>New</h2><article><a href="/show/one"><img alt="Given" src="/pic.jpg"></a></article><article data-genre="Fantasy" data-release-date="2022-09-09"><a href="/show/two"><img alt="Story" src="/next.jpg"></a><p class="description">A magical journey to meet his family on the other side of the world</p></article></main>';
 const w=new JSDOM(html,{url:'https://nepu.io/',runScripts:'outside-only',pretendToBeVisual:true}).window;
 t.after(()=>w.close());
 if(friday)w.Date=class extends Date{constructor(...args){super(...(args.length?args:[2026,11,11,9]))}};
 w.chrome={runtime:{id:'test',getURL:n=>'https://ext.example/'+n},storage:{local:{get:async k=>({[k]:store[k]}),set:async obj=>Object.assign(store,JSON.parse(JSON.stringify(obj)))}}};
 w.fetch=async()=>({ok:false});
 w.HTMLElement.prototype.scrollIntoView=()=>{};
 let readback='';
 w.speechSynthesis={getVoices:()=>[{lang:'en-US',localService:true}],speak:m=>readback=m.text,cancel:()=>{}};
 w.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};
 for(const file of files){
   w.eval(read(file));
   if(file==='local-defaults.js'&&custom)Object.assign(w.__nfLocalDefaults,{genres:['Boys’ Love'],format:'anime',narrate:true});
 }
 await w.__nepuLoungeReady;await pause(70);
 const root=w.document.querySelector('#nl-app').shadowRoot;
 const $=s=>root.querySelector(s);
 return {store,w,root,$,api:w.__nepuLoungeAPI,app:w.__nlAppAPI,readback:()=>readback};
}
test('Quiz, personal rail, 7 themes and settings persist across reload with isolated new viewers',async t=>{
 const {w,root,$,api,app,store}=await boot(t);
 assert.equal(api.profile().taste.genres[0],'Boys’ Love');
 assert($('.nf-discover'));assert.equal(app.state.catalog[1].releaseDate,'2022-09-09');
 $('[data-action=menu]').click();$('[data-action=preferences]').click();
 const f=$('#taste-form');f.elements.format.value='any';
 for(const el of f.querySelectorAll('input[type=checkbox]'))el.checked=el.parentElement.textContent==='Fantasy';
 f.elements.keywords.value='journey';f.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
 assert.equal(api.profile().taste.genres[0],'Fantasy');assert.equal($('.shelf .art').href,'https://nepu.io/show/two');
 app.open('settings');assert.equal(root.querySelectorAll('[data-theme]').length,7);
 $('[data-theme=paper]').click();assert.equal(w.document.documentElement.dataset.nfTheme,'paper');
 $('[data-personal=pets]').click();assert($('.nf-pets').hidden);
 $('[data-setting=next]').click();assert(api.getData().next);
 const reloaded=await boot(t,store);assert.equal(reloaded.api.profile().theme,'paper');
 assert.equal(reloaded.api.profile().taste.keywords,'journey');
 $('[data-action=profiles]').click();const form=$('#profile-form');form.elements.name.value='Guest';
 form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
 assert.equal(api.getData().active,'Guest');assert.equal(api.profile().taste.genres.length,0);assert(!api.getData().next);
 assert.equal(api.profile().theme,'midnight');
 $('[data-action=profiles]').click();$('[data-profile=You]').click();assert.equal(api.profile().theme,'paper');assert(api.getData().next);
 const neutral=await boot(t,{},false,false);assert.equal(neutral.api.profile().taste.genres.length,0);
});
test('Friday on startup once per viewer, with local speech, plus genuine elapsed play time instead of timeline jumps',async t=>{
 const {w,$,api,store,readback}=await boot(t,{},true);
 assert($('[data-action=read-report]'));$('[data-action=read-report]').click();assert(readback().includes('Friday'));
 const second=await boot(t,store,true);assert(!second.$('[data-action=read-report]'));
 const viewer=w.__nfViewer,profile=api.profile();
 for(const [currentTime,stamp] of [[1,0],[9,8000],[101,16000],[110,25000]])
   viewer.measure(profile,{title:'Example'},'id',{currentTime},stamp);
 const entries=Object.values(profile.watchDays)[0];assert.equal(entries.id.seconds,17);
});
test('Private config mirror emits and renames separate, path-safe files',async()=>{
 const saved=new Map();let changed;
 const dir={getFileHandle:async n=>({createWritable:async()=>({write:async b=>saved.set(n,JSON.parse(b)),close:async()=>{}})}),
  async *entries(){for(const k of saved.keys())yield [k,{kind:'file'}]},removeEntry:async n=>saved.delete(n)};
 const runtime={onStartup:{addListener(){}},onInstalled:{addListener(){}}};
 vm.runInNewContext(read('files.js'),{navigator:{storage:{getDirectory:async()=>({getDirectoryHandle:async()=>dir})}},
   chrome:{runtime,storage:{onChanged:{addListener:f=>changed=f}}},console});
 const apply=async (oldValue,newValue)=>{changed({'nepu-lounge-v1':{oldValue,newValue}},'local');await pause(20)};
 const before={profiles:{'../../a':{theme:'orbit'},Sam:{theme:'paper'}}};
 await apply(null,before);assert.equal(saved.size,2);assert.equal(saved.get('userSam.config').profile.theme,'paper');
 assert(![...saved.keys()].some(k=>k.includes('/')));
 await apply(before,{profiles:{Sam:{theme:'paper'},Jo:{theme:'orbit'}}});
 assert.equal(saved.size,2);assert(saved.has('userJo.config'));
});
