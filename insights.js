(function(root){
  'use strict';
  const C=root.DaylightCore||require('./diary-core.js');
  const days=(a,b)=>(Date.parse(a)-Date.parse(b))/86400000;
  function phase(date,starts){
    const start=starts.filter(d=>d<=date).pop();
    if(!start)return null;
    const day=days(date,start)%28+1,week=Math.ceil(day/7);
    return {day,week,label:week===4?'Inactive':'Active '+week};
  }
  function measures(e){
    const has=t=>e.events.some(x=>x.type===t);
    const pain=has('Pain')?1:e.painStatus;
    const vomit=has('Vomiting')?1:e.vomiting==null?null:+(e.vomiting>0);
    const logged=e.events.flatMap(x=>x.type==='Nausea'?[x.score]:[x.before,x.after]);
    const levels=[e.before,e.after,...logged].filter(Number.isFinite);
    const peak=levels.length?Math.max(...levels):null;
    const nausea=peak>0||e.events.some(x=>x.type==='Nausea'&&x.score==null)?1:peak===0?0:null;
    return {pain,vomit,peak,nausea};
  }
  function symptom(e){
    const m=measures(e);
    return !!(m.pain||m.vomit||m.nausea||e.earlyFullness||e.bloating||e.heartburn||
      ['cramps','bowelPain','bladderPain','fatigue','focus'].some(k=>e[k]&&e[k]!=='None')||e.waking==='Yes'||e.bowelChange==='Pain worsened');
  }
  const mean=(rows,get)=>{
    const list=rows.map(get).filter(Number.isFinite);
    return list.length?(list.reduce((a,b)=>a+b,0)/list.length).toFixed(1)+' (n='+list.length+')':'—';
  };
  const rate=(rows,get)=>{
    const list=rows.map(get).filter(v=>v!=null);
    return list.length?list.filter(Boolean).length+'/'+list.length:'—';
  };
  function analyze(rows,settings){
    const data=rows.map(e=>({...e,...measures(e),week:phase(e.date,settings.starts)?.week}));
    const by=(title,match)=>{
      const g=data.filter(match);
      return [title,g.length,mean(g,e=>e.after),rate(g,e=>e.pain),rate(g,e=>e.vomit),mean(g,e=>e.fatigue?C.enums.fatigue.indexOf(e.fatigue):null)];
    };
    const phases=['Active 1','Active 2','Active 3','Inactive'].map((v,i)=>by(v,e=>e.week===i+1));
    const related=[
      by('Bleeding / spotting',e=>e.flow&&e.flow!=='None'),by('No bleeding',e=>e.flow==='None'),
      by('Pain logged',e=>e.pain===1),by('No pain',e=>e.pain===0),
      by('Pelvis / lower belly',e=>e.painLocations.some(x=>['Pelvis','Lower belly'].includes(x))),
      by('Upper middle',e=>e.painLocations.includes('Upper middle')),
      by('Pain with stool',e=>e.bowelPain&&e.bowelPain!=='None'),by('No pain with stool',e=>e.bowelPain==='None'),
      by('Under 8 h sleep',e=>e.sleep!==''&&+e.sleep<8),by('8+ h sleep',e=>+e.sleep>=8),
      by('School day',e=>e.context==='School day'),by('Day off',e=>e.context==='Weekend / day off')
    ];
    const events=rows.flatMap(e=>e.events);
    const meals=['Breakfast','Lunch','Dinner','Snack'].map(name=>{
      const pairs=(name==='Breakfast'?rows:events.filter(e=>e.type===name)).filter(e=>e.before!=null&&e.after!=null);
      return [name,mean(pairs,e=>e.before),mean(pairs,e=>e.after),rate(pairs,e=>e.after>e.before)];
    });
    const relief=C.reliefs.map(method=>[method,rate(events.filter(x=>x.method===method&&x.result),x=>x.result.startsWith('Helped'))]).filter(a=>a[1]!=='—');
    const impact=[
      ['School affected',rate(data,e=>e.schoolImpact&&e.schoolImpact!=='Not a school day'?e.schoolImpact!=='No effect':null)],
      ['Meals reduced / skipped',rate(data,e=>e.mealsImpact?e.mealsImpact!=='No meals missed':null)],
      ...['sports','social'].map(k=>[C.extra[k][0],rate(data,e=>e[k]&&e[k]!=='No plans'?e[k]!=='Unaffected':null)]),
      ...['focus','waking','bowelPain','bladderPain','cramps'].map(k=>[C.extra[k][0],rate(data,e=>e[k]?!['None','No'].includes(e[k]):null)])
    ];
    const common=rows.filter(e=>e.painStatus===1);
    const counts=(list,key)=>list.map(k=>[k,common.filter(e=>e[key].includes(k)).length]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]);
    return {phases,related,meals,relief,impact,overall:by('All',()=>true),places:counts(C.locations,'painLocations'),kinds:counts(C.kinds,'painKinds'),
      together:rate(data.filter(e=>e.pain===1),e=>e.nausea),alone:rate(data.filter(e=>e.pain===0),e=>e.nausea),
      free:data.filter(e=>e.well==='Yes').length,adherence:rate(data,e=>e.medicationTaken)};
  }
  const api={phase,measures,symptom,analyze,days};
  if(typeof module!=='undefined')module.exports=api;else root.Insights=api;
})(globalThis);
