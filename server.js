const http=require('node:http'), fs=require('node:fs'), crypto=require('node:crypto')
const html=fs.readFileSync('index.html','utf8')
const {simulate:round,replay}=Function(html.split('/*engine*/')[1]+';return {simulate,replay}')()
const db=process.env.DATABASE_URL?new (require('pg').Pool)({connectionString:process.env.DATABASE_URL,max:5}):null
if(!db && process.env.RENDER) throw Error('DATABASE_URL fehlt')
const runs=new Map(),local={orbit:new Map(),snake:new Map()}
setInterval(()=>{for(const [id,r] of runs)if(Date.now()-r.time>86400000)runs.delete(id)},30000)
async function init(){
 const arena=await require('./arena')(db)
 if(db)for(const table of ['orbit_scores','snake_scores'])await db.query('CREATE TABLE IF NOT EXISTS '+table+' (nickname text PRIMARY KEY, name text NOT NULL, score integer NOT NULL)')
 http.createServer(async(req,res)=>{
 const send=(data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
 try{
 if(req.url.startsWith("/rift"))return await arena(req,res,send)
 if(req.url.split('?')[0]==='/'){res.setHeader('Content-Type','text/html;charset=utf-8');return res.end(html)}
 if(req.url==='/health')return send({ok:true})
 const board=req.url==='/snake-scores'?'snake':'orbit'
 if(req.url==='/scores'||req.url==='/snake-scores')return send({live:!!db,rows:db?(await db.query('SELECT name,score FROM '+board+'_scores ORDER BY score DESC,nickname LIMIT 100')).rows:[...local[board].values()].sort((a,b)=>b.score-a.score)})
 if(req.method!=='POST'||req.headers['content-type']!=='application/json')return send({},400)
 let body=''
 req.setEncoding('utf8')
 for await(const chunk of req){body+=chunk;if(body.length>2000000)return send({},413)}
 const {name,id,taps,game:choice}=JSON.parse(body)
 const bodyGame=choice==='snake'?'snake':'orbit'
 if(req.url==='/start'&&typeof name==='string'&&/^[\p{L}\p{N}_-]{1,16}$/u.test(name)&&runs.size<5000){
 const key=crypto.randomUUID(),seed=crypto.randomInt(1,2147483647)
 runs.set(key,{game:bodyGame,name,seed,time:Date.now()});return send({id:key,seed})}
 const r=runs.get(id)
 if(req.url!=='/finish'||!r||!Array.isArray(taps))return send({},400)
 const snake=r.game==='snake',age=Date.now()-r.time
 if(!snake&&taps.some((t,i)=>!Number.isSafeInteger(t)||t<0||t>age||(i&&t-taps[i-1]<120)))return send({},400)
 const {score,deadline,invalid}=snake?replay(r.seed,taps):round(r.seed,taps,age)
 if(invalid||age<deadline-100||age>86400000)return send({},400)
 const key=r.name.toLowerCase(),table=snake?'snake_scores':'orbit_scores',records=local[r.game]
 if(db)await db.query('INSERT INTO '+table+' VALUES ($1,$2,$3) ON CONFLICT(nickname) DO UPDATE SET score=greatest('+table+'.score,excluded.score)',[key,r.name,score])
 else if(!records.has(key)||records.get(key).score<score)records.set(key,{name:r.name,score})
 runs.delete(id);return send({score})
 }catch(e){send({},e instanceof SyntaxError?400:503)}
 }).listen(process.env.PORT||3000)
}
init()
