'use strict';
const PUBLIC_SITE_URL='https://azulamb.github.io/fossildig/';
const W=5,H=7,S=100,MIN_EXPORT_LEVEL=6,ROCKS_PER_REMOVAL=20,ROCK_REMOVAL_COST=2;
const types=[
 {name:'アンモナイト',cells:[[0,0]],color:'#e5c28e',points:0},
 {name:'三葉虫',cells:[[0,0],[0,1]],color:'#cabe89',points:20},
 {name:'古代魚',cells:[[0,0],[1,0],[2,0]],color:'#d9c29e',points:55},
 {name:'古代爬虫類',cells:[[0,0],[0,1],[1,1],[2,1]],color:'#bfca9a',points:120},
 {name:'首長竜',cells:[[0,0],[0,1],[1,1],[2,1],[1,2]],color:'#adc8bb',points:260},
 {name:'大型恐竜',cells:[[0,0],[1,0],[1,1],[2,1],[3,1],[1,2]],color:'#d4ac91',points:600},
 {name:'マンモス',cells:[[0,0],[1,0],[2,0],[0,1],[1,1],[2,1],[0,2],[2,2]],color:'#d6b290',points:1500}
];
const baseIds=['ammonite','trilobite','ancient-fish','ancient-reptile','plesiosaur','large-dinosaur','mammoth'];
const alternatives=[
 {id:'bivalve',name:'二枚貝',color:'#e5c28e'},
 {id:'orthoceras',name:'直角貝',color:'#cabe89'},
 {id:'placoderm',name:'甲冑魚',color:'#d9c29e'},
 {id:'dimetrodon',name:'ディメトロドン',color:'#bfca9a'},
 {id:'sea-turtle',name:'古代ウミガメ',color:'#adc8bb'},
 {id:'triceratops',name:'トリケラトプス',color:'#d4ac91'},
 {id:'brachiosaurus',name:'ブラキオサウルス',color:'#d6b290',cells:[[0,0],[0,1],[1,1],[2,1],[3,1],[1,2],[2,2],[3,2]]}
];
const extraSpecies=[
 [{id:'crinoid',name:'ウミユリ'},{id:'coral',name:'古代サンゴ'}],
 [{id:'anomalocaris',name:'アノマロカリス'},{id:'fern',name:'シダ植物'}],
 [{id:'ancient-shark',name:'古代サメ'},{id:'ancient-shrimp',name:'古代エビ',cells:[[0,0],[0,1],[1,1]]}],
 [{id:'ichthyostega',name:'イクチオステガ'},{id:'starfish',name:'ヒトデ',cells:[[0,0],[1,0],[0,1],[1,1]]},{id:'sea-urchin',name:'ウニ',cells:[[0,0],[1,0],[0,1],[1,1]]}],
 [{id:'mosasaur',name:'モササウルス'},{id:'pterosaur',name:'翼竜',cells:[[0,0],[1,0],[2,0],[1,1],[1,2]]}],
 [{id:'stegosaur',name:'ステゴサウルス'},{id:'ankylosaur',name:'アンキロサウルス',cells:[[0,0],[1,0],[2,0],[0,1],[1,1],[2,1]]},{id:'ancient-crocodile',name:'古代ワニ',cells:[[0,0],[1,0],[2,0],[0,1],[1,1],[2,1]]}],
 [{id:'sabrecat',name:'サーベルタイガー'}]
];
const species=types.map((t,l)=>[{id:baseIds[l]},alternatives[l],...extraSpecies[l]].map((variant,v)=>({...t,...variant,v,l})));

const speciesOf=p=>species[p.l][p.v??0];
const allSpecies=species.flat();
const randomVariant=l=>Math.floor(Math.random()*species[l].length);
const $=id=>document.getElementById(id), board=$('board'), ctx=board.getContext('2d');
const k=(x,y)=>x+','+y, same=(a,b)=>a.x===b.x&&a.y===b.y;
const dims=c=>[Math.max(...c.map(v=>v[0]))+1,Math.max(...c.map(v=>v[1]))+1];
function shape(l,r=0,v=0){let c=species[l][v].cells.map(p=>p.slice());for(let i=0;i<r;i++){let [,h]=dims(c);c=c.map(([x,y])=>[h-1-y,x]);}return c;}
function cells(p){return shape(p.l,p.r,p.v??0).map(([x,y])=>[x+p.x,y+p.y]);}
function around(a,b){return a.some(([x,y])=>b.some(([u,v])=>Math.abs(x-u)+Math.abs(y-v)===1));}
let fossils=[],rocks=new Set(),score=0,exported=0,next=1,selected=null,id=0,best=0,highest=0,drag=null,toastTimer,ended=false,flash=null,digPending=false,digTimer=null,gameOverTimer=null,mergeRoll=0,deliveryEffect=null,deliveryTimer=null,deliveryCelebrationTimer=null;
let collection=new Set(),resultImage=null,resultFile=null,rockCredit=0,removalCharges=0,removalTarget=null;
try{
 best=Number(localStorage.getItem('fossil-best'))||0;highest=Number(localStorage.getItem('fossil-highest'))||0;
 const saved=localStorage.getItem('fossil-collection-v1');
 if(saved){const ids=JSON.parse(saved);if(Array.isArray(ids))collection=new Set(ids.filter(id=>allSpecies.some(s=>s.id===id)));}
 else {for(let l=0;l<=Math.min(highest,types.length-1);l++)collection.add(baseIds[l]);}
}catch{}
const newPiece=(l,x,y,r=0,v=0)=>({id:++id,l,x,y,r,v});
function reset(){clearTimeout(digTimer);clearTimeout(gameOverTimer);clearTimeout(deliveryTimer);clearTimeout(deliveryCelebrationTimer);clearTimeout(toastTimer);deliveryEffect=null;resultImage=null;resultFile=null;$('toast').classList.remove('show','delivery-toast');$('exit').classList.remove('exporting','export-success');$('score').classList.remove('score-pop');digPending=false;$('shaft').classList.remove('digging');fossils=[newPiece(0,0,0),newPiece(0,1,0),newPiece(0,3,1),newPiece(0,4,1),newPiece(0,0,4),newPiece(0,1,5),newPiece(1,1,2),newPiece(1,3,4)];rocks=new Set(['2,2','4,4','0,6']);score=0;exported=0;rockCredit=0;removalCharges=0;removalTarget=null;next=1;selected=null;ended=false;drag=null;flash=null;mergeRoll=Math.random();for(const f of fossils)discover(f);render();}
function occupying(exclude=[]){const m=new Map();for(const r of rocks)m.set(r,'rock');for(const f of fossils)if(!exclude.includes(f.id))for(const [x,y] of cells(f))m.set(k(x,y),f.id);return m;}
function fits(p,m){return cells(p).every(([x,y])=>x>=0&&x<W&&y>=0&&y<H&&!m.has(k(x,y)));}
function at(x,y){return fossils.find(f=>cells(f).some(([a,b])=>a===x&&b===y));}
function current(){return fossils.find(f=>f.id===selected);}
function currentRock(){return typeof selected==='string'&&rocks.has(selected)?selected:null;}
function buried(p){return !!p?.exposed;}
function isExposed(p,x,y){return !buried(p)||p.exposed.has(k(x,y));}
function exposedCells(p){return cells(p).filter(([x,y])=>isExposed(p,x,y));}
function diggableCells(p){
 if(!buried(p))return [];
 return cells(p).filter(([x,y])=>!isExposed(p,x,y));
}
function uncoverAdjacent(p){
 const merged=cells(p),revealed=[];let completed=0;
 for(const f of fossils){
  if(!buried(f))continue;
  // Only marked cells directly adjoining the merged fossil are uncovered.
  const targets=diggableCells(f).filter(cell=>around([cell],merged));
  for(const cell of targets){f.exposed.add(k(...cell));revealed.push(cell);}
  if(targets.length&&f.exposed.size===speciesOf(f).cells.length){
   delete f.exposed;discover(f);completed++;
  }
 }
 return {revealed,completed};
}
function discover(p){highest=Math.max(highest,p.l);const fresh=!collection.has(speciesOf(p).id);collection.add(speciesOf(p).id);addScore(0);return fresh;}
function reach(p,m=occupying([p.id]),parents=null){const q=[{...p}],seen=new Set([k(p.x,p.y)]);for(let i=0;i<q.length;i++){const a=q[i];for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const n={...a,x:a.x+dx,y:a.y+dy},key=k(n.x,n.y);if(!seen.has(key)&&fits(n,m)){seen.add(key);if(parents)parents.set(key,a);q.push(n);}}}return q;}
function mergePlan(a,b){
 if(!a||!b||buried(a)||buried(b)||a.id===b.id||a.l!==b.l||a.l===types.length-1)return null;
 const l=a.l+1,choices=species[l].length,roll=mergeRoll*choices,preferred=Math.floor(roll);
 const rest=Array.from({length:choices},(_,v)=>v).filter(v=>v!==preferred);
 const offset=Math.floor((roll-preferred)*rest.length),order=[preferred,...rest.slice(offset),...rest.slice(0,offset)];
 const bc=cells(b),m=occupying([a.id,b.id]),reachable=reach(a).filter(n=>around(cells(n),bc));
 // The roll is fixed until a merge succeeds, so the drag preview and final result match.
 const failedShapes=new Set();
 for(const variant of order){
  const geometry=JSON.stringify(species[l][variant].cells);if(failedShapes.has(geometry))continue;
  let bestPlan=null,bestValue=-Infinity;
  for(const p of reachable){
   const ac=cells(p),all=[...ac,...bc],target=new Set(bc.map(v=>k(...v))),union=new Set(all.map(v=>k(...v)));
   const cx=all.reduce((s,v)=>s+v[0],0)/all.length,cy=all.reduce((s,v)=>s+v[1],0)/all.length;
   for(let r=0;r<4;r++)for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const n={...b,l,v:variant,x,y,r};if(!fits(n,m))continue;
    const nc=cells(n),hit=nc.filter(v=>union.has(k(...v))).length,bt=nc.filter(v=>target.has(k(...v))).length;
    if(!bt||hit<Math.min(2,nc.length))continue;
    const nx=nc.reduce((s,v)=>s+v[0],0)/nc.length,ny=nc.reduce((s,v)=>s+v[1],0)/nc.length;
    const value=hit*10+bt*2-Math.abs(cx-nx)-Math.abs(cy-ny)*1.1-(r===0?0:.1);
    if(value>bestValue){bestValue=value;bestPlan=n;}
   }
  }
  if(bestPlan)return bestPlan;
  failedShapes.add(geometry);
 }
 return null;
}
function clearAdjacent(p){let count=0;for(const [x,y] of cells(p))for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])if(rocks.delete(k(x+dx,y+dy)))count++;return count;}
function recordBrokenRocks(count){
 rockCredit+=count;
 const gained=Math.floor(rockCredit/ROCKS_PER_REMOVAL);
 rockCredit%=ROCKS_PER_REMOVAL;removalCharges+=gained;
 return gained;
}
function requestRemoval(){
 if(ended||digPending||drag||removalCharges<=0)return;
 const p=current(),rock=currentRock();
 if(!rock&&(!p||buried(p))){toast('撤去する化石または岩を選択してください');return;}
 if(rock&&removalCharges<ROCK_REMOVAL_COST){toast('岩の撤去には撤去権が2回分必要です');return;}
 $('removeCost').textContent=rock?ROCK_REMOVAL_COST:1;
 removalTarget=rock??p.id;
 $('removeName').textContent=rock?'岩':speciesOf(p).name;
 $('removeDialog').showModal();
}
function removeFossil(p){
 if(ended||digPending||drag||removalCharges<=0||!p||buried(p)||!fossils.some(f=>f.id===p.id))return false;
 fossils=fossils.filter(f=>f.id!==p.id);selected=null;removalCharges--;flash=null;
 toast(speciesOf(p).name+' を撤去しました');finish();return true;
}
function removeRock(key){
 if(ended||digPending||drag||removalCharges<ROCK_REMOVAL_COST||!rocks.has(key))return false;
 rocks.delete(key);selected=null;removalCharges-=ROCK_REMOVAL_COST;flash=null;
 toast('岩を撤去しました');finish();return true;
}
function confirmRemoval(){
 const target=removalTarget;removalTarget=null;
 $('removeDialog').close();
 if(typeof target==='string')removeRock(target);else removeFossil(fossils.find(f=>f.id===target));
}
function removalNotice(){
 if(ended||!removalCharges||empty().length)return '';
 const fossilAvailable=fossils.some(f=>!buried(f));
 const rockAvailable=removalCharges>=ROCK_REMOVAL_COST&&rocks.size>0;
 if(!fossilAvailable&&!rockAvailable)return '';
 const targets=fossilAvailable?(rockAvailable?'化石・岩':'化石'):'岩';
 return '盤面がいっぱいです。'+targets+'を撤去できます。';
}
function toast(msg,delivery=false){
 const notice=delivery?'':removalNotice();
 const message=[msg,notice].filter(Boolean).join('／');
 if(!message)return;
 const e=$('toast');e.textContent=message;e.classList.toggle('delivery-toast',delivery);e.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.classList.remove('show'),1600);
}
function addScore(p){score+=p;best=Math.max(best,score);try{localStorage.setItem('fossil-best',best);localStorage.setItem('fossil-highest',highest);localStorage.setItem('fossil-collection-v1',JSON.stringify([...collection]));}catch{}}
function empty(){const m=occupying();let a=[];for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(!m.has(k(x,y)))a.push([x,y]);return a;}
function revealCell(p,x,y){
 p.exposed.add(k(x,y));
 if(p.exposed.size===speciesOf(p).cells.length){
  delete p.exposed;selected=p.id;discover(p);
  flash={id:p.id,until:performance.now()+500};
  return speciesOf(p).name+' を発掘！ 移動できます';
 }
 selected=null;flash={extra:[[x,y]],until:performance.now()+500};
 return 'あと '+(speciesOf(p).cells.length-p.exposed.size)+' マスで発掘完了';
}
function finishExcavation(message,prior=null){
 if(prior){
  const highlighted=fossils.find(p=>p.id===flash?.id);
  const area=[...(flash?.extra||[]),...(highlighted?exposedCells(highlighted):[])];
  if(!area.some(([x,y])=>x===prior.cell[0]&&y===prior.cell[1])){
   flash={...flash,extra:[...(flash?.extra||[]),prior.cell],until:performance.now()+500};
  }
  if(prior.selected!==null)selected=prior.selected;
  message=prior.message+(message?'／追加：'+message:'');
 }
 if(message){toast(message);}
 finish();
}
function randomDig(prior=null){
 const spaces=empty(),hidden=fossils.flatMap(p=>diggableCells(p).map(([x,y])=>({p,x,y})));
 const total=spaces.length+hidden.length;
 if(!total){
  finishExcavation(prior?'':'発掘できる場所がありません',prior);
  return false;
 }
 // Every free or still-buried cell is eligible, independently of where the player tapped.
 const index=Math.floor(Math.random()*total);
 if(index<hidden.length){
  const {p,x,y}=hidden[index];
  finishExcavation(revealCell(p,x,y),prior);
  return true;
 }
 return spawnRandom(false,prior);
}
function digAt(x,y){
 if(ended||x<0||x>=W||y<0||y>=H)return;
 const key=k(x,y),existing=at(x,y);
 if(rocks.has(key)){toast('岩は化石を合体させて崩そう');return;}
 if(existing){
  if(!buried(existing))return;
  if(isExposed(existing,x,y)){toast('つるはしマークをタップして掘り出そう');return;}
  const message=revealCell(existing,x,y);
  // The selected cell is no longer a random candidate, so the bonus digs elsewhere.
  randomDig({cell:[x,y],message,selected});
  return;
 }
 randomDig();
}
function rollNext(){
 const roll=Math.random();
 return roll<.20?-1:roll<.25?2:roll<.47?1:0;
}
function spawnRandom(automatic,prior=null){
 const prefix=automatic?'合体発掘：':'';
 const spaces=empty();
 if(!spaces.length){finishExcavation(prefix+'発掘できる空き地がありません',prior);return false;}
 if(next===-1){
  const location=spaces[Math.floor(Math.random()*spaces.length)],key=k(...location);
  rocks.add(key);flash={rock:key,until:performance.now()+500};
  if(!automatic)selected=null;
  next=rollNext();finishExcavation(prefix+'岩が出現！',prior);return true;
 }
 let options=[],m=occupying(),l=next;
 // Pick a legal footprint anywhere on the board. If the candidate is too large, try a smaller fossil.
 for(;l>=0&&!options.length;l--){
  for(let r=0;r<(l===0?1:2);r++)for(let yy=0;yy<H;yy++)for(let xx=0;xx<W;xx++){
   const candidate={l,r,x:xx,y:yy};if(fits(candidate,m))options.push(candidate);
  }
 }
 if(!options.length){finishExcavation(prefix+'発掘できる空き地がありません',prior);return false;}
 const tile=options[Math.floor(Math.random()*options.length)],f=newPiece(tile.l,tile.x,tile.y,tile.r,tile.l===0?randomVariant(0):0);
 fossils.push(f);const count=speciesOf(f).cells.length;let message;
 if(count>1){
  const visible=cells(f)[Math.floor(Math.random()*count)];
  f.exposed=new Set([k(...visible)]);if(!automatic)selected=null;
  flash={id:f.id,until:performance.now()+500};
  message=prefix+speciesOf(f).name+' の一部を発見！ 残り '+(count-1)+' マス';
 }else{
  if(!automatic)selected=f.id;
  discover(f);flash={id:f.id,until:performance.now()+400};
  message=prefix+speciesOf(f).name+' を発掘！';
 }
 next=rollNext();finishExcavation(message,prior);return true;
}
function animateDig(action,mode){
 if(ended||digPending)return;
 digPending=mode;$('shaft').classList.add('digging');render();
 digTimer=setTimeout(()=>{
  $('shaft').classList.remove('digging');digPending=false;action();render();
 },220);
}
function startDig(x,y){
 if(ended||digPending||x<0||x>=W||y<0||y>=H)return;
 const f=at(x,y);
 if(rocks.has(k(x,y))||(f&&(!buried(f)||isExposed(f,x,y)))){digAt(x,y);return;}
 selected=null;animateDig(()=>digAt(x,y),'manual');
}
function startMergeDig(){animateDig(()=>spawnRandom(true),'merge');}
function tick(){finish();}
function finish(){
 if(!ended&&!digPending&&!hasAction()){
  ended=true;drag=null;selected=null;flash=null;$('shareStatus').textContent='';
  $('exit').classList.remove('dragging');
  $('finalScore').textContent=score.toLocaleString();$('finalBest').textContent=best.toLocaleString();$('finalExported').textContent=exported.toLocaleString();
  gameOverTimer=setTimeout(showGameOver,1800);
 }
 render();
}
function showGameOver(){
 if(!ended||$('gameOver').open)return;
 clearTimeout(gameOverTimer);
 if(!resultImage)prepareResultShare();
 $('gameOver').showModal();
}
function canDeliver(p){if(!p||buried(p)||p.l<MIN_EXPORT_LEVEL||p.y!==0)return false;const m=occupying([p.id]);for(let i=1;i<=H;i++)for(const [x,y] of cells({...p,y:p.y-i}))if(y>=0&&m.has(k(x,y)))return false;return true;}
function deliveryPlan(p,preferredX=p?.x){
 if(!p||buried(p)||p.l<MIN_EXPORT_LEVEL)return null;
 return reach(p).filter(canDeliver).sort((a,b)=>Math.abs(a.x-preferredX)-Math.abs(b.x-preferredX))[0]||null;
}
function deliveryRoute(p,goal){
 const parents=new Map();reach(p,occupying([p.id]),parents);
 const path=[goal];
 while(!same(path[0],p)){
  const prev=parents.get(k(path[0].x,path[0].y));
  if(!prev)return [p]; // A delivery plan is normally always reachable.
  path.unshift(prev);
 }
 return path;
}
function deliveryPose(effect,now){
 const t=Math.max(0,Math.min(1,(now-effect.start)/effect.duration));
 const {path}=effect,goal=path[path.length-1],height=dims(shape(goal.l,goal.r,goal.v??0))[1];
 if(effect.reduced)return {...path[0],alpha:1-t};
 const movePart=path.length>1?.57:0;
 if(movePart&&t<movePart){
  const position=t/movePart*(path.length-1),index=Math.floor(position),a=path[index],b=path[index+1],f=position-index;
  return {...a,x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,alpha:1};
 }
 const lift=Math.max(0,(t-movePart)/(1-movePart));
 return {...goal,y:goal.y-(height+.12)*(lift*lift*(3-2*lift)),alpha:1};
}
function deliver(p,preferredX){
 if(ended||digPending)return;
 if(!p){toast('先に大型化石（Lv.7）を選択してね');return;}
 if(buried(p)){toast('すべてのマスを掘り出してから搬出しよう');return;}
 if(p.l<MIN_EXPORT_LEVEL){toast('搬出できるのはLv.7以上の大型化石です');return;}
 const plan=deliveryPlan(p,preferredX);
 if(!plan){toast('搬出口までの道がふさがっています');return;}
 const path=deliveryRoute(p,plan),points=types[p.l].points*3,name=speciesOf(p).name;
 const reduced=!!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 const duration=reduced?220:Math.min(950,620+Math.max(0,path.length-1)*48);
 clearTimeout(deliveryCelebrationTimer);clearTimeout(toastTimer);
 $('toast').classList.remove('show','delivery-toast');$('exit').classList.remove('export-success');$('score').classList.remove('score-pop');
 deliveryEffect={path,start:performance.now(),duration,reduced};digPending='delivery';drag=null;flash=null;
 fossils=fossils.filter(f=>f.id!==p.id);selected=null;exported++;addScore(points);
 $('exit').classList.add('exporting');render();
 deliveryTimer=setTimeout(()=>{
  deliveryEffect=null;digPending=false;
  $('exit').classList.remove('exporting');$('exit').classList.add('export-success');$('score').classList.add('score-pop');
  toast(name+' 搬出成功！ +'+points.toLocaleString(),true);
  deliveryCelebrationTimer=setTimeout(()=>{$('exit').classList.remove('export-success');$('score').classList.remove('score-pop');},1100);
  tick();
 },duration);
}
function rotationCandidate(p,direction=1){
 if(!p||buried(p)||p.l===0)return null;
 const r=(p.r+direction+4)%4,[w,h]=dims(shape(p.l,r,p.v??0));
 // Keep the bounding box's upper-left anchor, moving only to stay inside the board.
 return {...p,r,x:Math.min(p.x,W-w),y:Math.min(p.y,H-h)};
}
function rotation(p,direction=1){
 const n=rotationCandidate(p,direction);
 return n&&fits(n,occupying([p.id]))?n:null;
}
function rotateSelected(direction){
 if(ended||digPending||drag)return;
 const a=current(),p=rotation(a,direction);
 if(!p){toast('回転先に空き地が必要です');return;}
 Object.assign(a,p);tick();
}
function rotationControl(a,direction,id,previewId){
 const candidate=rotationCandidate(a,direction),allowed=!!rotation(a,direction),button=$(id),canvas=$(previewId),c=canvas.getContext('2d');
 button.disabled=ended||digPending||!allowed;
 c.clearRect(0,0,canvas.width,canvas.height);
 if(!candidate)return;
 const sc=shape(candidate.l,candidate.r,candidate.v??0),[w,h]=dims(sc),d=Math.min(13,Math.floor(38/w),Math.floor(29/h));
 c.fillStyle=allowed?speciesOf(candidate).color:'#79786b';c.strokeStyle=allowed?'#e8d3a7':'#ab9181';c.lineWidth=1;
 for(const [x,y] of sc){const xx=(canvas.width-w*d)/2+x*d,yy=(canvas.height-h*d)/2+y*d;c.fillRect(xx+1,yy+1,d-2,d-2);c.strokeRect(xx+1,yy+1,d-2,d-2);}
}
function mergeBlockedReason(a,b){
 if(a.l===types.length-1)return '最高レベルの化石です';
 if(!reach(a).some(p=>around(cells(p),cells(b))))return '同じレベルの化石までの経路がありません';
 return '合体後の形が収まる空き地がありません';
}
function dropTarget(a,x,y,tx,ty){
 const direct=at(tx,ty);
 if(direct&&direct.id!==a.id)return direct;
 const overlapping=cells({...a,x,y});
 let target=null,bestOverlap=0;
 for(const f of fossils){
  if(f.id===a.id||buried(f)||f.l!==a.l)continue;
  const count=cells(f).filter(([u,v])=>overlapping.some(([xx,yy])=>u===xx&&v===yy)).length;
  if(count>bestOverlap){target=f;bestOverlap=count;}
 }
 return target||direct;
}
function previewDrop(a,d){
 if(!a||!d||d.dig||!d.moved)return null;
 const key=[d.tx,d.ty,d.x,d.y].join(',');
 if(d.previewKey===key)return d.preview;
 const b=dropTarget(a,d.x,d.y,d.tx,d.ty),p={...a,x:d.x,y:d.y},m=occupying([a.id]);
 let result;
 if(d.ty<0){const plan=deliveryPlan(a,d.x);result={kind:'exit',valid:!!plan,message:plan?'指を離すと搬出':a.l<MIN_EXPORT_LEVEL?'搬出はLv.7以上':'搬出口までの経路がありません'};}
 else if(b&&b.id!==a.id&&b.l===a.l&&!buried(b)){
  const plan=mergePlan(a,b);
  result={kind:'merge',valid:!!plan,piece:plan,target:b,message:plan?'合体 → '+(collection.has(speciesOf(plan).id)?speciesOf(plan).name:'未発見の化石')+'（'+speciesOf(plan).cells.length+'マス）':mergeBlockedReason(a,b)};
 }else{
  const valid=!buried(b)&&fits(p,m)&&reach(a,m).some(n=>same(n,p));
  result={kind:'move',valid,piece:p,message:valid?'指を離すと移動':buried(b)?'まだ発掘が完了していません':'移動先または経路に空きがありません'};
 }
 d.previewKey=key;d.preview=result;return result;
}
function updateDragHint(preview){
 const e=$('selection');if(preview)e.textContent=preview.message;
 e.classList.toggle('preview-ok',!!preview?.valid);e.classList.toggle('preview-blocked',!!preview&&!preview.valid);
}
function hasAction(){
 // A new excavation or an unfinished fossil can still change the board.
 if(empty().length||fossils.some(buried))return true;
 if(removalCharges>0&&fossils.some(f=>!buried(f)))return true;
 if(removalCharges>=ROCK_REMOVAL_COST&&rocks.size>0)return true;
 // On a full board, only a merge or a legal extraction counts as a way forward.
 const ready=fossils.filter(f=>!buried(f));
 for(let i=0;i<ready.length;i++){
  const f=ready[i];
  if(deliveryPlan(f))return true;
  for(let j=i+1;j<ready.length;j++){
   const b=ready[j];
   if(f.l===b.l&&(mergePlan(f,b)||mergePlan(b,f)))return true;
  }
 }
 return false;
}
function moveOrMerge(a,x,y,tx=x,ty=y){if(!a||ended||digPending||buried(a))return;const b=dropTarget(a,x,y,tx,ty);if(buried(b)){toast('まだ地面に埋まっています');render();return;}if(b&&b.id!==a.id&&b.l===a.l){const p=mergePlan(a,b);if(!p){toast(mergeBlockedReason(a,b));render();return;}fossils=fossils.filter(f=>f.id!==a.id&&f.id!==b.id);fossils.push(p);selected=p.id;let broken=clearAdjacent(p);const gained=recordBrokenRocks(broken);const {revealed,completed}=uncoverAdjacent(p);highest=Math.max(highest,p.l);const points=types[p.l].points+broken*8;const fresh=discover(p);mergeRoll=Math.random();addScore(points);flash={id:p.id,extra:revealed,until:performance.now()+650};toast((fresh?'新発見！ ':'')+speciesOf(p).name+' に復元！ +'+points+(revealed.length?'・'+revealed.length+'マス発掘':'')+(completed?'（完成）':'')+(gained?'・撤去権 +'+gained:''));startMergeDig();return;}
 const reachability=reach(a);const t=reachability.find(p=>p.x===x&&p.y===y);if(t&&!same(t,a)){Object.assign(a,t);tick();}else{if(x!==a.x||y!==a.y)toast('空いた経路が必要です');render();}}
$('removeButton').onclick=requestRemoval;$('confirmRemove').onclick=confirmRemoval;$('cancelRemove').onclick=()=>{$('removeDialog').close();removalTarget=null;};
$('rotateLeft').onclick=()=>rotateSelected(-1);$('rotateRight').onclick=()=>rotateSelected(1);
$('exit').onclick=()=>deliver(current());
$('helpButton').onclick=()=>$('help').showModal();$('showCatalog').onclick=()=>$('catalogDialog').showModal();$('resetButton').onclick=()=>$('resetDialog').showModal();$('confirmReset').onclick=()=>{$('resetDialog').close();reset();};$('retry').onclick=()=>{$('gameOver').close();reset();};$('closeGameOver').onclick=()=>$('gameOver').close();$('showResult').onclick=showGameOver;$('shareResult').onclick=shareResult;$('saveResult').onclick=saveResultImage;
function loc(e){const r=board.getBoundingClientRect();return {x:(e.clientX-r.left)/r.width*W,y:(e.clientY-r.top)/r.height*H};}
board.addEventListener('pointerdown',e=>{
 if(ended||digPending)return;
 const pt=loc(e),x=Math.floor(pt.x),y=Math.floor(pt.y),p=at(x,y);
 if(removalCharges>0&&rocks.has(k(x,y))){selected=k(x,y);drag={dig:true,rock:selected,sx:pt.x,sy:pt.y,moved:false};board.setPointerCapture(e.pointerId);render();return;}
 if(!p||buried(p)){
  drag={dig:true,sx:pt.x,sy:pt.y,tx:x,ty:y,moved:false};
  board.setPointerCapture(e.pointerId);return;
 }
 selected=p.id;
 drag={id:p.id,sx:pt.x,sy:pt.y,ox:x-p.x,oy:y-p.y,x:p.x,y:p.y,tx:x,ty:y,moved:false};
 board.setPointerCapture(e.pointerId);render();
});
board.addEventListener('pointermove',e=>{
 if(!drag)return;const p=loc(e);if(Math.hypot(p.x-drag.sx,p.y-drag.sy)>.22)drag.moved=true;
 if(drag.dig)return;
 drag.tx=Math.floor(p.x);drag.ty=Math.floor(p.y);drag.x=drag.tx-drag.ox;drag.y=drag.ty-drag.oy;
 const preview=previewDrop(current(),drag);$('exit').classList.toggle('dragging',preview?.kind==='exit'&&preview.valid);updateDragHint(preview);drawBoard();
});
board.addEventListener('pointerup',e=>{
 if(!drag)return;const d=drag;drag=null;$('exit').classList.remove('dragging');
 const point=loc(e);
 const tapped=!d.moved&&Math.hypot(point.x-d.sx,point.y-d.sy)<=.22;
 if(tapped&&point.x>=0&&point.x<W&&point.y>=0&&point.y<H&&removalNotice())toast('');
 if(d.rock){
  const pt=loc(e);
  if(!d.moved&&Math.hypot(pt.x-d.sx,pt.y-d.sy)<=.22&&rocks.has(d.rock)&&removalCharges>=ROCK_REMOVAL_COST)requestRemoval();
  return;
 }
 if(d.dig){if(!d.moved){selected=null;startDig(d.tx,d.ty);render();}return;}
 if(d.moved||Math.hypot(loc(e).x-d.sx,loc(e).y-d.sy)>.22){
  const p=loc(e),a=fossils.find(f=>f.id===d.id),tx=Math.floor(p.x),ty=Math.floor(p.y);
  const exitRect=$('exit').getBoundingClientRect();
  if(p.y<0&&e.clientY>=exitRect.top-15&&e.clientX>=exitRect.left&&e.clientX<=exitRect.right){deliver(a,tx-d.ox);render();return;}
  moveOrMerge(a,tx-d.ox,ty-d.oy,tx,ty);
 }else render();
});
board.addEventListener('pointercancel',()=>{drag=null;$('exit').classList.remove('dragging');render();});
board.addEventListener('keydown',e=>{const a=current();if(!a)return;const v={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(v){e.preventDefault();moveOrMerge(a,a.x+v[0],a.y+v[1]);}});
function rounded(c,x,y,w,h,r){c.beginPath();c.roundRect(x,y,w,h,r);}
function line(c,pts,width=3,color='#755833'){c.beginPath();c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();}
function ellipse(c,x,y,rx,ry,fill,stroke='#735b3c',rot=0){c.beginPath();c.ellipse(x,y,rx,ry,rot,0,Math.PI*2);c.fillStyle=fill;c.fill();c.strokeStyle=stroke;c.lineWidth=2;c.stroke();}
function bone(c,pts,width=7){line(c,pts,width+3,'#755d3a');line(c,pts,width,'#f5e0b3');}
function largeArt(c,l){
 const ivory='#f4dfaf',edge='#725a3a',light='#fff0c9',ochre='#ad8b58',far='#cbb17f',hole='#806744';
 const filled=(draw,fill=ivory,stroke=edge,width=2.5)=>{
  c.beginPath();draw(c);c.closePath();c.fillStyle=fill;c.fill();c.strokeStyle=stroke;c.lineWidth=width;c.stroke();
 };
 const trace=(draw,width=5,fill=ivory)=>{
  c.beginPath();draw(c);c.strokeStyle=edge;c.lineWidth=width+2.7;c.stroke();c.strokeStyle=fill;c.lineWidth=width;c.stroke();
 };
 const darkLine=(pts,width=1.6)=>line(c,pts,width,edge);
 const joint=(x,y,rx=4,ry=3,angle=0,fill=ivory)=>ellipse(c,x,y,rx,ry,fill,edge,angle);
 // Long bones have distinct expanded joints and a tapered shaft, rather than a single stick.
 const shaft=(a,b,w=7,fill=ivory)=>{
  const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
  if(len<2)return;
  c.save();c.translate(...a);c.rotate(Math.atan2(dy,dx));
  filled(p=>{p.moveTo(0,-w*.62);p.quadraticCurveTo(len*.15,-w*.83,len*.22,-w*.34);p.quadraticCurveTo(len*.55,-w*.20,len*.77,-w*.35);p.quadraticCurveTo(len*.88,-w*.83,len,-w*.55);p.quadraticCurveTo(len+w*.30,0,len,w*.53);p.quadraticCurveTo(len*.85,w*.78,len*.76,w*.35);p.quadraticCurveTo(len*.53,w*.2,len*.22,w*.39);p.quadraticCurveTo(len*.12,w*.79,0,w*.58);p.quadraticCurveTo(-w*.32,0,0,-w*.62);},fill,edge,1.8);
  darkLine([[len*.26,0],[len*.68,0]],1.1);c.restore();
 };
 const limb=(pts,w=7,fill=ivory)=>{
  for(let i=0;i<pts.length-1;i++)shaft(pts[i],pts[i+1],w*(1-i*.17),fill);
  for(let i=1;i<pts.length-1;i++)joint(...pts[i],w*.47,w*.4,0,fill);
 };
 const rib=(start,ctrl1,ctrl2,end,width=5,fill=ivory)=>trace(p=>{p.moveTo(...start);p.bezierCurveTo(...ctrl1,...ctrl2,...end);},width,fill);
 // Individual vertebral centra, and their neural processes, follow the body curve.
 const spine=(path,step=12,w=8,tail=false)=>{
  const total=path.slice(1).reduce((v,p,i)=>v+Math.hypot(p[0]-path[i][0],p[1]-path[i][1]),0);
  trace(p=>{p.moveTo(...path[0]);for(const q of path.slice(1))p.lineTo(...q);},w*.52);
  let dist=0,n=step*.35;
  for(let j=1;j<path.length;j++){
   const a=path[j-1],b=path[j],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy),angle=Math.atan2(dy,dx);
   if(!len)continue;
   while(n<=dist+len){
    const t=(n-dist)/len,x=a[0]+dx*t,y=a[1]+dy*t,sz=w*(tail?(1-.65*n/total):1);
    c.save();c.translate(x,y);c.rotate(angle);
    filled(p=>{p.moveTo(-sz*.45,-sz*.30);p.lineTo(-sz*.17,-sz*.52);p.lineTo(-sz*.15,-sz*.96);p.lineTo(sz*.17,-sz*.91);p.lineTo(sz*.28,-sz*.48);p.lineTo(sz*.48,-sz*.3);p.lineTo(sz*.48,sz*.35);p.lineTo(-sz*.48,sz*.35);},ivory,edge,1.4);
    darkLine([[-sz*.24,sz*.05],[sz*.28,sz*.05]],1);
    c.restore();n+=step;
   }
   dist+=len;
  }
 };
 const teeth=(x,y,count,spacing,length=5,down=true)=>{
  for(let i=0;i<count;i++){const xx=x+i*spacing,sgn=down?1:-1;
   filled(p=>{p.moveTo(xx,y);p.lineTo(xx+spacing*.72,y);p.lineTo(xx+spacing*.33,y+sgn*length*(1-(i%3)*.07));},light,edge,1.1);
  }
 };
 const reptileSkull=(x,y,scale=1)=>{
  c.save();c.translate(x,y);c.scale(scale,scale);
  // Left-facing wedge-like skull with temporal fenestra, nostril, toothed lower jaw.
  filled(p=>{p.moveTo(2,21);p.quadraticCurveTo(10,10,36,11);p.lineTo(50,6);p.quadraticCurveTo(70,6,75,21);p.lineTo(72,42);p.lineTo(52,49);p.lineTo(31,39);p.lineTo(5,37);p.quadraticCurveTo(0,32,2,21);});
  filled(p=>{p.moveTo(6,41);p.lineTo(26,46);p.lineTo(48,45);p.lineTo(70,35);p.lineTo(69,47);p.quadraticCurveTo(45,56,24,52);p.lineTo(7,48);},far);
  teeth(7,37,7,6.1,5);
  ellipse(c,13,24,5,3.7,hole,edge,-.12);
  ellipse(c,44,22,9,8,hole,edge,-.1);
  filled(p=>{p.moveTo(54,16);p.quadraticCurveTo(67,13,67,24);p.lineTo(64,32);p.lineTo(54,33);p.lineTo(51,26);},hole,edge,1.7);
  darkLine([[7,18],[25,17],[33,22]],1.3);
  darkLine([[18,34],[38,34],[49,38]],1.4);
  c.restore();
 };
 const palettePelvis=(x,y,w,h)=>{
  c.save();c.translate(x,y);c.scale(w/52,h/40);
  filled(p=>{p.moveTo(1,17);p.quadraticCurveTo(7,1,28,4);p.lineTo(50,9);p.lineTo(46,20);p.lineTo(31,27);p.lineTo(20,36);p.lineTo(8,33);p.lineTo(3,25);});
  ellipse(c,24,20,7,5,hole,edge,-.45);darkLine([[8,13],[19,9],[35,12]],2);
  c.restore();
 };
 const reptileLeg=(origin,elbow,wrist,s=1,fill=ivory,toeDir=-1)=>{
  limb([origin,elbow,wrist],6.1*s,fill);
  const [x,y]=wrist;
  for(let i=0;i<3;i++){const end=[x+toeDir*(8+i*4)*s,y+(4-i*4)*s];shaft(wrist,end,2.4*s,fill);}
 };
 const flipper=(root,mid,end,spread,fill=ivory)=>{
  limb([root,mid],8,fill);
  const dx=end[0]-mid[0],dy=end[1]-mid[1],len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len;
  for(let i=0;i<5;i++){
   const t=(i-2)/2,base=[mid[0]+nx*t*spread*.23,mid[1]+ny*t*spread*.23],tip=[end[0]+nx*t*spread*.48-dx*Math.abs(t)*.15,end[1]+ny*t*spread*.48-dy*Math.abs(t)*.15];
   const knuckles=[base,...[.32,.61,.83].map(k=>[base[0]+(tip[0]-base[0])*k,base[1]+(tip[1]-base[1])*k]),tip];
   for(let j=0;j<knuckles.length-1;j++)shaft(knuckles[j],knuckles[j+1],3.5-j*.40,fill);
  }
  joint(...mid,5,4,0,fill);
 };

 if(l===3){
  // A compact, curved early reptile skeleton, with four splayed legs and a long tapering tail.
  reptileLeg([80,136],[43,121],[30,143],.88,far,-1);
  reptileLeg([165,135],[182,115],[205,120],.9,far,1);
  for(let i=0;i<7;i++){const x=77+i*12,h=29+Math.sin(Math.PI*i/7)*10;
   rib([x,134],[x+13,144],[x+28,134+h],[x+15,134+h],4.1);
  }
  spine([[67,55],[70,81],[60,112],[71,131],[105,136],[145,135],[180,132],[218,143]],10,8);
  spine([[184,132],[220,142],[252,151],[278,156]],9,6.5,true);
  palettePelvis(144,130,33,25);
  limb([[85,139],[65,166],[39,173]],7);
  for(let i=0;i<3;i++)shaft([39,173],[22-i*2,165+i*8],2.8);
  limb([[167,148],[154,174],[194,183]],7.5);
  for(let i=0;i<3;i++)shaft([194,183],[207+i*4,173+i*5],2.6);
  reptileSkull(10,19,1.02);
 }else if(l===4){
  // Plesiosaur: tiny skull, a very long segmented neck, a barrel-like trunk and four paddles.
  flipper([116,136],[134,114],[165,110],22,far);
  flipper([184,138],[219,115],[266,121],24,far);
  for(let i=0;i<7;i++){const x=110+i*12,h=23+Math.sin(i*Math.PI/6)*18;
   rib([x,139],[x+17,143],[x+26,139+h],[x+10,139+h],4.5);
  }
  spine([[60,52],[63,71],[53,91],[57,111],[75,128],[104,137],[146,140],[180,137],[205,141]],9,7.5);
  spine([[196,141],[233,144],[259,151],[285,161]],9,6,true);
  palettePelvis(169,133,29,23);
  flipper([125,157],[123,196],[112,268],29);
  flipper([177,158],[179,202],[186,258],24);
  reptileSkull(20,20,.72);
 }else if(l===5){
  // Theropod: fenestrated deep skull, S-shaped neck, heavy pelvis, short forelimbs and long hindlimb.
  limb([[206,146],[198,178],[177,216],[189,251]],10,far);
  for(let i=0;i<3;i++)shaft([189,251],[172-i*6,258+i*3],3.7,far);
  for(let i=0;i<7;i++){const x=159+i*11,h=28+Math.sin(i*Math.PI/6)*16;
   rib([x,137],[x+9,145],[x+27,135+h],[x+14,135+h],5);
  }
  spine([[114,51],[139,62],[153,85],[149,113],[162,131],[198,137],[232,137]],11,11);
  spine([[227,137],[270,139],[307,145],[341,150],[383,145]],12,9,true);
  palettePelvis(184,128,47,39);
  limb([[158,143],[128,157],[146,169]],5.4);
  shaft([146,169],[154,165],2.7);shaft([146,169],[155,172],2.6);
  limb([[198,158],[152,205],[173,243],[157,273]],12);
  for(let i=0;i<3;i++){const a=[157,273],b=[143-i*8,276+i*3];shaft(a,b,4.4);filled(p=>{p.moveTo(...b);p.lineTo(b[0]-7,b[1]+2);p.lineTo(b[0]-2,b[1]-3);},light,edge,1.3);}
  // Heavy profile skull, open upper and lower jaws, visible openings instead of an eye painted on.
  filled(p=>{p.moveTo(15,22);p.quadraticCurveTo(40,14,68,18);p.lineTo(91,11);p.quadraticCurveTo(120,9,131,30);p.lineTo(128,54);p.lineTo(113,68);p.lineTo(91,60);p.lineTo(68,47);p.lineTo(20,46);p.quadraticCurveTo(12,43,15,22);});
  filled(p=>{p.moveTo(20,58);p.lineTo(66,62);p.lineTo(102,56);p.lineTo(125,47);p.lineTo(122,67);p.quadraticCurveTo(93,79,65,74);p.lineTo(21,68);},far);
  ellipse(c,29,32,8,5,hole,edge,-.15);
  filled(p=>{p.moveTo(51,28);p.lineTo(73,25);p.quadraticCurveTo(86,28,86,38);p.lineTo(77,46);p.lineTo(57,41);},hole,edge,2);
  ellipse(c,101,30,10,10,hole,edge,-.2);
  filled(p=>{p.moveTo(115,25);p.quadraticCurveTo(124,27,123,37);p.lineTo(118,47);p.lineTo(109,45);p.lineTo(108,39);},hole,edge,1.8);
  teeth(21,46,9,6.7,6.8);
  teeth(24,62,8,6.8,4.6,false);
  darkLine([[19,21],[44,20],[56,22]],1.4);
  darkLine([[64,68],[87,67],[110,61]],1.5);
 }else if(l===6){
  // Mammoth: domed elephantid skull without a drawn trunk, curved ivory tusks, broad thorax and columnar limbs.
  const leg=(pts,w,fill=ivory)=>{
   limb(pts,w,fill);
   const [x,y]=pts.at(-1);
   filled(p=>{p.moveTo(x-10,y-5);p.quadraticCurveTo(x-15,y+3,x-18,y+10);p.lineTo(x-20,y+16);p.lineTo(x+13,y+16);p.lineTo(x+14,y+6);p.lineTo(x+7,y-4);},fill,edge,2);
   for(let i=0;i<4;i++)darkLine([[x-15+i*7,y+9],[x-15+i*7,y+15]],1.6);
  };
  leg([[103,99],[92,150],[83,195],[79,265]],13,far);
  leg([[253,99],[275,144],[267,208],[274,262]],15,far);
  for(let i=0;i<8;i++){
   const x=115+i*14,y=50+5*Math.sin(i*.45),h=68+Math.sin(i*Math.PI/7)*23;
   rib([x,y],[x+37,y+20],[x+39,y+h],[x-2,y+h+10],5.2);
  }
  spine([[88,59],[113,44],[139,39],[170,45],[200,51],[242,65],[261,72]],12,10);
  // Tall shoulder spines.
  for(let i=0;i<5;i++)shaft([115+i*9,48],[112+i*9,25+Math.abs(2-i)*4],4.5);
  // Shoulder blade, hip and hip opening.
  filled(p=>{p.moveTo(94,61);p.quadraticCurveTo(104,51,129,66);p.lineTo(120,112);p.quadraticCurveTo(113,130,105,126);p.lineTo(91,103);p.lineTo(82,75);});
  darkLine([[101,62],[105,92],[113,120]],2.1);
  palettePelvis(224,62,59,47);
  spine([[267,78],[280,91],[283,110],[277,131]],9,5,true);
  leg([[112,119],[61,156],[55,212],[51,266]],15);
  leg([[243,112],[234,167],[245,219],[238,266]],16);
  // Far tusk, then skull and foreground tusk for depth.
  filled(p=>{p.moveTo(42,75);p.bezierCurveTo(31,110,31,137,47,151);p.quadraticCurveTo(64,165,77,148);p.quadraticCurveTo(66,169,43,160);p.bezierCurveTo(18,147,22,103,33,76);},far,edge,2);
  filled(p=>{p.moveTo(44,15);p.bezierCurveTo(66,5,92,17,96,38);p.quadraticCurveTo(101,51,87,68);p.lineTo(77,87);p.lineTo(53,90);p.lineTo(35,81);p.lineTo(22,65);p.lineTo(18,48);p.quadraticCurveTo(18,25,44,15);});
  // Large nasal aperture for the trunk's soft tissue, orbit and jaw.
  filled(p=>{p.moveTo(27,46);p.quadraticCurveTo(35,33,46,41);p.lineTo(46,57);p.lineTo(37,69);p.lineTo(27,64);},hole,edge,2.2);
  ellipse(c,66,48,9,8,hole,edge,.2);
  filled(p=>{p.moveTo(68,59);p.quadraticCurveTo(84,57,87,66);p.lineTo(79,78);p.lineTo(63,80);p.lineTo(56,72);},far,edge,2.0);
  filled(p=>{p.moveTo(36,80);p.lineTo(58,91);p.lineTo(80,85);p.lineTo(76,96);p.quadraticCurveTo(58,103,39,96);},ivory,edge,2.4);
  for(let i=0;i<5;i++)darkLine([[44+i*5,88],[45+i*5,95]],1.7);
  darkLine([[40,23],[58,19],[74,27]],1.8);
  darkLine([[48,30],[57,34],[58,41]],1.6);
  filled(p=>{p.moveTo(31,73);p.bezierCurveTo(10,107,10,147,23,172);p.bezierCurveTo(36,195,60,197,83,172);p.quadraticCurveTo(75,192,57,202);p.bezierCurveTo(30,213,7,191,9,151);p.bezierCurveTo(7,119,13,91,21,71);},light,edge,2.4);
  trace(p=>{p.moveTo(22,91);p.bezierCurveTo(11,130,17,164,32,182);},1.8,ivory);
 }
}
function variantArt(c,l,v=1){
 const cream='#f4dfaf',edge='#715a39',shade='#ad8b58',pale='#fff1c9',far='#cfb681';
 c.save();c.lineCap='round';c.lineJoin='round';
 const fill=(fn,color=cream,w=2.3)=>{c.beginPath();fn(c);c.closePath();c.fillStyle=color;c.fill();c.strokeStyle=edge;c.lineWidth=w;c.stroke();};
 const curve=(fn,w=5,color=cream)=>{c.beginPath();fn(c);c.strokeStyle=edge;c.lineWidth=w+2.5;c.stroke();c.strokeStyle=color;c.lineWidth=w;c.stroke();};
 const joint=(x,y,r=4)=>ellipse(c,x,y,r,r*.8,cream,edge);
 const long=(a,b,w=7,color=cream)=>{
  const dx=b[0]-a[0],dy=b[1]-a[1],ln=Math.hypot(dx,dy);if(ln<1)return;
  c.save();c.translate(...a);c.rotate(Math.atan2(dy,dx));
  fill(p=>{p.moveTo(0,-w*.6);p.quadraticCurveTo(ln*.12,-w*.76,ln*.24,-w*.27);p.lineTo(ln*.75,-w*.28);p.quadraticCurveTo(ln*.9,-w*.75,ln,-w*.55);p.quadraticCurveTo(ln+w*.3,0,ln,w*.55);p.quadraticCurveTo(ln*.9,w*.75,ln*.75,w*.28);p.lineTo(ln*.24,w*.27);p.quadraticCurveTo(ln*.12,w*.75,0,w*.6);p.quadraticCurveTo(-w*.3,0,0,-w*.6);},color,1.7);c.restore();
 };
 const limb=(pts,w=7,color=cream)=>{for(let i=0;i<pts.length-1;i++)long(pts[i],pts[i+1],Math.max(3,w-i*1.1),color);};
 const spine=(pts,spacing=10,w=7,taper=false)=>{
  bone(c,pts,Math.max(3,w*.55));let distance=0,n=spacing/2,total=pts.slice(1).reduce((s,p,i)=>s+Math.hypot(p[0]-pts[i][0],p[1]-pts[i][1]),0);
  for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dy=b[1]-a[1],ln=Math.hypot(dx,dy);if(!ln)continue;while(n<=distance+ln){const t=(n-distance)/ln,r=w*(taper?1-.65*n/total:1);ellipse(c,a[0]+dx*t,a[1]+dy*t,r*.44,r*.7,cream,edge,Math.atan2(dy,dx));n+=spacing;}distance+=ln;}
 };
 const ribs=(x,y,count,step,h)=>{for(let i=0;i<count;i++){const px=x+i*step,hh=h*(.65+.35*Math.sin(Math.PI*i/Math.max(1,count-1)));curve(p=>{p.moveTo(px,y);p.bezierCurveTo(px+18,y+8,px+24,y+hh,px+9,y+hh);},4.5);}};
 const toes=(x,y,dir=1)=>{for(let i=0;i<3;i++)long([x,y],[x+dir*(13-i*3),y+3+i*5],2.8);};
 const skull=(x,y,w=60,h=38)=>{
  c.save();c.translate(x,y);c.scale(w/60,h/38);
  fill(p=>{p.moveTo(3,14);p.quadraticCurveTo(14,6,35,7);p.quadraticCurveTo(53,1,58,15);p.lineTo(54,28);p.lineTo(36,34);p.lineTo(20,26);p.lineTo(4,27);});
  ellipse(c,39,15,7,6,shade);ellipse(c,11,17,4,3,shade);
  fill(p=>{p.moveTo(5,29);p.lineTo(25,32);p.lineTo(49,27);p.lineTo(47,35);p.lineTo(20,37);p.lineTo(5,34);},far);
  c.restore();
 };
 const fossilId=species[l][v].id;
 if(fossilId==='ancient-shrimp'){
  // Curved segmented crustacean with antennae, claws and tail fan.
  fill(p=>{p.moveTo(29,23);p.quadraticCurveTo(58,13,76,35);p.lineTo(72,67);p.quadraticCurveTo(55,84,37,67);p.lineTo(24,47);});
  ellipse(c,38,36,6,5,shade);ellipse(c,61,32,5,5,shade);
  curve(p=>{p.moveTo(34,31);p.quadraticCurveTo(8,13,17,7);},3);
  curve(p=>{p.moveTo(60,29);p.quadraticCurveTo(88,8,88,25);},3);
  for(let i=0;i<7;i++){
   const a=i*.25, x=47+72*(1-Math.cos(a)), y=70+75*Math.sin(a),ang=-a;
   c.save();c.translate(x,y);c.rotate(ang);ellipse(c,0,0,21-i*1.5,10-i*.4,far,edge);curve(p=>{p.moveTo(-12,2);p.lineTo(12,2);},1.7,shade);c.restore();
   if(i<5){bone(c,[[x-14,y],[x-25,y+12],[x-11,y+17]],3);bone(c,[[x+14,y],[x+23,y+8]],3);}
  }
  const tx=121,ty=147;
  for(const [dx,dy] of [[48,-25],[62,-4],[49,19]])fill(p=>{p.moveTo(tx,ty);p.quadraticCurveTo(tx+dx*.45,ty+dy*.5-9,tx+dx,ty+dy);p.lineTo(tx+dx-7,ty+dy+10);});
 }else if(fossilId==='starfish'){
  // Five fossilized arms with ambulacral grooves and tiny ossicle plates.
  const center=[100,100];c.save();c.translate(...center);
  fill(p=>{for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?35:85,x=Math.cos(a)*r,y=Math.sin(a)*r;i?p.lineTo(x,y):p.moveTo(x,y);}},far,2.8);
  for(let i=0;i<5;i++){
   const a=-Math.PI/2+i*Math.PI*2/5;c.save();c.rotate(a);
   bone(c,[[15,0],[73,0]],4);
   for(let j=0;j<7;j++){const x=22+j*7,w=13-j*1.3;ellipse(c,x,-w*.65,3.8,5,cream,edge);ellipse(c,x,w*.65,3.8,5,cream,edge);line(c,[[x,-w],[x+4,0],[x,w]],1.4,shade);}
   c.restore();
  }
  ellipse(c,0,0,20,20,cream,edge);ellipse(c,0,0,7,7,shade,edge);c.restore();
 }else if(fossilId==='sea-urchin'){
  // Circular echinoid test with five petaloid grooves and scattered spine fragments.
  ellipse(c,100,100,70,70,far,edge);ellipse(c,100,100,59,59,cream,edge);ellipse(c,100,100,8,8,shade,edge);
  c.save();c.translate(100,100);
  for(let i=0;i<5;i++){
   c.save();c.rotate(i*Math.PI*2/5-Math.PI/2);
   fill(p=>{p.moveTo(8,0);p.quadraticCurveTo(24,-14,52,0);p.quadraticCurveTo(24,14,8,0);},far,1.8);
   for(let j=0;j<7;j++){const x=16+j*5,w=7*Math.sin(j*Math.PI/7)+2;ellipse(c,x,-w,1.8,2,shade,edge);ellipse(c,x,w,1.8,2,shade,edge);}
   c.restore();
  }
  for(let i=0;i<20;i++){const a=i*Math.PI/10;line(c,[[63*Math.cos(a),63*Math.sin(a)],[68*Math.cos(a),68*Math.sin(a)]],2,edge);}c.restore();
  for(const [x,y,dx,dy] of [[23,29,25,8],[172,31,-17,16],[22,171,22,-11],[169,169,-15,-21]])bone(c,[[x,y],[x+dx,y+dy]],3);
 }else if(fossilId==='pterosaur'){
  // Spread wings, elongated finger bones, pointed beak and slender body.
  for(const d of [-1,1]){
   limb([[150+d*12,69],[150+d*39,45],[150+d*69,65],[150+d*131,79]],7,far);
   limb([[150+d*39,45],[150+d*70,25],[150+d*130,21]],5);
   limb([[150+d*69,65],[150+d*91,54],[150+d*132,35]],3.5);
   limb([[150+d*69,65],[150+d*106,79],[150+d*137,90]],3);
   for(let j=0;j<3;j++)bone(c,[[150+d*38,45],[150+d*(48+j*5),34+j*4]],2.6);
  }
  fill(p=>{p.moveTo(139,15);p.quadraticCurveTo(151,8,162,20);p.lineTo(165,33);p.lineTo(191,46);p.lineTo(162,43);p.lineTo(150,53);p.lineTo(138,40);});
  ellipse(c,153,25,5,4,shade,edge);spine([[150,45],[149,66],[150,95],[150,131],[150,168],[151,204],[148,242],[150,280]],10,8,true);
  for(let i=0;i<8;i++){let y=80+i*8,w=25-1.7*i;curve(p=>{p.moveTo(150,y);p.quadraticCurveTo(150-w,y+6,150-w*.72,y+15);},3.7);curve(p=>{p.moveTo(150,y);p.quadraticCurveTo(150+w,y+6,150+w*.72,y+15);},3.7);}
  for(const d of [-1,1]){limb([[150+d*7,136],[150+d*21,166],[150+d*15,202]],7);toes(150+d*15,202,d);}
 }else if(fossilId==='ankylosaur'){
  // Low armored skeleton with bony plates and distinctive clubbed tail.
  limb([[101,103],[77,145],[82,176]],10,far);toes(82,176,-1);limb([[196,103],[204,145],[199,177]],11,far);toes(199,177,1);
  spine([[59,75],[92,76],[129,78],[178,80],[209,91],[251,101],[271,102]],10,10,true);
  for(let i=0;i<8;i++)ribs(79+i*13,79,1,1,44);
  for(let i=0;i<7;i++){const x=80+i*18,y=56+Math.abs(i-3)*3;fill(p=>{p.moveTo(x-9,y+18);p.lineTo(x-12,y+3);p.lineTo(x,y-10);p.lineTo(x+13,y+4);p.lineTo(x+10,y+18);},far,2);ellipse(c,x,y+7,4,4,shade,edge);}
  fill(p=>{p.moveTo(19,52);p.quadraticCurveTo(46,31,70,48);p.lineTo(83,71);p.lineTo(66,91);p.lineTo(32,92);p.lineTo(15,76);});
  ellipse(c,51,58,8,7,shade,edge);ellipse(c,25,67,5,4,shade,edge);line(c,[[21,82],[45,92],[69,84]],2.4,edge);
  limb([[89,104],[100,139],[91,181]],13);toes(91,181,-1);limb([[171,108],[154,144],[162,180]],13);toes(162,180,1);
  ellipse(c,271,101,20,14,cream,edge);line(c,[[260,91],[271,101],[281,92]],2.2,shade);
 }else if(fossilId==='ancient-crocodile'){
  // Elongated crocodilian jaws, broad rib cage, scutes and a tapering tail.
  limb([[117,100],[98,136],[72,143]],8,far);toes(72,143,-1);limb([[190,104],[211,137],[230,147]],8,far);toes(230,147,1);
  spine([[90,65],[125,71],[161,77],[195,82],[228,87],[253,98],[271,120],[283,159]],11,9,true);
  for(let i=0;i<8;i++)ribs(105+i*12,73+i,1,1,38);
  for(let i=0;i<7;i++){const x=112+i*13,y=62+i;fill(p=>{p.moveTo(x-4,y);p.lineTo(x+2,y-9);p.lineTo(x+8,y);p.lineTo(x+3,y+5);},far,1.4);}
  fill(p=>{p.moveTo(13,44);p.lineTo(70,40);p.quadraticCurveTo(99,31,107,55);p.lineTo(101,76);p.lineTo(73,84);p.lineTo(12,70);p.lineTo(24,61);});
  ellipse(c,84,50,8,6,shade,edge);ellipse(c,24,49,4,3,shade,edge);
  fill(p=>{p.moveTo(17,75);p.lineTo(73,79);p.lineTo(98,70);p.lineTo(95,89);p.lineTo(63,92);p.lineTo(17,84);},far,1.6);
  for(let i=0;i<9;i++){const x=23+i*7;fill(p=>{p.moveTo(x,69);p.lineTo(x+6,70);p.lineTo(x+3,77);},pale,1);}
  limb([[115,91],[108,129],[123,172]],10);toes(123,172,-1);limb([[181,98],[170,134],[189,178]],10);toes(189,178,1);
 }else if(v>=2){
  if(l===0&&v===2){
   // Crinoid: segmented stalk and the branching crown.
   spine([[48,84],[54,70],[50,56],[48,44]],6,6);
   ellipse(c,48,41,12,9,far,edge);
   for(let i=0;i<7;i++){
    const x=15+i*11,y=19+Math.abs(i-3)*6;
    const pts=[[48,39],[48+(x-48)*.7,34],[x,y]];
    spine(pts,5,4,true);
    bone(c,[[x,y],[x-5,y-6]],2);bone(c,[[x,y],[x+5,y-7]],2);
   }
  }else if(l===0){
   // Colonial coral, with radiating septa in each corallite.
   for(const [x,y,r] of [[31,33,18],[65,29,16],[51,57,20],[25,69,13],[75,70,13]]){
    ellipse(c,x,y,r,r*.89,cream,edge);ellipse(c,x,y,r*.68,r*.60,far,edge);
    for(let i=0;i<10;i++){const a=i*Math.PI/5;line(c,[[x+Math.cos(a)*3,y+Math.sin(a)*3],[x+Math.cos(a)*r*.78,y+Math.sin(a)*r*.67]],1.5,edge);}
    ellipse(c,x,y,3,3,shade,edge);
   }
  }else if(l===1&&v===2){
   // Anomalocaris: large paired eyes and lateral swimming lobes.
   spine([[50,37],[49,68],[51,105],[50,150],[50,174]],9,10,true);
   for(let i=0;i<10;i++){const y=49+i*11,w=29-i*1.5;
    for(const d of [-1,1])fill(p=>{p.moveTo(50+d*6,y-5);p.quadraticCurveTo(50+d*w,y-6,50+d*w,y+8);p.lineTo(50+d*7,y+13);},far,1.5);
   }
   ellipse(c,50,32,22,17,cream,edge);ellipse(c,30,23,7,9,shade,edge);ellipse(c,70,23,7,9,shade,edge);
   for(const d of [-1,1]){spine([[50+d*8,24],[50+d*13,15],[50+d*10,9]],5,5,true);bone(c,[[50+d*5,174],[50+d*18,188]],3);}
  }else if(l===1){
   // Fern imprint: slender rachis and repeating pinnate leaflets.
   bone(c,[[50,185],[45,148],[48,105],[52,59],[51,14]],4);
   for(let i=0;i<12;i++){const y=29+i*12,x=50-3*Math.sin(i*.5),w=13+12*Math.sin(Math.PI*i/12);
    for(const d of [-1,1]){fill(p=>{p.moveTo(x,y+5);p.quadraticCurveTo(x+d*w,y+6,x+d*(w+5),y-8);p.quadraticCurveTo(x+d*11,y-11,x,y+5);},far,1.4);line(c,[[x,y+4],[x+d*w,y-5]],1.2,edge);}
   }
  }else if(l===2){
   // Shark fossil: tooth-bearing jaw, vertebrae, dorsal and caudal fins.
   fill(p=>{p.moveTo(80,43);p.lineTo(137,14);p.lineTo(150,45);},far);
   fill(p=>{p.moveTo(105,54);p.lineTo(146,78);p.lineTo(155,54);},far);
   spine([[67,48],[120,49],[181,51],[235,47],[255,48]],10,7,true);
   for(let i=0;i<11;i++){const x=85+i*13,h=13+5*Math.sin(i/10*Math.PI);bone(c,[[x,49],[x+8,49+h]],2.8);}
   fill(p=>{p.moveTo(249,48);p.lineTo(283,15);p.lineTo(270,48);p.lineTo(284,77);p.lineTo(254,57);});
   fill(p=>{p.moveTo(13,41);p.quadraticCurveTo(40,24,70,34);p.lineTo(83,47);p.lineTo(63,63);p.lineTo(21,61);p.lineTo(39,51);});
   ellipse(c,48,40,6,5,shade,edge);for(let i=0;i<6;i++){const x=22+i*7;fill(p=>{p.moveTo(x,58);p.lineTo(x+6,58);p.lineTo(x+3,66);},pale,1.1);}
  }else if(l===3){
   // Early tetrapod: flattened skull, short limbs, broad rib cage and tapering tail.
   limb([[62,115],[31,132],[21,160]],8,far);toes(21,160,-1);
   limb([[138,139],[168,166],[180,183]],7,far);toes(180,183,1);
   spine([[43,65],[52,100],[72,132],[117,140],[154,142],[194,148],[237,157],[281,151]],10,9,true);
   for(let i=0;i<6;i++)ribs(66+i*13,130,1,1,27);
   limb([[66,133],[49,165],[29,176]],8);toes(29,176,-1);
   limb([[133,140],[116,169],[137,185]],8);toes(137,185,1);
   fill(p=>{p.moveTo(16,29);p.quadraticCurveTo(47,11,77,28);p.lineTo(83,58);p.quadraticCurveTo(61,77,22,65);});
   ellipse(c,27,39,8,7,shade,edge);ellipse(c,65,39,8,7,shade,edge);line(c,[[24,57],[47,62],[73,56]],3,edge);
  }else if(l===4){
   // Mosasaur: long toothed skull, elongated backbone and four flippers.
   fill(p=>{p.moveTo(19,20);p.lineTo(68,16);p.quadraticCurveTo(88,28,74,45);p.lineTo(43,67);p.lineTo(17,57);p.lineTo(27,47);});
   ellipse(c,65,30,7,6,shade,edge);for(let i=0;i<5;i++)fill(p=>{let x=25+i*8;p.moveTo(x,48);p.lineTo(x+6,46);p.lineTo(x+4,55);},pale,1);
   spine([[58,65],[58,101],[75,125],[115,139],[161,143],[205,142],[249,152],[282,166]],10,9,true);
   for(let i=0;i<7;i++)ribs(92+i*14,135,1,1,30);
   for(const [x,y,dx,dy] of [[90,141,-30,35],[130,155,-8,112],[166,149,25,91],[205,145,43,-23]]){
    const mid=[x+dx*.45,y+dy*.43];long([x,y],mid,7);
    for(let i=0;i<4;i++)limb([mid,[x+dx*.72+(i-1.5)*5,y+dy*.77],[x+dx+(i-1.5)*8,y+dy]],3.5,far);
   }
   fill(p=>{p.moveTo(252,153);p.lineTo(278,123);p.lineTo(272,155);p.lineTo(287,185);},far,1.7);
  }else if(l===5){
   // Stegosaur: alternating tall plates, small skull and spiked tail.
   spine([[44,55],[78,62],[117,79],[154,115],[195,136],[239,142],[280,148],[326,150],[380,143]],12,10,true);
   for(const [x,y,h,w] of [[79,58,37,15],[104,66,49,16],[130,81,47,18],[150,106,43,16],[170,120,35,15],[190,133,26,13],[218,140,22,12],[247,145,17,11]]){
    fill(p=>{p.moveTo(x-w,y);p.lineTo(x-w*.8,y-h*.5);p.lineTo(x+3,y-h);p.lineTo(x+w,y-h*.35);p.lineTo(x+w,y);},far,1.7);
   }
   for(let i=0;i<5;i++)ribs(141+i*15,132,1,1,40);
   limb([[149,139],[131,187],[127,233],[122,266]],10);toes(122,266,-1);
   limb([[190,150],[178,196],[185,250],[179,281]],11,far);toes(179,281,1);
   skull(15,37,53,32);
   for(const [x,y,dx,dy] of [[330,150,14,-32],[346,149,22,28],[363,146,20,-28]])fill(p=>{p.moveTo(x-5,y);p.lineTo(x+dx,y+dy);p.lineTo(x+5,y+4);},pale,1.5);
  }else if(l===6){
   // Sabre-toothed cat: large skull and long canines, powerful forelimbs.
   limb([[75,137],[69,184],[53,237],[53,274]],13,far);toes(53,274,-1);
   limb([[238,140],[255,179],[249,224],[250,272]],12,far);toes(250,272,1);
   spine([[62,69],[84,92],[113,109],[159,115],[207,116],[247,129]],11,10);
   for(let i=0;i<9;i++)ribs(92+i*13,110+i*.6,1,1,54);
   fill(p=>{p.moveTo(19,37);p.quadraticCurveTo(45,11,78,26);p.lineTo(92,43);p.lineTo(81,72);p.lineTo(52,85);p.lineTo(20,74);p.lineTo(15,57);});
   ellipse(c,63,43,12,10,shade,edge);ellipse(c,24,49,5,5,shade,edge);
   fill(p=>{p.moveTo(31,75);p.quadraticCurveTo(24,98,34,121);p.quadraticCurveTo(44,95,43,75);},pale);
   fill(p=>{p.moveTo(49,78);p.quadraticCurveTo(43,104,52,119);p.lineTo(59,80);},pale);
   limb([[84,132],[64,174],[48,221],[41,277]],14);toes(41,277,-1);
   limb([[228,143],[217,184],[238,217],[238,275]],13);toes(238,275,1);
   spine([[251,130],[277,144],[281,172],[271,188]],9,6,true);
  }
 }else if(l===0){
  // A scallop-like bivalve showing the hinge and raised radial ribs.
  fill(p=>{p.moveTo(50,18);p.lineTo(37,14);p.lineTo(27,22);p.lineTo(36,29);p.quadraticCurveTo(12,41,16,61);p.quadraticCurveTo(21,82,50,84);p.quadraticCurveTo(79,82,84,61);p.quadraticCurveTo(88,41,64,29);p.lineTo(73,22);p.lineTo(63,14);});
  for(let i=0;i<9;i++){const a=(i/8)*Math.PI,xx=50+33*Math.cos(a),yy=50+32*Math.sin(a);curve(p=>{p.moveTo(50,26);p.quadraticCurveTo((xx+50)*.5,44,xx,yy);},2.6);}
  curve(p=>{p.moveTo(25,63);p.quadraticCurveTo(50,87,75,63);},1.8,shade);
  ellipse(c,50,25,8,5,shade);
 }else if(l===1){
  // Orthoceras: long tapered shell, chamber sutures and the central siphuncle.
  fill(p=>{p.moveTo(28,24);p.quadraticCurveTo(50,12,72,24);p.lineTo(53,180);p.quadraticCurveTo(50,185,47,180);});
  for(let i=0;i<12;i++){let yy=34+i*11.6,w=21*(1-(yy-24)/157);curve(p=>{p.moveTo(50-w,yy);p.quadraticCurveTo(50,yy+7,50+w,yy);},2.1,shade);}
  curve(p=>{p.moveTo(50,24);p.lineTo(50,169);},2.2,pale);ellipse(c,50,24,21,8,far);ellipse(c,50,24,14,4,shade);
 }else if(l===2){
  // Armored jawed fish: broad plated head, articulated backbone, pectoral and tail fins.
  spine([[257,51],[215,50],[163,48],[115,50]],11,7,true);
  for(let i=0;i<10;i++){let x=126+i*11,h=20*Math.sin(Math.PI*(i+1)/12)+4;bone(c,[[x,50],[x+7,50-h]],3.1);bone(c,[[x,50],[x+7,50+h]],3.1);}
  fill(p=>{p.moveTo(257,50);p.lineTo(282,23);p.lineTo(273,48);p.lineTo(282,76);});line(c,[[261,49],[278,29]],2);line(c,[[261,52],[278,72]],2);
  fill(p=>{p.moveTo(21,26);p.quadraticCurveTo(48,11,88,20);p.lineTo(113,35);p.lineTo(116,67);p.lineTo(88,80);p.lineTo(41,76);p.lineTo(18,63);p.lineTo(37,52);p.lineTo(15,45);});
  ellipse(c,44,34,7,6,shade);line(c,[[26,23],[63,42],[95,22]],2.4);line(c,[[63,42],[55,70]],2.4);line(c,[[63,42],[112,46]],2.4);
  fill(p=>{p.moveTo(23,61);p.lineTo(49,64);p.lineTo(80,60);p.lineTo(96,70);p.lineTo(57,79);p.lineTo(27,72);},far);
  for(let i=0;i<4;i++)fill(p=>{let x=31+i*9;p.moveTo(x,52);p.lineTo(x+6,52);p.lineTo(x+4,59);},pale,1.1);
 }else if(l===3){
  // Dimetrodon: tall neural spines form the recognizable fan-shaped sail.
  limb([[68,151],[30,172],[19,181]],6,far);limb([[141,145],[167,173],[198,174]],6,far);
  for(let i=0;i<9;i++){let x=45+i*5.3,top=25+Math.abs(i-4)*11;long([x,134],[x-6+(i-4)*2,top],4.2);}
  for(let i=0;i<8;i++){const x=52+i*12;ribs(x,136,1,1,25+Math.sin(i/7*Math.PI)*13);}
  spine([[42,134],[76,133],[117,137],[169,143],[207,145]],10,8);spine([[164,143],[210,145],[250,150],[280,160]],10,6,true);
  limb([[68,143],[75,167],[45,183]],8);toes(45,183,-1);limb([[146,147],[137,174],[169,183]],8);toes(169,183,1);
  skull(13,116,49,32);
 }else if(l===4){
  // Ancient marine turtle: a broad segmented carapace and four paddle-like limbs.
  const paddle=(root,mid,end,wide,color=cream)=>{limb([root,mid],7,color);const dx=end[0]-mid[0],dy=end[1]-mid[1],ln=Math.hypot(dx,dy)||1;for(let i=0;i<4;i++){const n=(i-1.5)*wide/3,tip=[end[0]-dy/ln*n,end[1]+dx/ln*n],kn=[mid[0]+(tip[0]-mid[0])*.6,mid[1]+(tip[1]-mid[1])*.6];limb([mid,kn,tip],3.3,color);}};
  paddle([121,130],[142,112],[174,113],18,far);paddle([193,135],[217,116],[257,126],20,far);
  spine([[64,57],[67,86],[60,112],[88,138],[121,143]],10,7);
  fill(p=>{p.moveTo(89,145);p.quadraticCurveTo(94,111,153,112);p.quadraticCurveTo(205,107,232,139);p.quadraticCurveTo(235,181,168,188);p.quadraticCurveTo(104,191,89,145);});
  for(let i=0;i<5;i++){const x=114+i*22;line(c,[[x,118],[x-7,137],[x+7,155],[x,181]],2.3,edge);}
  line(c,[[98,139],[126,139],[148,149],[170,139],[193,149],[225,139]],2.4,edge);
  line(c,[[102,164],[126,159],[148,169],[171,159],[194,168],[224,161]],2.2,edge);
  paddle([126,167],[121,204],[112,271],25);paddle([189,167],[179,205],[186,255],22);
  spine([[226,145],[252,152],[273,156]],8,5,true);
  skull(22,25,52,38);
 }else if(l===5){
  // Horned dinosaur: large frill, brow horns, beak, ribs and heavy limb bones.
  limb([[209,150],[194,184],[188,222],[192,259]],11,far);toes(192,259,-1);
  ribs(166,134,7,12,42);spine([[111,51],[143,68],[155,101],[160,133],[214,137],[246,141]],12,10);spine([[235,141],[276,145],[319,153],[382,143]],12,8,true);
  limb([[177,151],[145,194],[139,239],[144,274]],11);toes(144,274,-1);
  limb([[223,148],[243,169],[259,181]],9);toes(259,181,1);
  fill(p=>{p.moveTo(67,23);p.quadraticCurveTo(101,1,124,17);p.quadraticCurveTo(149,34,137,67);p.quadraticCurveTo(124,92,93,75);p.lineTo(66,57);},far);
  for(let i=0;i<6;i++){let a=-1.7+i*.54;line(c,[[101,47],[101+35*Math.cos(a),47+33*Math.sin(a)]],2.2);}
  fill(p=>{p.moveTo(24,42);p.lineTo(47,35);p.lineTo(64,23);p.quadraticCurveTo(96,22,110,40);p.lineTo(105,69);p.lineTo(77,79);p.lineTo(46,69);p.lineTo(17,61);p.lineTo(30,53);});
  const horn=(x,y,tx,ty,w)=>fill(p=>{p.moveTo(x-w,y);p.quadraticCurveTo((x+tx)/2-w,(y+ty)/2,tx,ty);p.quadraticCurveTo((x+tx)/2+w,(y+ty)/2,x+w,y);},pale,2);
  horn(72,30,48,10,7);horn(90,29,70,8,8);horn(35,40,20,23,5);ellipse(c,83,43,8,7,shade);ellipse(c,43,47,5,4,shade);
  fill(p=>{p.moveTo(24,62);p.lineTo(50,69);p.lineTo(91,64);p.lineTo(88,77);p.lineTo(54,84);p.lineTo(29,73);},far);
 }else if(l===6){
  // Brachiosaur: exceptionally long neck, high shoulder, four columnar limbs and long tail.
  limb([[143,154],[159,192],[158,241],[165,272]],13,far);toes(165,272,-1);
  limb([[247,152],[264,196],[267,240],[274,273]],14,far);toes(274,273,1);
  ribs(128,128,9,13,59);
  spine([[56,47],[65,68],[55,90],[64,112],[100,126],[130,129],[175,131],[223,134],[256,141]],10,10);
  spine([[249,141],[280,154],[307,179],[342,207],[384,222]],10,8,true);
  fill(p=>{p.moveTo(113,128);p.lineTo(141,122);p.lineTo(159,156);p.lineTo(140,169);p.lineTo(119,153);});ellipse(c,137,146,7,9,shade);
  fill(p=>{p.moveTo(219,129);p.lineTo(248,129);p.lineTo(267,150);p.lineTo(250,171);p.lineTo(222,164);});ellipse(c,244,149,8,8,shade);
  limb([[137,157],[120,197],[126,244],[120,275]],15);toes(120,275,-1);
  limb([[241,160],[225,204],[238,245],[226,277]],15);toes(226,277,-1);
  skull(22,17,55,31);
 }
 c.restore();
}
function art(c,l,v=0){if(v>=1){variantArt(c,l,v);return;}const cream='#f4dfaf',dark='#715a39',shade='#ad8b58';c.save();c.lineCap='round';c.lineJoin='round';
 if(l===0){ellipse(c,50,51,31,32,cream);c.beginPath();for(let t=0;t<=Math.PI*5.6;t+=.085){const r=27*(1-t/(Math.PI*5.9)),x=50+Math.cos(t)*r,y=51+Math.sin(t)*r;t===0?c.moveTo(x,y):c.lineTo(x,y);}c.strokeStyle=dark;c.lineWidth=3.5;c.stroke();for(let i=0;i<17;i++){const a=i*Math.PI*2/17;line(c,[[50+Math.cos(a)*22,51+Math.sin(a)*22],[50+Math.cos(a+.06)*29,51+Math.sin(a+.06)*29]],2,shade);}}
 if(l===1){ellipse(c,50,97,31,75,cream);ellipse(c,50,41,29,23,cream);ellipse(c,50,95,11,48,'#d5b67a');for(let i=0;i<10;i++){let y=57+i*10,w=28-Math.max(0,i-5)*3;line(c,[[50-w,y-3],[38,y+3],[50,y],[62,y+3],[50+w,y-3]],3,dark);}ellipse(c,34,37,5,7,shade);ellipse(c,66,37,5,7,shade);line(c,[[50,22],[50,49]],3,dark);}
 if(l===2){bone(c,[[32,50],[77,50],[130,46],[191,50],[210,47]],7);for(let i=0;i<9;i++){let x=76+i*14,h=13+Math.sin(i/8*Math.PI)*19;bone(c,[[x,49],[x-10,49-h]],4);bone(c,[[x,49],[x-10,49+h]],4);}bone(c,[[74,50],[30,22],[42,48],[30,79],[74,50]],5);c.beginPath();c.moveTo(202,29);c.quadraticCurveTo(268,14,278,43);c.lineTo(265,48);c.lineTo(282,56);c.quadraticCurveTo(260,82,202,70);c.closePath();c.fillStyle=cream;c.fill();c.strokeStyle=dark;c.lineWidth=3;c.stroke();ellipse(c,250,40,7,7,shade,dark);line(c,[[222,31],[232,49],[219,67]],3);}
 if(l>=3)largeArt(c,l);
 c.restore();}
// The stone outline follows the perimeter of the whole fossil, not individual tiles.
const stoneOutlineCache=new Map();
function stoneContours(base){
 const signature=JSON.stringify(base);
 if(stoneOutlineCache.has(signature))return stoneOutlineCache.get(signature);
 const set=new Set(base.map(v=>k(...v))),edges=[],outgoing=new Map();
 const add=(a,b,dir)=>{
  const e={a,b,dir};edges.push(e);
  const key=k(...a);if(!outgoing.has(key))outgoing.set(key,[]);outgoing.get(key).push(e);
 };
 for(const [x,y] of base){
  if(!set.has(k(x,y-1)))add([x,y],[x+1,y],0);
  if(!set.has(k(x+1,y)))add([x+1,y],[x+1,y+1],1);
  if(!set.has(k(x,y+1)))add([x+1,y+1],[x,y+1],2);
  if(!set.has(k(x-1,y)))add([x,y+1],[x,y],3);
 }
 const remaining=new Set(edges),loops=[];
 while(remaining.size){
  const first=remaining.values().next().value,loop=[];let e=first;
  do{
   loop.push(e.a);remaining.delete(e);
   const next=(outgoing.get(k(...e.b))||[]).filter(n=>n===first||remaining.has(n));
   // Follow the filled area on the right-hand side of each boundary edge.
   const order=[1,0,3,2];e=next.sort((a,b)=>order.indexOf((a.dir-e.dir+4)%4)-order.indexOf((b.dir-e.dir+4)%4))[0];
  }while(e&&e!==first);
  const corners=loop.filter((p,i)=>{
   const a=loop[(i+loop.length-1)%loop.length],b=loop[(i+1)%loop.length];
   return (p[0]-a[0])!==(b[0]-p[0])||(p[1]-a[1])!==(b[1]-p[1]);
  });
  if(corners.length>=3)loops.push(corners);
 }
 stoneOutlineCache.set(signature,loops);return loops;
}
function stonePath(c,base,inset=4,radius=9){
 c.beginPath();
 for(const loop of stoneContours(base)){
  const corners=loop.map((p,i)=>{
   const a=loop[(i+loop.length-1)%loop.length],b=loop[(i+1)%loop.length];
   const ux=Math.sign(p[0]-a[0]),uy=Math.sign(p[1]-a[1]),vx=Math.sign(b[0]-p[0]),vy=Math.sign(b[1]-p[1]);
   // Offset both edge lines inward. Rounded concave corners avoid visible seams.
   const x=p[0]*S-inset*(uy+vy),y=p[1]*S+inset*(ux+vx);
   return {x,y,before:[x-ux*radius,y-uy*radius],after:[x+vx*radius,y+vy*radius]};
  });
  c.moveTo(...corners[0].before);
  for(const point of corners){c.lineTo(...point.before);c.quadraticCurveTo(point.x,point.y,...point.after);}
  c.closePath();
 }
}
function pieceDraw(c,p,{alpha=1,selected=false,mini=false}={}){const type=speciesOf(p),base=type.cells,[bw,bh]=dims(base);c.save();c.globalAlpha=alpha;c.translate(p.x*S,p.y*S);
 // Rotate original artwork and stone silhouette together.
 if(p.r===1){c.translate(bh*S,0);c.rotate(Math.PI/2);}else if(p.r===2){c.translate(bw*S,bh*S);c.rotate(Math.PI);}else if(p.r===3){c.translate(0,bw*S);c.rotate(-Math.PI/2);}
 stonePath(c,base);c.fillStyle=type.color;c.fill();
 // Keep the stone flat and softly textured so the skeleton remains the focus.
 c.save();c.clip();
 for(const [x,y] of base){
  for(let i=0;i<9;i++){
   const px=x*S+12+(x*37+y*21+i*29)%76,py=y*S+11+(x*23+y*33+i*17)%76;
   c.fillStyle=i%3===0?'#fff2c51b':'#775d3f12';c.beginPath();c.ellipse(px,py,1.1+i%3*.65,1+i%2*.5,0,0,Math.PI*2);c.fill();
  }
 }
 art(c,p.l,p.v??0);c.restore();
 stonePath(c,base);c.strokeStyle=selected?'#fff0a8':'#876f51';c.lineWidth=selected?4.5:1.8;c.stroke();c.restore();
 if(!mini){c.save();c.globalAlpha=alpha;const a=shape(p.l,p.r,p.v??0)[0];rounded(c,(p.x+a[0])*S+9,(p.y+a[1])*S+9,24,19,5);c.fillStyle='#302b23be';c.fill();c.fillStyle='#fff3cd';c.font='bold 13px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText(p.l+1,(p.x+a[0])*S+21,(p.y+a[1])*S+19);c.restore();}}
function pickaxeMark(c,x,y){
 c.save();c.translate(x,y);c.rotate(.1);
 line(c,[[-13,17],[7,-10]],7,'#705538');line(c,[[-13,17],[7,-10]],4.8,'#f5e3b7');
 c.beginPath();c.moveTo(-15,-18);c.quadraticCurveTo(5,-21,17,-5);c.lineTo(21,8);c.quadraticCurveTo(7,-8,-15,-18);c.closePath();c.fillStyle='#f5e3b7';c.fill();c.strokeStyle='#705538';c.lineWidth=1.7;c.stroke();c.restore();
}
function drawBuried(c,p){
 const revealed=exposedCells(p);
 for(const [x,y] of diggableCells(p)){
  c.save();rounded(c,x*S+12,y*S+12,76,76,12);c.fillStyle='#eadbad14';c.fill();c.setLineDash([8,7]);c.strokeStyle='#edd7a6bd';c.lineWidth=3;c.stroke();c.setLineDash([]);
  pickaxeMark(c,x*S+50,y*S+50);c.restore();
 }
 c.save();c.beginPath();for(const [x,y] of revealed)c.rect(x*S,y*S,S,S);c.clip();pieceDraw(c,p,{mini:true,alpha:.92});c.restore();
 for(const [x,y] of revealed){
  c.save();rounded(c,x*S+7,y*S+7,86,86,12);c.setLineDash([5,5]);c.lineWidth=3;c.strokeStyle='#fff0b8';c.stroke();c.setLineDash([]);
  rounded(c,x*S+9,y*S+9,48,20,5);c.fillStyle='#342b21e8';c.fill();c.fillStyle='#fff0bd';c.font='bold 12px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText(revealed.length+'/'+speciesOf(p).cells.length+' 掘',x*S+33,y*S+19);c.restore();
 }
}
function rockDraw(c,x,y,isSelected=false){c.save();c.translate(x*S,y*S);c.beginPath();[[15,24],[39,9],[77,12],[91,39],[83,76],[53,91],[15,76],[8,43]].forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle='#505249';c.fill();c.strokeStyle=isSelected?'#fff0a8':'#30382e';c.lineWidth=isSelected?5.5:5;c.stroke();line(c,[[16,25],[43,36],[78,15]],3,'#77776a');line(c,[[43,36],[57,66],[82,76]],3,'#353e34');line(c,[[57,66],[17,76]],2,'#77776a');c.restore();}
let framePending=false;
function drawBoard(){const scale=window.devicePixelRatio||1,rect=board.getBoundingClientRect();let nw=Math.round(rect.width*scale),nh=Math.round(rect.height*scale);if(nw&&nh&&(board.width!==nw||board.height!==nh)){board.width=nw;board.height=nh;}ctx.setTransform(board.width/(W*S),0,0,board.height/(H*S),0,0);paintBoard(ctx);}
function paintBoard(ctx,animate=true){
 const colors=['#b58c60','#ad835b','#a17b54','#92704e','#856449','#765841','#6d513d'];for(let y=0;y<H;y++){ctx.fillStyle=colors[y];ctx.fillRect(0,y*S,W*S,S);for(let x=0;x<W;x++){ctx.strokeStyle='#eed6b322';ctx.lineWidth=2;ctx.strokeRect(x*S+1,y*S+1,S-2,S-2);for(let n=0;n<6;n++){let xx=x*S+(x*41+y*23+n*29)%91+4,yy=y*S+(x*29+y*11+n*47)%91+4;ctx.fillStyle=n%2?'#f1d6ae29':'#422c2830';ctx.beginPath();ctx.ellipse(xx,yy,2+n%3,1.1+n%2,0,0,Math.PI*2);ctx.fill();}}}
 for(const key of rocks){const [x,y]=key.split(',').map(Number);rockDraw(ctx,x,y,key===selected);}const a=current();
 const preview=previewDrop(a,drag);
 for(const f of fossils){
  if(buried(f))drawBuried(ctx,f);
  else pieceDraw(ctx,f,{selected:f.id===selected,alpha:preview&&(f.id===a?.id||(preview.valid&&preview.target?.id===f.id)) ? .42 : 1});
 }
 if(preview&&preview.kind!=='exit'){
  const p=preview.piece||preview.target;
  if(p){
   if(preview.valid){if(preview.kind==='merge'&&!collection.has(speciesOf(p).id))silhouetteDraw(ctx,p);else pieceDraw(ctx,p,{alpha:.88,selected:true});}
   for(const [x,y] of cells(p)){
    if(x<0||x>=W||y<0||y>=H)continue;
    rounded(ctx,x*S+5,y*S+5,90,90,12);ctx.fillStyle=preview.valid?'#d9eea930':'#db77535a';ctx.fill();
    ctx.strokeStyle=preview.valid?'#d7ef9d':'#ffa58d';ctx.lineWidth=4;ctx.setLineDash(preview.valid?[8,5]:[]);ctx.stroke();ctx.setLineDash([]);
   }
  }
 }
 if(deliveryEffect){
  const pose=deliveryPose(deliveryEffect,performance.now());
  pieceDraw(ctx,pose,{alpha:pose.alpha,selected:true,mini:true});
  if(animate&&!framePending&&!deliveryEffect.reduced){framePending=true;requestAnimationFrame(()=>{framePending=false;drawBoard();});}
 }
 if(flash&&flash.until>performance.now()){const f=fossils.find(p=>p.id===flash.id);const area=[...(flash.rock&&rocks.has(flash.rock)?[flash.rock.split(',').map(Number)]:f?exposedCells(f):[]),...(flash.extra||[])];if(area.length){ctx.globalAlpha=(flash.until-performance.now())/650;for(const [x,y] of area){rounded(ctx,x*S+7,y*S+7,86,86,13);ctx.fillStyle='#fff5ba';ctx.fill();}ctx.globalAlpha=1;}if(animate&&!framePending){framePending=true;requestAnimationFrame(()=>{framePending=false;drawBoard();});}}
}
function buildResultCanvas(){
 const canvas=document.createElement('canvas');canvas.width=720;canvas.height=1150;
 const c=canvas.getContext('2d');
 c.fillStyle='#222820';c.fillRect(0,0,720,1150);
 c.fillStyle='#f2ead4';c.textBaseline='middle';c.textAlign='left';c.font='900 34px "Noto Sans CJK JP", "Noto Sans JP", "Hiragino Sans", "Yu Gothic", Meiryo, sans-serif';c.fillText('ほりだせ！化石',30,40);
 const stats=[['スコア',score],['ハイスコア',best],['搬出数',exported]];
 for(let i=0;i<stats.length;i++){
  const x=30+i*222;rounded(c,x,73,216,77,11);c.fillStyle='#30382c';c.fill();c.strokeStyle='#535b43';c.lineWidth=1.5;c.stroke();
  c.font='bold 15px "Noto Sans CJK JP", "Noto Sans JP", "Hiragino Sans", "Yu Gothic", Meiryo, sans-serif';c.fillStyle='#b9baa5';c.fillText(stats[i][0],x+13,92);
  c.font='bold 27px "Noto Sans CJK JP", "Noto Sans JP", "Hiragino Sans", "Yu Gothic", Meiryo, sans-serif';c.fillStyle=i===0?'#ffd58e':'#f2ead4';c.fillText(stats[i][1].toLocaleString('ja-JP'),x+13,124,190);
 }
 rounded(c,30,161,660,31,8);c.fillStyle='#684239';c.fill();c.fillStyle='#ffe0bd';c.font='bold 19px "Noto Sans CJK JP", "Noto Sans JP", "Hiragino Sans", "Yu Gothic", Meiryo, sans-serif';c.textAlign='center';c.fillText('ゲームオーバー',360,177);
 c.save();rounded(c,30,198,660,924,8);c.clip();c.translate(30,198);c.scale(660/(W*S),924/(H*S));paintBoard(c,false);c.restore();
 c.textAlign='center';c.fillStyle='#b9baa5';c.font='bold 12px "Noto Sans CJK JP", "Noto Sans JP", "Hiragino Sans", "Yu Gothic", Meiryo, sans-serif';c.fillText(PUBLIC_SITE_URL,360,1137);
 return canvas;
}
function prepareResultShare(){
 if(!ended)return;
 resultImage=null;resultFile=null;
 try{
  resultImage=buildResultCanvas().toDataURL('image/png');
  if(typeof File==='function'){
   const bytes=Uint8Array.from(atob(resultImage.split(',')[1]),s=>s.charCodeAt(0));
   resultFile=new File([bytes],'fossil-dig-result.png',{type:'image/png'});
  }
 }catch{}
 const native=canShareResultImage();
 $('shareResult').textContent=native?'SNSで共有':'Xで共有';
 $('shareStatus').textContent=native?'':'Xに画像を添付する場合は、画像保存から保存してください。';
 $('saveResult').disabled=!resultImage;
}
function canShareResultImage(){
 try{return !!resultFile&&typeof navigator.share==='function'&&typeof navigator.canShare==='function'&&navigator.canShare({files:[resultFile]});}catch{return false;}
}
function resultShareText(){return 'ほりだせ！化石で '+score.toLocaleString('ja-JP')+' 点！ 大型化石を '+exported+' 体搬出！\n'+PUBLIC_SITE_URL;}
function saveResultImage(){
 if(!ended||!resultImage)return;
 const a=document.createElement('a');a.href=resultImage;a.download='fossil-dig-result.png';a.click();
}
async function shareResult(){
 if(!ended)return;
 if(canShareResultImage()){
  try{await navigator.share({files:[resultFile],title:'ほりだせ！化石',text:resultShareText()});}
  catch(error){if(error.name!=='AbortError')$('shareStatus').textContent='画像を共有できませんでした。画像保存から保存してください。';}
  return;
 }
 window.open('https://twitter.com/intent/tweet?text='+encodeURIComponent(resultShareText()),'_blank','noopener,noreferrer');
}
function silhouetteDraw(c,p){
 c.save();c.translate(p.x*S,p.y*S);const base=shape(p.l,p.r,p.v??0);
 stonePath(c,base);c.fillStyle='#59634f';c.fill();c.strokeStyle='#89917a';c.lineWidth=2;c.stroke();
 c.save();c.clip();c.strokeStyle='#89917a55';c.lineWidth=1.4;
 for(const [x,y] of base){c.strokeRect(x*S,y*S,S,S);}
 c.restore();c.restore();
}
function updateCatalog(){
 const count=collection.size,total=allSpecies.length,signature=[...collection].sort().join(',');
 for(const [host,progress] of [[$('catalog'),$('catalogProgress')],[$('catalogMobile'),$('catalogMobileProgress')]]){
  progress.textContent=count+' / '+total+' 種発見';
  if(host.dataset.collection===signature)continue;
  host.dataset.collection=signature;host.innerHTML='';
  for(const group of species){
   const level=document.createElement('div');level.className='catalog-level';const caption=document.createElement('div');caption.className='catalog-level-heading';caption.textContent='Lv.'+(group[0].l+1)+' · '+group[0].cells.length+'マス';level.append(caption);
   const grid=document.createElement('div');grid.className='catalog-level-grid';
   for(const t of group){
    const found=collection.has(t.id),row=document.createElement('div');row.className='species-card'+(found?' found':' locked');
    const cv=document.createElement('canvas');cv.width=180;cv.height=112;
    const c=cv.getContext('2d'),[w,h]=dims(t.cells),scale=Math.min(162/(w*S),100/(h*S));
    c.translate((180-w*S*scale)/2,(112-h*S*scale)/2);c.scale(scale,scale);
    const p={x:0,y:0,l:t.l,v:t.v,r:0};
    if(found)pieceDraw(c,p,{mini:true});else silhouetteDraw(c,p);
    row.append(cv);const name=document.createElement('div');name.className='species-name';name.textContent=found?t.name:'？？？';row.append(name);
    const label=document.createElement('span');label.className='species-status';label.textContent=found?'発見済み':'未発見';row.append(label);grid.append(row);
   }
   level.append(grid);host.append(level);
  }
 }
}
function render(){
 const a=current(),plan=deliveryPlan(a),unfinished=fossils.filter(buried).length,free=empty().length;
 $('score').textContent=score.toLocaleString();$('best').textContent=best.toLocaleString();$('exported').textContent=exported;
 $('timer').textContent=ended?'発掘終了':digPending==='delivery'?'大型化石を搬出中…':digPending==='merge'?'合体発掘中…':digPending?'発掘中…':'空き '+free+'/'+(W*H)+(unfinished?' ・ 発掘中 '+unfinished+'件':'');
 $('timer').classList.toggle('pressure',free<=3);
 $('timer').classList.toggle('full',free===0);
 $('selection').innerHTML=ended?'':currentRock()?'<strong>岩</strong><span>'+(removalCharges>=ROCK_REMOVAL_COST?'撤去：2回分':'撤去権が不足（必要：2回分）')+'</span>':a?'<strong>Lv.'+(a.l+1)+' '+speciesOf(a).name+'</strong><span>'+speciesOf(a).cells.length+'マス'+(plan?' ・ 搬出可能':a.l>=MIN_EXPORT_LEVEL?' ・ 経路なし':'')+'</span>':free===0?'<span>空き地なし</span>':'';
 rotationControl(a,-1,'rotateLeft','rotateLeftPreview');rotationControl(a,1,'rotateRight','rotateRightPreview');
 updateDragHint(null);
 $('removeCount').textContent='撤去 '+removalCharges+'回';
 $('rockProgress').textContent='岩 '+rockCredit+'/'+ROCKS_PER_REMOVAL;
 $('removeButton').disabled=ended||!!digPending||removalCharges===0;
 $('removeButton').classList.toggle('charged',removalCharges>0&&!ended);
 $('removeButton').setAttribute('aria-label','撤去可能 '+removalCharges+'回、岩の破壊 '+rockCredit+'/'+ROCKS_PER_REMOVAL);
 $('selection').hidden=ended;$('showResult').hidden=!ended;
 $('exit').disabled=ended||digPending==='delivery';
 $('exit').classList.toggle('ready',!!plan&&!ended);
 $('exit').classList.toggle('game-over',ended);
 $('exit').setAttribute('aria-label',ended?'ゲームオーバー':'地上への搬出口');
 $('exit').textContent=ended?'ゲームオーバー':digPending==='delivery'?'地上へ搬出中…':plan?'搬出可能！ タップまたはドラッグ':a?.l>=MIN_EXPORT_LEVEL?'搬出口までの道を空けよう':'地上への搬出口（Lv.7〜）';
 updateCatalog();drawBoard();
}
new ResizeObserver(drawBoard).observe(board);reset();
