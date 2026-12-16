const cards=require('./cards.json')
function create(players){
 return {players,units:[],seq:0,t:0,sides:players.map(p=>({name:p.name,rating:p.rating,hp:[800,800,800],energy:50,ready:{}})),fx:[]}
}
function play(m,s,id,l){
 const a=m.sides[s],b=m.sides[1-s],c=cards[id]
 if(m.done||!Number.isInteger(id)||!Number.isInteger(l)||l<0||l>2||!(s===0&&m.trainingDeck||m.players[s].deck).includes(id)||!c||a.energy<c[1]*10||a.ready[id]>m.t||!b.hp[l]&&id!==22)return false
 const [,cost,hp,power,,,count]=c
 if(hp==='repair'&&(!a.hp[l]||a.hp[l]===800))return false
 a.energy-=cost*10;a.ready[id]=m.t+25+cost*6
 if(typeof hp==='number'){
 for(let j=0;j<count;j++)m.units.push({n:++m.seq,s,id,l,x:s?100:0,h:hp,next:m.t,f:0,j})
 }else{
 if(hp==='repair')a.hp[l]=Math.min(800,a.hp[l]+power)
 if(hp==='strike')b.hp[l]=Math.max(0,b.hp[l]-power)
 for(const u of m.units.filter(u=>u.l===l)){
 if(hp==='heal'&&u.s===s&&u.h>0)u.h=Math.min(cards[u.id][2],u.h+power)
 if(u.s!==s){
 if(hp==='blast')u.h-=power
 if(hp==='freeze')u.f=m.t+power*10
 if(hp==='push')u.x=Math.max(0,Math.min(100,u.x+(s?-power:power)))
 }
 }
 m.fx.push([l,id,s])
 }
 return true
}
function tick(m){
 m.t++
 m.units=m.units.filter(u=>u.h>0)
 for(const [s,a] of m.sides.entries()){
 if(m.t%2===0)a.energy=Math.min(100,a.energy+(m.t>900?3:2))
 for(let l=0;l<3;l++)if(a.hp[l]&&m.t%10===0){
 const target=m.units.filter(u=>u.s!==s&&u.l===l&&Math.abs(u.x-100*s)<20).sort((a,b)=>s?b.x-a.x:a.x-b.x)[0]
 if(target){target.h-=25;m.fx.push([l,-1,s,target.x])}
 }
 }
 for(const u of (m.t%2?m.units:[...m.units].reverse())){
 if(u.f>m.t||u.h<=0)continue
 const [,,hp,dmg,speed,range]=cards[u.id],b=m.sides[1-u.s],end=u.s?0:100
 const enemy=m.units.filter(v=>v.h>0&&v.l===u.l&&v.s!==u.s&&Math.abs(v.x-u.x)<=range).sort((a,b)=>Math.abs(a.x-u.x)-Math.abs(b.x-u.x))[0]
 if(enemy||Math.abs(end-u.x)<=range){
 if(m.t>=u.next){
 u.next=m.t+10
 if(enemy)enemy.h-=dmg
 else b.hp[u.l]=Math.max(0,b.hp[u.l]-dmg)
 m.fx.push([u.l,-2,u.s,enemy?enemy.x:end,u.x])
 }
 }else u.x+=(u.s?-1:1)*speed/10
 }
 m.units=m.units.filter(u=>u.h>0&&m.sides[1-u.s].hp[u.l])
 const value=m.sides.map(a=>a.hp.reduce((sum,h)=>sum+(h?3000+h:0),0))
 if(m.t>=1500||value.includes(0))return value[0]===value[1]?2:value[0]>value[1]?0:1
}
function delta(w,l){return Math.max(5,Math.min(55,Math.round(60/(1+10**((w-l)/400)))))}
module.exports={create,play,tick,delta}

// Both pilots use normal costs, cooldowns and lane rules.
function pilot(m){
 const bot=m.players[1],a=m.sides[1],enemy=m.sides[0]
 if(m.t<bot.think)return
 bot.think=m.t+(bot.hard?12:23)
 const options=[]
 for(let l=0;l<3;l++){
 const attackers=m.units.filter(u=>u.l===l&&!u.s)
 const pressure=attackers.reduce((sum,u)=>sum+(u.x>55?3:1),0)
 const support=m.units.filter(u=>u.l===l&&u.s).length
 for(const id of bot.deck){
 const [,cost]=cards[id]
 if(a.ready[id]>m.t||cost*10>a.energy||!enemy.hp[l]&&id!==22)continue
 let weight=(800-enemy.hp[l])/260+pressure-support*.6
 if(id===22){
 if(!a.hp[l]||a.hp[l]>655)continue
 weight=a.hp[l]<240?12:2
 }else if(id===6){
 if(!attackers.length)continue
 weight=attackers.length*2+pressure
 }else if(id===23){if(enemy.hp[l]>105)continue;weight=30}
 else if(support&&cards[id][5]>12)weight+=2
 options.push({l,id,weight:weight+Math.random()*(bot.hard?2:8)})
 }
 }
 const best=options.sort((a,b)=>b.weight-a.weight)[0]
 if(best)play(m,1,best.id,best.l)
}
module.exports.pilot=pilot
