const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const context=vm.createContext({URL,location:{href:'https://nepu.io/'},window:{}});
for(const file of ['identity','taste'])vm.runInContext(fs.readFileSync('nepu-lounge/'+file+'.js','utf8'),context);
const {day,rank,score,genres,recap}=context.window.__nfTaste;
const friday=new Date(2026,11,11,18,0);
const bl='Boys’ Love';
const taste={genres:[bl],keywords:'underwater, FIRST KISS',era:'new',audio:'sub',format:'anime'};
const rate=(item,profile={taste})=>score(item,profile,friday);
test('Explicit matches use genre labels, synopsis, track, release, format and whole title aliases',()=>{
  assert(genres.includes(bl));
  assert.equal(rate({title:'Bløff'}).points,0);
  const choice=rate({title:'[SUB] Sasaki and Miyano (2025)',kind:'anime',year:2025});
  assert(choice.reasons.includes(bl)&&choice.reasons.includes('Subtitled')&&choice.reasons.includes('2025'));
  assert(rate({title:'An unknown show',genre:"Boys' Love"}).points>0);
  assert.equal(rate({title:'A given name',description:'An able athlete meets a blind composer'}).points,0);
  assert(rate({title:'Shore',synopsis:'Two boys fall in love and share their first kiss.'}).reasons.includes('Matches “first kiss”'));
  assert(rate({title:'Shore',description:'An underwater expedition.'}).points>0);
  assert.equal(rate({title:'Without a year'},{taste:{era:'classic'}}).points,0);
  assert(rate({title:'A',year:2016},{taste:{era:'classic'}}).points>0);
  assert.equal(rate({title:'A',year:2017},{taste:{era:'classic'}}).points,0);
  assert(rate({title:'A',year:2017},{taste:{era:'recent'}}).points>0);
});
test('Exclude watched and hidden titles, avoid future dates, keep preferred track, learn without mutating the input',()=>{
  const movies=[
    {title:'[DUB] Given (2019)',url:'https://nepu.io/show/given-dub'},
    {title:'[SUB] Given (2019)',url:'https://nepu.io/show/given-sub'},
    {title:'A',releaseDate:'2026-12-12'}, {title:'B',release_date:'2026-12-11T12:05:00Z'},
    {title:'C',year:'2027'}, {title:'D',genres:['Music']},
    {title:'[SUB] Hidden'}, {title:'Viewed S1 E2',url:'https://nepu.io/show/viewed/season/1/episode/2'}
  ];
  const profile={taste,history:[{title:'[DUB] Viewed',url:'https://nepu.io/show/viewed/season/1/episode/1',time:45}],
    liked:[{title:'A favorite',genre:'Music'}],hidden:[{title:'Hidden'}]};
  const original=JSON.stringify([movies,profile]);
  const picks=rank(movies,profile,friday);
  assert.deepEqual(Array.from(picks,x=>x.title),['[SUB] Given (2019)','B','D']);
  assert.equal(JSON.stringify([movies,profile]),original);
  const history=Array.from({length:100},(_,i)=>({title:'Show '+i,genre:'Music',time:5}));
  assert.equal(rate({title:'D',genres:['Music']},{history}).points,12);
  assert.equal(rate({title:'D',genres:['Music']},{}).points,0);
  assert.equal(rate({title:'D',genres:['Music']},{history:[{title:'Show',genre:'Music',time:0}]}).points,0);
  const learned=rank([{title:'Old title',genre:'Music'},{title:'New title',genre:'Music'}],{history:[{title:'Old title',time:5}]},friday);
  assert.equal(learned.length,1); assert.equal(learned[0].points,4);
});
test('Friday recap spans seven local dates and combines episode plays without including stale or future records',()=>{
  assert.equal(day(friday),'2026-12-11');
  const one={title:'Show A',season:1,episode:1,seconds:900};
  const watchDays={
    '2026-12-04':{old:{title:'Old',seconds:33}},
    '2026-12-05':{one,two:{...one,episode:2}},
    '2026-12-07':{invalid:{title:'Invalid',seconds:-10}},
    '2026-12-11':{one,film:{title:'Movie B',seconds:1200}},
    '2026-12-12':{future:{title:'Future',seconds:1}}
  };
  const report=recap({watchDays},friday);
  assert.equal(report.heading,'Your Friday recap');
  assert.equal(report.summary,'1 hr 5 min across 2 titles in 2 days · 2 episodes');
  assert.deepEqual(Array.from(report.lines),['Show A · 45 min','Movie B · 20 min']);
  assert.match(report.spoken,/Show A/);
  assert.match(report.spoken,/1 hour 5 minutes/);
  assert.doesNotMatch(report.spoken,/Invalid|Future|Old/);
  assert.equal(recap({},new Date(2026,11,10)).heading,'Your last 7 days');
  assert.match(recap({},friday).summary,/No playback/);
});
