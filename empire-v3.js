(()=>{
if(typeof profile==="undefined")return;
if(!profile.avatar) profile.avatar={face:"🧑‍🦱",crown:true,title:"THE KING"};
const R=()=>document.getElementById("app");
function myavg(p){ return p.darts?(p.points*3/p.darts).toFixed(2):"0.00"; }
function f9(p){ return p.first9darts?(p.first9points*3/p.first9darts).toFixed(2):"0.00"; }
function checkoutV3(score,left,outMode){
  outMode=outMode||"double";
  if(score<2||score>170||left<1) return null;
  function ok(h){
    if(outMode==="single") return true;
    if(outMode==="double") return h.m===2;
    if(outMode==="master") return h.m>=2;
    return h.m===2;
  }
  let opts=hits.filter(h=>h.v===score&&ok(h));
  if(opts.length) return [opts.find(h=>h.m===2)||opts[0]];
  if(left===1) return null;
  for(let h of hits){
    if(h.v>=score) continue;
    let e=hits.find(q=>ok(q)&&q.v===score-h.v);
    if(e) return [h,e];
  }
  if(left>=3){
    for(let h of hits){
      if(h.v>=score) continue;
      let r=checkoutV3(score-h.v,2,outMode);
      if(r) return [h,...r];
    }
  }
  return null;
}
window.checkoutV3=checkoutV3;
function avatarHTML(name,big){
  const a=profile.avatar||{face:"🧑‍🦱",crown:true,title:""};
  const isMe=name===profile.name;
  let face=isMe?a.face:(name==="DartBot"||name==="Mirror AI"?"🤖":"🧑");
  let crown=isMe&&a.crown?"<div style='font-size:24px'>♛</div>":"";
  return `<div class="v3-avatar"><div class="v3-face" style="font-size:${big?76:52}px">${crown}${face}</div><div class="v3-title">${esc(name)}${isMe&&a.title?" • "+esc(a.title):""}</div></div>`;
}
function setupV3(mode){
  currentPage="setup";
  const names={party:"Party 2-4 Spieler",bot:"VS DartBot",mirror:"Mirror AI",ranked:"Liga",training:"Training"};
  let h=profile.history.slice(0,10);
  let d=h.reduce((a,b)=>a+b.darts,0);
  let pp=h.reduce((a,b)=>a+b.points,0);
  let base=d?(pp*3/d):45;
  R().innerHTML=`<div class="page"><div class="label">Match Setup V3</div><h1>${names[mode]||mode}</h1>
  <div class="card v3-settings">
  ${mode==="ranked"?`<p>♛ Ranked: 501 Double Out • Best of 5</p><p class="muted">Checkpoints 0/3/6. Verlassen = Niederlage -50 EC + 5 Min Sperre.</p>`:`
  <label>Start Score</label><select id="v3start"><option>101</option><option>301</option><option selected>501</option><option>701</option></select>
  <div class="row"><div><label>In</label><select id="v3in"><option value="straight">Straight In</option><option value="double">Double In</option><option value="master">Master In</option></select></div>
  <div><label>Out</label><select id="v3out"><option value="single">Single Out</option><option value="double" selected>Double Out</option><option value="master">Master Out</option></select></div></div>
  <div class="row"><div><label>Legs</label><select id="v3legs"><option value="1">Best of 1</option><option value="3" selected>Best of 3</option><option value="5">Best of 5</option><option value="7">Best of 7</option></select></div>
  <div><label>Sets</label><select id="v3sets"><option value="1" selected>Best of 1 (nur Legs)</option><option value="3">Best of 3 Sets</option><option value="5">Best of 5 Sets</option></select></div></div>`}
  ${mode==="party"?`<label>Spieleranzahl</label><select id="v3count" onchange="v3party()"><option value="2">2 Spieler</option><option value="3">3 Spieler</option><option value="4">4 Spieler</option></select><div id="v3names"><label>Spieler 1 (Du)</label><input id="v3p0" value="${esc(profile.name)}"><label>Spieler 2</label><input id="v3p1" value="Gast"></div>`:``}
  ${mode==="bot"?`<label>Bot Average: <b id="v3bT">50</b></label><input type="range" min="15" max="110" value="50" id="v3bot" oninput="document.getElementById('v3bT').textContent=this.value">`:``}
  ${mode==="mirror"?`<h2 style="color:var(--gold)">${base.toFixed(2)} AVG Basis</h2><label>Stärker/Schwächer: <b id="v3mT">+0</b></label><input type="range" min="-20" max="20" value="0" id="v3off" oninput="document.getElementById('v3mT').textContent=(this.value>0?'+':'')+this.value">`:``}
  ${mode==="training"?`<div class="v3-train">
    <button class="mode" onclick="startSpecificTraining('clock')"><span class="icon">⦿</span><strong>Around Clock</strong><small>1-20 + Bull</small></button>
    <button class="mode" onclick="startSpecificTraining('bobs27')"><span class="icon">🎯</span><strong>Bob's 27</strong><small>Doppel</small></button>
    <button class="mode" onclick="startSpecificTraining('checkout')"><span class="icon">🏁</span><strong>Checkout</strong><small>10 Finishes</small></button>
    <button class="mode" onclick="startSpecificTraining('double')"><span class="icon">⭕</span><strong>Double Hunter</strong><small>30 Darts</small></button>
    <button class="mode" onclick="startSpecificTraining('triple')"><span class="icon">🔥</span><strong>Triple Hunter</strong><small>30 Darts</small></button>
    <button class="mode" onclick="startSpecificTraining('high')"><span class="icon">💯</span><strong>Highscore</strong><small>30 Darts</small></button></div>`:``}
  ${mode!=="training"?`<button class="gold full" onclick="startV3('${mode}')">MATCH STARTEN</button>`:``}
  <button class="full" onclick="go('home')">Zurück</button></div></div>`;
  window.scrollTo(0,0);
}
window.setup=setupV3;
window.v3party=()=>{
  const c=+document.getElementById("v3count").value;
  let hh=`<label>Spieler 1 (Du)</label><input id="v3p0" value="${esc(profile.name)}">`;
  for(let i=1;i<c;i++) hh+=`<label>Spieler ${i+1}</label><input id="v3p${i}" value="Gast ${i}">`;
  document.getElementById("v3names").innerHTML=hh;
};
function mkP(name,score,inMode){
  return {name:name,score:score,points:0,darts:0,visits:[],legs:0,sets:0,maximum:0,high:0,first9points:0,first9darts:0,legDarts:0,inActive:(inMode==="straight"),inMode:inMode};
}
window.startV3=(mode)=>{
  let start=501,inM="straight",outM="double",bestLegs=3,bestSets=1;
  if(mode!=="ranked"){
    start=+document.getElementById("v3start").value;
    inM=document.getElementById("v3in").value;
    outM=document.getElementById("v3out").value;
    bestLegs=+document.getElementById("v3legs").value;
    bestSets=+document.getElementById("v3sets").value;
  } else { start=501; inM="straight"; outM="double"; bestLegs=5; bestSets=1; }
  const reqL=Math.ceil(bestLegs/2), reqS=Math.ceil(bestSets/2);
  let players=[],target=50;
  if(mode==="party"){
    const c=+document.getElementById("v3count").value;
    for(let i=0;i<c;i++){
      const nm=((document.getElementById("v3p"+i)||{}).value||"Spieler "+(i+1)).slice(0,22);
      players.push(mkP(i===0?profile.name:nm,start,inM));
    }
  } else if(mode==="bot"){
    target=+document.getElementById("v3bot").value;
    players=[mkP(profile.name,start,inM),mkP("DartBot",start,"straight")];
  } else if(mode==="mirror"){
    let hh=profile.history.slice(0,10);
    let dd=hh.reduce((a,b)=>a+b.darts,0);
    let ppp=hh.reduce((a,b)=>a+b.points,0);
    let bse=dd?(ppp*3/dd):45;
    let off=+document.getElementById("v3off").value;
    target=Math.max(10,Math.min(120,bse+off));
    players=[mkP(profile.name,start,inM),mkP("Mirror AI",start,"straight")];
  } else if(mode==="ranked"){
    target=30+(10-profile.division)*7;
    players=[mkP(profile.name,501,"straight"),mkP("DartBot",501,"straight")];
  }
  game={players:players,mode:mode,target:target,initial:start,inMode:inM,outMode:outM,requiredLegs:reqL,requiredSets:reqS,turn:0,legStarter:0,setNum:1,legNum:1,mult:1,visit:[],visitStart:start,training:false};
  undoStack=[]; currentPage="match"; renderMatchV3(); window.scrollTo(0,0);
};
window.start=window.startV3;
window.startTraining=()=>setupV3("training");
function randomCheckout(){
  const c=[16,20,32,36,40,50,60,61,64,68,72,76,80,81,85,90,100,101,110,121,130,140,161,170];
  return c[Math.floor(Math.random()*c.length)];
}
window.startSpecificTraining=(type)=>{
  const p=mkP(profile.name,0,"straight");
  game={players:[p],mode:"training",training:{type:type,score:type==="bobs27"?27:0,round:0,success:0,target:type==="checkout"?randomCheckout():(type==="clock"?1:0),curDouble:1,dartsThisDouble:0},turn:0,mult:1,visit:[],visitStart:0,initial:0,inMode:"straight",outMode:"double",requiredLegs:1,requiredSets:1};
  undoStack=[]; currentPage="match"; renderMatchV3();
};
function renderMatchV3(){
  if(!game) return;
  const g=game;
  if(g.training) return renderTrainingV3();
  const active=g.players[g.turn];
  const isBot=g.turn===1&&g.mode!=="party";
  let needMode=(g.mode==="party")?g.outMode:(g.turn===0?g.outMode:"double");
  const route=checkoutV3(active.score,3-g.visit.length,needMode);
  const total=g.visit.reduce((a,b)=>a+b.v,0);
  R().innerHTML=`<div><div class="row"><span class="live">● LIVE ${g.mode.toUpperCase()}</span><small style="text-align:right">${g.initial} • ${g.inMode} IN • ${g.outMode} OUT • Leg ${g.legNum} • Set ${g.setNum}</small></div>
  <div class="v3-grid2" style="margin-top:12px">${g.players.map((p,i)=>`
    <div class="card player ${i===g.turn?"turn":""}">${avatarHTML(p.name)}
    <div class="score">${p.score}</div>
    <div class="v3-badges"><span class="v3-badge">Legs ${p.legs}/${g.requiredLegs}</span><span class="v3-badge">Sets ${p.sets}/${g.requiredSets}</span></div>
    <div class="v3-badges"><span class="v3-badge">AVG ${myavg(p)}</span><span class="v3-badge">First9 ${f9(p)}</span></div>
    <small>${p.darts} Darts • ${p.maximum}x180 • High ${p.high}</small>
    ${!p.inActive?`<div class="v3-penalty">Braucht ${p.inMode} zum Starten!</div>`:""}
    </div>`).join("")}</div>
  <div class="card center"><div class="label">${isBot?"Bot wirft...":route?"Checkout: "+route.map(x=>x.text).join(" → "):"Am Wurf: "+esc(active.name)}</div>
  <div class="darts">${[0,1,2].map(i=>`<div class="dart">${g.visit[i]?g.visit[i].text:"—"}</div>`).join("")}</div><strong>Aufnahme: ${total}</strong>
  ${isBot?`<p class="muted">Ziel ${g.target} AVG</p>`:`
  <div class="row" style="margin-top:14px">${[1,2,3].map(m=>`<button class="${g.mult===m?"gold":""}" onclick="game.mult=${m};renderMatchV3()">${["Single","Double","Triple"][m-1]}</button>`).join("")}</div>
  <div class="keys">${Array.from({length:20},(_,i)=>20-i).map(n=>`<button onclick="humanThrowV3(${n},game.mult)">${n}</button>`).join("")}</div>
  <div class="row" style="margin-top:10px"><button onclick="humanThrowV3(0,1)">MISS</button><button onclick="humanThrowV3(25,1)">25</button><button class="gold" onclick="humanThrowV3(25,2)">BULL</button></div>`}</div>
  <div class="row" style="margin-top:12px"><button onclick="undoV3()">↶ Rückgängig</button><button onclick="if(confirm('Match beenden?'))go('home')">Beenden</button></div>
  <div class="card" style="margin-top:12px"><div class="label">Letzte Aufnahmen</div>${g.players.map(p=>`<div class="history"><b>${esc(p.name)}</b><span>${p.visits.slice(-5).join(" · ")||"—"}</span></div>`).join("")}</div></div>`;
}
window.renderMatch=renderMatchV3;
function renderTrainingV3(){
  const g=game,t=g.training,p=g.players[0];
  let info="",prog=0,big=t.type;
  if(t.type==="clock"){ info=`Ziel: <b>${t.target===25?"BULL":t.target}</b> • ${p.darts} Darts`; prog=(t.target-1)/25*100; big=(t.target===25?"BULL":t.target); }
  if(t.type==="bobs27"){ info=`Doppel <b>${t.curDouble===25?"BULL":"D"+t.curDouble}</b> • Score <b>${t.score}</b>`; prog=(t.curDouble-1)/21*100; big=t.score; }
  if(t.type==="checkout"){ info=`Checkout <b>${t.target}</b> • Runde ${t.round+1}/10 • Erfolge ${t.success}`; prog=t.round/10*100; big=t.target; }
  if(t.type==="double"){ info=`Doppel: <b>${t.success}</b> / ${p.darts} Darts`; prog=p.darts/30*100; big=t.success; }
  if(t.type==="triple"){ info=`Triple: <b>${t.success}</b> / ${p.darts} Darts`; prog=p.darts/30*100; big=t.success; }
  if(t.type==="high"){ info=`Score <b>${p.score}</b> • ${p.darts}/30`; prog=p.darts/30*100; big=p.score; }
  R().innerHTML=`<div><div class="row"><span class="live">● TRAINING ${t.type}</span><small>${p.darts} Darts</small></div>
  <div class="card center"><div class="v3-clock">${big}</div><div>${info}</div><div class="v3-progress"><div style="width:${Math.min(100,prog)}%"></div></div>
  <div class="darts">${[0,1,2].map(i=>`<div class="dart">${g.visit[i]?g.visit[i].text:"—"}</div>`).join("")}</div>
  <div class="row" style="margin-top:12px">${[1,2,3].map(m=>`<button class="${g.mult===m?"gold":""}" onclick="game.mult=${m};renderMatchV3()">${["S","D","T"][m-1]}</button>`).join("")}</div>
  <div class="keys">${Array.from({length:20},(_,i)=>20-i).map(n=>`<button onclick="humanThrowV3(${n},game.mult)">${n}</button>`).join("")}</div>
  <div class="row" style="margin-top:10px"><button onclick="humanThrowV3(0,1)">MISS</button><button onclick="humanThrowV3(25,1)">25</button><button class="gold" onclick="humanThrowV3(25,2)">BULL</button></div></div>
  <div class="row" style="margin-top:12px"><button onclick="undoV3()">↶ Undo</button><button onclick="go('home')">Beenden</button></div></div>`;
}
window.humanThrowV3=(n,m)=>{
  if(!game) return;
  if(game.training){ undoStack.push(JSON.stringify(game)); trainingThrow(n,m); return; }
  if(game.turn===1&&game.mode!=="party") return;
  undoStack.push(JSON.stringify(game)); throwV3(n,m);
};
window.humanThrow=window.humanThrowV3;
window.undoV3=()=>{ if(!undoStack.length){ notify("Keine Eingabe"); return; } clearTimeout(timer); game=JSON.parse(undoStack.pop()); renderMatchV3(); };
window.undo=window.undoV3;
function throwV3(n,m){
  const g=game; if(!g) return;
  if(g.training) return trainingThrow(n,m);
  const p=g.players[g.turn], v=n*m;
  const text=n===0?"MISS":n===25?(m===2?"BULL":"25"):(m===3?"T":m===2?"D":"S")+n;
  p.darts++; p.legDarts++; g.mult=1;
  if(!p.inActive){
    let started=(p.inMode==="double"&&m===2&&n!==0)||(p.inMode==="master"&&m>=2&&n!==0);
    g.visit.push({v:started?v:0,text:text+(started?" ✓":"")});
    if(p.legDarts<=9){ p.first9darts++; if(started) p.first9points+=v; }
    if(started){ p.inActive=true; p.score-=v; p.points+=v; }
    if(g.visit.length===3){ p.visits.push(g.visitStart-p.score); g.turn=(g.turn+1)%g.players.length; g.visit=[]; g.visitStart=g.players[g.turn].score; }
    renderMatchV3();
    if(g.turn===1&&g.mode!=="party"){ clearTimeout(timer); timer=setTimeout(botThrowV3,800); }
    return;
  }
  const next=p.score-v;
  let needMode=(g.mode==="party")?g.outMode:(g.turn===0?g.outMode:"double");
  let okFin=needMode==="single"?true:needMode==="double"?(m===2):(m>=2);
  const bust=next<0||next===1||(next===0&&!okFin);
  g.visit.push({v:v,text:text});
  if(p.legDarts<=9){ p.first9darts++; if(!bust) p.first9points+=v; }
  if(bust){ p.points-=g.visitStart-p.score; p.score=g.visitStart; p.visits.push(0); notify("BUST"); }
  else{ p.score=next; p.points+=v; }
  if(!bust&&p.score===0){
    const val=g.visitStart; p.high=Math.max(p.high,val); p.visits.push(val);
    if(val===180){ p.maximum++; notify("♛ 180!"); }
    p.legs++;
    if(p.legs>=g.requiredLegs){
      p.sets++;
      if(p.sets>=g.requiredSets){ finishV3(g.turn); return; }
      notify(p.name+" gewinnt SET "+g.setNum);
      g.players.forEach(q=>{ q.legs=0; q.score=g.initial; q.legDarts=0; q.inActive=(g.inMode==="straight"); });
      g.setNum++; g.legNum=1; g.legStarter=(g.legStarter+1)%g.players.length; g.turn=g.legStarter; g.visit=[]; g.visitStart=g.initial;
      renderMatchV3(); return;
    } else {
      notify(p.name+" gewinnt LEG");
      g.legNum++;
      g.players.forEach(q=>{ q.score=g.initial; q.legDarts=0; q.inActive=(g.inMode==="straight"); });
      if(g.mode!=="party"){ g.players[1].inActive=true; }
      g.legStarter=(g.legStarter+1)%g.players.length; g.turn=g.legStarter; g.visit=[]; g.visitStart=g.initial;
      renderMatchV3();
      if(g.turn===1&&g.mode!=="party"){ clearTimeout(timer); timer=setTimeout(botThrowV3,900); }
      return;
    }
  }
  if(bust||g.visit.length===3){
    if(!bust&&p.score!==0){
      const value=g.visitStart-p.score;
      p.visits.push(value); p.high=Math.max(p.high,value);
      if(value===180){ p.maximum++; notify("♛ 180!"); }
    }
    g.turn=(g.turn+1)%g.players.length; g.visit=[]; g.visitStart=g.players[g.turn].score;
  }
  renderMatchV3();
  if(g.turn===1&&g.mode!=="party"){ clearTimeout(timer); timer=setTimeout(botThrowV3,850); }
}
window.throwDart=throwV3;
function trainingThrow(n,m){
  const g=game,t=g.training,p=g.players[0],v=n*m;
  const text=n===0?"MISS":n===25?(m===2?"BULL":"25"):(m===3?"T":m===2?"D":"S")+n;
  p.darts++; g.mult=1;
  g.visit.push({v:v,text:text});
  if(t.type==="clock"){
    if(n===t.target||(t.target===25&&n===25)){
      if(t.target===20){ t.target=25; } else if(t.target===25){ endTraining(`Around the Clock geschafft in ${p.darts} Darts!`); return; } else { t.target++; }
      g.visit=[];
    } else if(g.visit.length===3) g.visit=[];
    renderMatchV3(); return;
  }
  if(t.type==="double"||t.type==="triple"||t.type==="high"){
    if(t.type==="double"&&m===2&&n!==0) t.success++;
    if(t.type==="triple"&&m===3) t.success++;
    if(t.type==="high") p.score+=v;
    if(v===180) p.maximum++;
    p.points+=v;
    if(g.visit.length===3){ p.visits.push(g.visit.reduce((a,b)=>a+b.v,0)); g.visit=[]; }
    if(p.darts>=30){
      let msg=t.type==="double"?`${t.success} Doppel in 30 Darts`:t.type==="triple"?`${t.success} Triple in 30 Darts`:`${p.score} Punkte (AVG ${(p.score/10).toFixed(2)})`;
      endTraining(msg); return;
    }
    renderMatchV3(); return;
  }
  if(t.type==="bobs27"){
    const target=t.curDouble, val=target===25?50:target*2;
    const hit=(target===25&&n===25&&m===2)||(n===target&&m===2);
    if(hit){ t.score+=val; t.success++; } else { t.score-=val; }
    t.dartsThisDouble++;
    if(t.dartsThisDouble>=3){
      t.dartsThisDouble=0; g.visit=[];
      if(t.score<=0){ endTraining(`Bob's 27 verloren bei D${target}.`); return; }
      if(target===20){ t.curDouble=25; } else if(target===25){ endTraining(`Bob's 27 fertig! Score ${t.score}`); return; } else { t.curDouble++; }
    }
    if(g.visit.length===3&&t.dartsThisDouble!==0) g.visit=[];
    // safety clear to avoid overflow display
    if(g.visit.length>3) g.visit=[];
    renderMatchV3(); return;
  }
  if(t.type==="checkout"){
    if(g.visit.length===3){
      let s=t.target,bust=false,done=false;
      for(let k=0;k<g.visit.length;k++){
        let dd=g.visit[k];
        let isLast=(k===g.visit.length-1);
        let needOk=!isLast?true:(dd.text.indexOf("D")===0||dd.text==="BULL");
        let nx=s-dd.v;
        if(nx<0||nx===1||(nx===0&&!needOk)){ bust=true; break; }
        s=nx; if(s===0){ done=true; break; }
      }
      // allow early finish in 1-2 darts if remaining visits are empty? we only check after 3, but also check if s==0
      if(done&&!bust){ t.success++; notify("Checkout "+t.target+" ✔"); } else { notify("Verpasst ("+t.target+")"); }
      t.round++; g.visit=[];
      if(t.round>=10){ endTraining(`Checkout Challenge: ${t.success}/10`); return; }
      t.target=randomCheckout();
    }
    renderMatchV3(); return;
  }
}
function endTraining(msg){
  const p=game.players[0];
  const ttype=game.training.type;
  profile.coins+=20; profile.xp+=30;
  profile.history.unshift({date:new Date().toLocaleDateString("de-DE"),win:true,opponent:"Training "+ttype,points:p.points||p.score,darts:p.darts||1,avg:myavg(p),maximum:p.maximum});
  save(); game=null; currentPage="result";
  R().innerHTML=`<div class="page card center"><div class="crown">♛</div><h1>Training fertig</h1><p>${msg}</p><p class="label">+20 EC • +30 XP</p><button class="gold full" onclick="setup('training')">WEITER TRAINIEREN</button><button class="full" onclick="go('home')">Dashboard</button></div>`;
}
function botThrowV3(){
  if(!game||game.turn!==1) return;
  const g=game,p=g.players[1],target=Math.max(10,Math.min(115,g.target));
  const route=checkout(p.score,3-g.visit.length);
  if(route){
    const aim=route[0];
    const prob=aim.m===2?Math.min(.72,.08+target*.004):aim.m===3?Math.min(.7,target/200):Math.min(.95,.45+target/220);
    if(Math.random()<prob){ throwV3(aim.n,aim.m); return; }
    if(aim.m===2){ throwV3(Math.random()<.5?0:aim.n,1); return; }
    throwV3(aim.n,1); return;
  }
  if(p.score<=60&&p.score>1){ let nn=Math.max(1,Math.min(20,p.score-32)); throwV3(nn,1); return; }
  const tc=Math.max(0,(target/3-14)/42);
  if(Math.random()<tc) throwV3(20,3);
  else if(Math.random()<Math.min(.94,target/100)) throwV3(20,1);
  else { let ms=[1,5,12,18,0]; throwV3(ms[Math.floor(Math.random()*ms.length)],1); }
}
window.botThrow=botThrowV3;
function finishV3(wIdx){
  clearTimeout(timer);
  const g=game;
  if(typeof wIdx!=="number"){
    let best=-1; wIdx=0;
    g.players.forEach((p,i)=>{ let s=p.sets*100+p.legs; if(s>best){best=s;wIdx=i;} });
  }
  const won=wIdx===0;
  const p=g.players[0];
  let reward=won?50:15,xp=won?100:30;
  profile.coins+=reward; profile.xp+=xp;
  profile.history.unshift({date:new Date().toLocaleDateString("de-DE"),win:won,opponent:g.players[1]?g.players[1].name:"Training",points:p.points,darts:p.darts,avg:myavg(p),maximum:p.maximum});
  let msg="";
  if(g.mode==="ranked"){
    if(profile.division===1){ profile.rating=Math.max(0,profile.rating+(won?20:-15)); msg="Elite Rating: "+profile.rating; }
    else if(won){ profile.progress++; msg="+1 Liga"; if(profile.progress>=10){profile.progress=0;profile.division--;msg="AUFSTIEG Division "+profile.division;} }
    else{ let cp=profile.progress>=6?6:profile.progress>=3?3:0; if(profile.progress>cp){profile.progress--;msg="−1 Liga";} else msg="Checkpoint schützt dich"; }
  }
  save(); const mode=g.mode; game=null; currentPage="result";
  R().innerHTML=`<div class="page card center"><div class="crown">♛</div><div class="finish">${won?"SIEG":"NIEDERLAGE"}</div><h2>${esc(g.players[wIdx].name)} gewinnt • ${g.players.map(q=>q.sets).join(":")} Sets • ${g.players.map(q=>q.legs).join(":")} Legs</h2>
  <p class="label">+${reward} EC • +${xp} XP</p><p>${msg}</p>
  <div class="v3-grid2">${g.players.map(q=>`<div class="card">${avatarHTML(q.name)}<div class="value">${myavg(q)}</div><small>AVG • First9 ${f9(q)}</small><p>${q.legs} Legs • ${q.sets} Sets • ${q.maximum}x180</p></div>`).join("")}</div>
  <div class="v3-penalty">Online verlassen = <b>-50 EC + 2-5 Min Sperre</b>.</div>
  <button class="gold full" onclick="setup('${mode}')">REVANCHE</button><button class="full" onclick="go('home')">Dashboard</button></div>`;
  window.scrollTo(0,0);
}
window.finishMatch=finishV3;
function showProfileV3(){
  let hh=profile.history;
  let dd=hh.reduce((a,b)=>a+b.darts,0);
  let ppp=hh.reduce((a,b)=>a+b.points,0);
  let av=dd?(ppp*3/dd).toFixed(2):"0.00";
  const a=profile.avatar;
  R().innerHTML=`<div class="page"><h1>Mein Empire</h1><div class="card hero center">${avatarHTML(profile.name,true)}<h2>${esc(profile.name)} ${a.crown?"♛":""}</h2><div class="label">${esc(a.title||"")}</div><p>Level ${1+Math.floor(profile.xp/500)} • ${av} AVG • ${hh.length} Spiele</p></div>
  <div class="card" style="margin-top:14px"><label>Spielername</label><input id="username" maxlength="22" value="${esc(profile.name)}">
  <label>Kämpfer-Titel</label><input id="v3title" maxlength="18" value="${esc(a.title||"")}">
  <label>Gesicht (3D-Avatar V3)</label><select id="v3face">${["🧑‍🦱","👨","👩","🧔","👱‍♂️","👩‍🦰","🧑‍🦰","👴","🤴","👽","🤖"].map(f=>`<option ${f===a.face?"selected":""}>${f}</option>`).join("")}</select>
  <div class="row"><button onclick="toggleCrown()">Krone ${a.crown?"an":"aus"}</button><button class="gold" onclick="saveAvatarV3()">Speichern</button></div></div>
  <div class="card" style="margin-top:12px"><div class="label">Online Fairplay</div><p class="muted">Wer online verlässt, bekommt -50 EC + Sperre. Das schützt dich vor Leavern.</p></div></div>`;
}
window.showProfile=showProfileV3;
window.toggleCrown=()=>{ profile.avatar.crown=!profile.avatar.crown; save(); showProfileV3(); };
window.saveAvatarV3=()=>{
  const n=document.getElementById("username").value.trim(); if(n) profile.name=n;
  profile.avatar.title=document.getElementById("v3title").value.slice(0,18);
  profile.avatar.face=document.getElementById("v3face").value;
  save(); showProfileV3(); notify("Empire gespeichert");
};
try{
  if(window.deLeave){
    const _o=window.deLeave;
    window.deLeave=function(){ if(!confirm("Wirklich aufgeben? ⛔ Strafe: Niederlage, -50 EC, 2-5 Min Online-Sperre!")) return; _o(); };
  }
}catch(e){}
window.renderMatchV3=renderMatchV3;
console.log("DARTEMPIRE V3 loaded");
})();
