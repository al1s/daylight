const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=fs.existsSync(path.join(__dirname,'../dist/index.html'))?'../dist/':'../';
const C=require(root+'diary-core.js'),V=require(root+'storage.js'),I=require(root+'insights.js');
const date='2025-03-01';
const entry={date,before:0,after:6,breakfast:'tea',breakfastTime:'08:00',period:1,notes:'private line',painStatus:1,painScore:3,painLocations:['Lower belly'],vomiting:0,medicationTime:'21:05',medicationTaken:1,createdAt:'2025-03-02T00:00:00.000Z',updatedAt:'2025-03-03T00:00:00.000Z'};
const legacy={app:C.APP,schemaVersion:1,entries:[entry],settings:{medicationName:'My pill',medicationTime:'20:00',theme:'dark'}};
const drafts={[date]:{entry:{...entry,after:8},savedAt:'2025-03-04T00:00:00.000Z'}};
function setup(){
  const map=new Map([[V.old,JSON.stringify(legacy)],[V.draft,JSON.stringify(drafts)]]);
  return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
}
test('version 1 read is non-destructive and migration preserves original observations, draft and metadata',async()=>{
 const db=setup(),book=new V.Notebook(db),a=book.read();
 assert.equal(db.getItem(C.STORE),null);
 assert.equal(db.getItem(V.old),JSON.stringify(legacy));
 assert.equal(a.data.schemaVersion,2);
 for(const [key,val] of Object.entries(entry))assert.deepEqual(a.data.entries[0][key],val,key);
 for(const [key,val] of Object.entries(legacy.settings))assert.equal(a.data.settings[key],val);
 assert.equal(a.data.entries[0].flow,'');
 assert.equal(a.data.entries[0].fatigue,'');
 assert.equal(a.data.entries[0].cramps,'');
 await book.write(a.data,a.drafts);
 const b=new V.Notebook(db).read();
 assert.deepEqual(b,a);
 assert.equal(b.drafts[date].entry.after,8);
 assert.equal(b.data.entries[0].after,6);
 assert.equal(db.getItem(V.old),null);
 assert.equal(db.getItem(V.draft),null);
});
test('quota failure leaves the two version 1 sources byte-for-byte intact',async()=>{
 const db=setup(),book=new V.Notebook(db),a=book.read();
 db.setItem=()=>{throw Error('full')};
 await assert.rejects(book.write(a.data,a.drafts));
 assert.equal(db.getItem(V.old),JSON.stringify(legacy));assert.equal(db.getItem(V.draft),JSON.stringify(drafts));
 assert.equal(db.getItem(C.STORE),null);
});
test('invalid old data and unknown versions cannot silently initialize an empty notebook',()=>{
 for(const key of [V.old,V.draft,C.STORE]){
  const db=setup();db.setItem(key,'{');
  assert.throws(()=>new V.Notebook(db).read());assert.equal(db.getItem(key),'{');
 }
});
test('stale tab cannot replace a newer save',async()=>{
 const db=setup(),a=new V.Notebook(db),b=new V.Notebook(db),v=a.read();
 await a.write(v.data,v.drafts);await assert.rejects(b.write(C.empty(),{}));
 assert.deepEqual(new V.Notebook(db).read(),v);
});
test('v1 imports preserve current pages even if old format export has a newer timestamp',()=>{
 const current=C.normalize({...entry,flow:'Light',updatedAt:'2025-03-01T00:00:00Z'});
 assert.equal(C.merge([current],C.readBackup(legacy).entries,true)[0].flow,'Light');
});
test('upgrade directly to encryption, reopen and verify password and isolated backup',async()=>{
 const db=setup(),a=new V.Notebook(db),v=a.read();
 const session=await V.derive('sample only passphrase');
 await a.write(v.data,v.drafts,session);
 assert.equal(db.getItem(V.old),null);assert.equal(db.getItem(V.draft),null);
 assert.ok(!db.getItem(C.STORE).includes('private line'));
 const b=new V.Notebook(db);assert.equal(b.read(),null);
 await assert.rejects(b.unlock('incorrect phrase'));
 assert.deepEqual(await b.unlock('sample only passphrase'),v);
 const encrypted=await V.seal(JSON.stringify(v.data),session);
 assert.ok(!encrypted.includes('private line'));
 assert.deepEqual(C.readBackup(await V.open(JSON.parse(encrypted),session)),v.data);
 await b.write(v.data,v.drafts,null);assert.deepEqual(new V.Notebook(db).read(),v);
});
test('full v2 records round trip including history, optional events, and explicit zero',()=>{
 const x=C.empty();x.settings=C.settings({starts:[date],history:{family:'unknown',prior:'example'}});
 const e=C.normalize({...entry,painLocations:['Pelvis','Lower back'],painKinds:['Burning'],flow:'Spotting',sleep:'0',waking:'Yes',rest:'Poor',cramps:'Mild',fatigue:'A little',sports:'Skipped',social:'Cut short',events:[{type:'Lunch',time:'12:45',before:0,after:6},{type:'Relief',time:'15:00',method:'Heat',result:'Helped a lot'}]});
 x.entries=[e];assert.deepEqual(C.readBackup(JSON.stringify(x)),x);
 assert.match(C.csv([e]),/Spotting/);assert.match(C.csv([e]),/Helped a lot/);
 assert.throws(()=>C.normalize({...entry,events:[{type:'Pain',time:'25:00'}]}));
 assert.throws(()=>C.normalize({...entry,events:[{type:'Pain',time:'15:00',score:11}]}));
});
test('planned weeks use calendar dates including daylight saving and pack corrections',()=>{
 const starts=[date];
 assert.equal(I.phase('2025-02-28',starts),null);
 for(const [d,w] of [[1,1],[7,1],[8,2],[14,2],[15,3],[21,3],[22,4],[28,4],[29,1]]){
   const p=I.phase('2025-03-'+String(d).padStart(2,'0'),starts);
   assert.equal(p.week,w);assert.equal(p.day,(d-1)%28+1);
 }
 assert.equal(I.phase('2025-03-24',[date,'2025-03-23']).day,2);
});
test('daily events do not double-count pain or vomiting and meal comparisons use pairs',()=>{
 const events=[{type:'Vomiting',time:'12:00'},{type:'Pain',time:'09:00',score:6},{type:'Lunch',time:'12:30',before:0,after:4},{type:'Lunch',time:'15:00',after:9},{type:'Relief',time:'15:05',method:'Heat',result:'Helped a little'}];
 const rows=[C.normalize({...entry,vomiting:1,events}),C.blank('2025-03-02')];
 const a=I.analyze(rows,C.settings({starts:[date]}));
 assert.deepEqual(a.overall,['All',2,'6.0 (n=1)','1/1','1/1','—']);
 assert.deepEqual(a.meals[1],['Lunch','0.0 (n=1)','4.0 (n=1)','1/1']);
 assert.equal(a.together,'1/1');assert.deepEqual(a.relief,[['Heat','1/1']]);
 assert.equal(a.related[0][1],0);assert.equal(I.measures(rows[0]).peak,9);
 assert.equal(I.symptom(rows[0]),true);assert.equal(I.symptom(rows[1]),false);
});
test('UI dependencies and offline assets match the packaged release',()=>{
 const read=f=>fs.readFileSync(path.join(__dirname,root,f),'utf8');
 const html=read('index.html'),sw=read('sw.js');
 for(const [,url] of html.matchAll(/(?:href|src)="(\.\/[^"]+)"/g)){
   assert.ok(sw.includes("'"+url+"'"),url);assert.ok(read(url.split('?')[0]).length>0);
 }
 for(const key of ['kinds','reliefs','results','eventTypes'])assert.ok(C[key].length>0);
});
