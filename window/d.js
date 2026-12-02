// The Window — pin page (build/spec-pin-page.md, 1 Dec 2026). Lives inside the Log page, above the job sheet.
// Reads Approaches, Queue and Interest live from the spine with this phone's key. Nothing here is cached,
// written to the repo or served: it shows people (guardrail zero). The page shows and records; it never drafts
// and nothing sends by itself — every Send is a tap that opens Mail or WhatsApp with the words typed.
'use strict';

const APPR='tbl9yQ7FkorEIPhRU', QUEUE='tblX8CFGBU1Gb8b1T', INTEREST='tblOm2OI5T91fEhjh', LEDGER='tbllwlPramLaSIqY8', TOUCHES='tblCHCLgI4jZLXu5H';
const AP={name:'fldRhU2H8OoPYKKbP',painting:'fldmqZ0cSKB9ZZjL7',kind:'fldJGd4OlYyE6L0jC',started:'fldd27wgeOqIHoM1X',state:'fldUDShSh2P5paj0Y',result:'fldUnFidzsFVwmBqU',people:'fldfvwC7ouNtJGoOl',queue:'flduIfiZHbIyoP5T3',notes:'fldvgf8GL0sxHYl0m'};
const QU={name:'fld0kCjk87ERe9kID',appr:'fldM4S2u57pKrymfF',person:'fld8q9OghYnJstXTo',step:'fldXxjfk3CbwFLY6t',why:'fld6Nsrw0sGCHNqdF',channel:'fldDpbcg354LryJ3m',subject:'fldr0OiC8sLYpnV8H',words:'fldp4XRSnLAFJbzHE',due:'fldbQjMkoJmUI6EBl',state:'fld1FRrXpg12GwwRp',sentAt:'fldn1aijeVNUfxk7M'};
const IN={code:'fldtGO7poSrEqdjQe',contact:'fldwoBk1IKLWTpk4g',channel:'fldxZUFngyekqKU7Z',opens:'fldWJQi06yFvwx0WS',lastOpen:'fldMFAsFfA12HlW39',touches:'fldcBwL6jQDskJPBn',replied:'fldILA0PzByCRNYiA',viewing:'fldNIRpHqOrqbAU7K',gently:'flddij9l7x1XV0rDE',no:'fldl9SXUZyKasogGv',place:'fldboQPth74TM2lsF'};
const IN_FIELDS=[IN.code,IN.contact,IN.channel,IN.opens,IN.lastOpen,IN.touches,IN.replied,IN.viewing,IN.gently,IN.no,IN.place];
const LG={entry:'fldK8eAwvwEka7wKV',date:'fldahipakXfqBxP22',who:'fldZ3e0YjKsEPIf3W',painting:'fldZCyRMJe3U032Jc',done:'fldT4YUVtEQpBgvr7',next:'fldeeY7FoU8qoUZrc'};
const TC={name:'fldsiAJAM5gC2e6rW',date:'fldt6yVF9YB0kKTmv',person:'fldpd1f6j3RkNDrTA',channel:'fldf4oiyqrNFj2bu8',dir:'fldoVJYYr9lDfAiW6',gist:'fldKgCgs7UujRxaKu',painting:'fldgBtZ2UGc45brJU',by:'fldxOU6g7aHaMkCtb'};
const TOUCH_CHANNEL={Email:'Email',WhatsApp:'WhatsApp',Messenger:'Facebook Messenger'};
const UNDO_MS=60000;

// the pick-list: whoever runs a pin chooses an approach rather than inventing one
const PP_KINDS=[
  {k:'Notes from the day',who:'People met at the easel',steps:'Introduction · something more · offer to bring it · kind close'},
  {k:"People in the picture or the place's owner",who:'The figures; the house, pub or boat owner',steps:'Introduction · something more · offer to bring it · kind close'},
  {k:'Existing collectors for the region',who:'Past buyers with a tie to the place',steps:'One personal note · one follow-up'},
  {k:'CRM search by place',who:'People on file near or fond of the place, starting cold',steps:'Catalogue link · something more'},
  {k:'Facebook group post',who:'A village or area group',steps:'Read the rules · post · link in first comment · card whoever writes'},
  {k:'Instagram post',who:'Local tags and followers',steps:'Post · link in bio · card whoever writes'},
  {k:'Trade',who:'A gallery, framer, shop or club',steps:'One proposal · one follow-up'},
  {k:'Alteration',who:'People who looked before',steps:'Tony changes the painting · new photograph · "it has changed" note'},
  {k:'Private price',who:'One person, with a reason',steps:'One note, never public'},
  {k:'Rest',who:'Nobody',steps:'Out of the catalogue until a set date'}
];

let PP=null;          // the open pin page: {r, appr, queue, people, ui, undo, err, open, walk, startAsk, seq}
let ppSeq=0;

function ppIso(d){ d=d||new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function ppDay(s){ if(!s) return ''; const d=new Date(String(s).length<=10?s+'T12:00:00':s); return isNaN(d)?'':d.getDate()+' '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getMonth()]; }
function ppIds(v){ return Array.isArray(v)?v.map(x=>typeof x==='string'?x:x.id):[]; }
function hasAppr(r){ return ppIds(r.f[F.appr]).length>0; }

// spine calls; keepalive lets a write finish if Tony switches app straight after
async function ppAt(method,path,body,keep){
  const r=await fetch('https://api.airtable.com/v0/'+BASE+'/'+path,{method,keepalive:!!keep,headers:{Authorization:'Bearer '+K.at,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
  if(!r.ok){ const t=await r.text(); throw new Error('Spine '+r.status+(r.status===401||r.status===403?' — key refused':'')+' '+t.slice(0,140)); }
  return r.json();
}
async function ppGet(table,ids,fields){
  ids=[...new Set(ids)].filter(Boolean); const out=[];
  for(let i=0;i<ids.length;i+=20){ const part=ids.slice(i,i+20);
    let q='returnFieldsByFieldId=true&pageSize=100&filterByFormula='+encodeURIComponent('OR('+part.map(id=>"RECORD_ID()='"+id+"'").join(',')+')');
    if(fields) q+='&'+fields.map(f=>'fields%5B%5D='+f).join('&');
    const j=await ppAt('GET',table+'?'+q); j.records.forEach(x=>out.push({id:x.id,f:x.fields||{}})); }
  return out;
}
async function ppPatch(table,id,fields,keep){ const j=await ppAt('PATCH',table,{records:[{id,fields}],typecast:true,returnFieldsByFieldId:true},keep); return j.records[0]; }
async function ppPost(table,fields,keep){ const j=await ppAt('POST',table,{records:[{fields}],typecast:true,returnFieldsByFieldId:true},keep); return j.records[0]; }

// people: first names on the page, the full row one tap away
function ppFirst(p){ const c=String(p&&p.f[IN.contact]||'').trim(); const m=c.match(/^[A-Za-zÀ-ÿ'’-]+/); return m?m[0]:(p&&p.f[IN.code]||'Someone'); }
function ppIsTest(p){ return /^TONY/i.test(String(p&&p.f[IN.code]||'')); }      // Tony's own phone is not a look
function ppEmail(p){ const m=String(p&&p.f[IN.channel]||'').match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i); return m?m[0]:''; }
function ppPhone(p){ const m=String(p&&p.f[IN.channel]||'').match(/\+?\d[\d\s().-]{8,}\d/); if(!m) return ''; let n=m[0].replace(/[^\d+]/g,''); if(n[0]==='+') n=n.slice(1); else if(n.slice(0,2)==='00') n=n.slice(2); else if(n[0]==='0') n='44'+n.slice(1); return n.replace(/\D/g,''); }
function ppPersonOf(q){ return PP.people[ppIds(q.f[QU.person])[0]]||null; }
function ppApprOf(q){ return PP.appr.find(a=>a.id===ppIds(q.f[QU.appr])[0])||null; }

function ppLink(q,p){
  const ch=selName(q.f[QU.channel]); const words=String(q.f[QU.words]||'').replace(/\r?\n/g,'\r\n');
  if(ch==='Email'){ const a=ppEmail(p); if(!a) return {err:'No email address on this person’s row, so it can’t be sent from here.'};
    return {href:'mailto:'+a+'?subject='+encodeURIComponent(q.f[QU.subject]||'')+'&body='+encodeURIComponent(words),label:'Send — opens Mail',app:'Mail'}; }
  if(ch==='WhatsApp'){ const n=ppPhone(p);
    return {href:'https://wa.me/'+n+'?text='+encodeURIComponent(words),label:'Send — opens WhatsApp',app:'WhatsApp',blank:true,note:n?'':'No number on file — WhatsApp will ask who to send it to.'}; }
  return {copy:true,label:'Copy the words',app:ch||'the thread'};
}

// which queued messages may be offered: Ready, due, approach Live, person not handled gently and not said no
function ppSplit(){
  const today=ppIso(); const out={ready:[],later:0,held:0,gentle:0};
  PP.queue.forEach(q=>{ const ui=PP.ui[q.id]; const st=selName(q.f[QU.state]);
    if(!ui&&st!=='Ready') return;
    const a=ppApprOf(q); const p=ppPersonOf(q);
    if(p&&(p.f[IN.gently]||p.f[IN.no])){ out.gentle++; return; }
    if(!ui){ if(!a||selName(a.f[AP.state])!=='Live'){ out.held++; return; } if(q.f[QU.due]&&q.f[QU.due]>today){ out.later++; return; } }
    out.ready.push(q); });
  out.ready.sort((x,y)=>String(x.f[QU.due]||'')<String(y.f[QU.due]||'')?-1:1);
  return out;
}
function ppCounts(){
  const ids=new Set(); PP.appr.forEach(a=>ppIds(a.f[AP.people]).forEach(id=>ids.add(id)));
  const c={written:0,looked:0,replied:0,viewings:0,people:0};
  ids.forEach(id=>{ const p=PP.people[id]; if(!p||ppIsTest(p)) return; c.people++;
    if((+p.f[IN.touches]||0)>=1) c.written++; if((+p.f[IN.opens]||0)>=1) c.looked++; if(p.f[IN.replied]) c.replied++; if(p.f[IN.viewing]) c.viewings++; });
  return c;
}
function ppWhere(c,split){
  if(gone(PP.r)) return 'This painting has gone, so nothing more is offered to send.';
  if(!PP.appr.length) return 'Nothing has been tried for this painting yet. Pick an approach under Try next.';
  const live=PP.appr.filter(a=>selName(a.f[AP.state])==='Live').length; const n=PP.appr.length;
  const num=x=>['No','One','Two','Three','Four','Five','Six','Seven','Eight','Nine'][x]||String(x);
  let s=num(n)+(n===1?' approach tried':' approaches tried')+', '+(live?num(live).toLowerCase()+' still live':'none live')+'. ';
  if(!c.written) s+='Nobody written to yet.'; else s+=c.written+' written to, '+(c.looked?c.looked+' looked':'none looked yet')+', '+(c.replied?c.replied+' replied':'no reply yet')+(c.viewings?', '+c.viewings+(c.viewings===1?' viewing':' viewings'):'')+'.';
  s+=' '+(split.ready.length?split.ready.length+(split.ready.length===1?' message is':' messages are')+' ready to send.':'Nothing is waiting to be sent.');
  return s;
}

function ppPersonHtml(p){
  if(!p) return '';
  const open=PP.open===p.id; const first=ppFirst(p);
  let h='<button class="pp-name" data-pp-person="'+p.id+'">'+esc(first)+(open?' ▾':' ▸')+'</button>';
  if(open){ const tick=(k,label)=>'<button class="chip'+(p.f[IN[k]]?' on':'')+'" data-pp-tick="'+k+'" data-pp-id="'+p.id+'">'+label+'</button>';
    h+='<div class="pp-full"><div>'+esc(p.f[IN.contact]||'')+'</div><div class="note">'+esc(p.f[IN.channel]||'no address or number on file')+' · '+esc(p.f[IN.code]||'')+'</div>'+
      (p.f[IN.place]?'<div class="note">'+esc(p.f[IN.place])+'</div>':'')+
      '<div class="note">Written to '+(+p.f[IN.touches]||0)+' · looked '+(+p.f[IN.opens]||0)+(p.f[IN.lastOpen]?' (last '+ppDay(p.f[IN.lastOpen])+')':'')+(p.f[IN.gently]?' · handle gently':'')+'</div>'+
      '<div class="chips" style="margin-top:8px">'+tick('replied','Replied')+tick('viewing','Viewing')+tick('no','Said no')+'</div></div>'; }
  return h;
}
function ppMsgHtml(q){
  const p=ppPersonOf(q); const a=ppApprOf(q); const ui=PP.ui[q.id]||'ready'; const ch=selName(q.f[QU.channel]); const u=PP.undo[q.id];
  const left=u?Math.max(0,Math.ceil((u.until-Date.now())/1000)):0;
  let h='<div class="pp-msg'+(PP.walk&&PP.walkAt===q.id?' walk':'')+'" id="ppm-'+q.id+'">';
  h+='<div class="pp-msghead">'+(p?ppPersonHtml(p):'<span class="pp-name">'+esc(ch==='Post'?'A post':'Nobody linked')+'</span>')+'<span class="pp-tag">'+esc(ch)+'</span></div>';
  h+='<div class="note" style="margin-top:2px">'+esc([a?selName(a.f[AP.kind]):'',q.f[QU.step]||''].filter(Boolean).join(' · '))+'</div>';
  if(q.f[QU.why]) h+='<div class="pp-why">'+esc(q.f[QU.why])+'</div>';
  if(ch==='Email'&&q.f[QU.subject]) h+='<div class="pp-subj">Subject: '+esc(q.f[QU.subject])+'</div>';
  h+='<div class="pp-words">'+esc(q.f[QU.words]||'')+'</div>';
  if(PP.err[q.id]) h+='<div class="note bad">'+esc(PP.err[q.id])+'</div>';
  if(ui==='ready'){ const l=ppLink(q,p);
    if(l.err) h+='<div class="note warn">'+esc(l.err)+'</div><div class="pp-row"><button class="btn sec" data-pp-skip="'+q.id+'">Skip</button></div>';
    else { h+=(l.note?'<div class="note">'+esc(l.note)+'</div>':'')+'<div class="pp-row">'+
        (l.copy?'<button class="btn" data-pp-copy="'+q.id+'">'+esc(l.label)+'</button>':'<a class="btn" href="'+esc(l.href)+'"'+(l.blank?' target="_blank" rel="noopener"':'')+' data-pp-send="'+q.id+'">'+esc(l.label)+'</a>')+
        '<button class="btn sec" data-pp-skip="'+q.id+'">Skip</button></div>'; } }
  else if(ui==='out'){ const l=ppLink(q,p); h+='<div class="pp-strip">'+(l.copy?'The words are copied. Paste them into '+esc(l.app)+' and send.':esc(l.app)+' should have opened with the words typed. Send it there, then come back.')+
      '<div class="pp-row"><button class="btn" data-pp-went="'+q.id+'">It went</button><button class="btn sec" data-pp-not="'+q.id+'">It didn’t go</button></div></div>'; }
  else if(ui==='saving') h+='<div class="pp-strip"><span class="spin"></span> Recording…</div>';
  else if(ui==='sent') h+='<div class="pp-strip ok">Sent — recorded'+(q.f[QU.sentAt]?' '+new Date(q.f[QU.sentAt]).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):'')+'.'+(u?' <button class="btn sec sm" data-pp-undo="'+q.id+'">Undo ('+left+'s)</button>':'')+'</div>';
  else if(ui==='skipped') h+='<div class="pp-strip">Skipped — it won’t be offered again.'+(u?' <button class="btn sec sm" data-pp-undo="'+q.id+'">Undo ('+left+'s)</button>':'')+'</div>';
  return h+'</div>';
}
function ppRender(){
  const el=$('pinPage'); if(!el||!PP) return;
  if(PP.loading){ el.innerHTML='<div class="note"><span class="spin"></span> Reading where this painting stands…</div>'; return; }
  if(PP.fail){ el.innerHTML='<div class="lpanel"><div class="note warn">Couldn’t read the sales page just now ('+esc(PP.fail)+'). The log below is unaffected.</div><div style="margin-top:10px"><button class="btn sec sm" id="ppRetry">Try again</button></div></div>'; $('ppRetry').onclick=()=>pinPageOpen(PP.r); return; }
  const split=ppSplit(); const c=ppCounts(); const isGone=gone(PP.r);
  let h='<div class="pp-counts">'+[['written to',c.written],['looked',c.looked],['replied',c.replied],['viewings',c.viewings]].map(x=>'<div><b>'+x[1]+'</b><span>'+x[0]+'</span></div>').join('')+'</div>';
  h+='<p class="pp-where">'+esc(ppWhere(c,split))+'</p>';
  // tried so far
  h+='<section class="lpanel"><h2>Tried so far</h2>';
  if(!PP.appr.length) h+='<p class="note">Nothing yet.</p>';
  PP.appr.slice().sort((x,y)=>String(x.f[AP.started]||'')<String(y.f[AP.started]||'')?1:-1).forEach(a=>{ const st=selName(a.f[AP.state])||'Live';
    const ppl=ppIds(a.f[AP.people]).map(id=>PP.people[id]).filter(Boolean);
    h+='<div class="pp-appr"><div class="pp-msghead"><b>'+esc(selName(a.f[AP.kind])||a.f[AP.name]||'Approach')+'</b><span class="pp-state '+st.toLowerCase()+'">'+esc(st)+'</span></div>'+
      '<div class="note" style="margin-top:2px">'+(a.f[AP.started]?'since '+ppDay(a.f[AP.started]):'not dated')+'</div>'+
      '<div style="margin-top:6px">'+(a.f[AP.result]?esc(a.f[AP.result]):'<span class="note">No result written yet — Lockup Sales fills this in.</span>')+'</div>'+
      (ppl.length?'<div class="pp-people">'+ppl.map(ppPersonHtml).join('')+'</div>':'')+
      (String(a.f[AP.notes]||'').trim()?'<button class="pp-name pp-notesbtn" data-pp-notes="'+a.id+'">Notes'+(PP.notesOpen===a.id?' \u25BE':' \u25B8')+'</button>'+(PP.notesOpen===a.id?'<div class="pp-full pp-notes">'+esc(a.f[AP.notes])+'</div>':''):'')+
      (st==='Live'&&!a.f[AP.result]&&!ppIds(a.f[AP.queue]).length?'<div class="pp-strip">Started, and waiting for Lockup Sales to choose the people and write the messages. Nothing reaches that chat by itself: it picks this up from the Ledger the next time it is opened. To have it done now:<div class="pp-row"><button class="btn sec" data-pp-tell="'+a.id+'">Tell Lockup Sales now</button></div><div class="note" id="ppTell-'+a.id+'"></div></div>':'')+'</div>'; });
  h+='</section>';
  // ready to send
  h+='<section class="lpanel pp-ready"><h2>Ready to send</h2>';
  if(isGone) h+='<p class="note">Gone — nothing is offered.</p>';
  else { if(!split.ready.length) h+='<p class="note">Nothing waiting. Lockup Sales writes the messages; they appear here when they are due.</p>';
    split.ready.forEach(q=>{ h+=ppMsgHtml(q); });
    const still=split.ready.filter(q=>(PP.ui[q.id]||'ready')==='ready').length;
    if(still>1&&!PP.walk) h+='<div style="margin-top:12px"><button class="btn sec" id="ppAll">Send all, one after another ('+still+')</button></div>';
    if(PP.walk) h+='<div class="note" style="margin-top:10px">Going through them one at a time'+(still?' — '+still+' to go.':' — that was the last.')+' <button class="btn sec sm" id="ppStop">Stop</button></div>';
    const bits=[]; if(split.later) bits.push(split.later+' not due yet'); if(split.held) bits.push(split.held+' held while their approach is paused or closed'); if(split.gentle) bits.push(split.gentle+' kept back (handle gently, or said no)');
    if(bits.length) h+='<div class="note" style="margin-top:10px">'+bits.join(' · ')+'</div>'; }
  h+='</section>';
  // try next
  const used=new Set(PP.appr.map(a=>selName(a.f[AP.kind])));
  h+='<section class="lpanel"><h2>Try next</h2>';
  if(isGone) h+='<p class="note">Gone — nothing to start.</p>';
  else PP_KINDS.filter(k=>!used.has(k.k)).forEach(k=>{ const ask=PP.startAsk===k.k;
    h+='<div class="pp-next"><div style="flex:1"><b>'+esc(k.k)+'</b><div class="note" style="margin-top:2px">'+esc(k.who)+' — '+esc(k.steps)+'</div>'+
      (ask?'<div class="pp-strip">Start this for '+esc(PP.r.f[F.title]||'this painting')+'? It sends nothing — it asks Lockup Sales to line up the messages.<div class="pp-row"><button class="btn" data-pp-go="'+esc(k.k)+'">Yes, start</button><button class="btn sec" data-pp-nogo="1">Not now</button></div></div>':'')+'</div>'+
      (ask?'':'<button class="btn sec sm" data-pp-start="'+esc(k.k)+'">Start</button>')+'</div>'; });
  if(PP.startErr) h+='<div class="note bad">'+esc(PP.startErr)+'</div>';
  h+='</section>';
  el.innerHTML=h;
  const on=(sel,fn)=>el.querySelectorAll(sel).forEach(b=>b.addEventListener('click',e=>fn(b,e)));
  on('[data-pp-person]',b=>{ PP.open=PP.open===b.dataset.ppPerson?null:b.dataset.ppPerson; ppRender(); });
  on('[data-pp-notes]',b=>{ PP.notesOpen=PP.notesOpen===b.dataset.ppNotes?null:b.dataset.ppNotes; ppRender(); });
  on('[data-pp-tell]',async b=>{ const a=PP.appr.find(x=>x.id===b.dataset.ppTell); if(!a) return; const r=PP.r;
    const msg="You're Lockup Sales \u2014 read lockup-sales/brief.md, then the last Ledger lines for card "+r.id+" ("+(r.f[F.title]||'')+").\n\nI pressed Start on \u201c"+selName(a.f[AP.kind])+"\u201d for this painting on the pin page (Approaches row "+a.id+"). Choose the people for it, write the messages into the Queue, fill in the approach's Result and Notes, and tell me in a few lines what you found and what is now waiting for me to send.";
    let copied=false; try{ await navigator.clipboard.writeText(msg); copied=true; }catch(e){}
    const n=$('ppTell-'+a.id); if(n) n.textContent=copied?'Copied. Opening AOTH HQ \u2014 open the Lockup Sales chat, tap the message box, paste, send.':'Could not copy on this device \u2014 open the Lockup Sales chat and say which painting and which approach.';
    setTimeout(()=>{ window.open(HQ_URL,'_blank'); },copied?700:0); });
  on('[data-pp-tick]',b=>ppTick(b.dataset.ppId,b.dataset.ppTick));
  on('[data-pp-send]',b=>{ const id=b.dataset.ppSend; PP.pending={qid:id,at:Date.now()}; setTimeout(()=>{ if(PP&&!PP.ui[id]){ PP.ui[id]='out'; ppRender(); } },400); });   // no preventDefault: the link itself opens Mail / WhatsApp
  on('[data-pp-copy]',async b=>{ const id=b.dataset.ppCopy; const q=PP.queue.find(x=>x.id===id); let ok=false; try{ await navigator.clipboard.writeText(String(q.f[QU.words]||'')); ok=true; }catch(e){}
    if(!ok){ PP.err[id]='Could not copy on this device — press and hold the words above to copy them.'; } else delete PP.err[id]; PP.ui[id]='out'; ppRender(); });
  on('[data-pp-went]',b=>ppSent(b.dataset.ppWent));
  on('[data-pp-not]',b=>{ const id=b.dataset.ppNot; delete PP.ui[id]; if(PP.pending&&PP.pending.qid===id) PP.pending=null; ppRender(); });
  on('[data-pp-skip]',b=>ppSkip(b.dataset.ppSkip));
  on('[data-pp-undo]',b=>ppUndo(b.dataset.ppUndo));
  on('[data-pp-start]',b=>{ PP.startAsk=b.dataset.ppStart; PP.startErr=''; ppRender(); });
  on('[data-pp-nogo]',()=>{ PP.startAsk=null; ppRender(); });
  on('[data-pp-go]',b=>ppStart(b.dataset.ppGo));
  if($('ppAll')) $('ppAll').onclick=()=>{ PP.walk=true; ppWalkNext(); };
  if($('ppStop')) $('ppStop').onclick=()=>{ PP.walk=false; PP.walkAt=null; ppRender(); };
}
function ppWalkNext(){
  if(!PP||!PP.walk) return; const next=ppSplit().ready.find(q=>(PP.ui[q.id]||'ready')==='ready'); PP.walkAt=next?next.id:null; ppRender();
  if(next){ const el=$('ppm-'+next.id); try{ el.scrollIntoView({behavior:'smooth',block:'center'}); }catch(e){} toast('Next: '+(ppPersonOf(next)?ppFirst(ppPersonOf(next)):'the next one')); }
}

// ---- Send records itself: the queue row goes to Sent with the time and the person's Touches goes up by one, at once.
// ---- The Ledger line and the Touches-table row are written when the Undo minute is up (or sooner, if Tony moves on).
async function ppSent(qid){
  const pp=PP; const q=pp.queue.find(x=>x.id===qid); if(!q||pp.ui[qid]==='saving'||pp.ui[qid]==='sent') return;
  const p=ppPersonOf(q); const a=ppApprOf(q); if(pp.pending&&pp.pending.qid===qid) pp.pending=null;
  pp.ui[qid]='saving'; delete pp.err[qid]; ppRender();
  try{ const when=new Date().toISOString();
    await ppPatch(QUEUE,qid,{[QU.state]:'Sent',[QU.sentAt]:when},true); q.f[QU.state]='Sent'; q.f[QU.sentAt]=when;
    let prev=null; if(p){ const fresh=(await ppGet(INTEREST,[p.id],[IN.touches]))[0]; prev=+(fresh&&fresh.f[IN.touches])||0; await ppPatch(INTEREST,p.id,{[IN.touches]:prev+1},true); p.f[IN.touches]=prev+1; }
    pp.ui[qid]='sent';
    const u={kind:'sent',prev,until:Date.now()+UNDO_MS,snap:{rid:pp.r.id,title:pp.r.f[F.title]||'',pid:p?p.id:'',first:p?ppFirst(p):'',code:p?(p.f[IN.code]||''):'',step:q.f[QU.step]||'',channel:selName(q.f[QU.channel]),kind:a?selName(a.f[AP.kind]):'',words:String(q.f[QU.words]||''),n:prev==null?null:prev+1,when}};
    u.timer=setTimeout(()=>ppSettle(pp,qid),UNDO_MS); u.tick=setInterval(()=>{ if(PP===pp&&pp.undo[qid]) ppRender(); },5000); pp.undo[qid]=u;
  }catch(e){ pp.ui[qid]='out'; pp.err[qid]='Not recorded: '+plain(e)+' Tap “It went” again.'; }
  if(PP===pp){ ppRender(); ppWalkNext(); }
}
async function ppSettle(pp,qid){
  const u=pp.undo[qid]; if(!u) return; clearTimeout(u.timer); clearInterval(u.tick); delete pp.undo[qid];
  if(u.kind==='sent'&&!u.done){ u.done=true; const s=u.snap; const d=new Date(s.when); const day=d.getDate()+' '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getMonth()];
    const jobs=[ppPost(LEDGER,{[LG.entry]:'Tony · sent “'+(s.step||'a message')+'” to '+(s.first||'a group')+' by '+s.channel+' from the pin page · '+s.title,[LG.date]:ppIso(d),[LG.who]:'Tony',[LG.painting]:[s.rid],
      [LG.done]:'Sent from the Window’s pin page at '+d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})+' ('+[s.kind,s.step].filter(Boolean).join(' · ')+'). Queue row '+qid+' marked Sent'+(s.code?'; Touches on '+s.code+' now '+s.n:'')+'. The page records the tap; it cannot see that the message left the phone.',
      [LG.next]:'Lockup Sales: watch for a reply and queue whatever comes next for this approach.'},true)];
    if(s.pid&&TOUCH_CHANNEL[s.channel]) jobs.push(ppPost(TOUCHES,{[TC.name]:day+' · '+TOUCH_CHANNEL[s.channel]+' · '+s.first,[TC.date]:ppIso(d),[TC.person]:[s.pid],[TC.channel]:TOUCH_CHANNEL[s.channel],[TC.dir]:'Out',
      [TC.gist]:'Sent from the pin page ('+[s.kind,s.step].filter(Boolean).join(' · ')+'): '+s.words.replace(/\s+/g,' ').slice(0,220),[TC.painting]:[s.rid],[TC.by]:'Tony'},true));
    try{ await Promise.all(jobs); }catch(e){ if(PP===pp){ pp.err[qid]='Sent is recorded, but the Ledger line did not save ('+plain(e)+').'; } } }
  if(PP===pp&&document.visibilityState!=='hidden') ppRender();
}
function ppSettleAll(pp){ if(pp) Object.keys(pp.undo).forEach(id=>ppSettle(pp,id)); }
async function ppSkip(qid){
  const pp=PP; const q=pp.queue.find(x=>x.id===qid); if(!q) return; pp.ui[qid]='saving'; delete pp.err[qid]; ppRender();
  try{ await ppPatch(QUEUE,qid,{[QU.state]:'Skipped'}); q.f[QU.state]='Skipped'; pp.ui[qid]='skipped';
    const u={kind:'skipped',until:Date.now()+UNDO_MS}; u.timer=setTimeout(()=>ppSettle(pp,qid),UNDO_MS); u.tick=setInterval(()=>{ if(PP===pp&&pp.undo[qid]) ppRender(); },5000); pp.undo[qid]=u;
  }catch(e){ delete pp.ui[qid]; pp.err[qid]='Not skipped: '+plain(e); }
  if(PP===pp){ ppRender(); ppWalkNext(); }
}
async function ppUndo(qid){
  const pp=PP; const u=pp.undo[qid]; const q=pp.queue.find(x=>x.id===qid); if(!u||!q) return; clearTimeout(u.timer); clearInterval(u.tick); delete pp.undo[qid];
  const was=pp.ui[qid]; pp.ui[qid]='saving'; ppRender();
  try{ await ppPatch(QUEUE,qid,{[QU.state]:'Ready',[QU.sentAt]:null}); q.f[QU.state]='Ready'; q.f[QU.sentAt]=null;
    if(u.kind==='sent'&&u.snap.pid&&u.prev!=null){ await ppPatch(INTEREST,u.snap.pid,{[IN.touches]:u.prev}); const p=pp.people[u.snap.pid]; if(p) p.f[IN.touches]=u.prev; }
    delete pp.ui[qid]; toast('Undone — back in the queue');
  }catch(e){ pp.ui[qid]=was; pp.err[qid]='Could not undo: '+plain(e); }
  if(PP===pp) ppRender();
}
async function ppTick(pid,k){
  const pp=PP; const p=pp.people[pid]; if(!p||!IN[k]) return; const now=!p.f[IN[k]]; p.f[IN[k]]=now; ppRender();
  try{ await ppPatch(INTEREST,pid,{[IN[k]]:now}); }catch(e){ p.f[IN[k]]=!now; toast('Not saved: '+plain(e),4000); if(PP===pp) ppRender(); }
}
async function ppStart(kind){
  const pp=PP; const r=pp.r; const title=r.f[F.title]||'(untitled)'; pp.startAsk=null; pp.startErr=''; pp.starting=true; ppRender();
  try{ const rec=await ppPost(APPR,{[AP.name]:title+' · '+kind,[AP.painting]:[r.id],[AP.kind]:kind,[AP.started]:ppIso(),[AP.state]:'Live'});
    pp.appr.push({id:rec.id,f:rec.fields||{}}); r.f[F.appr]=ppIds(r.f[F.appr]).concat(rec.id);
    await ppPost(LEDGER,{[LG.entry]:'Tony · started “'+kind+'” for '+title+' from the pin page (FOR LOCKUP SALES)',[LG.date]:ppIso(),[LG.who]:'Tony',[LG.painting]:[r.id],
      [LG.done]:'Start tapped under Try next on the Window’s pin page. Approaches row '+rec.id+' created, Live, with no people and no messages. Nothing was sent.',
      [LG.next]:'Lockup Sales: choose the people for this approach and write its queue (messages, why now, due dates).'});
    toast('Started \u2014 see the note under Tried so far',3500); setTimeout(()=>{ try{ $('pinPage').querySelector('[data-pp-tell="'+rec.id+'"]').scrollIntoView({behavior:'smooth',block:'center'}); }catch(e){} },150);
  }catch(e){ pp.startErr='Not started: '+plain(e); }
  pp.starting=false; if(PP===pp) ppRender();
}

// called by openLog once the page is on screen
async function pinPageOpen(r){
  if(PP&&PP.r!==r) ppSettleAll(PP);
  const my=++ppSeq; const pp={r,appr:[],queue:[],people:{},ui:{},undo:{},err:{},open:null,notesOpen:null,walk:false,walkAt:null,startAsk:null,startErr:'',loading:true,fail:''};
  PP=pp; ppRender();
  try{ if(!K.at) throw new Error('No spine key on this device yet — tap ⚙︎');
    const card=await ppAt('GET',TBL+'/'+r.id+'?returnFieldsByFieldId=true'); const ids=ppIds((card.fields||{})[F.appr]); r.f[F.appr]=ids;
    pp.appr=await ppGet(APPR,ids);
    const qids=[]; pp.appr.forEach(a=>ppIds(a.f[AP.queue]).forEach(id=>qids.push(id))); pp.queue=await ppGet(QUEUE,qids);
    const pids=[]; pp.appr.forEach(a=>ppIds(a.f[AP.people]).forEach(id=>pids.push(id))); pp.queue.forEach(q=>ppIds(q.f[QU.person]).forEach(id=>pids.push(id)));
    (await ppGet(INTEREST,pids,IN_FIELDS)).forEach(p=>{ pp.people[p.id]=p; });
  }catch(e){ pp.fail=plain(e); }
  pp.loading=false; if(my===ppSeq&&PP===pp){ ppRender(); try{ actRefresh(); }catch(e){} }
}
// coming back from Mail or WhatsApp counts as sent (with a minute to undo); leaving the page settles what is waiting
document.addEventListener('visibilitychange',()=>{ if(!PP) return;
  if(document.visibilityState==='hidden'){ ppSettleAll(PP); return; }
  const pend=PP.pending; if(pend&&Date.now()-pend.at>1500){ if(!PP.ui[pend.qid]) PP.ui[pend.qid]='out'; if(PP.ui[pend.qid]==='out') ppSent(pend.qid); } });
window.addEventListener('pagehide',()=>ppSettleAll(PP));
