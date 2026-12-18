/* ================================================================
   SERVICIO MÉDICO · reporte del servicio médico cruzado con las fichadas
   Se carga la planilla REPORT SM (hojas Documentación, Comunicación, Salidas y Médico a domicilio).
   Cruces con lo que ya tiene el panel:
   · fichadas del reloj (Llegadas tarde: marcas del día; Francos: trabajó / novedad de los últimos ~100 días)
   · motivos de ausencia del reloj (Ausentismo)
   Cada uno ve los cruces que su usuario puede ver: sin acceso a esas secciones, la columna dice "sin dato".
   Se guarda en el documento "smed" (sección Servicio médico).
   ================================================================ */
const SM_TABS=[['alertas','Alertas del cruce'],['doc','Documentación'],['com','Comunicación'],['sal','Salidas'],['dom','Médico a domicilio'],['per','Por persona']];
let smS={tab:'alertas',mes:'',q:'',leg:''};
const SMD=()=>DB.smed||null;
const smLeg=v=>String(v==null?'':v).trim().replace(/\.0+$/,'').replace(/^0+(?=\d)/,'');
const smIso=v=>{ if(v==null||v==='') return ''; if(v instanceof Date) return `${v.getFullYear()}-${pad(v.getMonth()+1)}-${pad(v.getDate())}`; try{ return excelDateToISO(v)||''; }catch(e){ return ''; } };
const smHora=v=>{ if(v==null) return ''; if(v instanceof Date) return `${pad(v.getHours())}:${pad(v.getMinutes())}`; if(typeof v==='number'&&v<1) { const m=Math.round(v*1440); return `${pad(Math.floor(m/60))}:${pad(m%60)}`; }
  const m=String(v).match(/(\d{1,2})\s*[:.]\s*(\d{2})/); return m?`${pad(+m[1])}:${m[2]}`:''; };
const smMin=h=>h?(+h.slice(0,2))*60+(+h.slice(3,5)):null;
const smHM=m=>m==null?'':`${pad(Math.floor(m/60)%24)}:${pad(m%60)}`;
const smDias=(a,b)=>Math.round((dObj(b)-dObj(a))/864e5)+1;

/* ---------- lectura de la planilla ---------- */
function smHoja(wb,rx){ const sn=wb.SheetNames.find(n=>rx.test(normTxt(n))); return sn?XLSX.utils.sheet_to_json(wb.Sheets[sn],{header:1,raw:true,defval:null,blankrows:false}):null; }
function smCols(rows,need){ for(let i=0;i<Math.min(rows.length,10);i++){ const H=(rows[i]||[]).map(c=>normTxt(c));
    if(need.every(rx=>H.some(h=>rx.test(h)))) return {i,ix:rx=>H.findIndex(h=>rx.test(h))}; } return null; }
function smParse(wb){
  const out={doc:[],com:[],sal:[],dom:[]}, fila=(r,c)=>c>=0?r[c]:null, txt=v=>String(v==null?'':v).replace(/\s+/g,' ').trim();
  let R=smHoja(wb,/^DOCUMENTACION/), C=R&&smCols(R,[/^FECHA$/,/APELLIDO/,/LEGAJO/]);
  if(C){ const x=C.ix, cF=x(/^FECHA$/), cN=x(/APELLIDO/), cL=x(/LEGAJO/), cT=x(/^TURNO/), cTD=x(/TIPO DE DOC/), cR=x(/^REPOSO/), cFD=x(/FECHA DEL DOC/), cFE=x(/FECHA ENTREGA/), cFA=x(/FECHA ALTA/), cFI=x(/INCORPORACION/), cEv=x(/EVALUACION/), cO=x(/OBSERVAC/), cP=x(/PATOLOGIA/), cC=x(/CENTRO/), cM=x(/^MEDICO/), cMt=x(/MATRICULA/);
    for(const r of R.slice(C.i+1)){ const leg=smLeg(fila(r,cL)); if(!leg||!/^\d+$/.test(leg)) continue;
      out.doc.push({f:smIso(fila(r,cF)),n:txt(fila(r,cN)),leg,turno:txt(fila(r,cT)),tipo:txt(fila(r,cTD)),rep:Math.round(+fila(r,cR))||0,fdoc:smIso(fila(r,cFD)),fent:smIso(fila(r,cFE)),
        falta:smIso(fila(r,cFA)),finc:smIso(fila(r,cFI)),ev:txt(fila(r,cEv)),obs:txt(fila(r,cO)),pat:txt(fila(r,cP)),centro:txt(fila(r,cC)),med:txt(fila(r,cM)),mat:txt(fila(r,cMt))}); } }
  R=smHoja(wb,/^COMUNICACION/); C=R&&smCols(R,[/^FECHA$/,/APELLIDO/,/LEGAJO/]);
  if(C){ const x=C.ix, cF=x(/^FECHA$/), cN=x(/APELLIDO/), cL=x(/LEGAJO/), cT=x(/^TURNO/), cR=x(/REMITENTE/), cMo=x(/MODO/), cMt=x(/^MOTIVO/), cC=x(/CONTENIDO/);
    for(const r of R.slice(C.i+1)){ const leg=smLeg(fila(r,cL)); if(!leg||!/^\d+$/.test(leg)) continue;
      out.com.push({f:smIso(fila(r,cF)),n:txt(fila(r,cN)),leg,turno:txt(fila(r,cT)),rem:txt(fila(r,cR)),modo:txt(fila(r,cMo)),mot:txt(fila(r,cMt)),cont:txt(fila(r,cC))}); } }
  R=smHoja(wb,/^SALIDAS/); C=R&&smCols(R,[/^FECHA$/,/APELLIDO/,/LEGAJO/]);
  if(C){ const x=C.ix, cF=x(/^FECHA$/), cN=x(/APELLIDO/), cL=x(/LEGAJO/), cT=x(/^TURNO/), cTp=x(/CONSULTA|TIPO/), cO=x(/OBSERVAC/), cH=x(/^HORA/);
    for(const r of R.slice(C.i+1)){ const leg=smLeg(fila(r,cL)); if(!leg||!/^\d+$/.test(leg)) continue;
      out.sal.push({f:smIso(fila(r,cF)),n:txt(fila(r,cN)),leg,turno:txt(fila(r,cT)),tipo:txt(fila(r,cTp)),obs:txt(fila(r,cO)),hora:smHora(fila(r,cH))}); } }
  R=smHoja(wb,/^MED\w*\.?\s*A\s*DOMIC|^MEDICO A DOMIC|DOMICILIO/); C=R&&smCols(R,[/^FECHA$/,/APELLIDO/,/LEGAJO/]);
  if(C){ const x=C.ix, cF=x(/^FECHA$/), cN=x(/APELLIDO/), cL=x(/LEGAJO/), cI=x(/INFORME/);
    for(const r of R.slice(C.i+1)){ const leg=smLeg(fila(r,cL)); if(!leg||!/^\d+$/.test(leg)) continue;
      const inf=txt(fila(r,cI)); out.dom.push({f:smIso(fila(r,cF)),n:txt(fila(r,cN)),leg,inf,hora:smHora(inf)}); } }
  return out;
}
async function smImportar(f){
  try{ const wb=XLSX.read(await f.arrayBuffer(),{type:'array',cellDates:true}); const P=smParse(wb), n=P.doc.length+P.com.length+P.sal.length+P.dom.length;
    if(!n){ App.toast('No reconocí la planilla: necesito las hojas Documentación, Comunicación, Salidas o Médico a domicilio con Fecha, Apellido y Legajo.',true); return; }
    const S=SMD(); if(S&&!confirm(`Se reemplaza lo cargado (${S.file}) por ${f.name}:\n${P.doc.length} documentos · ${P.com.length} comunicaciones · ${P.sal.length} salidas · ${P.dom.length} controles a domicilio.\n¿Seguimos?`)) return;
    DB.smed=Object.assign(P,{file:f.name,at:new Date().toISOString(),por:(window.SRV&&SRV.user&&SRV.user.nombre)||''});
    await persist(); renderSmed(); App.toast(`Servicio médico cargado: ${n} registros`);
  }catch(e){ console.error(e); App.toast('No se pudo leer la planilla: '+e.message,true); }
}

/* ---------- fichadas y reloj ---------- */
let smIdxC=null;
function smIdx(){ if(smIdxC&&smIdxC.k===smIdx.k) return smIdxC; const mot={};
  try{ ((DB.ausmot&&DB.ausmot.ev)||[]).forEach(([l,f,m])=>{ (mot[l+'|'+f]=mot[l+'|'+f]||[]).push(m); }); }catch(e){}
  return smIdxC={k:smIdx.k,mot}; }
// qué dice el reloj de una persona un día: vino (marcas), novedad, motivo cargado; null si no hay datos de ese día
function smFich(leg,f){ const r=(DB.records||{})[leg+'|'+f], fr=DB.francos&&DB.francos.mov&&DB.francos.mov.emps&&DB.francos.mov.emps[leg], k=fr&&fr.d?fr.d[f]:undefined;
  const mot=smIdx().mot[leg+'|'+f]||[], A=DB.ausmot;
  const marcas=r&&r.marcas?r.marcas.map(m=>+String(m).replace(/\D/g,'')).filter(n=>n>0).sort((a,b)=>a-b):[];
  const hay=!!r||k!==undefined||(A&&A.desde&&f>=A.desde&&f<=A.hasta&&!!(A.emps||{})[leg]);
  if(!hay) return null;
  const conFich=!!r||k!==undefined, vino=conFich?(marcas.length>0||k==='T'):(mot.some(m=>!/VACAC|FRANCO|HOME|CAPACIT|COLABOR/i.test(m))?false:null);
  const pd=A&&A.progD&&A.progD[leg]&&A.progD[leg][f.slice(0,7)], prog=pd?pd[+f.slice(8,10)-1]==='1':(r&&r.jornada?!/FRANCO|SIN JORNADA/i.test(r.jornada):null);
  return {vino,prog,marcas,ent:marcas[0]!=null?marcas[0]:(r&&r.entrada!=null?r.entrada:null),sal:marcas.length>1?marcas[marcas.length-1]:null,mot,nov:k&&k!=='T'?(fr.o&&fr.o[f])||k:'',jor:r&&r.jornada||''}; }
const smFichTxt=x=>!x||(x.vino===null&&!x.mot.length)?'<span class="muted">sin dato</span>':x.vino===null?`<span class="muted">sin fichadas</span><small>${esc(x.mot.join(', '))}</small>`:x.vino?`<span class="sm-ok">fichó${x.ent!=null?' '+smHM(x.ent):''}${x.sal!=null?' – '+smHM(x.sal):''}</span>`:`<span class="sm-no">no fichó</span>${x.mot.length?`<small>${esc(x.mot.join(', '))}</small>`:x.nov?`<small>${esc(x.nov)}</small>`:''}`;
const smEnf=m=>m.some(x=>/ENFERM|ART/i.test(x));
const smRango=d=>{ const a=d.fdoc||d.f; if(!a) return null; const b=d.rep>0?addD(a,d.rep-1):(d.falta?addD(d.falta,-1):a); return b<a?{a,b:a}:{a,b}; };
const smPlazo=d=>{ const R=smRango(d); return d.finc||(R?addD(R.b,1):''); };
function smDocsDe(leg){ return (SMD().doc||[]).filter(d=>d.leg===leg); }
const smCubre=(leg,f)=>smDocsDe(leg).some(d=>{ const R=smRango(d); return R&&f>=R.a&&f<=R.b; });

// todas las alertas del cruce
function smAlertas(){ const S=SMD(); if(!S) return []; const A=[], add=(o)=>A.push(o);
  for(const d of S.doc){ const R=smRango(d); if(!R) continue;
    // fichó durante el reposo
    const dias=[]; for(let f=R.a; f<=R.b && dias.length<60; f=addD(f,1)) dias.push(f);
    // el primer día no cuenta: es habitual que fiche, se descomponga y lo atiendan ese mismo día
    const trab=dias.slice(1).filter(f=>{ const x=smFich(d.leg,f); return x&&x.vino; });
    if(trab.length) add({g:'alta',t:'Fichó estando de reposo',f:trab[0],leg:d.leg,n:d.n,det:`Certificado del ${dmy(R.a)} por ${d.rep||smDias(R.a,R.b)} día(s): fichó el ${trab.map(dmy).join(', ')}`,src:'doc'});
    // el reloj no tiene justificada la ausencia
    const sinJ=dias.filter(f=>{ const x=smFich(d.leg,f); return x&&x.vino!==true&&x.mot.some(m=>/SIN AVISO/i.test(m)); });
    if(sinJ.length) add({g:'media',t:'Con certificado pero el reloj dice "sin aviso"',f:sinJ[0],leg:d.leg,n:d.n,det:`${sinJ.map(dmy).join(', ')}: hay que justificar en el reloj (${d.tipo||'certificado'}${d.pat?' · '+d.pat:''})`,src:'doc'});
    // entrega fuera de término (más de 48 hs)
    { const pl=smPlazo(d); if(d.fent&&pl&&d.fent>pl) add({g:'baja',t:'Certificado entregado fuera de término',f:d.fent,leg:d.leg,n:d.n,det:`Documento del ${dmy(d.fdoc||d.f)}: tenía que entregarlo al reincorporarse (${dmy(pl)}) y lo entregó el ${dmy(d.fent)}`,src:'doc'}); }
    // no se reincorporó el día indicado
    if(d.finc&&d.finc<=hoy()){ const x=smFich(d.leg,d.finc); if(x&&x.vino===false&&x.prog===true&&!x.nov&&!x.mot.length&&!smCubre(d.leg,d.finc)) add({g:'media',t:'No fichó el día de reincorporación',f:d.finc,leg:d.leg,n:d.n,det:`Tenía que reincorporarse el ${dmy(d.finc)}${x.jor?' ('+x.jor+')':''}`,src:'doc'}); }
  }
  for(const c of S.com){ if(!c.f) continue; const x=smFich(c.leg,c.f);
    if(x&&x.vino&&/AUSENC/i.test(c.mot)) add({g:'baja',t:'Avisó ausencia pero fichó',f:c.f,leg:c.leg,n:c.n,det:`${c.mot}${c.cont?' · '+c.cont:''} por ${c.modo||'—'}; fichó ${smHM(x.ent)}`,src:'com'});
    if(/ENFERM/i.test(c.cont)&&/AUSENC/i.test(c.mot)&&!(x&&x.vino)){ const docs=smDocsDe(c.leg).filter(d=>{ const R=smRango(d); return R&&c.f>=addD(R.a,-1)&&c.f<=addD(R.b,1); });
      if(!docs.length&&c.f<=addD(hoy(),-3)) add({g:'media',t:'Avisó enfermedad y no hay certificado',f:c.f,leg:c.leg,n:c.n,det:`Aviso del ${dmy(c.f)} por ${c.modo||'—'}: no figura documentación que cubra ese día`,src:'com'}); } }
  for(const v of S.dom){ const neg=/AUSENTE|NO RESPONDE|NO ATIENDE|NO SE UBICA|NO VIVE|NO SE ENCUENTRA|NO CUMPLE|DOMICILIO INEXISTENTE|NO ABRE/i.test(v.inf);
    if(neg) add({g:'alta',t:'Control a domicilio negativo',f:v.f,leg:v.leg,n:v.n,det:`${v.inf}${smCubre(v.leg,v.f)?' · tenía certificado vigente':''}`,src:'dom'});
    const x=smFich(v.leg,v.f); if(x&&x.vino) add({g:'baja',t:'Control a domicilio un día que fichó',f:v.f,leg:v.leg,n:v.n,det:`Fichó ${smHM(x.ent)} · informe: ${v.inf}`,src:'dom'}); }
  // ausencias por enfermedad en el reloj sin aviso ni documentación en el servicio médico (dentro del período del reporte)
  const fs=[...S.doc.map(d=>d.f),...S.com.map(c=>c.f)].filter(Boolean).sort(), d0=fs[0], d1=fs[fs.length-1];
  if(d0&&DB.ausmot&&DB.ausmot.ev){ const avisos=new Set(S.com.map(c=>c.leg+'|'+c.f)), vistas=new Set();
    DB.ausmot.ev.forEach(([l,f,m])=>{ if(f<d0||f>d1||!/ENFERM/i.test(m)||vistas.has(l)) return;
      if(avisos.has(l+'|'+f)||avisos.has(l+'|'+addD(f,-1))||smCubre(l,f)) return; vistas.add(l);
      const n=(DB.ausmot.emps[l]||{}).n||l; add({g:'media',t:'Enfermedad en el reloj sin registro en el servicio médico',f,leg:l,n,det:`El reloj marca "${m}" el ${dmy(f)} y no hay aviso ni certificado en el reporte`,src:'reloj'}); }); }
  const ord={alta:0,media:1,baja:2}; return A.sort((a,b)=>ord[a.g]-ord[b.g]||b.f.localeCompare(a.f));
}

/* ---------- pantalla ---------- */
function smFiltro(L){ const q=normTxt(smS.q).trim(); return L.filter(r=>(!smS.mes||(r.f||'').slice(0,7)===smS.mes)&&(!smS.leg||r.leg===smS.leg)&&(!q||normTxt(r.n+' '+r.leg).includes(q))); }
function renderSmed(){
  const el=$('#smed-body'); if(!el) return; const S=SMD(), ed=canEditMod('medico');
  const subir=ed?`<label class="btn primary sm" style="cursor:pointer">Cargar REPORT SM (Excel)<input type="file" id="sm-file" accept=".xlsx,.xlsm,.xls" hidden></label>`:'';
  if(!S){ el.innerHTML=`<div class="card"><div class="card-b"><div class="rs-tools">${subir}</div><div class="empty">Todavía no se cargó el reporte del servicio médico. Se sube la planilla REPORT SM con las hojas Documentación, Comunicación, Salidas y Médico a domicilio.</div></div></div>`; smWire(); return; }
  smIdx.k=(DB.ausmot&&DB.ausmot.at)+'|'+(DB.francos&&DB.francos.mov&&DB.francos.mov.at);
  const meses=[...new Set([...S.doc,...S.com,...S.sal,...S.dom].map(r=>(r.f||'').slice(0,7)).filter(Boolean))].sort().reverse();
  const D=smFiltro(S.doc), Cm=smFiltro(S.com), Sl=smFiltro(S.sal), Dm=smFiltro(S.dom), AL=smFiltro(smAlertas());
  const negs=Dm.filter(v=>/AUSENTE|NO RESPONDE|NO ATIENDE|NO SE UBICA|NO VIVE|NO SE ENCUENTRA|NO CUMPLE/i.test(v.inf)).length;
  const personas=[...new Map([...S.doc,...S.com,...S.sal,...S.dom].map(r=>[r.leg,r.n])).entries()].sort((a,b)=>a[1].localeCompare(b[1],'es'));
  const cnt=k=>({alertas:AL.length,doc:D.length,com:Cm.length,sal:Sl.length,dom:Dm.length,per:''})[k];
  el.innerHTML=`<div class="card"><div class="card-b">
      <div class="rs-tools">${subir}<span class="muted">${esc(S.file)} · ${fmtAt(S.at)}${S.por?' · '+esc(S.por):''}</span><span style="flex:1"></span><button class="btn ghost sm dl" id="sm-xls">Excel de esta vista</button></div>
      <div class="filters"><div class="field" style="flex:1;min-width:240px"><label>Persona</label><input type="text" id="sm-q" list="sm-dl" value="${esc(smS.q)}" placeholder="apellido o legajo" autocomplete="off"><datalist id="sm-dl">${personas.map(([l,n])=>`<option value="${esc(n)} · ${esc(l)}">`).join('')}</datalist></div>
        <div class="field"><label>Mes</label><select id="sm-mes"><option value="">Todo el reporte</option>${meses.map(m=>`<option value="${m}"${m===smS.mes?' selected':''}>${MESES_N[+m.slice(5)-1]} ${m.slice(0,4)}</option>`).join('')}</select></div></div>
      <div class="rs-kpis sm-kpis"><div><b>${D.length}</b><span>certificados / documentos</span></div><div><b>${D.reduce((a,d)=>a+(d.rep||0),0)}</b><span>días de reposo</span></div>
        <div><b>${Cm.length}</b><span>comunicaciones</span></div><div><b>${Sl.length}</b><span>salidas por consulta</span></div>
        <div class="${negs?'bad':''}"><b>${Dm.length}</b><span>controles a domicilio · ${negs} negativo(s)</span></div><div class="${AL.filter(a=>a.g==='alta').length?'bad':AL.length?'warn':''}"><b>${AL.length}</b><span>alertas del cruce</span></div></div>
    </div></div>
    <div class="tabs sm-tabs">${SM_TABS.map(([k,t])=>`<button class="tab${smS.tab===k?' on':''}" data-smt="${k}">${t}${cnt(k)!==''?` <span class="badge">${cnt(k)}</span>`:''}</button>`).join('')}</div>
    <div class="card" style="margin-top:10px"><div class="card-b" id="sm-tab">${smTab(S,{D,Cm,Sl,Dm,AL})}</div></div>`;
  smWire();
}
function smTab(S,V){
  const per=(n,l)=>`<a href="#" data-smper="${esc(l)}">${esc(n)}</a><small class="mono">${esc(l)}</small>`;
  const T=(head,rows)=>rows.length?`<div class="tscroll" style="max-height:620px"><table class="sm-t"><thead><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`:'<div class="empty">No hay registros con este filtro.</div>';
  const ord=L=>L.slice().sort((a,b)=>(b.f||'').localeCompare(a.f||''));
  if(smS.tab==='alertas'){ const G={alta:'Revisar ya',media:'Revisar',baja:'Para tener en cuenta'};
    return `<p class="hint">Cruce del reporte del servicio médico con las fichadas y los motivos del reloj. Tocá un nombre para ver todo lo de esa persona.</p>`+
      T(['Prioridad','Fecha','Persona','Qué pasó','Detalle'],V.AL.map(a=>`<tr><td><em class="sm-g ${a.g}">${G[a.g]}</em></td><td>${dmy(a.f)}</td><td>${per(a.n,a.leg)}</td><td><b>${esc(a.t)}</b></td><td>${esc(a.det)}</td></tr>`)); }
  if(smS.tab==='doc'){ const pats={}, meds={}; V.D.forEach(d=>{ if(d.pat) pats[d.pat]=(pats[d.pat]||0)+1; if(d.med) meds[d.med+(d.centro?' · '+d.centro:'')]=(meds[d.med+(d.centro?' · '+d.centro:'')]||0)+1; });
    const top=(o,n)=>Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k,v])=>`<span>${esc(k)} <b>${v}</b></span>`).join('');
    return `${V.D.length?`<div class="sm-res"><div><h4>Patologías</h4><div class="sm-chips">${top(pats,10)}</div></div><div><h4>Médicos que más certifican</h4><div class="sm-chips">${top(meds,8)}</div></div></div>`:''}`+
      T(['Registro','Persona','Turno','Documento','Reposo','Del – al','Entrega','Incorporación','Patología','Médico','Fichadas en el reposo','Reincorporación'],ord(V.D).map(d=>{ const R=smRango(d), dias=[]; if(R) for(let f=R.a; f<=R.b&&dias.length<60; f=addD(f,1)) dias.push(f);
        const fx=dias.map(f=>smFich(d.leg,f)), trab=dias.filter((f,i)=>i>0&&fx[i]&&fx[i].vino), sd=fx.every(x=>!x||x.vino===null), inc=d.finc&&d.finc<=hoy()?smFich(d.leg,d.finc):null, pl=smPlazo(d), tarde=d.fent&&pl&&d.fent>pl;
        return `<tr><td>${dmy(d.f)}</td><td>${per(d.n,d.leg)}</td><td>${esc(d.turno)}</td><td>${esc(d.tipo)}${d.ev?`<small>${esc(d.ev)}</small>`:''}</td><td class="num">${d.rep||'—'}</td><td>${R?`${dmy(R.a)} – ${dmy(R.b)}`:'—'}</td>
          <td class="${tarde?'sm-no':''}">${d.fent?dmy(d.fent):'—'}${tarde?'<small>fuera de término</small>':''}</td><td>${d.finc?dmy(d.finc):'—'}</td><td>${esc(d.pat)}</td><td>${esc(d.med)}${d.centro?`<small>${esc(d.centro)}</small>`:''}</td>
          <td>${sd?'<span class="muted">sin dato</span>':trab.length?`<span class="sm-no">fichó ${trab.length} día(s) de reposo</span><small>${trab.map(dmy).join(', ')}</small>`:'<span class="sm-ok">no fichó</span>'}</td><td>${d.finc?smFichTxt(inc):'—'}</td></tr>`; })); }
  if(smS.tab==='com') return T(['Fecha','Persona','Turno','Remitente','Modo','Motivo','Contenido','Ese día en el reloj','Certificado'],ord(V.Cm).map(c=>{ const x=c.f?smFich(c.leg,c.f):null, cub=c.f&&smCubre(c.leg,c.f);
    return `<tr><td>${dmy(c.f)}</td><td>${per(c.n,c.leg)}</td><td>${esc(c.turno)}</td><td>${esc(c.rem)}</td><td>${esc(c.modo)}</td><td>${esc(c.mot)}</td><td>${esc(c.cont)}</td><td>${smFichTxt(x)}</td><td>${cub?'<span class="sm-ok">sí</span>':/ENFERM/i.test(c.cont)?'<span class="sm-no">no</span>':'—'}</td></tr>`; }));
  if(smS.tab==='sal') return T(['Fecha','Persona','Turno','Consulta','Observaciones','Hora de salida (SM)','Fichadas del día','Qué hizo'],ord(V.Sl).map(s=>{ const x=s.f?smFich(s.leg,s.f):null, h=smMin(s.hora);
    let q='<span class="muted">sin dato</span>'; if(x&&x.marcas.length&&h!=null){ const sal=x.sal; q=sal==null?'<span class="sm-no">no fichó salida</span>':Math.abs(sal-h)<=40?`<span class="sm-no">se retiró</span><small>fichó salida ${smHM(sal)}</small>`:sal>h?`<span class="sm-ok">volvió a trabajar</span><small>salida ${smHM(sal)} (${Math.round((sal-h)/6)/10} h después)</small>`:`<span class="muted">salida ${smHM(sal)} antes de la consulta</span>`; }
    else if(x) q=x.vino?'<span class="sm-ok">trabajó ese día</span>':'<span class="sm-no">no fichó ese día</span>';
    return `<tr><td>${dmy(s.f)}</td><td>${per(s.n,s.leg)}</td><td>${esc(s.turno)}</td><td>${esc(s.tipo)}</td><td>${esc(s.obs)}</td><td class="mono">${esc(s.hora||'—')}</td><td>${smFichTxt(x)}</td><td>${q}</td></tr>`; }));
  if(smS.tab==='dom') return T(['Fecha','Persona','Informe','Resultado','Certificado vigente','Ese día en el reloj'],ord(V.Dm).map(v=>{ const neg=/AUSENTE|NO RESPONDE|NO ATIENDE|NO SE UBICA|NO VIVE|NO SE ENCUENTRA|NO CUMPLE/i.test(v.inf), ok=/CUMPLE REPOSO|SE ENCUENTRA EN|PRESENTE|EN DOMICILIO/i.test(v.inf)&&!neg;
    return `<tr><td>${dmy(v.f)}</td><td>${per(v.n,v.leg)}</td><td>${esc(v.inf)}</td><td>${neg?'<span class="sm-no">negativo</span>':ok?'<span class="sm-ok">cumple</span>':'<span class="muted">ver informe</span>'}</td><td>${smCubre(v.leg,v.f)?'sí':'<span class="muted">no</span>'}</td><td>${smFichTxt(smFich(v.leg,v.f))}</td></tr>`; }));
  // por persona
  const L=smS.leg||(()=>{ const ks=[...new Set([...V.D,...V.Cm,...V.Sl,...V.Dm].map(r=>r.leg))]; return ks.length===1?ks[0]:''; })();
  if(!L){ const P={}; [...V.D,...V.Cm,...V.Sl,...V.Dm].forEach(r=>{ const p=P[r.leg]||(P[r.leg]={n:r.n,doc:0,rep:0,com:0,sal:0,dom:0}); }); V.D.forEach(d=>{ P[d.leg].doc++; P[d.leg].rep+=d.rep||0; }); V.Cm.forEach(c=>P[c.leg].com++); V.Sl.forEach(s=>P[s.leg].sal++); V.Dm.forEach(v=>P[v.leg].dom++);
    return `<p class="hint">Personas con más registros en el período. Tocá una para ver su historial completo.</p>`+T(['Persona','Certificados','Días de reposo','Comunicaciones','Salidas','Controles a domicilio','Alertas'],Object.entries(P).sort((a,b)=>b[1].rep-a[1].rep||b[1].doc-a[1].doc).map(([l,p])=>`<tr><td>${per(p.n,l)}</td><td class="num">${p.doc}</td><td class="num">${p.rep}</td><td class="num">${p.com}</td><td class="num">${p.sal}</td><td class="num">${p.dom}</td><td class="num">${V.AL.filter(a=>a.leg===l).length||''}</td></tr>`)); }
  const ev=[...V.D.map(d=>({f:d.fdoc||d.f,t:'Documentación',d:`${d.tipo} · ${d.rep} día(s) de reposo${d.pat?' · '+d.pat:''}${d.med?' · '+d.med:''}`})),...V.Cm.map(c=>({f:c.f,t:'Comunicación',d:`${c.mot} · ${c.cont} (${c.modo})`})),...V.Sl.map(s=>({f:s.f,t:'Salida',d:`${s.tipo} a las ${s.hora||'—'} · ${s.obs}`})),...V.Dm.map(v=>({f:v.f,t:'Médico a domicilio',d:v.inf})),...V.AL.filter(a=>a.leg===L).map(a=>({f:a.f,t:'⚠ '+a.t,d:a.det,al:1}))].filter(e=>e.f).sort((a,b)=>b.f.localeCompare(a.f));
  const nom=([...SMD().doc,...SMD().com,...SMD().sal,...SMD().dom].find(r=>r.leg===L)||{}).n||L;
  return `<div class="rs-who">${fotoAv(L,nom,'rs-av',true)}<div><b>${esc(nom)}</b><small>Legajo ${esc(L)} · ${ev.filter(e=>!e.al).length} registro(s) en el servicio médico</small></div><span style="flex:1"></span>${smS.leg?'<button class="btn ghost sm" id="sm-px">Ver todos</button>':''}</div>`+
    T(['Fecha','Qué','Detalle','Ese día en el reloj'],ev.map(e=>`<tr class="${e.al?'sm-al':''}"><td>${dmy(e.f)}</td><td><b>${esc(e.t)}</b></td><td>${esc(e.d)}</td><td>${smFichTxt(smFich(L,e.f))}</td></tr>`));
}
function smWire(){
  const on=(id,ev,fn)=>{ const x=document.getElementById(id); if(x) x[ev]=fn; };
  on('sm-file','onchange',e=>{ const f=e.target.files[0]; e.target.value=''; if(f) smImportar(f); });
  document.querySelectorAll('[data-smt]').forEach(b=>b.onclick=()=>{ smS.tab=b.dataset.smt; renderSmed(); });
  on('sm-mes','onchange',e=>{ smS.mes=e.target.value; renderSmed(); });
  on('sm-q','oninput',e=>{ const v=e.target.value, m=v.match(/·\s*(\d+)\s*$/); clearTimeout(smWire.t);
    smWire.t=setTimeout(()=>{ smS.leg=m?m[1]:''; smS.q=m?'':v; if(m&&smS.tab!=='alertas') smS.tab='per'; renderSmed(); const q=$('#sm-q'); if(q){ q.value=v; q.focus(); } },m?0:250); });
  on('sm-px','onclick',()=>{ smS.leg=''; smS.q=''; renderSmed(); });
  on('sm-xls','onclick',()=>smExcel());
  document.querySelectorAll('[data-smper]').forEach(a=>a.onclick=e=>{ e.preventDefault(); smS.leg=a.dataset.smper; smS.q=''; smS.tab='per'; renderSmed(); });
}
function smExcel(){
  const S=SMD(); if(!S) return; const tab=smS.tab, x2=x=>!x||x.vino===null?'sin dato':x.vino?`fichó ${smHM(x.ent)}${x.sal!=null?' – '+smHM(x.sal):''}`:'no fichó'+(x.mot.length?' ('+x.mot.join(', ')+')':'');
  let H=[], R=[];
  if(tab==='alertas'||tab==='per'){ H=['Prioridad','Fecha','Legajo','Apellido y nombre','Qué pasó','Detalle']; R=smFiltro(smAlertas()).filter(a=>!smS.leg||a.leg===smS.leg).map(a=>[{alta:'Revisar ya',media:'Revisar',baja:'Para tener en cuenta'}[a.g],dmy(a.f),+a.leg,a.n,a.t,a.det]); }
  if(tab==='doc'){ H=['Registro','Legajo','Apellido y nombre','Turno','Documento','Reposo','Desde','Hasta','Entrega','Alta','Incorporación','Patología','Centro','Médico','Matrícula','Fichó en el reposo','Reincorporación']; R=smFiltro(S.doc).map(d=>{ const Rg=smRango(d), dias=[]; if(Rg) for(let f=Rg.a; f<=Rg.b&&dias.length<60; f=addD(f,1)) dias.push(f);
    const tr=dias.slice(1).filter(f=>{ const x=smFich(d.leg,f); return x&&x.vino; }); return [dmy(d.f),+d.leg,d.n,d.turno,d.tipo,d.rep,Rg?dmy(Rg.a):'',Rg?dmy(Rg.b):'',dmy(d.fent),dmy(d.falta),dmy(d.finc),d.pat,d.centro,d.med,d.mat,tr.map(dmy).join(', '),d.finc&&d.finc<=hoy()?x2(smFich(d.leg,d.finc)):'']; }); }
  if(tab==='com'){ H=['Fecha','Legajo','Apellido y nombre','Turno','Remitente','Modo','Motivo','Contenido','Reloj ese día','Certificado']; R=smFiltro(S.com).map(c=>[dmy(c.f),+c.leg,c.n,c.turno,c.rem,c.modo,c.mot,c.cont,x2(c.f&&smFich(c.leg,c.f)),c.f&&smCubre(c.leg,c.f)?'sí':'no']); }
  if(tab==='sal'){ H=['Fecha','Legajo','Apellido y nombre','Turno','Consulta','Observaciones','Hora (SM)','Reloj ese día']; R=smFiltro(S.sal).map(s=>[dmy(s.f),+s.leg,s.n,s.turno,s.tipo,s.obs,s.hora,x2(s.f&&smFich(s.leg,s.f))]); }
  if(tab==='dom'){ H=['Fecha','Legajo','Apellido y nombre','Informe','Certificado vigente','Reloj ese día']; R=smFiltro(S.dom).map(v=>[dmy(v.f),+v.leg,v.n,v.inf,smCubre(v.leg,v.f)?'sí':'no',x2(smFich(v.leg,v.f))]); }
  const ws=XLSX.utils.aoa_to_sheet([H].concat(R)); ws['!cols']=H.map(h=>({wch:Math.max(10,Math.min(40,h.length+4))}));
  const wb=XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb,ws,(SM_TABS.find(t=>t[0]===tab)||[0,'Datos'])[1].slice(0,30)); XLSX.writeFile(wb,`servicio_medico_${tab}_${hoy()}.xlsx`); App.toast('Excel descargado');
}
const _ovSm=App.onView; App.onView=(id,f)=>{ _ovSm(id,f); if(id==='v-smed') renderSmed(); };
