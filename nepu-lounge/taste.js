/* Viewer-specific discovery and weekly listening recap. Pure functions, no network. */
(() => {
  'use strict';
  const fold = s => String(s ?? '').toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'')
    .replace(/['’]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const clean = s => String(window.__nlIdentity?.cleanTitle(s) ?? s ?? '')
    .replace(/[\[(](?:eng(?:lish)? )?(?:sub|dub)(?:bed)?[\])]/gi,'')
    .replace(/\s*(?:\((?:19|20)\d\d\)|\b(?:sub|dub)bed)\s*$/i,'').trim();
  const titleId = s => fold(clean(s)).replace(/\b(?:english )?(?:sub|dub)(?:bed)?\b/g,' ').replace(/\s+/g,' ').trim();
  const pad = n => String(n).padStart(2,'0');
  const day = (d = new Date()) => [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
  const bl = 'Boys’ Love';
  const signals = new Map([
    [bl, /(?:^| )(?:bl|boys? love|yaoi|shounen ai|shonen ai|gay romance|two (?:boys|men) fall in love)(?= |$)/],
    ['Romance', /\b(?:romantic|romance|romcom|fall(?:s|ing)? in love|love story)\b/],
    ['Comedy', /\b(?:comedy|comedic|romcom|hilarious)\b/],
    ['Drama', /\b(?:drama|melodrama)\b/],
    ['Slice of Life', /\b(?:slice of life|everyday life)\b/],
    ['Fantasy', /\b(?:fantasy|magic|magical|sorcery|wizard|mages?)\b/],
    ['Isekai', /\b(?:isekai|reincarnated|transported to another world)\b/],
    ['Action', /\b(?:action|martial arts|battle|warriors?)\b/],
    ['Adventure', /\b(?:adventure|adventures|quest|expedition)\b/],
    ['Sci-Fi', /\b(?:sci fi|scifi|science fiction|spaceships?|cyberpunk|mecha)\b/],
    ['Mystery', /\b(?:mystery|detectives?|whodunit)\b/],
    ['Thriller', /\b(?:thriller|suspense)\b/],
    ['Horror', /\b(?:horror|terrifying|haunted)\b/],
    ['Supernatural', /\b(?:supernatural|ghosts?|vampires?|demons?)\b/],
    ['Sports', /\b(?:sports?|volleyball|soccer|basketball|baseball|figure skating)\b/],
    ['Music', /\b(?:music|musical|musicians?|rock band|guitarist)\b/]
  ]);
  // A small offline alias list helps when a card offers only a title and artwork.
  // Match whole names. For example, the word "given" in a synopsis means nothing.
  const hints = new Map();
  function aliases(names,...tags) { for(const name of names.split('|'))hints.set(fold(name),tags); }
  aliases('Given|Given The Movie|Given Hiiragi Mix|Given To the Sea',bl,'Romance','Music');
  aliases('Sasaki and Miyano|Sasaki to Miyano|Doukyuusei|Doukyusei Classmates|Classmates Dou Kyu Sei',bl,'Romance','Slice of Life');
  aliases('Cherry Magic Thirty Years of Virginity Can Make You a Wizard|Twilight Out of Focus|Tasogare Out Focus|The Stranger by the Shore|Umibe no Etranger|Love Stage|Sekaiichi Hatsukoi|Junjou Romantica|Junjo Romantica|Hitorijime My Hero|Tadaima Okaeri',bl,'Romance');
  aliases('Heaven’s Official Blessing|Heaven Official’s Blessing|Tian Guan Ci Fu|Mo Dao Zu Shi|The Founder of Diabolism',bl,'Fantasy');
  aliases('Frieren Beyond Journey’s End|Sousou no Frieren|Delicious in Dungeon|Dungeon Meshi','Fantasy','Adventure');
  aliases('Demon Slayer Kimetsu no Yaiba|Jujutsu Kaisen|Chainsaw Man','Action','Supernatural');
  aliases('Haikyu|Blue Lock','Sports');
  aliases('Kaguya sama Love Is War|Toradora|Horimiya','Romance','Comedy');
  const genres = [...signals.keys()];
  function traits(item) {
    const name=titleId(item.title);
    const listed=fold([item.genres,item.genre,item.tags].flat().join(' '));
    const about=fold([item.description,item.synopsis,item.overview].join(' '));
    const tags=new Map((hints.get(name)||[]).map(tag=>[tag,1]));
    for (const [tag,re] of signals) {
      if (re.test(listed)) tags.set(tag,1);
      else if (!tags.has(tag) && re.test(about+' '+name)) tags.set(tag,.75);
    }
    const date=String(item.releaseDate || item.release_date || item.released || item.first_air_date || '');
    const match=date.match(/^((?:19|20)\d\d)[-\/](\d{1,2})[-\/](\d{1,2})/);
    const year=Number([date,item.year,String(item.title).match(/\(((?:19|20)\d{2})\)/)?.[1]].join(' ').match(/\b(?:19|20)\d{2}\b/)?.[0]);
    const dateKey=match ? [match[1],pad(match[2]),pad(match[3])].join('-') : '';
    const track=fold([item.audio,item.language,item.title].join(' ')).match(/\b(sub|dub)(?:bed)?\b/)?.[1];
    return {name,tags,year,dateKey,track,text:' '+[name,listed,about].join(' ')+' '};
  }
  function identity(item) {
    const route=item.url && window.__nlIdentity?.key(item)?.split('|')[0];
    return [route,titleId(item.title)].filter(Boolean);
  }
  function viewer(profile,now,catalog=[]) {
    const taste=profile.taste || {}, affinity=new Map(), known=new Set(), exclude=new Set();
    const wanted=new Set((taste.genres||[]).map(fold));
    const keywords=[...new Set(String(taste.keywords||'').split(/[,;\n]/).map(fold).filter(s=>s.length>1))].slice(0,16);
    const today=day(now), year=now.getFullYear();
    // Older library entries have no genre or synopsis. Use matching card metadata
    // from the current catalog without making a network request for the viewer.
    const metadata=new Map();
    for(const item of catalog) {
      if(item?.title && (item.genres||item.genre||item.description||item.synopsis))
        for(const id of identity(item))metadata.set(id,item);
    }
    for(const [list,weight] of [['hidden',0],['liked',8],['saved',3],['history',4]]) {
      for(const item of profile[list]||[]) {
        const ids=identity(item);
        if(list==='hidden'||list==='history')ids.forEach(id=>exclude.add(id));
        if(!weight||ids.some(id=>known.has(id))||(list==='history'&&!(item.time>0)))continue;
        ids.forEach(id=>known.add(id));
        const details=ids.map(id=>metadata.get(id)).find(Boolean);
        for(const [tag,confidence] of traits(details?{...details,...item}:item).tags)affinity.set(tag,(affinity.get(tag)||0)+weight*confidence);
      }
    }
    return item => {
      const ids=identity(item), {tags,year:released,dateKey,track,text}=traits(item);
      if(!ids.length||ids.some(id=>exclude.has(id))||released>year||dateKey>today)return {points:-1,reasons:[]};
      const matches=[],reasons=[];
      let points=0,learned=0,top='';
      for(const [tag,confidence] of tags) {
        if(wanted.has(fold(tag))) {
          matches.push(tag);
          points+=Math.round((tag===bl?36:24)*confidence);
        }
        const pull=(affinity.get(tag)||0)*confidence;
        if(pull>learned){learned=pull;top=tag;}
      }
      if(matches.length)reasons.push(matches.slice(0,2).join(' · '));
      if(learned) {
        points+=Math.min(12,Math.round(learned));
        if(!matches.includes(top))reasons.push('From your library · '+top);
      }
      const found=keywords.filter(s=>text.includes(' '+s+' '));
      if(found.length){points+=Math.min(28,18*found.length);reasons.push('Matches “'+found[0]+'”');}
      const age=year-released;
      if((taste.era==='new'&&age<2)||(taste.era==='recent'&&age<10)||(taste.era==='classic'&&age>=10)){
        points+=10;reasons.push(String(released));
      }
      if(taste.audio && track===taste.audio){points+=7;reasons.push(track==='sub'?'Subtitled':'Dubbed');}
      if(taste.format && taste.format!=='any' && item.kind===taste.format){
        points+=9;reasons.push(({anime:'Anime',shows:'TV show',movies:'Movie'})[item.kind]);
      }
      return {points,reasons};
    };
  }
  function score(item,profile={},now=new Date()) { return viewer(profile,now)(item); }
  function rank(items,profile={},now=new Date()) {
    const evaluate=viewer(profile,now,items), seen=new Set();
    return items.filter(item=>item?.title?.trim()).map(item=>({...item,...evaluate(item)}))
      .filter(item=>item.points>=0).sort((a,b)=>b.points-a.points)
      .filter(item=>{
        const ids=identity(item);
        if(ids.some(id=>seen.has(id)))return false;
        ids.forEach(id=>seen.add(id));return true;
      });
  }

  function duration(seconds) {
    const minutes=Math.floor(seconds/60), hours=Math.floor(minutes/60);
    return minutes<1?'under a minute': [hours?hours+' hr':'',minutes%60?minutes%60+' min':''].filter(Boolean).join(' ');
  }
  function recap(profile={},now=new Date()) {
    // Calendar days rather than 168 hours keep the report local across clock changes.
    const titles=new Map(), episodes=new Set();
    let seconds=0,active=0;
    for(let i=0;i<7;i++) {
      const date=new Date(now.getFullYear(),now.getMonth(),now.getDate()-i);
      const entries=Object.values(profile.watchDays?.[day(date)]||{});
      let watched=false;
      for(const item of entries) {
        const time=Number(item?.seconds),title=clean(item?.title),id=fold(title);
        if(!id||!Number.isFinite(time)||time<=0)continue;
        const row=titles.get(id)||{title,seconds:0};
        row.seconds+=time;seconds+=time;watched=true;titles.set(id,row);
        if(item.episode!=null)episodes.add([id,item.season,item.episode].join('|'));
      }
      if(watched)active++;
    }
    const heading=now.getDay()===5?'Your Friday recap':'Your last 7 days';
    const rows=[...titles.values()].sort((a,b)=>b.seconds-a.seconds);
    const count=(n,label)=>n+' '+label+(n===1?'':'s');
    const summary=seconds?duration(seconds)+' across '+count(rows.length,'title')+' in '+count(active,'day')+
      (episodes.size?' · '+count(episodes.size,'episode'):''):'No playback time recorded in the last 7 days.';
    const lines=rows.slice(0,8).map(row=>row.title+' · '+duration(row.seconds));
    const spoken=heading+'. '+summary.replace(' · ','. ').replace(/\b(\d+) (hr|min)\b/g,(_,n,unit)=>n+' '+(unit==='hr'?'hour':'minute')+(n==='1'?'':'s'))+
      (rows.length?'. You spent the most time with '+rows[0].title+'.'+(rows.length>1?' You also watched '+rows.slice(1,4).map(row=>row.title).join(', ')+'.':''):'');
    return {heading,summary,lines,spoken};
  }
  window.__nfTaste={genres,score,rank,recap,day};
})();
