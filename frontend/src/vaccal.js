// ===================== VACACIONES · CALENDARIO POR EQUIPO =====================
// Vista mensual estilo "calendario de equipo": una fila por persona, una columna por día, las vacaciones como barras.
// Filtra por nómina (efectivos, fuera de convenio, eventuales…), sector y turno. Domingos y feriados con color propio.
let VC={mes:'',tipo:'',sector:'',turno:'',q:'',solo:true};
const VC_TIPOS={EF:'Efectivos',FC:'Fuera de convenio',EV:'Eventuales',EXT:'Personal externo'};
const VC_MC=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const vcLeg=l=>String(l||'').trim().replace(/^0+/,'');
const vcIso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
function vcSemana(iso){ const d=dObj(iso), t=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())), w=(t.getUTCDay()+6)%7; t.setUTCDate(t.getUTCDate()-w+3);
  const y0=new Date(Date.UTC(t.getUTCFullYear(),0,4)); return 1+Math.round(((t-y0)/864e5-3+((y0.getUTCDay()+6)%7))/7); }
const vcRango=(a,b)=>{ const A=dObj(a), B=dObj(b), m=(x)=>`${x.getDate()} ${VC_MC[x.getMonth()]}`;
  return a===b?`${m(A)} ${A.getFullYear()}`:A.getMonth()===B.getMonth()&&A.getFullYear()===B.getFullYear()?`${A.getDate()}–${B.getDate()} ${VC_MC[B.getMonth()]} ${B.getFullYear()}`:`${m(A)} – ${m(B)} ${B.getFullYear()}`; };

// personas (nómina + plan de vacaciones + pedidos) con sus vacaciones
function vcDatos(){
  const P=new Map(), get=(leg,nombre)=>{ const k=vcLeg(leg); if(!k) return null; if(!P.has(k)) P.set(k,{leg:String(leg).trim(),nombre:nombre||'',tipo:'',sector:'',turno:'',vac:[]}); const o=P.get(k); if(!o.nombre&&nombre) o.nombre=nombre; return o; };
  try{ nmRows().forEach(r=>{ const o=get(r.leg,r.nombre); if(!o) return; o.tipo=r.tipo||''; o.sector=r.sector==='SIN SECTOR'?'':r.sector||''; o.turno=r.turno==='SIN TURNO'?'':r.turno||''; o.enNom=true; }); }catch(e){}
  const vist=new Set();
  vacRows().forEach(r=>{ if(!r.desde) return; const o=get(r.legajo,r.nombre); if(!o) return; if(!o.sector&&r.sector) o.sector=r.sector;
    const h=r.hasta||r.desde, k=vcLeg(r.legajo)+'|'+r.desde; if(vist.has(k)) return; vist.add(k); o.vac.push({d:r.desde,h,est:r.sol?'aprobada':'plan'}); });
  try{ (VS.items||[]).filter(x=>x.estado==='pendiente'&&x.desde).forEach(x=>{ const o=get(x.legajo,x.nombre); if(!o) return; if(!o.sector&&x.sector) o.sector=x.sector;
    o.vac.push({d:x.desde,h:x.hasta||x.desde,est:'pendiente'}); }); }catch(e){}
  return [...P.values()];
}

function renderVacCal(){
  const el=$('#vc-body'); if(!el) return;
  if(!VC.mes){ const h=hoy(); VC.mes=h.slice(0,7); }
  const A=VC.mes+'-01', nd=new Date(+VC.mes.slice(0,4),+VC.mes.slice(5),0).getDate(), B=`${VC.mes}-${String(nd).padStart(2,'0')}`;
  const dias=[...Array(nd)].map((_,i)=>vcIso(new Date(+VC.mes.slice(0,4),+VC.mes.slice(5)-1,i+1))), h=hoy();
  const T=vcDatos(), q=normTxt(VC.q||'');
  const secs=[...new Set(T.map(p=>p.sector).filter(Boolean))].sort(), turs=[...new Set(T.map(p=>p.turno).filter(Boolean))].sort();
  let L=T.filter(p=>(!VC.tipo||p.tipo===VC.tipo)&&(!VC.sector||p.sector===VC.sector)&&(!VC.turno||p.turno===VC.turno)&&(!q||normTxt(p.nombre).includes(q)||p.leg.includes(VC.q.trim())));
  L.forEach(p=>{ p.mes=p.vac.filter(v=>v.d<=B&&v.h>=A).sort((a,b)=>a.d.localeCompare(b.d)); });
  if(VC.solo) L=L.filter(p=>p.mes.length);
  L.sort((a,b)=>(a.mes[0]?a.mes[0].d:'9')<(b.mes[0]?b.mes[0].d:'9')?-1:(a.mes[0]?a.mes[0].d:'9')>(b.mes[0]?b.mes[0].d:'9')?1:a.nombre.localeCompare(b.nombre,'es'));
  // semanas (encabezado)
  const sem=[]; dias.forEach((d,i)=>{ const w=vcSemana(d); if(sem.length&&sem[sem.length-1].w===w) sem[sem.length-1].n++; else sem.push({w,i,n:1}); });
  const clsDia=d=>{ const w=dObj(d).getDay(); return (w===0?' vc-do':w===6?' vc-sa':'')+(cxFer(d)?' vc-fe':'')+(d===h?' vc-hoy':''); };
  const iniciales=n=>{ const [ap,no]=String(n).split(','); return ((no||'').trim()[0]||'')+((ap||'').trim()[0]||''); };
  const cols=`--vc-n:${nd}`;
  const enMes=L.reduce((a,p)=>a+p.mes.length,0), diasV=L.reduce((a,p)=>a+p.mes.reduce((b,v)=>b+((v.h>B?B:v.h)>=(v.d<A?A:v.d)?Math.round((dObj(v.h>B?B:v.h)-dObj(v.d<A?A:v.d))/864e5)+1:0),0),0);
  const opt=(v,t,sel)=>`<option value="${esc(v)}"${v===sel?' selected':''}>${esc(t)}</option>`;
  el.innerHTML=`<div class="vc-bar">
      <div class="vc-nav"><button class="btn ghost sm" data-vcm="-1" title="Mes anterior">‹</button><button class="btn ghost sm" data-vcm="0">Hoy</button><button class="btn ghost sm" data-vcm="1" title="Mes siguiente">›</button>
        <b>${MESES_N[+VC.mes.slice(5)-1]} ${VC.mes.slice(0,4)}</b><span class="muted">${dmy(A)} al ${dmy(B)}</span></div>
      <div class="vc-fil">
        <select id="vc-tipo">${opt('','Toda la nómina',VC.tipo)}${Object.entries(VC_TIPOS).map(([k,v])=>opt(k,v,VC.tipo)).join('')}</select>
        <select id="vc-sec">${opt('','Todos los sectores',VC.sector)}${secs.map(s=>opt(s,s,VC.sector)).join('')}</select>
        <select id="vc-tur">${opt('','Todos los turnos',VC.turno)}${turs.map(s=>opt(s,s,VC.turno)).join('')}</select>
        <input type="text" id="vc-q" placeholder="Apellido o legajo" value="${esc(VC.q)}">
        <label class="chk"><input type="checkbox" id="vc-solo"${VC.solo?' checked':''}> Solo con vacaciones en el mes</label>
        <button class="btn ghost sm" id="vc-print">Imprimir</button>
      </div></div>
    <div class="vc-res"><b>${L.length}</b> persona(s) · <b>${enMes}</b> salida(s) · <b>${diasV}</b> días de vacaciones en el mes
      <span class="vc-ley"><i class="vc-l plan"></i>Programadas <i class="vc-l pendiente"></i>Pedido pendiente <i class="vc-l do"></i>Domingo <i class="vc-l fe"></i>Feriado</span></div>
    <div class="vc-scroll"><div class="vc-grid" style="${cols}">
      <div class="vc-row vc-h1"><div class="vc-n"></div>${dias.map(d=>`<div class="vc-d${clsDia(d)}">${DOW[dObj(d).getDay()].slice(0,3).toLowerCase()}</div>`).join('')}</div>
      <div class="vc-row vc-h2"><div class="vc-n"></div>${dias.map(d=>`<div class="vc-d${clsDia(d)}" title="${cxFer(d)?esc(cxFer(d).n):''}"><span>${+d.slice(8)}</span></div>`).join('')}</div>
      <div class="vc-row vc-h3"><div class="vc-n"></div>${sem.map(s=>`<div class="vc-sem" style="grid-column:${s.i+2} / span ${s.n}">Semana ${s.w}</div>`).join('')}</div>
      ${L.length?L.map(p=>`<div class="vc-row vc-p"><div class="vc-n"><span class="vc-av">${esc(iniciales(p.nombre))}</span><div><b>${esc(p.nombre)}</b><small>${esc([p.leg,VC_TIPOS[p.tipo]||'',p.sector,p.turno].filter(Boolean).join(' · '))}</small></div></div>
        ${dias.map((d,i)=>`<div class="vc-c${clsDia(d)}" style="grid-column:${i+2}"></div>`).join('')}
        ${p.mes.map(v=>{ const a=v.d<A?A:v.d, b=v.h>B?B:v.h, ia=dias.indexOf(a), ib=dias.indexOf(b);
          return `<div class="vc-v ${v.est}${v.d<A?' cont-i':''}${v.h>B?' cont-d':''}" style="grid-column:${ia+2} / ${ib+3}" title="${v.est==='pendiente'?'Pedido pendiente':'Vacaciones'}: ${dmy(v.d)} al ${dmy(v.h)}"><b>${v.est==='pendiente'?'Pedido pendiente':'Vacaciones'}</b><small>${vcRango(v.d,v.h)}</small></div>`; }).join('')}</div>`).join('')
        :`<div class="vc-vacio">${VC.solo?'Nadie de esta selección tiene vacaciones programadas en el mes.':'No hay personas con estos filtros.'}</div>`}
    </div></div>`;
}
document.addEventListener('click',e=>{
  const v=document.getElementById('pv-cal'); if(!v) return;
  if(e.target.closest('[data-p="pv-cal"]')){ setTimeout(renderVacCal,0); return; }
  if(!v.contains(e.target)) return;
  const m=e.target.closest('[data-vcm]'); if(m){ const k=+m.dataset.vcm; if(!k) VC.mes=hoy().slice(0,7); else { const d=new Date(+VC.mes.slice(0,4),+VC.mes.slice(5)-1+k,1); VC.mes=vcIso(d).slice(0,7); } renderVacCal(); return; }
  if(e.target.id==='vc-print'){ document.body.classList.add('vc-printing'); setTimeout(()=>{ window.print(); setTimeout(()=>document.body.classList.remove('vc-printing'),500); },50); }
});
document.addEventListener('change',e=>{
  if(!e.target.closest||!e.target.closest('#pv-cal')) return;
  if(e.target.id==='vc-tipo') VC.tipo=e.target.value; else if(e.target.id==='vc-sec') VC.sector=e.target.value; else if(e.target.id==='vc-tur') VC.turno=e.target.value; else if(e.target.id==='vc-solo') VC.solo=e.target.checked; else return;
  renderVacCal();
});
document.addEventListener('input',e=>{ if(e.target.id!=='vc-q') return; VC.q=e.target.value; clearTimeout(VC._t); VC._t=setTimeout(()=>{ renderVacCal(); const i=$('#vc-q'); if(i){ i.focus(); i.setSelectionRange(i.value.length,i.value.length); } },250); });
const _ovVc=App.onView; App.onView=(id,f)=>{ _ovVc(id,f); if(id==='v-vacaciones'&&document.querySelector('#pv-cal.on')) renderVacCal(); };
