// Each profile also has a portable JSON file in the extension's private file system.
// chrome.storage.local is authoritative and still works if private files are unavailable.
(() => {
  const key='nepu-lounge-v1';
  const file=name=>'user'+encodeURIComponent(name.toWellFormed?.()??name)+'.config';
  let queue=Promise.resolve();
  async function sync(previous,latest){
    const fs=await navigator.storage.getDirectory();
    const dir=await fs.getDirectoryHandle('Viewers',{create:true});
    const before=previous?.profiles||{},after=latest.profiles;
    const pending=new Set(Object.keys(after).map(file));
    for(const [name,profile] of Object.entries(after)){
      if(JSON.stringify(before[name])===JSON.stringify(profile))continue;
      const f=await dir.getFileHandle(file(name),{create:true});
      const stream=await f.createWritable();
      try{
        await stream.write(JSON.stringify({version:1,name,profile},null,2));
        await stream.close();
      }catch(error){await stream.abort().catch(()=>{});throw error}
    }
    // Clean up a renamed or replaced viewer only inside this extension's own folder.
    for await(const [name,handle] of dir.entries()){
      if(handle.kind==='file'&&/^user.*\.config$/.test(name)&&!pending.has(name))await dir.removeEntry(name);
    }
  }
  function schedule(previous,latest){
    if(!latest?.profiles||!navigator.storage?.getDirectory)return;
    queue=queue.then(()=>sync(previous,latest)).catch(()=>console.warn('Viewer file unavailable. Library retained in local storage.'));
  }
  chrome.storage.onChanged.addListener((changes,area)=>{
    if(area==='local'&&changes[key])schedule(changes[key].oldValue,changes[key].newValue);
  });
  const initialize=()=>chrome.storage.local.get(key).then(x=>schedule(null,x[key]));
  chrome.runtime.onStartup.addListener(initialize);
  chrome.runtime.onInstalled.addListener(initialize);
})();
