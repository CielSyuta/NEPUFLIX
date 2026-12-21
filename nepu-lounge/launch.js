(async()=>{
  let home='https://nepu.io/';
  try{
    const cfg=await (await fetch('build.json')).json(),url=new URL(cfg.homeUrl);
    if(['https://nepu.io','https://nepu.to'].includes(url.origin))home=url.href;
    const status=new URL(cfg.statusUrl);if(status.protocol==='https:')document.querySelector('a').href=status.href;
  }catch{}
  const heading=document.querySelector('h1'),status=document.querySelector('[role=status]'),controls=document.querySelector('section');
  async function check(){
    controls.hidden=true;document.body.classList.remove('offline');heading.textContent='Opening Nepu…';status.textContent='Checking the catalog connection.';
    try{
      const res=await fetch(home,{method:'HEAD',redirect:'manual',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(6500)});
      if(!res.ok&&res.type!=='opaqueredirect'&&![401,403,405,429].includes(res.status))throw Error();
      const url=new URL(home);url.hash='nepu-lounge';location.replace(url.href);
    }catch{
      document.body.classList.add('offline');heading.textContent='Nepu is unavailable';status.textContent='The domain may have changed or the site may be offline. Check its network status for current addresses.';controls.hidden=false;
    }
  }
  document.querySelector('button').onclick=check;check();
})();
