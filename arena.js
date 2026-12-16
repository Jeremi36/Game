const crypto=require('node:crypto'),scrypt=require('node:util').promisify(crypto.scrypt)
const {create,play,tick,delta,pilot}=require('./duel')
const html=require('node:fs').readFileSync('rift.html','utf8').replace('/*cards*/',JSON.stringify(require('./cards.json')))
const token=()=>crypto.randomBytes(32).toString('hex')
const hash=async(p,s)=> (await scrypt(p,s,64,{N:32768,r:8,p:3,maxmem:67108864})).toString('hex')
module.exports=async db=>{
 if(db)await db.query('CREATE TABLE IF NOT EXISTS rift_players (id text PRIMARY KEY,name text NOT NULL,salt text NOT NULL,digest text NOT NULL,rating integer NOT NULL DEFAULT 0,deck integer[] NOT NULL DEFAULT ARRAY[0,1,2,3,4,5,6,7])')
 const users=new Map(),sessions=new Map(),queue=new Set(),matches=new Set(),limits=new Map()
 let hashing=0
 function emit(p,data){
 const r=p.stream
 if(r&&!r.destroyed&&r.writableLength<32768)r.write('data: '+JSON.stringify(data)+'\n\n')
 }
 function state(p){
 if(p.bot)return
 const m=p.match
 if(!m)return emit(p,{mode:queue.has(p)?'queue':'home',name:p.name,rating:p.rating,deck:p.deck,result:p.result})
 const i=m.players.indexOf(p),own=m.sides[i],foe=m.sides[1-i]
 emit(p,{mode:'battle',practice:!!m.players[1].bot,i,t:m.t,own,foe:{name:foe.name,rating:foe.rating,hp:foe.hp},deck:m.trainingDeck||p.deck,
 units:m.units.map(u=>[u.n,u.s,u.id,u.l,Math.round(u.x*10),u.h,u.f>m.t,u.j]),fx:m.fx})
 }
 async function finish(m,w){
 if(m.done)return
 m.done=true;matches.delete(m)
 const ps=m.players,changes=[0,0]
 if(ps[1].bot){
 const p=ps[0]
 p.match=null
 p.result='Training · '+(w===2?'Unentschieden':w===0?'Sieg':'Niederlage')+' · Pokale unverändert'
 state(p);return
 }
 if(w!==2){
 const n=delta(ps[w].rating,ps[1-w].rating)
 changes[w]=n;changes[1-w]=-Math.min(n,ps[1-w].rating)
 }
 let failed=false
 try{
 if(db)await db.query('UPDATE rift_players SET rating=rating+CASE WHEN id=$1 THEN $3::integer ELSE $4::integer END WHERE id IN ($1,$2)',[ps[0].id,ps[1].id,...changes])
 }catch{failed=true}
 ps.forEach((p,i)=>{
 if(!failed)p.rating+=changes[i]
 p.match=null
 p.result=failed?'Wertung fehlgeschlagen':w===2?'Unentschieden':(w===i?'Sieg · +':'Niederlage · ')+changes[i]+' Pokale'
 state(p)
 })
 }
 setInterval(()=>{
 const now=Date.now()
 for(const p of queue){
 if(!queue.has(p))continue
 if(!p.stream){queue.delete(p);continue}
 const q=[...queue].filter(a=>a!==p&&a.stream).sort((a,b)=>Math.abs(a.rating-p.rating)-Math.abs(b.rating-p.rating))[0]
 if(!q||Math.abs(q.rating-p.rating)>150+Math.floor((now-Math.min(p.since,q.since))/1000)*25&&now-Math.min(p.since,q.since)<12000)continue
 queue.delete(p);queue.delete(q)
 p.match=q.match=create([p,q]);matches.add(p.match)
 }
 for(const m of matches){
 const left=m.players.map(p=>!p.bot&&!p.stream&&now-p.off>15000)
 if(left.some(Boolean)){finish(m,left.every(Boolean)?2:left[0]?1:0);continue}
 if(m.players[1].bot)pilot(m)
 const win=tick(m)
 m.players.forEach(state);m.fx=[]
 if(win!==undefined)finish(m,win)
 }
 },100)
 setInterval(()=>{
 const now=Date.now()
 for(const [k,v] of limits)if(now>v.until)limits.delete(k)
 for(const [k,p] of sessions){
 if(now>p.expires&&!p.match){p.stream?.end();sessions.delete(k);queue.delete(p);if(db)users.delete(p.id)}
 else if(!p.match)p.stream?.write(': ping\n\n')
 }
 },15000)
 return async(req,res,send)=>{
 const path=req.url.split('?')[0]
 if(path==='/rift'){res.setHeader('Content-Type','text/html;charset=utf-8');return res.end(html)}
 const key=req.headers.cookie?.match(/(?:^|; *)rift=([a-f0-9]{64})/)?.[1]
 const p=sessions.get(key)
 if(path==='/rift/events'&&req.method==='GET'){
 if(!p)return send({},401)
 res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store','X-Accel-Buffering':'no'})
 p.stream?.end();p.stream=res
 res.on('close',()=>{if(p.stream===res){p.stream=null;p.off=Date.now();queue.delete(p)}})
 return state(p)
 }
 if(req.method!=='POST'||req.headers['content-type']!=='application/json'||req.headers['sec-fetch-site']==='cross-site')return send({},403)
 let raw=''
 req.setEncoding('utf8')
 for await(const part of req){raw+=part;if(raw.length>1024)return send({},413)}
 const {name,password,deck,id,l,hard}=JSON.parse(raw)
 const fail=(error,status=400)=>send({error},status)
 if(path==='/rift/login'||path==='/rift/register'){
 if(typeof name!=='string'||!/^[a-zA-Z0-9_-]{3,16}$/.test(name)||typeof password!=='string'||password.length<10||password.length>128)return fail('Name 3–16 Zeichen, Passwort 10–128 Zeichen.')
 const uid=name.toLowerCase(),now=Date.now()
 const rate=limits.get(uid)||{until:now+60000,count:0}
 limits.set(uid,rate)
 if(++rate.count>10||hashing>=4)return fail('Bitte kurz warten.',429)
 hashing++
 try{
 let user=users.get(uid)
 if(!user&&db)user=(await db.query('SELECT * FROM rift_players WHERE id=$1',[uid])).rows[0]
 const salt=user?.salt||token(),digest=await hash(password,salt)
 if(path==='/rift/register'){
 if(user||users.has(uid))return fail('Name vergeben.')
 if(db){
 user=(await db.query('INSERT INTO rift_players(id,name,salt,digest) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING *',[uid,name,salt,digest])).rows[0]
 if(!user)return fail('Name vergeben.')
 }else user={id:uid,name,salt,digest,rating:0,deck:[0,1,2,3,4,5,6,7]}
 }else if(!user||!crypto.timingSafeEqual(Buffer.from(user.digest),Buffer.from(digest)))return fail('Anmeldung fehlgeschlagen.',401)
 user=users.get(uid)||user;users.set(uid,user)
 if(user.key){sessions.delete(user.key);user.stream?.end()}
 user.key=token();user.expires=Date.now()+86400000;sessions.set(user.key,user)
 res.setHeader('Set-Cookie','rift='+user.key+'; HttpOnly; SameSite=Strict; Path=/rift; Max-Age=86400'+(process.env.RENDER?'; Secure':''))
 return send({ok:true})
 }finally{hashing--}
 }
 if(!p)return fail('Bitte anmelden.',401)
 if(path==='/rift/me')return send({name:p.name})
 if(path==='/rift/play'){
 if(!p.match||!play(p.match,p.match.players.indexOf(p),id,l))return fail('Karte hier nicht verfügbar.')
 return send({ok:true})
 }
 if(path==='/rift/leave'&&p.match){await finish(p.match,1-p.match.players.indexOf(p));return send({ok:true})}
 if(p.match||p.saving)return fail('Du bist bereits im Spiel.')
 if(path==='/rift/logout'){
 queue.delete(p);sessions.delete(key);p.stream?.end();if(db)users.delete(p.id)
 res.setHeader('Set-Cookie','rift=; Path=/rift; Max-Age=0; HttpOnly; SameSite=Strict')
 return send({ok:true})
 }
 if(path==='/rift/practice'){
 if(!p.stream)return fail('Bitte erneut verbinden.')
 const waiting=queue.has(p)
 const chosen=waiting?p.deck:deck
 if(!Array.isArray(chosen)||chosen.length!==8||new Set(chosen).size!==8||chosen.some(i=>!Number.isInteger(i)||i<0||i>23))return fail('Wähle acht Karten.')
 queue.delete(p)
 const bot={bot:true,hard:hard===true,think:8,name:hard===true?'Vega':'Mira',rating:0,deck:hard===true?[0,5,6,11,15,18,22,23]:[0,1,2,3,4,8,10,19]}
 p.result=null
 p.match=create([p,bot])
 p.match.trainingDeck=chosen
 matches.add(p.match)
 }else if(path==='/rift/cancel')queue.delete(p)
 else if(path==='/rift/join'||path==='/rift/save'){
 if(queue.has(p)||!p.stream||!Array.isArray(deck)||deck.length!==8||new Set(deck).size!==8||deck.some(i=>!Number.isInteger(i)||i<0||i>23))return fail('Wähle genau acht Karten und prüfe die Verbindung.')
 p.saving=true
 try{
 if(db)await db.query('UPDATE rift_players SET deck=$1 WHERE id=$2',[deck,p.id])
 p.deck=deck;p.result=null
 if(path==='/rift/join'&&p.stream){queue.add(p);p.since=Date.now()}
 }finally{p.saving=false}
 }else return fail('Unbekannte Aktion.')
 state(p);send({ok:true})
 }
}
