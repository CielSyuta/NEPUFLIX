'use strict';
importScripts('domains.js');
importScripts('voice-worker.js');
importScripts('files.js');
async function openLounge(){
  const {loungeWindow}=await chrome.storage.session.get('loungeWindow');
  if(Number.isInteger(loungeWindow)){
    try{
      const existing=await chrome.windows.get(loungeWindow);
      if(existing.type==='popup'){
        await chrome.windows.update(existing.id,{focused:true,...(existing.state==='minimized'?{state:'maximized'}:{})});
        return;
      }
    }catch{/* The previous app window was closed. */}
  }
  const win=await chrome.windows.create({type:'popup',url:chrome.runtime.getURL('launch.html'),state:'maximized'});
  await chrome.storage.session.set({loungeWindow:win.id});
}
chrome.action.onClicked.addListener(()=>openLounge());
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
  if(message?.type!=='open-lounge'||sender.id!==chrome.runtime.id)return;
  openLounge().then(()=>respond(true),()=>respond(false));
  return true;
});
