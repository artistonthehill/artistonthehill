// The Window — activity colours on the Log map and the activity summary on a pin page (2 Dec 2026).
// Reads the last seven days of tripwire hits (Beacons) live from the spine with this phone's key. Kept in memory
// only for a few minutes: never cached to the phone, never in the repo (it names people — guardrail zero).
// A person = one viewer code, or for uncoded public visitors one connection. Robots, Tony's own test codes and
// the Vodafone-mobile-placed-London pattern of Tony's own phone are not counted.
'use strict';

const BEACONS='tblDv0zKe7mDb3JZd';
const BC={event:'fldeb9jF7KtgebKqJ',painting:'fldGXyqvMkGIyqnJs',code:'fldqQb8210gEQDt15',region:'fldVY7tzj3B2aQrZl',ip:'fldt0D1hhXVBtvPoi',isp:'fldl4DAtjBosjhE8U',device:'fldLQxMzlUP7cYNIF',when:'fldurNfOinGksXibq'};
const ACT_DAYS=7, ACT_FRESH_MS=5*60000, SITTING_MS=20*60000;
const ACT_SHADES=[
  {c:'#2b5f9e',t:'#fff',label:'Nobody in the last week'},
  {c:'#3d87a6',t:'#fff',label:'Someone earlier this week'},
  {c:'#4a9d86',t:'#fff',label:'Someone yesterday'},
  {c:'#a3a94b',t:'#1c1b19',label:'A look today'},
  {c:'#dba63f',t:'#1c1b19',label:'A few people today'},
  {c:'#e0773a',t:'#fff',label:'Busy today'},
  {c:'#d6362c',t:'#fff',label:'Lots of activity today'}
];
const ACT_SKIP=new Set(['waiting-room','pv-request','saltmarsh','easel','site','']);

let ACT=null;                 // {at, byCard:{recId:{...}}, own, names:{code:{first,id}}, cats:{slug:title}}
let actLoading=null, actErr='';

function actDayKey(d){ return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function actIsRobot(f){ const dev=String(f[BC.device]||''); if(!/^bot\b/i.test(dev)) return false;
  // Apple's Private Relay sometimes leaves through Akamai and gets tagged as a robot: a real iPhone, iPad or Mac there is a person
  return !(/akamai/i.test(String(f[BC.isp]||''))&&/(iPhone|iPad|Macintosh)/.test(dev)&&!/compatible;/i.test(dev)); }
function actIsTony(f){ return /^TONY/i.test(String(f[BC.code]||'')); }
function actIsOwnPhone(f){ return /vodafone/i.test(String(f[BC.isp]||''))&&/london/i.test(String(f[BC.region]||''))&&/(iPhone|Mobile)/.test(String(f[BC.device]||'')); }
function actWho(f){ const code=String(f[BC.code]||'').trim(); if(code&&code!=='site'&&code!=='pv') return 'c:'+code; return 'v:'+(f[BC.ip]||String(f[BC.device]||'').slice(0,60)||'unknown'); }
function actPlace(s){ return String(s||'').split(',')[0].trim(); }

async function actFetch(){
  const rows=[]; let off='';
  const formula="AND(IS_AFTER({When},DATEADD(NOW(),-"+(ACT_DAYS+1)+",'days')),{Event}!='opened')";    // 'opened' is the twin of 'viewed' with no address: one of the pair is enough
  const fields=Object.values(BC).map(f=>'fields%5B%5D='+f).join('&');
  do{ const j=await at('GET',BEACONS+'?returnFieldsByFieldId=true&pageSize=100&'+fields+'&filterByFormula='+encodeURIComponent(formula)+(off?'&offset='+off:''));
    j.records.forEach(x=>rows.push(x.fields||{})); off=j.offset||''; }while(off&&rows.length<6000);
  return rows;
}
// which card(s) a tripwire page belongs to: the card's own slug, a second room with the same title, or every painting in a catalogue
async function actResolve(slugs){
  const bySlug={}; SPINE.forEach(r=>{ if(r.f[F.slug]) bySlug[r.f[F.slug]]=r.id; });
  const byTitle={}; SPINE.forEach(r=>{ const t=String(r.f[F.title]||'').trim().toLowerCase(); if(t) (byTitle[t]=byTitle[t]||[]).push(r.id); });
  const map={}, cats={};
  const getJson=async p=>{ try{ const r=await fetch(p+'?t='+Math.floor(Date.now()/600000),{cache:'no-store'}); if(!r.ok) return null; return await r.json(); }catch(e){ return null; } };
  const room=async s=>{ if(bySlug[s]) return [bySlug[s]]; if(!/^[a-z0-9][a-z0-9-]*$/.test(s)||ACT_SKIP.has(s)) return [];
    const j=await getJson(s+'.json'); const ids=j&&j.t?byTitle[String(j.t).trim().toLowerCase()]:null; return ids&&ids.length===1?ids:[]; };
  await Promise.all(slugs.map(async s=>{
    if(/^catalogue-/.test(s)){ const j=await getJson('catalogue/'+s.slice(10)+'.json'); if(!j||!Array.isArray(j.paintings)){ map[s]={ids:[],cat:true}; return; }
      cats[s]=j.t||'a catalogue'; const got=await Promise.all(j.paintings.map(p=>room(String(p.room||'')))); map[s]={ids:[...new Set([].concat(...got))],cat:true}; }
    else map[s]={ids:await room(s),cat:false}; }));
  return {map,cats};
}
function actBuild(rows,res){
  const now=new Date(); const today=actDayKey(now); const yest=actDayKey(new Date(now.getTime()-86400000)); const weekAgo=now.getTime()-ACT_DAYS*86400000;
  const byCard={};
  rows.forEach(f=>{ const m=res.map[String(f[BC.painting]||'')]; if(!m||!m.ids.length) return; const t=Date.parse(f[BC.when]); if(!t||t<weekAgo) return;
    const ev=selName(f[BC.event]); const day=actDayKey(new Date(t)); const who=actWho(f); const own=!actIsTony(f)&&actIsOwnPhone(f);
    m.ids.forEach(id=>{ const c=byCard[id]=byCard[id]||{people:{},ownToday:0};
      if(own){ if(day===today) c.ownToday++; return; }
      const p=c.people[who]=c.people[who]||{who,code:who[0]==='c'?who.slice(2):'',pub:String(f[BC.code]||'')==='pv'?'private-view page':'public site',times:[],direct:false,cats:new Set(),tapped:false,wish:false,place:'',last:0,days:new Set()};
      p.days.add(day); if(ev==='tapped') p.tapped=p.tapped||day; if(ev==='wishlist') p.wish=true;
      if(day===today){ p.times.push(t); if(m.cat) p.cats.add(String(f[BC.painting])); else p.direct=true; }
      if(t>p.last){ p.last=t; if(f[BC.region]) p.place=actPlace(f[BC.region]); } }); });
  Object.keys(byCard).forEach(id=>{ const c=byCard[id]; const ps=Object.values(c.people);
    ps.forEach(p=>{ p.times.sort((a,b)=>a-b); let n=0,prev=0; p.times.forEach(t=>{ if(!prev||t-prev>SITTING_MS) n++; prev=t; }); p.looks=n; p.today=p.days.has(today); p.yest=p.days.has(yest); });
    const td=ps.filter(p=>p.today); c.todayPeople=td.length; c.yestPeople=ps.filter(p=>p.yest).length; c.weekPeople=ps.length;
    c.score=td.reduce((s,p)=>s+(p.direct?2:1),0);       // someone on the painting's own page counts double someone leafing through a catalogue it is in
    c.shade=c.score>=7?6:c.score>=4?5:c.score>=2?4:c.score>=1?3:c.yestPeople?2:c.weekPeople?1:0; });
  return byCard;
}
function actFilterRows(rows){ return rows.filter(f=>!actIsRobot(f)&&!actIsTony(f)); }
async function actEnsure(force){
  if(ACT&&!force&&Date.now()-ACT.at<ACT_FRESH_MS) return ACT;
  if(actLoading) return actLoading;
  actLoading=(async()=>{ try{ if(!K.at) throw new Error('No spine key on this device yet');
      const rows=actFilterRows(await actFetch()); const slugs=[...new Set(rows.map(f=>String(f[BC.painting]||'')).filter(s=>s&&!ACT_SKIP.has(s)))];
      const res=await actResolve(slugs); ACT={at:Date.now(),byCard:actBuild(rows,res),cats:res.cats,names:(ACT&&ACT.names)||{}}; actErr='';
    }catch(e){ actErr=plain(e); }
    actLoading=null; return ACT; })();
  return actLoading;
}
function actOf(r){ return ACT&&ACT.byCard[r.id]||null; }
function actShade(r){ if(!ACT) return -1; const c=actOf(r); return c?c.shade:0; }
function actCount(r){ const c=actOf(r); return c&&c.todayPeople?c.todayPeople:''; }
function actLegendHtml(){
  if(!ACT) return '<div class="note" id="actLegend">'+(actErr?'Activity colours not loaded ('+esc(actErr)+').':'<span class="spin"></span> Reading today’s looks…')+'</div>';
  return '<div class="act-legend" id="actLegend"><div class="act-bar">'+ACT_SHADES.map(s=>'<i style="background:'+s.c+'" title="'+esc(s.label)+'"></i>').join('')+'</div><div class="act-ends"><span>quiet all week</span><span>busy today</span></div><div class="note" style="margin-top:2px">The number on a pin is how many people have looked today.</div></div>';
}
// called by the Log map: colours come in a moment after the pins, then the map redraws once
let actDrawn=0;
function actForMap(){ if(ACT&&Date.now()-ACT.at<ACT_FRESH_MS) return; actEnsure().then(a=>{ const stamp=a?a.at:-1; if(MODE==='log'&&actDrawn!==stamp){ actDrawn=stamp; drawMap(); } }); }

// ---- the summary at the top of a pin page
function actTime(t){ return new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}); }
function actLooks(n){ return n<=1?'one look':n+' looks'; }
async function actNames(codes){
  const need=codes.filter(c=>c&&!(c in ACT.names)); if(!need.length) return;
  need.forEach(c=>{ ACT.names[c]=null; });
  for(let i=0;i<need.length;i+=15){ const part=need.slice(i,i+15);
    const j=await at('GET',INTEREST+'?returnFieldsByFieldId=true&pageSize=100&fields%5B%5D='+IN.code+'&fields%5B%5D='+IN.contact+'&fields%5B%5D='+IN.gently+'&fields%5B%5D='+IN.no+'&fields%5B%5D='+IN.replied+'&fields%5B%5D='+IN.touches+'&filterByFormula='+encodeURIComponent('OR('+part.map(c=>"{Code}='"+c.replace(/'/g,"\\'")+"'").join(',')+')'));
    j.records.forEach(x=>{ const f=x.fields||{}; ACT.names[f[IN.code]]={first:ppFirst({f}),gently:!!f[IN.gently],no:!!f[IN.no],replied:!!f[IN.replied],touches:+f[IN.touches]||0}; }); }
}
function actSummaryHtml(r){
  const c=actOf(r); const shade=c?c.shade:0; const s=ACT_SHADES[shade];
  let h='<section class="lpanel act-box" style="border-color:'+s.c+'"><h2>Activity <span class="act-chip" style="background:'+s.c+';color:'+s.t+'">'+esc(s.label)+'</span></h2>';
  if(!c||!c.weekPeople){ h+='<p class="note">Nobody has looked at this painting, or a catalogue it is in, in the last week.</p>'+(c&&c.ownToday?'<p class="note">'+c.ownToday+' today matched your own phone and are not counted.</p>':'')+'</section>'; return h; }
  const ps=Object.values(c.people); const td=ps.filter(p=>p.today).sort((a,b)=>(b.tapped?1:0)-(a.tapped?1:0)||(b.direct?1:0)-(a.direct?1:0)||b.looks-a.looks||b.last-a.last);
  const named=td.filter(p=>p.code); const anon=td.filter(p=>!p.code);
  const via=p=>{ const bits=[]; if(p.direct) bits.push('on its own page'); p.cats.forEach(k=>bits.push('in the '+(ACT.cats[k]||'')+' catalogue')); return bits.join(' and '); };
  const nm=p=>{ const n=ACT.names[p.code]; return n?n.first:p.code; };
  if(!td.length) h+='<p>Nobody today.</p>';
  else { h+='<p><b>'+td.length+(td.length===1?' person':' people')+' today</b>'+(named.length&&anon.length?' — '+named.length+' you know, '+anon.length+' unnamed':'')+'.</p>';
    named.forEach(p=>{ const n=ACT.names[p.code]; const flags=[]; if(p.tapped) flags.push('pressed a button'); if(p.wish) flags.push('joined the wishlist'); if(n&&n.replied) flags.push('has replied before'); if(n&&n.gently) flags.push('handle gently'); if(n&&n.no) flags.push('has said no');
      h+='<div class="act-row"><b>'+esc(nm(p))+'</b> — '+actLooks(p.looks)+' '+esc(via(p))+', last at '+actTime(p.last)+(flags.length?' · <span class="'+(p.tapped?'ok':'warn')+'">'+esc(flags.join(' · '))+'</span>':'')+'</div>'; });
    if(anon.length){ const places=[...new Set(anon.map(p=>p.place).filter(Boolean))]; const dir=anon.filter(p=>p.direct).length;
      h+='<div class="act-row">'+anon.length+(anon.length===1?' unnamed visitor':' unnamed visitors')+' ('+(dir===anon.length?'all on its own page':dir?dir+' on its own page, the rest through a catalogue':'through a catalogue')+')'+(places.length?', placed '+esc(places.slice(0,5).join(', ')):'')+'.</div>'; }
    // what to pursue: a button press first, then anyone named who came back, then anyone named
    const ok=named.filter(p=>{ const n=ACT.names[p.code]; return !(n&&(n.gently||n.no)); });
    const hot=ok.filter(p=>p.tapped), back=ok.filter(p=>!p.tapped&&(p.looks>=2||p.days.size>=2)), once=ok.filter(p=>!p.tapped&&p.looks<2&&p.days.size<2);
    const list=a=>a.map(nm).map(esc).join(', ');
    let adv=''; if(hot.length) adv=list(hot)+' pressed a button — the strongest sign there is. Start there.';
    else if(back.length) adv=list(back)+(back.length===1?' has':' have')+' come back to it — worth a word.';
    else if(once.length) adv=list(once)+' looked once today. Nothing to chase yet.';
    else if(anon.length) adv='Nobody you can write to: the looks are unnamed. If it stays busy, the place they come from is the clue for a post.';
    if(adv) h+='<div class="act-adv">'+adv+'</div>'; }
  const earlier=ps.filter(p=>!p.today); const eNamed=earlier.filter(p=>p.code);
  h+='<p class="note" style="margin-top:10px">'+(c.yestPeople?c.yestPeople+' yesterday · ':'')+c.weekPeople+' in the last seven days'+(eNamed.length?' — earlier this week: '+esc(eNamed.slice(0,8).map(nm).join(', '))+(eNamed.length>8?' and others':''):'')+'.</p>';
  if(c.ownToday) h+='<p class="note">'+c.ownToday+' today matched your own phone (Vodafone, placed London) and are not counted.</p>';
  h+='<p class="note">Places are where the connection surfaces, which on a phone can be far from the person.</p></section>';
  return h;
}
let actOpenSeq=0;
async function actOpen(r){
  const el=$('actBox'); if(!el) return; const my=++actOpenSeq;
  el.innerHTML='<div class="note"><span class="spin"></span> Reading who has been looking…</div>';
  try{ await actEnsure(); if(!ACT) throw new Error(actErr||'no data');
    const c=actOf(r); if(c) await actNames(Object.values(c.people).map(p=>p.code).filter(Boolean));
    if(my===actOpenSeq&&$('actBox')) $('actBox').innerHTML=actSummaryHtml(r);
  }catch(e){ if(my===actOpenSeq&&$('actBox')) $('actBox').innerHTML='<div class="note warn">Couldn’t read the activity just now ('+esc(plain(e))+'). The rest of the page is unaffected.</div>'; }
}
