import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const source=fs.readFileSync('public/event-desk/storage.js','utf8'),memory=new Map();
function context(){const root={localStorage:{getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)},addEventListener(){}};const c=vm.createContext({window:root,console,queueMicrotask});vm.runInContext(source,c);return root.AtlasDesk}
const desk=context(),db=await desk.use('db');
await db.doc('notes/test').set({text:'Saved note'});let snap;
const unsubscribe=db.collection('notes').onSnapshot(s=>{snap=s});await new Promise(r=>queueMicrotask(r));assert.equal(snap.docs[0].data().text,'Saved note');
await db.doc('notes/test').update({pinned:true});assert.equal(snap.docs[0].data().pinned,true);unsubscribe();
assert.equal(context().exportData().collections.notes.test.pinned,true);
assert.throws(()=>desk.importData(JSON.parse('{"collections":{"notes":{"__proto__":{"text":"bad"}}}}')));
assert.throws(()=>desk.importData({collections:{theses:{bad:{url:'javascript:alert(1)'}}}}));
assert.throws(()=>desk.importData({collections:{chains:{bad:{c:[[100,5,4]]}}}}));
assert.throws(()=>desk.importData({collections:{calcs:{bad:{outcomes:[{}]}}}}));
assert.throws(()=>db.doc('notes/constructor'));
const backup=desk.exportData();desk.importData(backup);assert.equal(desk.exportData().collections.notes.test.text,'Saved note');
await db.doc('notes/test').delete();assert.equal(Object.keys(desk.exportData().collections.notes).length,0);
// Test the actual imported payoff functions using explicit synthetic assumptions.
const html=fs.readFileSync('public/event-desk/index.html','utf8');const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const a=script.indexOf('  // ---------------- math ----------------'),b=script.indexOf('  // ---------------- calc inputs ----------------');
const math=script.slice(a,b);const c=vm.createContext({});vm.runInContext('var cs={outcomes:[{p:50,name:"A",scen:[{id:"a",share:100,move:10}]},{p:50,name:"B",scen:[{id:"b",share:100,move:-10}]}],sd:0,drift:0,sp:{longput:{kp:"100"},straddle:{k:"100"}},comm:0,fill:"cross",rate:0,postIV:40}; var curCalc=null,chains={},quotes=null;'+math,c);
const r=vm.runInContext('evalStrat(STRATS.find(d=>d.key==="longput"),scenarios(100),100,{C:{100:[4,5]},P:{100:[3,4]},BC:{},BP:{}})',c);
assert.ok(Math.abs(r.ev-100)<0.001);assert.equal(r.capital,400);assert.ok(Math.abs(r.pp-.5)<.00001);
assert.ok(Math.abs(vm.runInContext('bs(100,100,1,.2,.03,true)-bs(100,100,1,.2,.03,false)-(100-100*Math.exp(-.03))',c))<.00001);
console.log('PASS: Event Desk persistence, backups, validation, synthetic payoff and put-call parity checks.');
