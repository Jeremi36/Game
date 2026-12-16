const http=require('node:http'), fs=require('node:fs'), crypto=require('node:crypto')
const html=fs.readFileSync('index.html','utf8')
const round=Function(html.split('/*engine*/')[1]+';return simulate')()
const db=process.env.DATABASE_URL?new (require('pg').Pool)({connectionString:process.env.DATABASE_URL,max:5}):null
if(!db && process.env.RENDER) throw Error('DATABASE_URL fehlt')
const runs=new Map(),local=new Map()
setInterval(()=>{for(const [id,r] of runs)if(Date.now()-r.time>120000)runs.delete(id)},30000)
async function init(){
 if(db)await db.query('CREATE TABLE IF NOT EXISTS orbit_scores (nickname text PRIMARY KEY, name text NOT NULL, score integer NOT NULL)')
 http.createServer(async(req,res)=>{
 const send=(data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
 try{
 if(req.url==='/'){res.setHeader('Content-Type','text/html;charset=utf-8');return res.end(html)}
 if(req.url==='/health')return send({ok:true})
 if(req.url==='/scores')return send({live:!!db,rows:db?(await db.query('SELECT name,score FROM orbit_scores ORDER BY score DESC,nickname LIMIT 100')).rows:[...local.values()].sort((a,b)=>b.score-a.score)})
 if(req.method!=='POST'||req.headers['content-type']!=='application/json')return send({},400)
 let body=''
 req.setEncoding('utf8')
 for await(const chunk of req){body+=chunk;if(body.length>5000)return send({},413)}
 const {name,id,taps}=JSON.parse(body)
 if(req.url==='/start'&&typeof name==='string'&&/^[\p{L}\p{N}_-]{1,16}$/u.test(name)&&runs.size<5000){
 const key=crypto.randomUUID(),seed=crypto.randomInt(1,2147483647)
 runs.set(key,{name,seed,time:Date.now()});return send({id:key,seed})}
 const r=runs.get(id)
 if(req.url!=='/finish'||!r||!Array.isArray(taps)||taps.length>250||taps.some((t,i)=>!Number.isInteger(t)||t<0||t>=30000||(i&&t-taps[i-1]<120)))return send({},400)
 const age=Date.now()-r.time
 const {score,deadline,invalid}=round(r.seed,taps,30000)
 if(invalid||age<deadline-100||age>120000)return send({},400)
 const key=r.name.toLowerCase()
 if(db)await db.query('INSERT INTO orbit_scores VALUES ($1,$2,$3) ON CONFLICT(nickname) DO UPDATE SET score=greatest(orbit_scores.score,excluded.score)',[key,r.name,score])
 else if(!local.has(key)||local.get(key).score<score)local.set(key,{name:r.name,score})
 runs.delete(id);return send({score})
 }catch(e){send({},e instanceof SyntaxError?400:503)}
 }).listen(process.env.PORT||3000)
}
init()
