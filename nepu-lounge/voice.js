/* Use a copy of the video's audio track only. Never request a microphone or desktop capture. */
window.__nlVoice = function({render,status,change}){
  let job=null;
  const unavailable='This video can’t share audio. Use a subtitle file or press Win + Ctrl + L for Windows captions.';
  function stop(){
    const old=job;
    if(!old)return;
    job=null;
    old.abort.abort();clearTimeout(old.timer);clearTimeout(old.startup);clearInterval(old.keepAlive);
    if(old.node){old.node.onaudioprocess=null;old.node.disconnect()}
    old.source?.disconnect();
    old.stream?.getTracks().forEach(t=>t.stop());
    old.ctx?.close().catch(()=>{});
    try{old.port?.disconnect()}catch{}
    render('');change();
  }
  async function start(video){
    stop();
    const s=job={abort:new AbortController(),epoch:0,ready:false,pending:0,quiet:0};
    const fail=message=>{if(job===s){stop();status(message)}};
    function send(payload){
      if(job!==s)return;
      try{s.port.postMessage(payload)}catch{fail('Refresh this episode to reconnect captions.')}
    }
    try{
      if(!video?.captureStream || !window.AudioContext || !chrome.runtime?.connect)return fail(unavailable);
      s.stream=video.captureStream();
      const track=s.stream.getAudioTracks()[0];
      if(!track || track.readyState==='ended')return fail(unavailable);
      s.ctx=new AudioContext({sampleRate:16000});
      await s.ctx.resume();
      if(job!==s)return;
      if(s.ctx.sampleRate!==16000)return fail(unavailable);
      s.port=chrome.runtime.connect({name:'nl-english'});
      s.port.onDisconnect.addListener(()=>{
        void chrome.runtime.lastError;
        fail('Caption engine disconnected. Try CC again.');
      });
      s.source=s.ctx.createMediaStreamSource(new MediaStream([track]));
      // Downmix to mono. The processor writes silence, leaving the original player audible once.
      s.node=s.ctx.createScriptProcessor(4096,1,1);
      const reset=()=>{
        render('');s.last='';s.pending=0;s.quiet=0;clearTimeout(s.timer);
        if(s.ready)send({type:'reset',epoch:++s.epoch});
      };
      const on=(name,fn)=>video.addEventListener(name,fn,{signal:s.abort.signal});
      on('seeking',reset);on('ended',reset);on('play',()=>s.ctx.resume().catch(()=>fail(unavailable)));
      track.addEventListener('ended',()=>fail(unavailable),{signal:s.abort.signal});
      s.node.onaudioprocess=event=>{
        if(job!==s||!s.ready||video.paused||video.ended||video.seeking)return;
        const channel=event.inputBuffer.getChannelData(0);
        let peak=0;
        const samples=Array.from(channel,x=>{
          const pcm=Math.round(Math.max(-1,Math.min(1,x))*32767);
          peak=Math.max(peak,Math.abs(pcm));return pcm;
        });
        if(peak>4)s.quiet=0;else s.quiet++;
        if(s.quiet===38)status('No audio detected. Check the video or try Win + Ctrl + L.');
        if(s.pending>=12){reset();return}
        s.pending++;
        send({type:'pcm',epoch:s.epoch,samples});
      };
      s.port.onMessage.addListener(msg=>{
        if(job!==s)return;
        if(msg.type==='error')return fail('English captions couldn’t start. Try a subtitle file.');
        if(msg.type==='ready'){
          clearTimeout(s.startup);s.ready=true;
          s.source.connect(s.node);s.node.connect(s.ctx.destination);change();
          status(video.paused?'Live captions ready. Press Play.':'English live captions on');
          return;
        }
        if(msg.type!=='caption'||msg.epoch!==s.epoch)return;
        s.pending=Math.max(0,s.pending-1);
        if(!msg.text||msg.text===s.last&&!msg.done)return;
        clearTimeout(s.timer);
        s.last=msg.done?'':msg.text;
        const words=msg.text.trim().split(/\s+/);
        let line=words.slice(-17).join(' ');
        if(words.length<=17)line=line[0]?.toUpperCase()+line.slice(1);
        render(line);
        s.timer=setTimeout(()=>{if(job===s)render('')},msg.done?2450:4200);
      });
      s.startup=setTimeout(()=>fail('English captions took too long. Try CC again.'),25000);
      s.keepAlive=setInterval(()=>{if(video.paused||!s.ready)send({type:'idle'})},21000);
      change();status('Starting local English captions…');
    }catch{fail(unavailable)}
  }
  return {start,stop,active:()=>!!job,ready:()=>!!job?.ready};
};
