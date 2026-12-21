const express = require("express");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 10000 });
const db = new DatabaseSync("dartempire.db");

db.exec(`
  CREATE TABLE IF NOT EXISTS players (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    division INTEGER DEFAULT 10,
    progress INTEGER DEFAULT 0,
    rating INTEGER DEFAULT 1000,
    coins INTEGER DEFAULT 500,
    wins INTEGER DEFAULT 0,
    losses INTEGER DEFAULT 0,
    darts INTEGER DEFAULT 0,
    points INTEGER DEFAULT 0,
    leaver_until INTEGER DEFAULT 0,
    leaves INTEGER DEFAULT 0
  )
`);
try { db.exec("ALTER TABLE players ADD COLUMN leaver_until INTEGER DEFAULT 0"); } catch {}
try { db.exec("ALTER TABLE players ADD COLUMN leaves INTEGER DEFAULT 0"); } catch {}

const rooms = new Map();
const active = new Map();
const connections = new Map();
const queues = { casual: [], ranked: [] };

function getPlayer(id) {
  return db.prepare("SELECT * FROM players WHERE id = ?").get(id);
}
function publicPlayer(id) {
  const p = getPlayer(id);
  if (!p) return null;
  return {
    name: p.name, division: p.division, progress: p.progress,
    rating: p.rating, wins: p.wins, losses: p.losses,
    coins: p.coins, leaves: p.leaves || 0,
    banUntil: p.leaver_until || 0,
    banRemaining: (p.leaver_until || 0) > Date.now() ? Math.ceil(((p.leaver_until || 0) - Date.now())/1000) : 0,
    average: p.darts ? (p.points * 3 / p.darts).toFixed(2) : "0.00"
  };
}
function cookieId(req) {
  const cookies = req.headers.cookie || "";
  const token = cookies.split(";").map(x=>x.trim()).find(x=>x.startsWith("de_guest="))?.slice(9);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  return crypto.createHash("sha256").update(token).digest("hex");
}

app.get("/", (req,res)=>{
  let id = cookieId(req);
  if (!id || !getPlayer(id)) {
    const token = crypto.randomBytes(32).toString("hex");
    id = crypto.createHash("sha256").update(token).digest("hex");
    db.prepare("INSERT INTO players (id,name) VALUES (?,?)").run(id,"Gast");
    res.cookie("de_guest", token, { httpOnly:true, sameSite:"lax", secure: process.env.NODE_ENV==="production", maxAge: 31536000000 });
  }
  const html = fs.readFileSync(path.join(__dirname,"dartempire.html"),"utf8");
  res.set("Cache-Control","no-store");
  res.send(html
    .replace("</head>",'<link rel="stylesheet" href="/premium.css"><link rel="stylesheet" href="/empire-v3.css"></head>')
    .replace("</body>",'<script src="/socket.io/socket.io.js"></script><script src="/online.js"></script><script src="/empire-v3.js"></script></body>')
  );
});
app.get("/premium.css",(req,res)=>res.sendFile(path.join(__dirname,"premium.css")));
app.get("/empire-v3.css",(req,res)=>res.sendFile(path.join(__dirname,"empire-v3.css")));
app.get("/online.js",(req,res)=>res.sendFile(path.join(__dirname,"online.js")));
app.get("/empire-v3.js",(req,res)=>res.sendFile(path.join(__dirname,"empire-v3.js")));
app.get("/health",(req,res)=>res.json({ok:true,rooms:rooms.size,online:connections.size}));

function emitTo(id,ev,v){ const s=connections.get(id); if(s) s.emit(ev,v); }
function removeFromQueues(id){ for(const t of Object.keys(queues)) queues[t]=queues[t].filter(p=>p!==id); }
function generateCode(){ let c; do{ c=crypto.randomBytes(3).toString("hex").toUpperCase(); }while(rooms.has(c)); return c; }

function newMatchPlayer(id,startScore){
  return { id, name:getPlayer(id).name, score:startScore, points:0, darts:0, last:[], legs:0, sets:0, first9points:0, first9darts:0, legDarts:0 };
}
function createRoom(id,type,settings){
  removeFromQueues(id);
  const startScore = settings && [101,301,501,701].includes(settings.startScore) ? settings.startScore : 501;
  const bestOfLegs = settings && [1,3,5,7].includes(settings.bestOfLegs) ? settings.bestOfLegs : 3;
  const requiredLegs = Math.ceil(bestOfLegs/2);
  const room = {
    code: generateCode(), type, startScore,
    players:[newMatchPlayer(id,startScore)],
    turn:0, visit:[], visitStart:startScore, status:"waiting",
    revision:0, startingPlayer:0,
    requiredLegs, requiredSets:1,
    disconnectTimers:new Map(), createdAt:Date.now()
  };
  rooms.set(room.code,room);
  active.set(id,room.code);
  return room;
}
function sendRoom(room){
  room.players.forEach((p,index)=>{
    emitTo(p.id,"matchState",{
      code:room.code, type:room.type, turn:room.turn, me:index,
      status:room.status, revision:room.revision,
      requiredLegs:room.requiredLegs, requiredSets:room.requiredSets,
      startScore:room.startScore, visit:room.visit,
      players:room.players.map(q=>({
        name:q.name, score:q.score, darts:q.darts, points:q.points,
        legs:q.legs, sets:q.sets, last:q.last, online:connections.has(q.id),
        avg: q.darts ? (q.points*3/q.darts).toFixed(2) : "0.00",
        first9: q.first9darts ? (q.first9points*3/q.first9darts).toFixed(2) : "0.00"
      }))
    });
  });
}
function joinRoom(room,id){
  if(!room || room.players.length!==1 || room.status!=="waiting" || active.has(id)) return false;
  removeFromQueues(id);
  room.players.push(newMatchPlayer(id,room.startScore));
  room.status="playing"; room.revision++;
  active.set(id,room.code);
  sendRoom(room);
  return true;
}
function updateProfile(player,won,ranked){
  const p=getPlayer(player.id);
  if(ranked){
    if(p.division===1){ p.rating=Math.max(0,p.rating+(won?20:-15)); }
    else if(won){ p.progress++; if(p.progress>=10){ p.division--; p.progress=0; } }
    else{
      const cp = p.progress>=6?6:p.progress>=3?3:0;
      p.progress=Math.max(cp,p.progress-1);
    }
  }
  db.prepare(`UPDATE players SET division=?,progress=?,rating=?,wins=wins+?,losses=losses+?,coins=coins+?,darts=darts+?,points=points+? WHERE id=?`)
    .run(p.division,p.progress,p.rating,won?1:0,won?0:1,won?50:15,player.darts,player.points,player.id);
}
function penalizeLeaver(id,ranked){
  const secs = ranked ? 5*60 : 2*60;
  const until = Date.now()+secs*1000;
  try{
    db.prepare("UPDATE players SET leaves=leaves+1, leaver_until=?, coins=CASE WHEN coins>=50 THEN coins-50 ELSE 0 END WHERE id=?").run(until,id);
  }catch(e){}
  return secs;
}
function removeRoom(room){
  for(const t of room.disconnectTimers.values()) clearTimeout(t);
  room.players.forEach(p=>active.delete(p.id));
  rooms.delete(room.code);
}
function finish(room,winner,reason="Checkout"){
  if(room.status!=="playing") return;
  room.status="finished";
  const isLeave = reason!=="Checkout";
  db.exec("BEGIN IMMEDIATE");
  try{
    room.players.forEach((p,i)=>updateProfile(p,i===winner,room.type==="ranked"));
    db.exec("COMMIT");
  }catch(e){ db.exec("ROLLBACK"); room.status="playing"; throw e; }
  if(isLeave){
    room.players.forEach((p,i)=>{
      if(i!==winner) penalizeLeaver(p.id,room.type==="ranked");
    });
  }
  room.players.forEach((p,i)=>{
    emitTo(p.id,"matchFinished",{
      won:i===winner, winner:room.players[winner].name, reason,
      legs:room.players.map(q=>q.legs), sets:room.players.map(q=>q.sets),
      leaverPenalty: isLeave && i!==winner ? (room.type==="ranked"?"-50 EC + 5 Min Ranked-Sperre":"-50 EC + 2 Min Sperre") : null,
      average:p.darts?(p.points*3/p.darts).toFixed(2):"0.00",
      profile:publicPlayer(p.id)
    });
  });
  removeRoom(room);
}
function nextLeg(room){
  room.players.forEach(p=>{ p.score=room.startScore; p.legDarts=0; });
  room.startingPlayer=1-room.startingPlayer;
  room.turn=room.startingPlayer;
  room.visitStart=room.startScore; room.visit=[]; room.revision++;
  sendRoom(room);
}
function applyThrow(room,index,n,m){
  const p=room.players[index];
  const value=n*m;
  const next=p.score-value;
  const bust = next<0 || next===1 || (next===0 && m!==2);
  p.darts++; p.legDarts++; room.revision++;
  if(p.legDarts<=9){ p.first9darts++; if(!bust) p.first9points+=value; }
  room.visit.push({ text: n===0?"MISS":n===25?(m===2?"BULL":"25"):(m===3?"T":m===2?"D":"S")+n, value });
  if(bust){ p.points-=room.visitStart-p.score; p.score=room.visitStart; }
  else{ p.score=next; p.points+=value; }
  if(!bust && next===0){
    p.legs++;
    if(p.legs>=room.requiredLegs){
      p.sets++;
      finish(room,index);
    }else{
      room.players.forEach(q=>emitTo(q.id,"announcement",p.name+" gewinnt das Leg! ("+p.legs+":"+room.players[1-index].legs+")"));
      nextLeg(room);
    }
    return;
  }
  if(bust || room.visit.length===3){
    const total=bust?0:room.visitStart-p.score;
    p.last.push(total); p.last=p.last.slice(-5);
    if(total===180||bust) room.players.forEach(q=>emitTo(q.id,"announcement",bust?"BUST":"180 — MAXIMUM!"));
    room.turn=1-room.turn; room.visit=[]; room.visitStart=room.players[room.turn].score;
  }
  sendRoom(room);
}

io.use((socket,next)=>{
  const id=cookieId(socket.request);
  if(!id||!getPlayer(id)) return next(new Error("Gastprofil fehlt"));
  socket.data.playerId=id; next();
});
io.on("connection",(socket)=>{
  const id=socket.data.playerId;
  const prev=connections.get(id);
  connections.set(id,socket);
  if(prev&&prev!==socket) prev.disconnect(true);
  const error=t=>socket.emit("onlineError",t);
  socket.emit("onlineProfile",publicPlayer(id));
  const ex=rooms.get(active.get(id));
  if(ex){ clearTimeout(ex.disconnectTimers.get(id)); ex.disconnectTimers.delete(id); sendRoom(ex); }

  socket.on("setName",(name)=>{
    if(typeof name!=="string"||active.has(id)) return;
    const s=name.trim().slice(0,22); if(!s) return;
    db.prepare("UPDATE players SET name=? WHERE id=?").run(s,id);
    socket.emit("onlineProfile",publicPlayer(id));
  });
  socket.on("createPrivate",(settings)=>{
    if(active.has(id)) return error("Du bist bereits in einer Lobby.");
    const me=getPlayer(id);
    if(me.leaver_until>Date.now()) return error("Leaver-Sperre: noch "+Math.ceil((me.leaver_until-Date.now())/1000/60)+" Min. Verlassen wird bestraft!");
    const room=createRoom(id,"private",settings||{});
    sendRoom(room);
  });
  socket.on("joinPrivate",(code)=>{
    if(typeof code!=="string") return;
    const me=getPlayer(id);
    if(me.leaver_until>Date.now()) return error("Leaver-Sperre aktiv!");
    const room=rooms.get(code.trim().toUpperCase());
    if(!room||room.type!=="private"||!joinRoom(room,id)) error("Lobby nicht gefunden oder voll.");
  });
  socket.on("findMatch",(type)=>{
    if(!["casual","ranked"].includes(type)) return;
    if(active.has(id)) return error("Du bist bereits in einem Match.");
    const me=getPlayer(id);
    if(me.leaver_until>Date.now()){
      const mins=Math.ceil((me.leaver_until-Date.now())/1000/60);
      return error("⛔ Leaver-Strafe: noch "+mins+" Min gesperrt. Nicht einfach verlassen!");
    }
    removeFromQueues(id);
    const idx=queues[type].findIndex(other=>{
      if(!connections.has(other)||active.has(other)) return false;
      if(type==="casual") return true;
      const op=getPlayer(other);
      return Math.abs(me.division-op.division)<=3;
    });
    if(idx===-1){ queues[type].push(id); socket.emit("searching",type); return; }
    const opp=queues[type].splice(idx,1)[0];
    const room=createRoom(opp,type,{});
    joinRoom(room,id);
  });
  socket.on("cancelSearch",()=>{ removeFromQueues(id); socket.emit("searchCancelled"); });
  socket.on("throwDart",(data)=>{
    const room=rooms.get(active.get(id));
    if(!room||room.status!=="playing") return;
    if(!data||typeof data!=="object") return;
    const {n,m,revision}=data;
    if(!Number.isInteger(n)||!Number.isInteger(m)||![1,2,3].includes(m)||!((n>=0&&n<=20)||n===25)||(n===25&&m===3)||(n===0&&m!==1)){ sendRoom(room); return; }
    const index=room.players.findIndex(p=>p.id===id);
    if(index!==room.turn||revision!==room.revision||room.players.some(p=>!connections.has(p.id))){ sendRoom(room); return; }
    applyThrow(room,index,n,m);
  });
  socket.on("leaveMatch",()=>{
    const room=rooms.get(active.get(id));
    if(!room) return;
    if(room.status==="waiting"){ removeRoom(room); socket.emit("searchCancelled"); return; }
    const index=room.players.findIndex(p=>p.id===id);
    finish(room,1-index,"Aufgabe ⛔ (-50 EC + Sperre)");
  });
  socket.on("disconnect",()=>{
    if(connections.get(id)!==socket) return;
    connections.delete(id); removeFromQueues(id);
    const room=rooms.get(active.get(id));
    if(!room) return;
    sendRoom(room);
    const t=setTimeout(()=>{
      if(connections.has(id)||!rooms.has(room.code)) return;
      if(room.status==="waiting"||room.players.every(p=>!connections.has(p.id))){ removeRoom(room); return; }
      const index=room.players.findIndex(p=>p.id===id);
      finish(room,1-index,"Verbindungsabbruch ⛔");
    },60000);
    room.disconnectTimers.set(id,t);
  });
});
const port=process.env.PORT||3000;
server.listen(port,"0.0.0.0",()=>console.log("DARTEMPIRE läuft auf Port "+port));
