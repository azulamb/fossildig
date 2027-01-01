'use strict';
(() => {
 const version=Number(document.querySelector('meta[name="app-version"]').content);
 const $=id=>document.getElementById(id);
 const dialog=$('appInfo'),check=$('checkUpdate'),download=$('downloadUpdate');
 const current=$('currentVersion'),latest=$('latestVersion'),status=$('updateStatus'),offline=$('offlineStatus'),warning=$('updateWarning');
 const supported='serviceWorker' in navigator&&window.isSecureContext;
 let registrationPromise=null,target=null,busy=false;
 const label=v=>'v'+v;
 current.textContent=label(version);
 function register(){
  if(!supported)return Promise.resolve(null);
  if(!registrationPromise){
   registrationPromise=navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(error=>{
    registrationPromise=null;console.warn('Service Worker registration failed:',error);return null;
   });
  }
  return registrationPromise;
 }
 function workerVersion(worker){
  if(!worker)return Promise.resolve(null);
  return new Promise(resolve=>{
   const channel=new MessageChannel();
   const done=value=>{clearTimeout(timer);channel.port1.close();resolve(value);};
   const timer=setTimeout(()=>done(null),700);
   channel.port1.onmessage=e=>done(Number.isInteger(e.data?.version)?e.data.version:null);
   try{worker.postMessage({type:'GET_VERSION'},[channel.port2]);}catch{done(null);}
  });
 }
 function showBusy(value){
  busy=value;check.disabled=value;download.disabled=value;
 }
 function offer(value){
  download.hidden=!value;warning.hidden=!value;
 }
 async function refreshOffline(){
  const reg=await register();
  const installed=await workerVersion(reg?.active);
  offline.textContent=!supported?'非対応':installed!==null&&installed>=version?'利用可能':reg?.active?'以前のバージョン':'準備中';
  return installed;
 }
 async function checkLatest(){
  if(busy)return;
  showBusy(true);offer(false);target=null;
  latest.textContent='確認中…';status.textContent='最新バージョンを確認しています。';
  try{
   const response=await fetch('./version.json?check='+Date.now(),{cache:'no-store'});
   if(!response.ok)throw Error('Version check failed');
   const data=await response.json();
   if(!Number.isInteger(data.version)||data.version<1)throw Error('Invalid version');
   latest.textContent=label(data.version);
   const installed=await refreshOffline();
   if(data.version>version||(supported&&installed!==null&&installed<version)){
    target=data.version;offer(true);status.textContent='新しいバージョンをダウンロードできます。';
   }else if(supported&&installed===null){
    const reg=await register();
    if(reg?.waiting||reg?.active){target=data.version;offer(true);status.textContent='オフライン用のデータを更新できます。';}
    else{status.textContent='最新バージョンです。オフラインの準備中です。';}
   }else{
    status.textContent='最新バージョンです。';
   }
  }catch{
   latest.textContent='確認できません';
   status.textContent='通信できません。オンラインで再度お試しください。';
   await refreshOffline();
  }finally{showBusy(false);}
 }
 const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 async function waitForWorker(reg,wanted){
  const end=Date.now()+25000;
  while(Date.now()<end){
   const active=reg.active;
   if(active&&await workerVersion(active)>=wanted)return {active:true,worker:active};
   const waiting=reg.waiting;
   if(waiting&&await workerVersion(waiting)>=wanted)return {active:false,worker:waiting};
   await delay(250);
  }
  throw Error('Update did not finish');
 }
 async function applyUpdate(){
  if(busy||target===null)return;
  showBusy(true);status.textContent='ダウンロードしています…';
  try{
   if(!supported){location.reload();return;}
   const reg=await register();
   if(!reg)throw Error('Registration not available');
   await reg.update();
   const result=await waitForWorker(reg,target);
   if(!result.active){
    status.textContent='更新を適用しています…';
    await new Promise((resolve,reject)=>{
     const timer=setTimeout(()=>{navigator.serviceWorker.removeEventListener('controllerchange',changed);reject(Error('Activation timeout'));},12000);
     function changed(){
      if(navigator.serviceWorker.controller===result.worker||result.worker.state==='activated'){
       clearTimeout(timer);navigator.serviceWorker.removeEventListener('controllerchange',changed);resolve();
      }
     }
     navigator.serviceWorker.addEventListener('controllerchange',changed);
     result.worker.postMessage({type:'APPLY_UPDATE'});
     changed();
    });
   }
   status.textContent='更新しました。再読み込みします。';
   location.reload();
  }catch{
   status.textContent='更新できませんでした。通信状況を確認して再度お試しください。';
   showBusy(false);
  }
 }
 $('appInfoButton').addEventListener('click',()=>{
  if(!dialog.open)dialog.showModal();
  checkLatest();
 });
 $('closeAppInfo').addEventListener('click',()=>dialog.close());
 check.addEventListener('click',checkLatest);
 download.addEventListener('click',applyUpdate);
 if(supported){register();navigator.serviceWorker.addEventListener('controllerchange',()=>{if(dialog.open&&!busy)refreshOffline();});}
})();
