// Normalize per-person options for upgrades, profile imports and storage changes.
window.__nfViewer=(()=>{
  const themes={midnight:['Cybercore','Lavender stars & ghosts','#211834','#c8a6ff'],
    paper:['Paper','Ink monster','#fffaf2','#1e2236'], orbit:['Orbit','Alien cat','#0b261c','#a8ff58'],
    flare:['Flare','Crimson chaos','#350914','#ff4253'],tide:['Tide','Ocean glow','#092538','#6de2ff'],
    lilac:['Lilac','Dreamscape','#2b163f','#efa6ff'],classic:['Classic','Cinema','#131316','#ff324b']};
  const first=(value,choices)=>choices.includes(value)?value:choices[0];
  const trim=(s,n=100)=>typeof s==='string'?s.trim().slice(0,n):'';
  const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
  const idx=value=>Number.isSafeInteger(value)&&value>=0?value:undefined;
  function preferences(p={},seed={}){
    const t=object(p.taste)?p.taste:seed;
    const taste={genres:window.__nfTaste.genres.filter(g=>Array.isArray(t.genres)&&t.genres.includes(g)),
      keywords:trim(t.keywords,180),era:first(t.era,['any','new','recent','classic']),
      audio:first(t.audio,['any','dub','sub']),format:first(t.format,['any','anime','movies','shows'])};
    const watchDays=Object.create(null);
    if(object(p.watchDays))for(const d of Object.keys(p.watchDays).filter(x=>/^\d{4}-\d\d-\d\d$/.test(x)).sort().slice(-14)){
      if(!object(p.watchDays[d]))continue;
      const entries=watchDays[d]=Object.create(null);
      for(const [id,x] of Object.entries(p.watchDays[d]).slice(-80)){
        if(!object(x)||!trim(x.title)||!Number.isFinite(x.seconds)||x.seconds<=0||id.length>340)continue;
        entries[id]={title:trim(x.title,220),episode:idx(x.episode),season:idx(x.season),seconds:Math.min(86400,x.seconds)};
      }
    }
    return {theme:Object.hasOwn(themes,p.theme)?p.theme:'midnight',pets:p.pets!==false,friday:p.friday!==false,
      narrate:p.narrate===true||p.narrate===undefined&&seed.narrate===true,lastReport:trim(p.lastReport,10),
      taste,watchDays,playback:object(p.playback)?{autoplay:p.playback.autoplay!==false,next:p.playback.next===true,compact:p.playback.compact===true}:null};
  }
  let prev;
  function measure(profile,item,id,video,now){
    const place=video.currentTime;
    const last=prev;prev={profile,id,place,now};
    if(!last||last.profile!==profile||last.id!==id||video.seeking)return false;
    const elapsed=(now-last.now)/1000;
    const seconds=(place-last.place)/(video.playbackRate||1);
    // A jump on the timeline is a seek, not time spent watching.
    if(!(elapsed>0&&elapsed<40&&seconds>0&&seconds<=elapsed+1.2))return false;
    const day=window.__nfTaste.day(new Date(now)),days=profile.watchDays;
    const entries=days[day]??=Object.create(null);
    id=id.slice(0,340);
    const row=entries[id]??={title:item.title.slice(0,220),season:item.season,episode:item.episode,seconds:0};
    row.seconds=Math.min(86400,row.seconds+Math.min(elapsed,seconds));
    for(const old of Object.keys(days).sort().slice(0,-14))delete days[old];
    for(const old of Object.keys(entries).slice(0,-80))delete entries[old];
    return true;
  }
  const filename=name=>'user'+encodeURIComponent(name.toWellFormed?.()??name)+'.config';
  return {themes,preferences,measure,filename};
})();
