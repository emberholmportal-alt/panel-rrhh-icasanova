/* ================================================================
   INDUMENTARIA · STOCK Y ENTREGAS
   · Control de stock por prenda y talle (se carga del Excel STOCK y se ajusta a mano).
   · Entrega a una persona: descuenta del stock en el servidor y arma el EPP para firmar.
   · Historial de entregas con búsqueda por nombre y ficha de todo lo recibido.
   ================================================================ */
const RS=()=>DB.ropaStock||null, RE=()=>DB.ropaEnt||[];
let rsS={cart:[{p:'',t:'',c:1}],emp:null,empTxt:'',fecha:'',puesto:'',hq:'',hmes:'',hpre:'',ficha:''};
const rsUmb=x=>x&&x.min!=null?x.min:((RS()&&RS().umbral!=null)?RS().umbral:10);
const rsEst=(q,x)=>q<=0?'sin':q<=rsUmb(x)?'poco':'ok';
const rsTot=x=>Object.values(x.t||{}).reduce((a,b)=>a+(+b||0),0);
const rsNom=s=>orgTitulo(s).replace(/\bC\/\s*/g,'c/ ');
const rsTal=t=>/UNICO/.test(normTxt(t))?'Único':t;
const rsPuede=()=>canEditMod('indumentaria')&&window.SRV&&SRV.mode==='online';
// nombre de cada prenda tal como figura en el formulario de EPP de la empresa
const RS_EPP=[[/^CAMPERA REFRIG/,'CAMPERA AZUL REFRIGERADOS'],[/^CAMPERA CONG/,'CAMPERA AZUL CONGELADOS'],[/^JARDINERO REFRIG/,'JARDINERO AZUL REFRIGERADOS'],
  [/^JARDINERO CONG/,'JARDINERO AZUL CONGELADOS'],[/^BUZO/,'BUZO POLAR AZUL C/ REFLECTIVO'],[/^CHOMBA/,'CHOMBA PIQUE AZUL'],[/^CUELLO/,'CUELLO POLAR'],
  [/^PASAMONTA/,'PASAMONTAÑA'],[/^MEDIAS/,'MEDIAS DE ABRIGO'],[/^PANTALON$/,'PANTALON CARGO AZUL C/REFLECTIVO'],[/^ZAPATO/,'ZAPATO DE SEGURIDAD']];
const rsEppNom=p=>{ const m=RS_EPP.find(([re])=>re.test(normTxt(p))); return m?m[1]:p; };
// orden natural de talles: único, letras de menor a mayor y números ascendentes
const RS_TORD=['TALLE UNICO','UNICO','XXS','XS','S','M','L','XL','XXL','XXXL','XXXXL','5XL','6XL','7XL','8XL'];
const rsTrank=t=>{ const k=RS_TORD.indexOf(normTxt(t)); return k>=0?k:/^\d+$/.test(t)?100+(+t):300; };
const rsTsort=L=>L.slice().sort((a,b)=>rsTrank(a)-rsTrank(b)||String(a).localeCompare(String(b)));
function rsGrupos(){ const S=RS(); if(!S) return []; const G={};
  S.prendas.forEach(x=>{ const g=G[x.g]||(G[x.g]={g:x.g,talles:[],P:[]}); g.P.push(x); x.orden.forEach(t=>{ if(!g.talles.includes(t)) g.talles.push(t); }); });
  return Object.values(G).sort((a,b)=>a.g-b.g).map(G=>Object.assign(G,{talles:rsTsort(G.talles)})); }
function rsAlertas(){ const S=RS(), A=[]; if(!S) return A;
  S.prendas.forEach(x=>rsTsort(x.orden).forEach(t=>{ const q=x.t[t]||0, e=rsEst(q,x); if(e!=='ok') A.push({p:x.p,t,q,e,min:rsUmb(x)}); }));
  return A.sort((a,b)=>(a.e===b.e?0:a.e==='sin'?-1:1)||a.q-b.q||a.p.localeCompare(b.p)); }
// personal para elegir: nómina (si se puede ver) + planilla de la campaña de indumentaria
function rsPersonas(){ const M={};
  try{ if(typeof nmRows==='function') nmRows().forEach(r=>{ M[r.leg]={leg:r.leg,nombre:r.nombre,tipo:r.tipo,sector:r.sector,turno:r.turno}; }); }catch(e){}
  try{ const R=ROPA(); if(R&&R.rows) R.rows.forEach(r=>{ const l=String(r.legajo||'').replace(/^0+/,''); if(l&&!M[l]) M[l]={leg:l,nombre:r.nombre,tipo:r.tipo||'',sector:'',turno:'',ropa:r}; else if(l&&M[l]) M[l].ropa=r; }); }catch(e){}
  return Object.values(M).filter(p=>p.nombre).sort((a,b)=>a.nombre.localeCompare(b.nombre,'es')); }
// talle que la persona declaró en el formulario (campaña) para esa prenda
function rsDeclarado(emp,p){ if(!emp||!emp.ropa) return ''; let t={}; try{ t=ropaT(emp.ropa)||{}; }catch(e){ return ''; }
  const k=(PR.find(x=>x[2].test(p.toLowerCase()))||[])[0]; return k&&t[k]?String(t[k]).trim().toUpperCase():''; }

/* ---------------- render ---------------- */
function renderRopaStock(){
  const el=$('#rs-root'); if(!el) return;
  if(!rsS.fecha) rsS.fecha=hoy();
  el.innerHTML=rsStockHtml()+rsEntregaHtml()+rsHistHtml();
  rsWire();
}
function rsStockHtml(){
  const S=RS(), ed=rsPuede(), A=rsAlertas(), sin=A.filter(a=>a.e==='sin'), poco=A.filter(a=>a.e==='poco');
  const tools=`<div class="rs-tools">${ed?`<label class="btn primary sm" style="cursor:pointer">Cargar stock (Excel)<input type="file" id="rs-file" accept=".xlsx,.xls" hidden></label><button class="btn ghost sm" id="rs-aj">Ingreso / ajuste</button>`:''}
      ${S?`<button class="btn ghost sm dl" id="rs-rep">Descargar reporte de stock</button>`:''}
      ${S?`<span class="rs-umb">Poco stock: ${ed?`<input type="number" id="rs-umb" min="0" value="${esc(S.umbral!=null?S.umbral:10)}">`:`<b>${esc(S.umbral!=null?S.umbral:10)}</b>`} o menos</span>`:''}</div>`;
  if(!S||!S.prendas||!S.prendas.length) return `<div class="card glow rs-card"><div class="card-h"><h3><span class="dot"></span>1 · Control de stock</h3><span class="meta">todavía no se cargó el stock</span></div>
    <div class="card-b">${tools}<div class="empty">Cargá el Excel de stock: prendas en la primera columna y los talles como encabezado (TALLE ÚNICO, S, M, L… o 38, 39, 40…). Las fórmulas se toman con su resultado.</div></div></div>`;
  const tot=S.prendas.reduce((a,x)=>a+rsTot(x),0);
  const kpi=`<div class="rs-kpis"><div><b>${tot.toLocaleString('es-AR')}</b><span>unidades en stock</span></div><div><b>${S.prendas.length}</b><span>prendas</span></div>
    <div class="${sin.length?'bad':''}"><b>${sin.length}</b><span>talles sin stock</span></div><div class="${poco.length?'warn':''}"><b>${poco.length}</b><span>talles con poco stock</span></div></div>`;
  const chips=A.length?`<div class="rs-alert">${sin.length?`<div><em class="bad">Sin stock</em>${sin.map(a=>`<span class="chip bad" data-rsaj="${esc(a.p)}|${esc(a.t)}">${esc(rsNom(a.p))} · ${esc(rsTal(a.t))}</span>`).join('')}</div>`:''}
      ${poco.length?`<div><em class="warn">Poco stock</em>${poco.map(a=>`<span class="chip warn" data-rsaj="${esc(a.p)}|${esc(a.t)}">${esc(rsNom(a.p))} · ${esc(rsTal(a.t))} <b>${a.q}</b></span>`).join('')}</div>`:''}</div>`:'<div class="rs-ok">Todos los talles cargados están por encima del mínimo.</div>';
  const mat=rsGrupos().map(G=>`<div class="tscroll"><table class="rs-mat"><thead><tr><th>Prenda</th>${G.talles.map(t=>`<th>${esc(rsTal(t))}</th>`).join('')}<th>Total</th><th title="mínimo antes de avisar poco stock">Mín.</th></tr></thead><tbody>
      ${G.P.map(x=>`<tr><th>${esc(rsNom(x.p))}</th>${G.talles.map(t=>{ if(!(t in x.t)) return '<td class="na">—</td>'; const q=x.t[t], e=rsEst(q,x);
        return `<td class="${e}${ed?' ed':''}" data-rsaj="${esc(x.p)}|${esc(t)}">${q}</td>`; }).join('')}<td class="tot">${rsTot(x)}</td>
        <td class="mn">${ed?`<input type="number" min="0" data-rsmin="${esc(x.p)}" value="${x.min!=null?x.min:''}" placeholder="${esc(S.umbral!=null?S.umbral:10)}">`:rsUmb(x)}</td></tr>`).join('')}</tbody></table></div>`).join('');
  return `<div class="card glow rs-card"><div class="card-h"><h3><span class="dot"></span>1 · Control de stock</h3><span class="meta">${esc(S.file||'')} · ${fmtAt(S.at)}${S.by?' · '+esc(S.by):''}</span></div>
    <div class="card-b">${tools}${kpi}${chips}${mat}${ed?'<div class="hint">Tocá una celda para sumar un ingreso o hacer un ajuste de ese talle. Las entregas descuentan solas.</div>':''}</div></div>`;
}
function rsEntregaHtml(){
  const S=RS(), ed=rsPuede();
  if(!S||!ed) return '';
  const P=rsPersonas(), e=rsS.emp;
  const prev=e?RE().filter(x=>!x.anulada&&(e.leg?x.leg===e.leg:x.nombre===e.nombre)):[];
  const prendas=S.prendas.slice().sort((a,b)=>(rsTot(b)>0)-(rsTot(a)>0)||a.p.localeCompare(b.p));
  const filas=rsS.cart.map((it,i)=>{ const x=S.prendas.find(y=>y.p===it.p);
    return `<div class="rs-it" data-i="${i}"><select data-rsp="${i}"><option value="">Prenda…</option>${prendas.map(y=>`<option value="${esc(y.p)}"${y.p===it.p?' selected':''}${rsTot(y)?'':' disabled'}>${esc(rsNom(y.p))}${rsTot(y)?'':' (sin stock)'}</option>`).join('')}</select>
      <select data-rst="${i}"${x?'':' disabled'}><option value="">Talle…</option>${x?rsTsort(x.orden).map(t=>{ const q=x.t[t]||0, dec=rsDeclarado(e,x.p)===t;
        return `<option value="${esc(t)}"${t===it.t?' selected':''}${q?'':' disabled'}>${esc(rsTal(t))} · ${q?q+' en stock':'sin stock'}${dec?' · declarado':''}</option>`; }).join(''):''}</select>
      <input type="number" min="1" max="50" value="${it.c||1}" data-rsc="${i}" title="cantidad">
      <button class="btn ghost sm" data-rsdel="${i}" title="quitar">✕</button></div>`; }).join('');
  return `<div class="card rs-card"><div class="card-h"><h3>2 · Entregar indumentaria</h3><span class="meta">descuenta del stock y arma el EPP para firmar</span></div><div class="card-b">
    <div class="rs-ent">
      <div class="field" style="flex:2;min-width:260px"><label>Personal</label><input type="text" id="rs-emp" list="rs-pl" value="${esc(rsS.empTxt)}" placeholder="Buscá por apellido o legajo" autocomplete="off">
        <datalist id="rs-pl">${P.map(p=>`<option value="${esc(p.nombre)} · ${esc(p.leg)}">`).join('')}</datalist></div>
      <div class="field"><label>Fecha de entrega</label><input type="date" id="rs-fecha" value="${esc(rsS.fecha)}"></div>
      <div class="field" style="flex:2;min-width:220px"><label>Puesto (para el EPP)</label><input type="text" id="rs-puesto" value="${esc(rsS.puesto)}" placeholder="ej. Operario de depósito · Congelados"></div>
    </div>
    ${e?`<div class="rs-who">${fotoAv(e.leg,e.nombre,'rs-av',true)}<div><b>${esc(e.nombre)}</b><small>${e.leg?'Legajo '+esc(e.leg):'Sin legajo (no está en la nómina)'}${e.tipo?' · '+esc(e.tipo):''}${e.sector&&e.sector!=='SIN SECTOR'?' · '+esc(rsNom(e.sector)):''}${e.turno&&e.turno!=='SIN TURNO'?' · '+esc(rsNom(e.turno)):''}</small>
        <small>${prev.length?`Ya recibió ${prev.length} entrega(s), la última el ${dmy(prev[prev.length-1].fecha)} · <a href="#" data-rsficha="${esc(e.leg||e.nombre)}">ver todo lo entregado</a>`:'Sin entregas registradas en el panel'}</small></div></div>`:''}
    <div class="rs-items">${filas}</div>
    <div class="rs-foot"><button class="btn ghost sm" id="rs-add">+ Agregar prenda</button><span style="flex:1"></span>
      <button class="btn primary" id="rs-ok">Registrar entrega y descargar EPP</button></div>
  </div></div>`;
}
function rsFiltrar(){ const q=normTxt(rsS.hq).trim(), qd=rsS.hq.replace(/\D/g,'').replace(/^0+/,'');
  return RE().filter(x=>(!q||normTxt(x.nombre).includes(q)||(qd&&x.leg===qd))&&(!rsS.hmes||x.fecha.slice(0,7)===rsS.hmes)&&(!rsS.hpre||x.items.some(i=>i.p===rsS.hpre)))
    .sort((a,b)=>b.fecha.localeCompare(a.fecha)||b.at.localeCompare(a.at)); }
function rsHistHtml(){
  const E=RE(); if(!RS()&&!E.length) return '';
  const L=rsFiltrar(), ed=rsPuede();
  const meses=[...new Set(E.map(x=>x.fecha.slice(0,7)))].sort().reverse();
  const pre=[...new Set(E.flatMap(x=>x.items.map(i=>i.p)))].sort();
  // ficha: todo lo que recibió una persona (por legajo o nombre)
  const fk=rsS.ficha||((()=>{ const ks=[...new Set(L.map(x=>x.leg||x.nombre))]; return rsS.hq.trim()&&ks.length===1?ks[0]:''; })());
  let ficha='';
  if(fk){ const F=E.filter(x=>(x.leg||x.nombre)===fk).sort((a,b)=>a.fecha.localeCompare(b.fecha)), ok=F.filter(x=>!x.anulada);
    if(F.length){ const R={}; ok.forEach(x=>x.items.forEach(i=>{ const r=R[i.p]||(R[i.p]={c:0,t:new Set(),u:''}); r.c+=i.c; r.t.add(i.t); if(x.fecha>r.u) r.u=x.fecha; }));
      const f=F[F.length-1];
      ficha=`<div class="rs-ficha"><div class="rs-who">${fotoAv(f.leg,f.nombre,'rs-av',true)}<div><b>${esc(f.nombre)}</b><small>${f.leg?'Legajo '+esc(f.leg)+' · ':''}${ok.length} entrega(s) · ${ok.reduce((a,x)=>a+x.items.reduce((b,i)=>b+i.c,0),0)} prendas en total</small></div>
          <span style="flex:1"></span>${rsS.ficha?'<button class="btn ghost sm" id="rs-fx">Cerrar ficha</button>':''}</div>
        <div class="rs-res">${Object.entries(R).sort().map(([p,r])=>`<div><b>${esc(rsNom(p))}</b><span>${r.c} u. · talle ${[...r.t].map(rsTal).join(', ')}</span><small>última: ${dmy(r.u)}</small></div>`).join('')||'<span class="muted">Todas sus entregas están anuladas.</span>'}</div></div>`; } }
  const rows=L.slice(0,400).map(x=>`<tr class="${x.anulada?'anul':''}"><td>${dmy(x.fecha)}</td><td class="mono">${esc(x.leg||'—')}</td>
      <td><a href="#" data-rsficha="${esc(x.leg||x.nombre)}">${esc(x.nombre)}</a></td>
      <td>${x.items.map(i=>`<span class="chip">${esc(rsNom(i.p))} · ${esc(rsTal(i.t))}${i.c>1?' ×'+i.c:''}</span>`).join(' ')}</td>
      <td class="muted">${esc(x.by||'')}${x.anulada?`<br><em>anulada por ${esc(x.anulada.by)}${x.anulada.motivo?': '+esc(x.anulada.motivo):''}</em>`:''}</td>
      <td class="rs-act"><button class="btn ghost sm dl" data-rsepp="${esc(x.id)}" title="volver a descargar el EPP">EPP</button>${ed&&!x.anulada?`<button class="btn ghost sm" data-rsanul="${esc(x.id)}" title="devuelve las prendas al stock">Anular</button>`:''}</td></tr>`).join('');
  return `<div class="card rs-card"><div class="card-h"><h3>3 · Historial de entregas</h3><span class="meta">${E.filter(x=>!x.anulada).length} entrega(s) registradas</span></div><div class="card-b">
    <div class="filters"><div class="field" style="flex:1;min-width:220px"><label>Buscar</label><input type="text" id="rs-hq" value="${esc(rsS.hq)}" placeholder="apellido, nombre o legajo"></div>
      <div class="field"><label>Mes</label><select id="rs-hmes"><option value="">Todos</option>${meses.map(m=>`<option value="${m}"${m===rsS.hmes?' selected':''}>${m.slice(5)}/${m.slice(0,4)}</option>`).join('')}</select></div>
      <div class="field"><label>Prenda</label><select id="rs-hpre"><option value="">Todas</option>${pre.map(p=>`<option value="${esc(p)}"${p===rsS.hpre?' selected':''}>${esc(rsNom(p))}</option>`).join('')}</select></div>
      <button class="btn ghost sm dl" id="rs-hxls">Excel del historial</button></div>
    ${ficha}
    ${L.length?`<div class="tscroll" style="max-height:520px"><table class="rs-hist"><thead><tr><th>Fecha</th><th>Legajo</th><th>Apellido y nombre</th><th>Prendas</th><th>Cargó</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`
      :`<div class="empty">${E.length?'No hay entregas con ese filtro.':'Todavía no hay entregas registradas.'}</div>`}
  </div></div>`;
}

/* ---------------- acciones ---------------- */
function rsWire(){
  const on=(id,ev,fn)=>{ const x=document.getElementById(id); if(x) x[ev]=fn; };
  on('rs-file','onchange',e=>{ const f=e.target.files[0]; e.target.value=''; if(f) rsImportar(f); });
  on('rs-aj','onclick',()=>rsAjuste());
  on('rs-rep','onclick',()=>rsReporte());
  on('rs-umb','onchange',e=>rsAccion('stock',{accion:'umbral',umbral:e.target.value},'Mínimo general actualizado'));
  document.querySelectorAll('[data-rsmin]').forEach(i=>i.onchange=()=>rsAccion('stock',{accion:'minimo',p:i.dataset.rsmin,min:i.value},'Mínimo actualizado'));
  on('rs-emp','onchange',e=>rsElegir(e.target.value));
  on('rs-fecha','onchange',e=>{ rsS.fecha=e.target.value; });
  on('rs-puesto','oninput',e=>{ rsS.puesto=e.target.value; });
  on('rs-add','onclick',()=>{ rsS.cart.push({p:'',t:'',c:1}); renderRopaStock(); });
  on('rs-ok','onclick',()=>rsRegistrar());
  on('rs-hq','oninput',e=>{ rsS.hq=e.target.value; rsS.ficha=''; clearTimeout(rsWire.t); rsWire.t=setTimeout(()=>{ renderRopaStock(); const q=$('#rs-hq'); if(q){ q.focus(); q.setSelectionRange(q.value.length,q.value.length); } },250); });
  on('rs-hmes','onchange',e=>{ rsS.hmes=e.target.value; renderRopaStock(); });
  on('rs-hpre','onchange',e=>{ rsS.hpre=e.target.value; renderRopaStock(); });
  on('rs-hxls','onclick',()=>rsHistExcel());
  on('rs-fx','onclick',()=>{ rsS.ficha=''; renderRopaStock(); });
}
document.addEventListener('change',e=>{
  const t=e.target; if(!t.closest||!t.closest('#rs-root')) return;
  if(t.dataset.rsp!=null){ const it=rsS.cart[+t.dataset.rsp]; it.p=t.value; it.t='';
    const x=RS()&&RS().prendas.find(y=>y.p===it.p); if(x){ const d=rsDeclarado(rsS.emp,x.p), libres=x.orden.filter(k=>(x.t[k]||0)>0);
      if(d&&(x.t[d]||0)>0) it.t=d; else if(libres.length===1) it.t=libres[0]; }
    renderRopaStock(); }
  else if(t.dataset.rst!=null) rsS.cart[+t.dataset.rst].t=t.value;
  else if(t.dataset.rsc!=null) rsS.cart[+t.dataset.rsc].c=Math.max(1,Math.min(50,+t.value||1));
});
document.addEventListener('click',e=>{
  const t=e.target; if(!t.closest||!t.closest('#rs-root')) return;
  const del=t.closest('[data-rsdel]'); if(del){ rsS.cart.splice(+del.dataset.rsdel,1); if(!rsS.cart.length) rsS.cart.push({p:'',t:'',c:1}); renderRopaStock(); return; }
  const aj=t.closest('[data-rsaj]'); if(aj&&rsPuede()){ const [p,tl]=aj.dataset.rsaj.split('|'); rsAjuste(p,tl); return; }
  const fi=t.closest('[data-rsficha]'); if(fi){ e.preventDefault(); rsS.ficha=fi.dataset.rsficha; renderRopaStock(); const f=document.querySelector('#rs-root .rs-ficha'); if(f) f.scrollIntoView({behavior:'smooth',block:'center'}); return; }
  const ep=t.closest('[data-rsepp]'); if(ep){ const x=RE().find(y=>y.id===ep.dataset.rsepp); if(x) rsEpp(x); return; }
  const an=t.closest('[data-rsanul]'); if(an){ rsAnular(an.dataset.rsanul); return; }
});
function rsElegir(v){
  rsS.empTxt=v; const P=rsPersonas(), m=v.match(/·\s*(\d+)\s*$/), q=normTxt(v).trim();
  let p=m?P.find(x=>x.leg===m[1].replace(/^0+/,'')):null;
  if(!p&&/^\d+$/.test(v.trim())) p=P.find(x=>x.leg===v.trim().replace(/^0+/,''));
  if(!p&&q){ const L=P.filter(x=>normTxt(x.nombre)===q); if(L.length===1) p=L[0]; }
  rsS.emp=p||(q?{leg:'',nombre:v.replace(/·.*$/,'').trim().toUpperCase(),tipo:'',sector:'',turno:''}:null);
  if(p){ rsS.empTxt=`${p.nombre} · ${p.leg}`; if(!rsS.puesto&&p.sector&&p.sector!=='SIN SECTOR') rsS.puesto=rsNom(p.sector); }
  // con la persona elegida, los talles declarados se proponen solos
  rsS.cart.forEach(it=>{ const x=RS()&&RS().prendas.find(y=>y.p===it.p); const d=x&&rsDeclarado(rsS.emp,x.p); if(d&&!it.t&&(x.t[d]||0)>0) it.t=d; });
  renderRopaStock();
}
async function rsAccion(accion,body,ok){
  try{ const r=await SRV.ropa(accion,body); if(ok) App.toast(ok); renderRopaStock(); return r; }
  catch(e){ App.toast(e.message,true); renderRopaStock(); return null; }
}
async function rsRegistrar(){
  const e=rsS.emp; if(!e||!e.nombre){ App.toast('Elegí a quién se le entrega',true); return; }
  const items=rsS.cart.filter(i=>i.p||i.t); if(!items.length){ App.toast('Agregá al menos una prenda',true); return; }
  if(items.some(i=>!i.p||!i.t)){ App.toast('Falta elegir el talle de alguna prenda',true); return; }
  if(!rsS.fecha){ App.toast('Elegí la fecha de entrega',true); return; }
  const txt=items.map(i=>`· ${rsNom(i.p)} talle ${rsTal(i.t)}${i.c>1?' ×'+i.c:''}`).join('\n');
  if(!confirm(`Registrar entrega a ${e.nombre}${e.leg?' (legajo '+e.leg+')':''}:\n${txt}\n\nSe descuenta del stock y se descarga el EPP para firmar.`)) return;
  const btn=$('#rs-ok'); if(btn) btn.disabled=true;
  const r=await rsAccion('entrega',{leg:e.leg,nombre:e.nombre,sector:e.sector||'',puesto:rsS.puesto,fecha:rsS.fecha,items:items.map(i=>({p:i.p,t:i.t,c:+i.c||1}))});
  if(!r) return;
  App.toast(`Entrega registrada a ${e.nombre}. Stock actualizado.`);
  const ent=r.entrega; rsS.cart=[{p:'',t:'',c:1}]; rsS.emp=null; rsS.empTxt=''; rsS.puesto=''; rsS.ficha=ent.leg||ent.nombre; renderRopaStock();
  rsEpp(ent);
}
async function rsAnular(id){
  const x=RE().find(y=>y.id===id); if(!x) return;
  const m=prompt(`Anular la entrega a ${x.nombre} del ${dmy(x.fecha)}.\nLas prendas vuelven al stock. Motivo (opcional):`,''); if(m===null) return;
  await rsAccion('anular',{id,motivo:m},'Entrega anulada: las prendas volvieron al stock');
}
function rsAjuste(p0,t0){
  const S=RS(), P=S?S.prendas:[];
  const opt=(v,t,s)=>`<option value="${esc(v)}"${v===s?' selected':''}>${esc(t)}</option>`;
  const dlg=document.createElement('div'); dlg.className='org-modal'; dlg.id='rs-dlg';
  dlg.innerHTML=`<div class="org-mbox"><b>Ingreso o ajuste de stock</b>
    <label>Prenda<select id="rs-a-p">${opt('','Elegí…','')}${P.map(x=>opt(x.p,rsNom(x.p),p0)).join('')}${opt('__nueva','+ Prenda nueva…',p0)}</select></label>
    <label id="rs-a-pnl" style="display:none">Nombre de la prenda nueva<input type="text" id="rs-a-pn" placeholder="ej. GUANTES MOTEADOS"></label>
    <label>Talle<select id="rs-a-t"></select></label>
    <label id="rs-a-tnl" style="display:none">Talle nuevo<input type="text" id="rs-a-tn" placeholder="ej. XL, 44, TALLE UNICO"></label>
    <label>Movimiento<select id="rs-a-m"><option value="1">Ingreso (suma al stock)</option><option value="-1">Baja / ajuste (resta del stock)</option></select></label>
    <label>Cantidad<input type="number" id="rs-a-c" min="1" value="1"></label>
    <label>Motivo<input type="text" id="rs-a-mo" placeholder="ej. llegó pedido del proveedor, conteo físico, prenda fallada"></label>
    <div class="org-mbtn"><button class="btn primary sm" id="rs-a-ok">Guardar</button><button class="btn ghost sm" id="rs-a-x">Cancelar</button></div></div>`;
  document.body.appendChild(dlg);
  const fill=()=>{ const p=$('#rs-a-p').value, x=P.find(y=>y.p===p); $('#rs-a-pnl').style.display=p==='__nueva'?'':'none';
    $('#rs-a-t').innerHTML=(x?rsTsort(x.orden).map(t=>opt(t,`${rsTal(t)} · hay ${x.t[t]||0}`,t0)).join(''):'')+opt('__nuevo','+ Talle nuevo…','');
    tfill(); };
  const tfill=()=>{ $('#rs-a-tnl').style.display=$('#rs-a-t').value==='__nuevo'?'':'none'; };
  $('#rs-a-p').onchange=()=>{ t0=''; fill(); }; $('#rs-a-t').onchange=tfill; fill();
  const close=()=>dlg.remove();
  $('#rs-a-x').onclick=close; dlg.onclick=e=>{ if(e.target===dlg) close(); };
  $('#rs-a-ok').onclick=async()=>{
    const p=$('#rs-a-p').value==='__nueva'?$('#rs-a-pn').value.trim().toUpperCase():$('#rs-a-p').value;
    const t=$('#rs-a-t').value==='__nuevo'?$('#rs-a-tn').value.trim().toUpperCase():$('#rs-a-t').value;
    const c=(+$('#rs-a-c').value||0)*(+$('#rs-a-m').value);
    if(!p||!t||!c){ App.toast('Completá prenda, talle y cantidad',true); return; }
    const r=await rsAccion('stock',{accion:'ajuste',p,t,c,motivo:$('#rs-a-mo').value},`${c>0?'Ingreso':'Baja'} de ${Math.abs(c)} · ${rsNom(p)} ${rsTal(t)}`); if(r) close(); };
}
// Excel de stock: encabezados de talles (TALLE ÚNICO, S, M… o 38, 39…) y una fila por prenda; la columna TOTAL se ignora
async function rsImportar(f){
  try{
    const wb=XLSX.read(await f.arrayBuffer(),{type:'array'}); const out=[];
    const esTalle=v=>{ const x=normTxt(String(v==null?'':v)).trim(); return /^(TALLE UNICO|UNICO|XXS|XS|S|M|L|X{1,5}L|\d{1,2}XL)$/.test(x)||/^\d{2}$/.test(x); };
    for(const sn of wb.SheetNames){ const rows=XLSX.utils.sheet_to_json(wb.Sheets[sn],{header:1,raw:true,defval:null}); let head=null, g=-1;
      for(const r of rows){ if(!r) continue; const cells=r.slice(1);
        if(cells.filter(esTalle).length>=1&&!String(r[0]||'').trim()&&cells.some(v=>v!=null&&v!=='')){ head=r.map((v,j)=>j&&esTalle(v)?normTxt(String(v)).trim():null); g++; continue; }
        const name=normTxt(String(r[0]||'')).replace(/\s+/g,' ').trim(); if(!head||!name||/^TOTAL/.test(name)) continue;
        const t={}, orden=[]; head.forEach((h,j)=>{ if(!h) return; const v=r[j]; if(v==null||v==='') return; const n=Math.round(+v); if(!isFinite(n)) return; t[h]=Math.max(0,n); orden.push(h); });
        if(orden.length) out.push({p:name,g,orden,t}); }
      if(out.length) break; }
    if(!out.length){ App.toast('No reconocí el Excel de stock: necesito prendas en la columna A y talles en el encabezado.',true); return; }
    const S=RS(), antes=S?S.prendas.reduce((a,x)=>a+rsTot(x),0):0, nuevo=out.reduce((a,x)=>a+Object.values(x.t).reduce((b,c)=>b+c,0),0);
    if(S&&S.prendas.length&&!confirm(`El stock actual (${antes} unidades) se reemplaza por el del Excel: ${out.length} prendas, ${nuevo} unidades.\nEl historial de entregas no se toca. ¿Seguimos?`)) return;
    await rsAccion('stock',{accion:'importar',prendas:out,file:f.name},`Stock cargado: ${out.length} prendas, ${nuevo.toLocaleString('es-AR')} unidades`);
  }catch(e){ App.toast('No se pudo leer el Excel: '+e.message,true); }
}

/* ---------------- EPP (Word para firmar) ---------------- */
async function rsJSZip(){
  if(typeof JSZip!=='undefined') return true;
  try{ await new Promise((ok,mal)=>{ const sc=document.createElement('script'); sc.src='https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js'; sc.onload=ok; sc.onerror=mal; document.head.appendChild(sc); }); }catch(e){}
  if(typeof JSZip==='undefined'){ App.toast('No se pudo descargar la librería para armar el Word. Revisá la conexión y probá de nuevo.',true); return false; }
  return true;
}
const rsX=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
async function rsEpp(x){
  if(!await rsJSZip()) return;
  try{
    const r=await fetch('/api/modelos/entrega_epp',{credentials:'same-origin'}); if(!r.ok) throw new Error('No se pudo bajar el modelo del EPP');
    const z=await JSZip.loadAsync(await r.arrayBuffer()); let xml=await z.file('word/document.xml').async('string');
    xml=xml.replace('{{NOMBRE}}',rsX(x.nombre)).replace('{{LEGAJO}}',rsX(x.leg||'')).replace('{{PUESTO}}',rsX(x.puesto||''));
    const i=xml.indexOf('{{PROD}}'), a=Math.max(xml.lastIndexOf('<w:tr ',i),xml.lastIndexOf('<w:tr>',i)), b=xml.indexOf('</w:tr>',i)+7;
    if(i<0||a<0) throw new Error('El modelo del EPP no tiene la fila de prendas');
    const row=xml.slice(a,b).replace(/ w14:(paraId|textId)="[^"]*"/g,'');
    const filas=x.items.map((it,k)=>row.replace('{{N}}',k+1).replace('{{PROD}}',rsX(rsEppNom(it.p))).replace('{{TALLE}}',rsX(rsTal(it.t)))
      .replace('{{CERT}}',/^ZAPATO/.test(it.p)?'SI':'').replace('{{CANT}}',it.c).replace('{{FECHA}}',dmy(x.fecha))).join('');
    xml=xml.slice(0,a)+filas+xml.slice(b);
    z.file('word/document.xml',xml);
    const blob=await z.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
    const el=document.createElement('a'); el.href=URL.createObjectURL(blob);
    el.download=`EPP - ${x.nombre.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[\\/:*?"<>|,]+/g,'').trim()} - ${dmy(x.fecha).replace(/\//g,'-')}.docx`;
    document.body.appendChild(el); el.click(); setTimeout(()=>{ URL.revokeObjectURL(el.href); el.remove(); },1500);
    App.toast('EPP descargado: imprimilo para la firma');
  }catch(e){ App.toast(e.message,true); }
}

/* ---------------- reportes Excel ---------------- */
const RS_F={sin:'FFFECACA',poco:'FFFEF3C7',ok:'FFDCFCE7',na:'FFF1F5F9',head:'FF0F172A'};
async function rsReporte(){
  if(typeof ExcelJS==='undefined'){ App.toast('No cargó la librería de Excel. Recargá la página.',true); return; }
  const S=RS(); if(!S) return; const wb=new ExcelJS.Workbook(); wb.creator='Panel RRHH I.Casanova';
  const fill=c=>({type:'pattern',pattern:'solid',fgColor:{argb:c}}), bd={top:{style:'thin',color:{argb:'FFCBD5E1'}},left:{style:'thin',color:{argb:'FFCBD5E1'}},bottom:{style:'thin',color:{argb:'FFCBD5E1'}},right:{style:'thin',color:{argb:'FFCBD5E1'}}};
  const A=rsAlertas(), sin=A.filter(a=>a.e==='sin'), poco=A.filter(a=>a.e==='poco'), tot=S.prendas.reduce((a,x)=>a+rsTot(x),0);
  // hoja 1: stock por prenda y talle, con colores
  const ws=wb.addWorksheet('Stock',{views:[{state:'frozen',ySplit:4}]});
  ws.addRow(['Control de stock de indumentaria · CD Isidro Casanova']).font={bold:true,size:14};
  ws.addRow([`Al ${dmy(hoy())} · ${tot.toLocaleString('es-AR')} unidades · ${sin.length} talle(s) sin stock · ${poco.length} con poco stock (mínimo general: ${S.umbral!=null?S.umbral:10})`]).font={color:{argb:'FF475569'}};
  ws.addRow([]);
  let maxC=2;
  rsGrupos().forEach((G,gi)=>{
    const h=ws.addRow(['Prenda',...G.talles.map(rsTal),'Total','Mínimo']); h.eachCell(c=>{ c.font={bold:true,color:{argb:'FFFFFFFF'}}; c.fill=fill(RS_F.head); c.alignment={horizontal:'center'}; c.border=bd; });
    maxC=Math.max(maxC,G.talles.length+3);
    G.P.forEach(x=>{ const r=ws.addRow([rsNom(x.p),...G.talles.map(t=>t in x.t?x.t[t]:'—'),rsTot(x),rsUmb(x)]);
      r.getCell(1).font={bold:true};
      G.talles.forEach((t,j)=>{ const c=r.getCell(j+2); c.alignment={horizontal:'center'}; c.fill=fill(t in x.t?RS_F[rsEst(x.t[t],x)]:RS_F.na); if(!(t in x.t)) c.font={color:{argb:'FF94A3B8'}}; });
      r.getCell(G.talles.length+2).font={bold:true}; r.eachCell({includeEmpty:true},c=>{ c.border=bd; }); });
    ws.addRow([]); });
  ws.addRow(['Referencias:']).font={bold:true};
  [['Sin stock',RS_F.sin],['Poco stock (igual o menos que el mínimo)',RS_F.poco],['Stock suficiente',RS_F.ok],['Talle que no se maneja para esa prenda',RS_F.na]].forEach(([t,c])=>{ const r=ws.addRow(['',t]); r.getCell(1).fill=fill(c); r.getCell(1).border=bd; });
  ws.getColumn(1).width=30; for(let j=2;j<=maxC;j++) ws.getColumn(j).width=9;
  // hoja 2: lo que falta o queda poco
  const wf=wb.addWorksheet('Faltantes y poco stock',{views:[{state:'frozen',ySplit:1}]});
  const hf=wf.addRow(['Prenda','Talle','Stock','Mínimo','Situación','Prenda: total en stock']); hf.eachCell(c=>{ c.font={bold:true,color:{argb:'FFFFFFFF'}}; c.fill=fill(RS_F.head); c.border=bd; });
  A.forEach(a=>{ const x=S.prendas.find(y=>y.p===a.p), r=wf.addRow([rsNom(a.p),rsTal(a.t),a.q,a.min,a.e==='sin'?'SIN STOCK':'POCO STOCK',rsTot(x)]);
    r.eachCell(c=>{ c.border=bd; }); r.getCell(5).fill=fill(RS_F[a.e]); r.getCell(5).font={bold:true}; });
  if(!A.length) wf.addRow(['No hay talles sin stock ni por debajo del mínimo.']);
  const sinNada=S.prendas.filter(x=>!rsTot(x));
  if(sinNada.length){ wf.addRow([]); wf.addRow(['Prendas sin stock en ningún talle']).font={bold:true,color:{argb:'FFB91C1C'}}; sinNada.forEach(x=>wf.addRow([rsNom(x.p)])); }
  [30,12,9,9,14,20].forEach((w,j)=>wf.getColumn(j+1).width=w);
  // hoja 3: entregas registradas
  const we=wb.addWorksheet('Entregas',{views:[{state:'frozen',ySplit:1}]}); rsHojaEntregas(we,RE(),fill,bd);
  // hoja 4: movimientos (ingresos, bajas, entregas)
  const wm=wb.addWorksheet('Movimientos',{views:[{state:'frozen',ySplit:1}]});
  const hm=wm.addRow(['Fecha y hora','Movimiento','Prenda','Talle','Cantidad','Detalle','Usuario']); hm.eachCell(c=>{ c.font={bold:true,color:{argb:'FFFFFFFF'}}; c.fill=fill(RS_F.head); });
  (S.movs||[]).slice().reverse().forEach(m=>wm.addRow([fmtAt(m.at),{importar:'Carga de Excel',ingreso:'Ingreso',baja:'Baja / ajuste',entrega:'Entrega',anulacion:'Anulación de entrega'}[m.tipo]||m.tipo,m.p?rsNom(m.p):'',m.t?rsTal(m.t):'',m.c,(m.tipo==='importar'?[m.ref,m.motivo]:m.tipo==='entrega'?['a '+m.motivo]:m.tipo==='anulacion'?['entrega anulada'+(m.motivo?': '+m.motivo:'')]:[m.motivo]).filter(Boolean).join(' · '),m.by]));
  [17,20,28,9,10,40,20].forEach((w,j)=>wm.getColumn(j+1).width=w);
  await rsBajar(wb,`stock_indumentaria_${hoy()}.xlsx`); App.toast('Reporte de stock descargado');
}
function rsHojaEntregas(ws,E,fill,bd){
  const h=ws.addRow(['Fecha','Legajo','Apellido y nombre','Puesto','Prenda','Talle','Cantidad','Cargó','Estado']); h.eachCell(c=>{ c.font={bold:true,color:{argb:'FFFFFFFF'}}; c.fill=fill(RS_F.head); c.border=bd; });
  E.slice().sort((a,b)=>b.fecha.localeCompare(a.fecha)).forEach(x=>x.items.forEach(i=>{ const r=ws.addRow([dmy(x.fecha),x.leg?+x.leg:'',x.nombre,x.puesto||'',rsNom(i.p),rsTal(i.t),i.c,x.by||'',x.anulada?'Anulada':'Entregada']);
    if(x.anulada) r.font={color:{argb:'FF94A3B8'},strike:true}; }));
  [11,9,32,30,28,9,9,20,11].forEach((w,j)=>ws.getColumn(j+1).width=w);
}
async function rsHistExcel(){
  if(typeof ExcelJS==='undefined'){ App.toast('No cargó la librería de Excel. Recargá la página.',true); return; }
  const L=rsFiltrar(); if(!L.length){ App.toast('No hay entregas para descargar',true); return; }
  const wb=new ExcelJS.Workbook(), fill=c=>({type:'pattern',pattern:'solid',fgColor:{argb:c}}), bd={};
  rsHojaEntregas(wb.addWorksheet('Entregas',{views:[{state:'frozen',ySplit:1}]}),L,fill,bd);
  await rsBajar(wb,`entregas_indumentaria${rsS.hq?'_'+normTxt(rsS.hq).replace(/[^A-Z0-9]+/g,'_'):''}_${hoy()}.xlsx`); App.toast('Historial descargado');
}
async function rsBajar(wb,name){ const buf=await wb.xlsx.writeBuffer(); const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})); a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },1500); }

const _ovRs=App.onView; App.onView=(id,f)=>{ _ovRs(id,f); if(id==='v-ropa'){ renderRopaStock(); if(typeof fotosCargar==='function'&&!FOTOS.cargado) fotosCargar().then(()=>{ if(FOTOS.set.size) renderRopaStock(); }); } };
