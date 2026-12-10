// ===================== ORGANIGRAMA + FOTOS DEL PERSONAL =====================
// Fotos: se cargan desde el Excel "Nómina con foto" (legajo, nombre, foto). En el navegador se recortan al cuadrado
// sobre la cara, se agrandan a 120 px y se aclaran un poco (vienen chicas y oscuras); se guardan en el servidor.
// Organigrama: se carga el Excel del organigrama (turnos en la fila 1, sectores en la 2, niveles en la columna A)
// y se dibuja prolijo, con la foto de cada persona (la de su legajo; si no está en la nómina, la que trae el organigrama).
let FOTOS={v:0,set:new Set(),meta:{},puede:false,cargado:false};
const ORG_NIV_ORD=['JEFE','RESPONSABLE','GERENTE','SUPERVISOR','COORDINADOR','SELECCION','LIDER','ENCARGADO','AUXILIAR','TECNIC'];
const orgSlug=s=>'org-'+normTxt(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60);
const fotoUrl=k=>FOTOS.set.has(String(k))?`/api/fotos/${encodeURIComponent(k)}?v=${FOTOS.v}`:'';
function fotoInic(n){ const p=String(n||'').replace(/\(.*?\)/g,'').split(/[ ,]+/).filter(Boolean); return ((p[0]||'')[0]||'')+((p[1]||'')[0]||''); }
// avatar: la foto si existe; si no, las iniciales
function fotoAv(k,nombre,cls,zoom){ const u=fotoUrl(k); return u?`<img class="${cls||'fx-av'}${zoom?' fx-zoom':''}" src="${u}" alt="" loading="lazy"${zoom?` data-fn="${esc(nombre)}" data-fl="${esc(k)}" title="Ver foto"`:''} onerror="this.outerHTML='<span class=&quot;${cls||'fx-av'} fx-ini&quot;>${esc(fotoInic(nombre))}</span>'">`:`<span class="${cls||'fx-av'} fx-ini">${esc(fotoInic(nombre))}</span>`; }
async function fotosCargar(force){
  if(FOTOS.cargado&&!force) return; FOTOS.cargado=true;
  if(!(window.SRV&&SRV.mode==='online')) return;
  try{ const r=await fetch('/api/fotos',{credentials:'same-origin'}); if(r.ok){ const j=await r.json(); FOTOS.v=j.v; FOTOS.set=new Set(j.claves||[]); FOTOS.meta=j.meta||{}; FOTOS.puede=!!j.puede_cargar; } }catch(e){}
}
// recorte centrado al cuadrado (la cara está en el centro), agrandado y con un poco más de luz y contraste
async function fotoProc(buf,ext){
  const blob=new Blob([buf],{type:ext==='png'?'image/png':'image/jpeg'}), bmp=await createImageBitmap(blob);
  const w=bmp.width, h=bmp.height, lado=Math.min(w,h), sx=(w-lado)/2, sy=h>w?(h-lado)*0.25:0, S=lado>=200?240:120;
  const c=document.createElement('canvas'); c.width=S; c.height=S; const x=c.getContext('2d');
  x.imageSmoothingEnabled=true; x.imageSmoothingQuality='high';
  x.filter='brightness(1.1) contrast(1.12) saturate(1.08)';
  x.drawImage(bmp,sx,sy,lado,lado,0,0,S,S);
  return c.toDataURL('image/jpeg',0.86);
}
async function fotosSubir(fotos,meta){
  const ks=Object.keys(fotos); let tot=0;
  for(let i=0;i<ks.length;i+=60){ const f={},m={}; ks.slice(i,i+60).forEach(k=>{ f[k]=fotos[k]; if(meta[k]) m[k]=meta[k]; });
    const r=await fetch('/api/fotos',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({fotos:f,meta:m})});
    if(!r.ok) throw new Error((await r.json().catch(()=>({}))).detail||'No se pudieron guardar las fotos'); tot+=(await r.json()).cargadas; }
  await fotosCargar(true); return tot;
}
const cellTxt=v=>v==null?'':typeof v==='object'?(v.richText?v.richText.map(t=>t.text).join(''):v.text||v.result||''):String(v);
// Excel "Nómina con foto": legajo, apellido y nombre, foto (una por fila)
async function fotosImportar(file){
  try{
    App.toast('Leyendo las fotos…');
    const wb=new ExcelJS.Workbook(); await wb.xlsx.load(await file.arrayBuffer()); const ws=wb.worksheets[0];
    let hr=0, cL=0, cN=0;
    ws.eachRow((row,r)=>{ if(hr) return; row.eachCell((c,k)=>{ const t=normTxt(cellTxt(c.value)); if(/CODIGO DE EMPLEADO|^LEGAJO/.test(t)) cL=k; if(/APELLIDO/.test(t)) cN=k; }); if(cL&&cN) hr=r; });
    if(!hr) throw new Error('No encontré las columnas de legajo y apellido y nombre');
    const fotos={}, meta={}; let n=0, sin=0;
    for(const im of ws.getImages()){
      const r=Math.floor(im.range.tl.nativeRow!=null?im.range.tl.nativeRow:im.range.tl.row)+1; if(r<=hr) continue;
      const leg=cellTxt(ws.getCell(r,cL).value).replace(/\D/g,'').replace(/^0+/,''), nom=cellTxt(ws.getCell(r,cN).value).trim();
      const media=wb.getImage(im.imageId); if(!leg||!media||!media.buffer||media.buffer.byteLength<200){ sin++; continue; }
      try{ fotos[leg]=await fotoProc(media.buffer,media.extension); meta[leg]={n:nom}; n++; }catch(e){ sin++; }
    }
    if(!n) throw new Error('El archivo no trae fotos');
    const tot=await fotosSubir(fotos,meta);
    App.toast(`Fotos cargadas: ${tot}${sin?` · ${sin} sin foto o ilegibles`:''}`); renderOrg();
  }catch(e){ console.warn(e); App.toast('No se pudieron cargar las fotos: '+e.message,true); }
}

// ---------- organigrama ----------
function orgCandidatos(){ // nombre normalizado → legajo (nómina, fotos, eventuales)
  const L=[], add=(leg,n)=>{ if(leg&&n) L.push({leg:String(leg).replace(/^0+/,''),n,t:normTxt(n).replace(/[^A-Z ]/g,' ').split(/\s+/).filter(Boolean)}); };
  try{ nmRows().forEach(r=>add(r.leg,r.nombre)); }catch(e){}
  Object.entries(FOTOS.meta||{}).forEach(([k,m])=>{ if(/^\d+$/.test(k)) add(k,m.n); });
  ((DB.ant&&DB.ant.rows)||[]).forEach(r=>add(r.legajo,r.nombre));
  return L;
}
function orgBuscar(C,nombre){ const t=normTxt(nombre).replace(/[^A-Z ]/g,' ').split(/\s+/).filter(w=>w.length>1); if(!t.length) return '';
  const ok=C.filter(c=>t.every(w=>c.t.some(x=>x===w||x.startsWith(w)))), legs=[...new Set(ok.map(c=>c.leg))]; return legs.length===1?legs[0]:''; }
function orgLimpiar(v){ // "Walter Chaparro (Congelados)" → nombre + nota
  let s=String(v||'').replace(/\s+/g,' ').trim(); const notas=[]; s=s.replace(/\(([^)]*)\)/g,(m,x)=>{ if(x.trim()) notas.push(x.trim()); return ''; });
  const p=s.split('/'); s=p[0]; p.slice(1).forEach(x=>{ if(x.trim()) notas.push(x.trim()); });
  return {nombre:s.replace(/\s+/g,' ').trim(),nota:notas.join(' / ')}; }
async function orgImportar(file){
  try{
    const wb=new ExcelJS.Workbook(); await wb.xlsx.load(await file.arrayBuffer()); const ws=wb.worksheets[0];
    const merges=(ws.model.merges||[]).map(m=>{ const [a,b]=m.split(':'), A=ws.getCell(a), B=ws.getCell(b||a); return {r1:A.row,c1:A.col,r2:B.row,c2:B.col}; });
    const rango=(r,c)=>merges.find(m=>r>=m.r1&&r<=m.r2&&c>=m.c1&&c<=m.c2)||{r1:r,c1:c,r2:r,c2:c};
    const fila=r=>{ const o=[]; ws.getRow(r).eachCell((c,k)=>{ const g=rango(r,k); if(g.r1!==r||g.c1!==k) return; const t=cellTxt(c.value).trim(); if(t) o.push(Object.assign({t},g)); }); return o; };
    const turnos=fila(1).map(x=>({t:x.t,c1:x.c1,c2:x.c2,sectores:[]}));
    if(!turnos.length) throw new Error('No encontré los turnos en la primera fila');
    const tDe=c=>turnos.find(t=>c>=t.c1&&c<=t.c2)||turnos.slice().sort((a,b)=>Math.abs(a.c1-c)-Math.abs(b.c1-c))[0];
    fila(2).forEach(x=>{ const t=tDe(x.c1); if(t) t.sectores.push({s:x.t,c1:x.c1,c2:x.c2}); });
    // fotos que trae el organigrama (para quien no está en la nómina con foto)
    const imgs=ws.getImages().map(im=>({r:Math.floor(im.range.tl.nativeRow!=null?im.range.tl.nativeRow:im.range.tl.row)+1,c:Math.floor(im.range.tl.nativeCol!=null?im.range.tl.nativeCol:im.range.tl.col)+1,id:im.imageId}));
    const C=orgCandidatos(), personas=[], niveles=[], fotosOrg={}, metaOrg={};
    for(let r=3;r<=ws.rowCount;r++){
      const lab=cellTxt(ws.getCell(r,1).value).trim(); if(!lab) continue;
      niveles.push(lab);
      for(const x of fila(r)){ if(x.c1===1) continue; if(x.r1!==r) continue;
        const {nombre,nota}=orgLimpiar(x.t); if(!nombre) continue;
        const t=tDe(x.c1), s=(t.sectores.find(q=>x.c1>=q.c1&&x.c1<=q.c2)||{}).s||'';
        const leg=orgBuscar(C,nombre); let foto=leg||'';
        if(!leg){ // foto del organigrama: la que está pegada a la izquierda del nombre, debajo, o en la fila de arriba
          const k=orgSlug(nombre);
          if(fotosOrg[k]||FOTOS.set.has(k)) foto=k;
          else { const im=imgs.find(i=>i.r===r&&i.c===x.c1-1)||imgs.find(i=>i.r===x.r2+1&&i.c>=x.c1&&i.c<=x.c2)||imgs.find(i=>i.r===r&&i.c>=x.c1-2&&i.c<x.c1)||imgs.find(i=>i.r===r-1&&i.c>=x.c1-1&&i.c<x.c1);
            if(im){ const md=wb.getImage(im.id); if(md&&md.buffer){ foto=k; try{ fotosOrg[foto]=await fotoProc(md.buffer,md.extension); metaOrg[foto]={n:nombre}; }catch(e){ foto=''; } } } } }
        const ya=personas.find(p=>p.nombre===nombre&&p.nivel===lab&&p.turno===t.t);
        if(ya){ if(nota&&!ya.nota.includes(nota)) ya.nota=[ya.nota,nota].filter(Boolean).join(' · '); if(s&&ya.sector!==s) ya.sector2=s; continue; }
        personas.push({id:Math.random().toString(36).slice(2,9),nombre,nota,nivel:lab,turno:t.t,sector:s,leg,foto}); }
    }
    if(!personas.length) throw new Error('No encontré personas debajo de los turnos');
    if(Object.keys(fotosOrg).length) await fotosSubir(fotosOrg,metaOrg);
    DB.org={file:file.name,at:new Date().toISOString(),turnos:turnos.map(t=>({t:t.t,sectores:t.sectores.map(s=>s.s)})),niveles,personas,ov:(DB.org&&DB.org.ov)||{},add:(DB.org&&DB.org.add)||[]};
    // Franco Falcon es coordinador (pedido de RRHH): se aplica si nadie lo corrigió a mano
    const coordN=niveles.find(n=>/COORD/.test(normTxt(n))); if(coordN) personas.filter(p=>/^FRANCOFALCON$|^FALCONFRANCO$/.test(normTxt(p.nombre).replace(/[^A-Z]/g,''))).forEach(p=>{ const k=orgK(p); if(!DB.org.ov[k]) DB.org.ov[k]={nivel:coordN}; });
    await persist(); renderOrg();
    const sinLeg=personas.filter(p=>!p.leg).map(p=>p.nombre);
    App.toast(`Organigrama cargado: ${personas.length} personas${sinLeg.length?` · sin legajo en la nómina: ${sinLeg.join(', ')}`:''}`);
  }catch(e){ console.warn(e); App.toast('No se pudo leer el organigrama: '+e.message,true); }
}
const orgTitulo=s=>String(s||'').toLowerCase().replace(/(^|[\s(/-])(\p{L})/gu,(m,a,b)=>a+b.toUpperCase());
// correcciones hechas a mano (nivel, turno, sector, legajo, nota): se guardan por persona y sobreviven a una nueva carga del Excel
const orgK=p=>normTxt(p.nombre).replace(/[^A-Z]/g,'')+'|'+normTxt(p.turno0||p.turno).replace(/[^A-Z]/g,'');
// ajustes pedidos por RRHH: valen aunque el Excel no los traiga y se pueden pisar a mano desde la tarjeta
const orgNk=n=>normTxt(n).replace(/[^A-Z]/g,'');
// áreas de apoyo que no vienen en el Excel del depósito (pedido de RRHH)
const ORG_AREAS=[{t:'RECURSOS HUMANOS',sectores:['Recursos Humanos','Inplant']},{t:'SEGURIDAD E HIGIENE',sectores:[]}];
const orgTurnosAll=O=>O.turnos.concat(ORG_AREAS.filter(a=>!O.turnos.some(t=>normTxt(t.t)===normTxt(a.t))));
function orgDefaults(O,L){
  const coord=O.niveles.find(n=>/COORD/.test(normTxt(n))); if(!coord) return L;
  const tM=O.turnos.find(t=>/MANANA/.test(normTxt(t.t).replace(/Ñ/g,'N')));
  const secDe=(t,re)=>t&&(t.sectores||[]).find(x=>re.test(normTxt(x)))||'';
  const es=(p,a,b)=>{ const k=orgNk(p.nombre); return k===a+b||k===b+a; };
  L=L.map(p=>{ if(es(p,'FRANCO','FALCON')) return Object.assign({},p,{nivel:coord});
    if(es(p,'CLAUDIO','QUINTERO')) return Object.assign({},p,{nombre:'Claudio Quinteros',leg:p.leg||'181572',foto:p.foto||'181572'});   // el apellido es Quinteros
    if(es(p,'WALTER','CHAPARRO')&&tM&&p.turno===tM.t) return Object.assign({},p,{nivel:coord,nota:'Refrigerados'});
    return p; });
  const jefe=O.niveles.find(n=>/JEFE|RESPONS/.test(normTxt(n)))||'Jefe/Responsable', sup=O.niveles.find(n=>/SUPERV/.test(normTxt(n)))||'Supervisores';
  const ya=(a,b)=>L.some(p=>{ const k=orgNk(p.nombre); return k.includes(a)&&k.includes(b); });
  [['Joaquín Oliva','OLIVA','JOAQUIN',sup,'RECURSOS HUMANOS','Recursos Humanos','','211945'],
   ['Ariel Flores Valdez','FLORES','ARIEL',coord,'RECURSOS HUMANOS','Recursos Humanos','','230023'],
   ['Guadalupe Maamari','MAAMARI','GUADALUPE','Selección','RECURSOS HUMANOS','Recursos Humanos','','236611'],
   ['Rubén Campos','CAMPOS','RUBEN',coord,'RECURSOS HUMANOS','Inplant','','232456','GLD/Carrefour'],
   ['Gabriel De Masi','MASI','GABRIEL',jefe,'SEGURIDAD E HIGIENE','','',''],
   ['Diego Stein','STEIN','DIEGO',sup,'SEGURIDAD E HIGIENE','','',''],
   ['Aylén Vivone','VIVONE','AYLEN','Auxiliares','SEGURIDAD E HIGIENE','','','236065']]
   // rol: otro título para esa fila (ej. Rubén Campos, Inplant GLD/Carrefour, a la altura de los coordinadores)
   .forEach(([nombre,a,b,nivel,turno,sector,nota,leg,rol])=>{ if(!ya(a,b)) L.push({id:'def-'+orgNk(nombre).toLowerCase(),nombre,nota,nivel,turno,sector,leg,foto:leg,externo:!leg,rol}); });
  if(tM&&!L.some(p=>orgNk(p.nombre).includes('PENNACINO'))) L.push({id:'def-pennacino',nombre:'Sergio Pennacino',nota:'Congelados',nivel:coord,turno:tM.t,sector:secDe(tM,/CONGEL/)||secDe(tM,/REFRI/),leg:'199125',foto:'199125'});
  return L;
}
function orgPersonas(){ const O=DB.org; if(!O) return []; const ov=O.ov||{};
  const base=orgDefaults(O,O.personas.concat(O.add||[]));
  return base.map(p=>{ const o=ov[orgK(p)]; if(!o) return p; if(o.quitar) return null;
    const q=Object.assign({},p,{turno0:p.turno},o); if(o.leg!=null&&o.leg!==p.leg) q.foto=o.leg||p.foto; return q; }).filter(Boolean); }
const orgNiveles=O=>[...new Set(O.niveles.concat(orgDefaults(O,[]).map(p=>p.nivel),(O.add||[]).map(p=>p.nivel)))].sort((a,b)=>{ const i=x=>{ const n=normTxt(x); const k=ORG_NIV_ORD.findIndex(w=>n.includes(w)); return k<0?99:k; }; return i(a)-i(b); });
function renderOrg(){
  const el=$('#org-body'); if(!el) return;
  const O=DB.org, ed=canEditMod('organigrama');
  const cab=`<div class="org-tools">${O?`<span class="muted">${esc(O.file||'')} · ${fmtAt(O.at)} · ${orgPersonas().length} personas${ed?' · tocá una tarjeta para corregirla':''}</span>`:'<span class="muted">Todavía no se cargó el organigrama.</span>'}
    <span style="flex:1"></span>
    ${ed?'<label class="btn ghost sm" style="cursor:pointer">Cargar organigrama (Excel)<input type="file" id="org-file" accept=".xlsx" hidden></label>':''}
    ${FOTOS.puede?'<label class="btn ghost sm" style="cursor:pointer" title="Excel con legajo, apellido y nombre y foto">Cargar fotos (Nómina con foto)<input type="file" id="org-fotos" accept=".xlsx" hidden></label>':''}
    ${O&&ed?'<button class="btn ghost sm" id="org-add">Agregar persona</button>':''}
    ${O?'<button class="btn ghost sm" id="org-print">Imprimir</button>':''}</div>`;
  if(!O){ el.innerHTML=cab+`<div class="empty">Cargá el Excel del organigrama: turnos en la primera fila, sectores en la segunda y los niveles (Jefe/Responsable, Supervisores, Coordinadores) en la primera columna.</div>`; return; }
  const niv=orgNiveles(O), P0=orgPersonas();
  const card=p=>`<div class="org-card${p.leg?'':' ext'}${ed?' ed':''}" data-orgk="${esc(orgK(p))}" title="${esc(p.nombre)}${p.leg?' · legajo '+p.leg:''}">${fotoAv(p.foto,p.nombre,'org-av')}
      <div class="org-tx"><b>${esc(orgTitulo(p.nombre))}</b>${p.nota?`<small class="org-nota">${esc(p.nota)}</small>`:''}${p.leg?`<small>Leg. ${esc(p.leg)}</small>`:/carrefour/i.test(p.nota)?'':'<small>Sin legajo</small>'}</div></div>`;
  // cada turno/área es un bloque; cada sector una columna. Los niveles van en la misma fila en todas las columnas del bloque
  const bloques=orgTurnosAll(O).map(t=>{ const P=P0.filter(p=>p.turno===t.t); if(!P.length) return '';
    const secs=(t.sectores||[]).slice(); const gen=P.filter(p=>!p.sector||!secs.includes(p.sector));
    const colsS=(gen.length?[{s:'',L:gen}]:[]).concat(secs.map(s=>({s,L:P.filter(p=>p.sector===s)}))).filter(c=>c.L.length);
    const nivB=niv.filter(n=>P.some(p=>p.nivel===n)), cab=secs.length?1:0;
    return `<section class="org-blk"><header class="org-th">${esc(orgTitulo(t.t).replace(/ (E|Y|De|Del) /g,m=>m.toLowerCase()))}</header><div class="org-cols" style="grid-template-columns:repeat(${colsS.length},240px);grid-template-rows:repeat(${nivB.length+cab},auto)">${colsS.map(c=>{ let hay=false;
      return `<div class="org-scol" style="grid-row:1 / span ${nivB.length+cab}">${cab?`<div class="org-sh${c.s?'':' gen'}">${esc(c.s||'General')}</div>`:''}
        ${nivB.map(n=>{ const L=c.L.filter(p=>p.nivel===n); if(!L.length) return '<div class="org-niv vacio"></div>'; const link=hay; hay=true;
          const rol=L.every(p=>p.rol)?L[0].rol:orgTitulo(n);
          return `<div class="org-niv">${link?'<div class="org-link"></div>':''}<div class="org-nl">${esc(rol)}</div><div class="org-cards">${L.map(card).join('')}</div></div>`; }).join('')}
      </div>`; }).join('')}</div></section>`; }).join('');
  el.innerHTML=cab+`<div class="org-wrap">${bloques}</div><div id="org-dlg"></div>`;
}
function orgEditar(k){
  const O=DB.org, p=orgPersonas().find(x=>orgK(x)===k); if(!p) return;
  const TT=orgTurnosAll(O), t0=TT.find(t=>t.t===p.turno)||TT[0];
  const opt=(v,t,sel)=>`<option value="${esc(v)}"${v===sel?' selected':''}>${esc(t)}</option>`;
  $('#org-dlg').innerHTML=`<div class="org-modal"><div class="org-mbox"><b>${esc(orgTitulo(p.nombre))}</b>
    <label>Nivel<select id="org-e-niv">${orgNiveles(O).map(n=>opt(n,orgTitulo(n),p.nivel)).join('')}</select></label>
    <label>Turno / área<select id="org-e-tur">${TT.map(t=>opt(t.t,orgTitulo(t.t),p.turno)).join('')}</select></label>
    <label>Sector<select id="org-e-sec">${opt('','General',p.sector)}${(t0.sectores||[]).map(s=>opt(s,s,p.sector)).join('')}</select></label>
    <label>Legajo<input type="text" id="org-e-leg" value="${esc(p.leg||'')}" placeholder="vacío si no está en la nómina"></label>
    <label>Nota<input type="text" id="org-e-nota" value="${esc(p.nota||'')}" placeholder="ej. Congelados, Carrefour"></label>
    <div class="org-mbtn"><button class="btn primary sm" data-orgsave="${esc(k)}">Guardar</button><button class="btn ghost sm" data-orgquitar="${esc(k)}">Quitar del organigrama</button><button class="btn ghost sm" id="org-e-x">Cancelar</button></div></div></div>`;
  $('#org-e-tur').onchange=e=>{ const t=orgTurnosAll(O).find(x=>x.t===e.target.value); $('#org-e-sec').innerHTML=opt('','General','')+((t&&t.sectores)||[]).map(s=>opt(s,s,'')).join(''); };
}
function orgAlta(){
  const O=DB.org, TT=orgTurnosAll(O), t0=TT[0]||{sectores:[]};
  const opt=(v,t)=>`<option value="${esc(v)}">${esc(t)}</option>`;
  $('#org-dlg').innerHTML=`<div class="org-modal"><div class="org-mbox"><b>Agregar persona al organigrama</b>
    <label>Apellido y nombre<input type="text" id="org-a-nom" placeholder="ej. Sergio Pennacino"></label>
    <label>Nivel<select id="org-e-niv">${orgNiveles(O).map(n=>opt(n,orgTitulo(n))).join('')}</select></label>
    <label>Turno / área<select id="org-e-tur">${TT.map(t=>opt(t.t,orgTitulo(t.t))).join('')}</select></label>
    <label>Sector<select id="org-e-sec">${opt('','General')}${(t0.sectores||[]).map(s=>opt(s,s)).join('')}</select></label>
    <label>Legajo<input type="text" id="org-e-leg" placeholder="se busca solo por el nombre si lo dejás vacío"></label>
    <label>Nota<input type="text" id="org-e-nota" placeholder="ej. Congelados"></label>
    <div class="org-mbtn"><button class="btn primary sm" id="org-a-ok">Agregar</button><button class="btn ghost sm" id="org-e-x">Cancelar</button></div></div></div>`;
  $('#org-e-tur').onchange=e=>{ const t=TT.find(x=>x.t===e.target.value); $('#org-e-sec').innerHTML=opt('','General')+((t&&t.sectores)||[]).map(s=>opt(s,s)).join(''); };
}
async function orgAgregar(){
  const nombre=$('#org-a-nom').value.replace(/\s+/g,' ').trim(); if(!nombre){ App.toast('Escribí el nombre',true); return; }
  const leg=$('#org-e-leg').value.replace(/\D/g,'').replace(/^0+/,'')||orgBuscar(orgCandidatos(),nombre);
  const O=DB.org; O.add=(O.add||[]).concat([{id:'a'+Date.now().toString(36),nombre,nota:$('#org-e-nota').value.trim(),nivel:$('#org-e-niv').value,turno:$('#org-e-tur').value,sector:$('#org-e-sec').value,leg,foto:leg||''}]);
  await persist(); $('#org-dlg').innerHTML=''; renderOrg(); App.toast(leg?`Agregado (legajo ${leg})`:'Agregado sin legajo');
}
async function orgGuardarOv(k,o){ const O=DB.org; O.ov=Object.assign({},O.ov||{},{[k]:Object.assign({},(O.ov||{})[k]||{},o)}); await persist(); $('#org-dlg').innerHTML=''; renderOrg(); }
document.addEventListener('click',async e=>{
  const v=document.getElementById('v-org'); if(!v||!v.contains(e.target)) return;
  if(e.target.id==='org-e-x'||e.target.classList.contains('org-modal')){ $('#org-dlg').innerHTML=''; return; }
  if(e.target.id==='org-add'){ orgAlta(); return; }
  if(e.target.id==='org-a-ok'){ await orgAgregar(); return; }
  const sv=e.target.closest('[data-orgsave]'); if(sv){ const leg=$('#org-e-leg').value.replace(/\D/g,'').replace(/^0+/,'');
    await orgGuardarOv(sv.dataset.orgsave,{nivel:$('#org-e-niv').value,turno:$('#org-e-tur').value,sector:$('#org-e-sec').value,leg,nota:$('#org-e-nota').value.trim()}); App.toast('Organigrama actualizado'); return; }
  const qt=e.target.closest('[data-orgquitar]'); if(qt){ if(!confirm('¿Quitar a esta persona del organigrama?')) return; await orgGuardarOv(qt.dataset.orgquitar,{quitar:true}); App.toast('Quitado del organigrama'); return; }
  const c=e.target.closest('.org-card.ed'); if(c&&canEditMod('organigrama')) orgEditar(c.dataset.orgk);
});
document.addEventListener('change',e=>{
  if(e.target.id==='org-file'&&e.target.files[0]){ orgImportar(e.target.files[0]); e.target.value=''; }
  if(e.target.id==='org-fotos'&&e.target.files[0]){ fotosImportar(e.target.files[0]); e.target.value=''; }
});
document.addEventListener('click',e=>{ if(e.target.id==='org-print'){ document.body.classList.add('org-printing'); setTimeout(()=>{ window.print(); setTimeout(()=>document.body.classList.remove('org-printing'),500); },50); } });
const _ovOrg=App.onView; App.onView=(id,f)=>{ _ovOrg(id,f); if(id==='v-org'){ renderOrg(); fotosCargar().then(renderOrg); } };

// tocar una foto chica (nómina) abre una ventanita con la foto grande, el nombre y el legajo
function fotoZoomCerrar(){ const z=document.getElementById('fx-zoom'); if(z) z.remove(); }
document.addEventListener('click',e=>{
  const im=e.target.closest&&e.target.closest('img.fx-zoom');
  if(!im){ if(!(e.target.closest&&e.target.closest('#fx-zoom'))) fotoZoomCerrar(); return; }
  e.stopPropagation(); fotoZoomCerrar();
  const r=im.getBoundingClientRect(), W=196, H=246;
  let x=r.right+12, y=r.top+r.height/2-H/2;
  if(x+W>innerWidth-8) x=Math.max(8,r.left-W-12);
  y=Math.min(Math.max(8,y),innerHeight-H-8);
  const z=document.createElement('div'); z.id='fx-zoom'; z.style.left=x+'px'; z.style.top=y+'px';
  z.innerHTML=`<img src="${im.src}" alt=""><b>${esc(im.dataset.fn||'')}</b>${im.dataset.fl?`<small>Legajo ${esc(im.dataset.fl)}</small>`:''}`;
  document.body.appendChild(z);
},true);
document.addEventListener('keydown',e=>{ if(e.key==='Escape') fotoZoomCerrar(); });
addEventListener('scroll',fotoZoomCerrar,true);
