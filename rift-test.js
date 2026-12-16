const assert=require('node:assert/strict'),{spawn}=require('node:child_process')
const {create,play,tick,delta}=require('./duel')
const cards=require('./cards.json')
assert.equal(cards.length,24)
assert(delta(0,400)>delta(0,0)&&delta(0,0)>delta(400,0))
for(let id=0;id<24;id++){
 const m=create([{deck:[id]},{deck:[id]}])
 m.sides[0].energy=100;m.sides[0].hp[1]=500
 assert(play(m,0,id,1));assert(!play(m,0,id,1))
 for(let i=0;i<150;i++)tick(m)
}
const server=spawn(process.execPath,['server.js'],{env:{PORT:'3189'},stdio:'inherit'})
const url='http://127.0.0.1:3189',wait=ms=>new Promise(r=>setTimeout(r,ms))
function client(name){
 let cookie='',state
 async function post(action,data={},expected=200){
 const r=await fetch(url+'/rift/'+action,{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify(data)})
 assert.equal(r.status,expected,action+' '+await r.text())
 if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
 }
 async function start(){
 await post('register',{name,password:'test-password'})
 await post('login',{name,password:'wrong-password'},401)
 const r=await fetch(url+'/rift/events',{headers:{cookie}})
 assert.equal(r.status,200)
 let buf=''
 for await(const b of r.body){
 buf+=Buffer.from(b).toString()
 while(buf.includes('\n\n')){
 const n=buf.indexOf('\n\n'),msg=buf.slice(0,n);buf=buf.slice(n+2)
 if(msg.startsWith('data: '))state=JSON.parse(msg.slice(6))
 }
 }
 }
 return {post,start,get state(){return state}}
}
async function test(){
 await wait(450)
 const page=await (await fetch(url+'/rift')).text()
 new Function(page.split('<script>')[1].split('</script>')[0])
 assert(page.includes('Sonnenstoß'))
 const a=client('Alpha'),b=client('Beta')
 const streams=[a.start(),b.start()]
 for(let n=0;n<100&&(!a.state||!b.state);n++)await wait(100)
 assert.equal(a.state.mode,'home')
 const deck=[0,1,2,3,4,5,6,23]
 await a.post('save',{deck:[0,0]},400)
 await a.post('save',{deck})
 await a.post('join',{deck});await b.post('join',{deck})
 await wait(400)
 assert.equal(a.state.mode,'battle');assert.equal(b.state.foe.name,'Alpha')
 await a.post('play',{id:23,l:1});await a.post('play',{id:23,l:1},400)
 await wait(300)
 assert.equal(a.state.foe.hp[1],695);assert.equal(b.state.own.hp[1],695)
 await b.post('leave');await wait(150)
 assert.equal(a.state.rating,30);assert.equal(b.state.rating,0)
 await a.post('join',{deck});await a.post('practice',{deck});await wait(1250)
 assert(a.state.practice);assert.equal(a.state.foe.name,'Mira');assert(a.state.units.some(u=>u[1]===1))
 await a.post('leave');await wait(140);assert.equal(a.state.rating,30)
 await a.post('practice',{deck,hard:true});await wait(1250);assert.equal(a.state.foe.name,'Vega');assert(a.state.units.some(u=>u[1]===1))
 await a.post('leave');await wait(140);assert.equal(a.state.rating,30)
 await Promise.all([a.post('logout'),b.post('logout')]);await Promise.all(streams)
 console.log('Rift integration OK')
}
test().finally(()=>server.kill())
