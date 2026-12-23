/* ================================================================
   SERVICIO MÉDICO · reporte del servicio médico cruzado con las fichadas
   Se carga la planilla REPORT SM (hojas Documentación, Comunicación, Salidas y Médico a domicilio).
   Informe con indicadores y cruces con lo que ya tiene el panel:
   · fichadas del reloj (Llegadas tarde: marcas del día; Francos: trabajó / novedad de los últimos ~100 días)
   · motivos de ausencia del reloj (Ausentismo)
   Cada uno ve los cruces que su usuario puede ver: sin acceso a esas secciones, la columna dice "sin dato".
   Se guarda en el documento "smed" (sección Servicio médico).
   ================================================================ */
const SM_TABS=[['inf','Informe'],['doc','Documentación'],['com','Comunicación'],['sal','Salidas'],['dom','Médico a domicilio'],['per','Por persona']];
let smS={tab:'inf',mes:'',q:'',leg:''};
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
// fecha del documento mal cargada (ej. 1996 en vez de 2026): si está a más de 120 días del registro, se usa la del registro
const smFdoc=d=>d.fdoc&&(!d.f||Math.abs(smDias(d.fdoc,d.f))<=120)?d.fdoc:d.f;
const smRango=d=>{ const a=smFdoc(d); if(!a) return null; const b=d.rep>0?addD(a,d.rep-1):(d.falta?addD(d.falta,-1):a); return b<a?{a,b:a}:{a,b}; };
const smPlazo=d=>{ const R=smRango(d); return d.finc||(R?addD(R.b,1):''); };
function smDocsDe(leg){ return (SMD().doc||[]).filter(d=>d.leg===leg); }
const smCubre=(leg,f)=>smDocsDe(leg).some(d=>{ const R=smRango(d); return R&&f>=R.a&&f<=R.b; });

/* ---------- pantalla ---------- */
const SM_NEG=/AUSENTE|NO RESPONDE|NO ATIENDE|NO SE UBICA|NO VIVE|NO SE ENCUENTRA|NO CUMPLE|DOMICILIO INEXISTENTE|NO ABRE/i;
const smEsEnf=c=>/AUSENC/i.test(c.mot)&&/ENFERM/i.test(c.cont);
const smPer=L=>{ const f=L.map(r=>r.f).filter(Boolean).sort(); return f.length?{a:f[0],b:f[f.length-1]}:null; };
const smPerTxt=P=>P?(P.a===P.b?dmy(P.a):`${dmy(P.a)} al ${dmy(P.b)}`):'—';
function smFiltro(L){ return L.filter(r=>(!smS.mes||(r.f||'').slice(0,7)===smS.mes)&&(!smS.leg||r.leg===smS.leg)); }
// días que el reloj marcó enfermedad (si quien mira puede ver Ausentismo)
function smEnfReloj(leg,P){ if(!DB.ausmot||!DB.ausmot.ev||!P) return null; return DB.ausmot.ev.filter(e=>e[0]===leg&&e[1]>=P.a&&e[1]<=P.b&&/ENFERM/i.test(e[2])).length; }
// totales de un conjunto de registros
function smTot(V){ const enf=V.Cm.filter(smEsEnf), neg=V.Dm.filter(v=>SM_NEG.test(v.inf));
  return {enf:enf.length,enfP:new Set(enf.map(c=>c.leg)).size,doc:V.D.length,rep:V.D.reduce((a,d)=>a+(d.rep||0),0),docP:new Set(V.D.map(d=>d.leg)).size,
    com:V.Cm.length,dom:V.Dm.length,neg:neg.length,sal:V.Sl.length}; }
function smKpis(T){ const pc=T.dom?Math.round(T.neg/T.dom*100):0;
  return `<div class="rs-kpis sm-kpis">
    <div><b>${T.enf}</b><span>ausencias avisadas por enfermedad${T.enfP?` · ${T.enfP} persona(s)`:''}</span></div>
    <div><b>${T.doc}</b><span>certificados / documentos${T.docP?` · ${T.docP} persona(s)`:''}</span></div>
    <div><b>${T.rep}</b><span>días de reposo indicados</span></div>
    <div><b>${T.dom}</b><span>visitas de médico a domicilio</span></div>
    <div class="${T.neg?'bad':''}"><b>${T.neg}</b><span>visitas donde no lo encontraron${T.dom?` · ${pc}%`:''}</span></div>
    <div><b>${T.sal}</b><span>salidas por consulta médica</span></div></div>`; }
function renderSmed(){
  const el=$('#smed-body'); if(!el) return; const S=SMD(), ed=canEditMod('medico');
  const subir=ed?`<label class="btn primary sm" style="cursor:pointer">Cargar REPORT SM (Excel)<input type="file" id="sm-file" accept=".xlsx,.xlsm,.xls" hidden></label>`:'';
  if(!S){ el.innerHTML=`<div class="card"><div class="card-b"><div class="rs-tools">${subir}</div><div class="empty">Todavía no se cargó el reporte del servicio médico. Se sube la planilla REPORT SM con las hojas Documentación, Comunicación, Salidas y Médico a domicilio.</div></div></div>`; smWire(); return; }
  smIdx.k=(DB.ausmot&&DB.ausmot.at)+'|'+(DB.francos&&DB.francos.mov&&DB.francos.mov.at);
  const todo=[...S.doc,...S.com,...S.sal,...S.dom], P0=smPer(todo);
  const meses=[...new Set(todo.map(r=>(r.f||'').slice(0,7)).filter(Boolean))].sort().reverse();
  const V={D:smFiltro(S.doc),Cm:smFiltro(S.com),Sl:smFiltro(S.sal),Dm:smFiltro(S.dom)};
  const personas=[...new Map(todo.map(r=>[r.leg,r.n])).entries()].sort((a,b)=>a[1].localeCompare(b[1],'es'));
  const nomSel=smS.leg?((todo.find(r=>r.leg===smS.leg)||{}).n||smS.leg):'';
  el.innerHTML=`<div class="card"><div class="card-b">
      <div class="rs-tools">${subir}<span class="muted">${esc(S.file)} · ${fmtAt(S.at)}${S.por?' · '+esc(S.por):''} · reporte del ${smPerTxt(P0)}</span><span style="flex:1"></span><button class="btn ghost sm dl" id="sm-xls">Excel de esta vista</button></div>
      <div class="filters"><div class="field" style="flex:1;min-width:260px"><label>Buscar persona</label><input type="text" id="sm-q" list="sm-dl" value="${esc(smS.leg?nomSel+' · '+smS.leg:smS.q)}" placeholder="apellido o legajo: muestra todo lo que hay de esa persona" autocomplete="off"><datalist id="sm-dl">${personas.map(([l,n])=>`<option value="${esc(n)} · ${esc(l)}">`).join('')}</datalist></div>
        <div class="field"><label>Mes</label><select id="sm-mes"><option value="">Todo el reporte</option>${meses.map(m=>`<option value="${m}"${m===smS.mes?' selected':''}>${MESES_N[+m.slice(5)-1]} ${m.slice(0,4)}</option>`).join('')}</select></div>
        ${smS.leg?'<button class="btn ghost sm" id="sm-px" style="align-self:flex-end">Quitar persona</button>':''}</div>
      ${smS.leg?'':smKpis(smTot(V))}
    </div></div>
    ${smS.leg?smPersona(smS.leg,V):`<div class="tabs sm-tabs">${SM_TABS.map(([k,t])=>{ const n={doc:V.D.length,com:V.Cm.length,sal:V.Sl.length,dom:V.Dm.length}[k]; return `<button class="tab${smS.tab===k?' on':''}" data-smt="${k}">${t}${n!=null?` <span class="badge">${n}</span>`:''}</button>`; }).join('')}</div>
    <div class="card" style="margin-top:10px"><div class="card-b" id="sm-tab">${smTab(S,V)}</div></div>`}`;
  smWire();
}
const smPerA=(n,l)=>`<a href="#" data-smper="${esc(l)}">${esc(n)}</a><small class="mono">${esc(l)}</small>`;
const smT=(head,rows)=>rows.length?`<div class="tscroll" style="max-height:620px"><table class="sm-t"><thead><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`:'<div class="empty">No hay registros con este filtro.</div>';
const smOrd=L=>L.slice().sort((a,b)=>(b.f||'').localeCompare(a.f||''));
const smBar=(L,tot)=>L.length?`<div class="sm-bars">${L.map(([k,v])=>`<div><span>${esc(k)}</span><i style="--w:${Math.max(3,Math.round(v/tot*100))}%"></i><b>${v}</b></div>`).join('')}</div>`:'<div class="empty">Sin datos.</div>';
function smTab(S,V){
  if(smS.tab==='inf'){
    // por mes
    const M={}; const m=r=>(r.f||'').slice(0,7), get=k=>M[k]||(M[k]={enf:0,doc:0,rep:0,dom:0,neg:0,sal:0});
    V.Cm.filter(smEsEnf).forEach(c=>get(m(c)).enf++); V.D.forEach(d=>{ const x=get(m(d)); x.doc++; x.rep+=d.rep||0; }); V.Dm.forEach(v=>{ const x=get(m(v)); x.dom++; if(SM_NEG.test(v.inf)) x.neg++; }); V.Sl.forEach(s=>get(m(s)).sal++);
    const meses=Object.keys(M).filter(Boolean).sort().reverse();
    const pats={}; V.D.forEach(d=>{ if(d.pat) pats[d.pat]=(pats[d.pat]||0)+1; }); const patL=Object.entries(pats).sort((a,b)=>b[1]-a[1]).slice(0,10);
    const per={}; V.D.forEach(d=>{ const x=per[d.leg]||(per[d.leg]={n:d.n,rep:0,doc:0}); x.rep+=d.rep||0; x.doc++; });
    const topP=Object.entries(per).sort((a,b)=>b[1].rep-a[1].rep).slice(0,10);
    const negP={}; V.Dm.filter(v=>SM_NEG.test(v.inf)).forEach(v=>{ const x=negP[v.leg]||(negP[v.leg]={n:v.n,c:0}); x.c++; });
    return `<h4 class="sm-h4">Mes a mes</h4>`+smT(['Mes','Ausencias por enfermedad','Certificados','Días de reposo','Visitas a domicilio','No lo encontraron','Salidas por consulta'],
        meses.map(k=>{ const x=M[k]; return `<tr><td><b>${MESES_N[+k.slice(5)-1]} ${k.slice(0,4)}</b></td><td class="num">${x.enf}</td><td class="num">${x.doc}</td><td class="num">${x.rep}</td><td class="num">${x.dom}</td><td class="num ${x.neg?'sm-no':''}">${x.neg}${x.dom?` <small>(${Math.round(x.neg/x.dom*100)}%)</small>`:''}</td><td class="num">${x.sal}</td></tr>`; }))+
      `<div class="sm-res"><div><h4 class="sm-h4">Patologías más frecuentes</h4>${smBar(patL,patL.length?patL[0][1]:1)}</div>
        <div><h4 class="sm-h4">Más días de reposo</h4>${smT(['Persona','Certificados','Días'],topP.map(([l,x])=>`<tr><td>${smPerA(x.n,l)}</td><td class="num">${x.doc}</td><td class="num"><b>${x.rep}</b></td></tr>`))}</div></div>
      <h4 class="sm-h4">Visitas a domicilio donde no lo encontraron, por persona</h4>${smT(['Persona','Veces'],Object.entries(negP).sort((a,b)=>b[1].c-a[1].c).map(([l,x])=>`<tr><td>${smPerA(x.n,l)}</td><td class="num"><b>${x.c}</b></td></tr>`))}`; }
  if(smS.tab==='doc'){ const meds={}; V.D.forEach(d=>{ const k=d.med+(d.centro?' · '+d.centro:''); if(d.med) meds[k]=(meds[k]||0)+1; });
    const top=Object.entries(meds).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([k,v])=>`<span>${esc(k)} <b>${v}</b></span>`).join('');
    return `${top?`<div class="sm-res1"><h4 class="sm-h4">Médicos que más certifican</h4><div class="sm-chips">${top}</div></div>`:''}`+
      smT(['Registro','Persona','Turno','Documento','Reposo','Del – al','Entrega','Incorporación','Patología','Médico','Fichadas en el reposo'],smOrd(V.D).map(d=>{ const R=smRango(d), dias=[]; if(R) for(let f=R.a; f<=R.b&&dias.length<60; f=addD(f,1)) dias.push(f);
        const fx=dias.map(f=>smFich(d.leg,f)), trab=dias.filter((f,i)=>i>0&&fx[i]&&fx[i].vino), sd=fx.every(x=>!x||x.vino===null);
        return `<tr><td>${dmy(d.f)}</td><td>${smPerA(d.n,d.leg)}</td><td>${esc(d.turno)}</td><td>${esc(d.tipo)}${d.ev?`<small>${esc(d.ev)}</small>`:''}</td><td class="num">${d.rep||'—'}</td><td>${R?`${dmy(R.a)} – ${dmy(R.b)}`:'—'}</td>
          <td>${d.fent?dmy(d.fent):'—'}</td><td>${d.finc?dmy(d.finc):'—'}</td><td>${esc(d.pat)}</td><td>${esc(d.med)}${d.centro?`<small>${esc(d.centro)}</small>`:''}</td>
          <td>${sd?'<span class="muted">sin dato</span>':trab.length?`<span class="sm-no">fichó ${trab.length} día(s)</span><small>${trab.map(dmy).join(', ')}</small>`:'<span class="sm-ok">no fichó</span>'}</td></tr>`; })); }
  if(smS.tab==='com') return smT(['Fecha','Persona','Turno','Remitente','Modo','Motivo','Contenido','Ese día en el reloj','Certificado'],smOrd(V.Cm).map(c=>{ const x=c.f?smFich(c.leg,c.f):null, cub=c.f&&smCubre(c.leg,c.f);
    return `<tr><td>${dmy(c.f)}</td><td>${smPerA(c.n,c.leg)}</td><td>${esc(c.turno)}</td><td>${esc(c.rem)}</td><td>${esc(c.modo)}</td><td>${esc(c.mot)}</td><td>${esc(c.cont)}</td><td>${smFichTxt(x)}</td><td>${cub?'sí':/ENFERM/i.test(c.cont)?'no':'—'}</td></tr>`; }));
  if(smS.tab==='sal') return smT(['Fecha','Persona','Turno','Consulta','Observaciones','Hora de salida (SM)','Fichadas del día','Qué hizo'],smOrd(V.Sl).map(s=>{ const x=s.f?smFich(s.leg,s.f):null, h=smMin(s.hora);
    let q='<span class="muted">sin dato</span>'; if(x&&x.marcas.length&&h!=null){ const sal=x.sal; q=sal==null?'no fichó salida':Math.abs(sal-h)<=40?`se retiró<small>fichó salida ${smHM(sal)}</small>`:sal>h?`volvió a trabajar<small>salida ${smHM(sal)} (${Math.round((sal-h)/6)/10} h después)</small>`:`<span class="muted">salida ${smHM(sal)} antes de la consulta</span>`; }
    else if(x&&x.vino!==null) q=x.vino?'trabajó ese día':'no fichó ese día';
    return `<tr><td>${dmy(s.f)}</td><td>${smPerA(s.n,s.leg)}</td><td>${esc(s.turno)}</td><td>${esc(s.tipo)}</td><td>${esc(s.obs)}</td><td class="mono">${esc(s.hora||'—')}</td><td>${smFichTxt(x)}</td><td>${q}</td></tr>`; }));
  if(smS.tab==='dom') return smT(['Fecha','Persona','Informe','Resultado','Certificado vigente','Ese día en el reloj'],smOrd(V.Dm).map(v=>{ const neg=SM_NEG.test(v.inf), ok=/CUMPLE REPOSO|SE ENCUENTRA EN|PRESENTE|EN DOMICILIO/i.test(v.inf)&&!neg;
    return `<tr><td>${dmy(v.f)}</td><td>${smPerA(v.n,v.leg)}</td><td>${esc(v.inf)}</td><td>${neg?'<span class="sm-no">no lo encontraron</span>':ok?'<span class="sm-ok">cumple reposo</span>':'<span class="muted">ver informe</span>'}</td><td>${smCubre(v.leg,v.f)?'sí':'no'}</td><td>${smFichTxt(smFich(v.leg,v.f))}</td></tr>`; }));
  // por persona: lista con el período que ocupa cada uno
  const P={}; const ag=(r,k)=>{ const p=P[r.leg]||(P[r.leg]={n:r.n,f:[],enf:0,doc:0,rep:0,dom:0,neg:0,sal:0}); if(r.f) p.f.push(r.f); if(k) k(p); };
  V.Cm.forEach(c=>ag(c,p=>{ if(smEsEnf(c)) p.enf++; })); V.D.forEach(d=>ag(d,p=>{ p.doc++; p.rep+=d.rep||0; const R=smRango(d); if(R){ p.f.push(R.a); p.f.push(R.b); } }));
  V.Dm.forEach(v=>ag(v,p=>{ p.dom++; if(SM_NEG.test(v.inf)) p.neg++; })); V.Sl.forEach(s=>ag(s,p=>p.sal++));
  return `<p class="hint">Cada persona con el período que abarcan sus registros (primer y último día). Tocá una para ver todo lo que hay de ella.</p>`+
    smT(['Persona','Período','Días','Ausencias por enfermedad','Certificados','Días de reposo','Visitas a domicilio','No lo encontraron','Salidas'],Object.entries(P).sort((a,b)=>b[1].rep-a[1].rep||b[1].enf-a[1].enf).map(([l,p])=>{ const f=p.f.sort(), a=f[0], b=f[f.length-1];
      return `<tr><td>${smPerA(p.n,l)}</td><td>${a?smPerTxt({a,b}):'—'}</td><td class="num">${a?smDias(a,b):''}</td><td class="num">${p.enf||''}</td><td class="num">${p.doc||''}</td><td class="num">${p.rep||''}</td><td class="num">${p.dom||''}</td><td class="num ${p.neg?'sm-no':''}">${p.neg||''}</td><td class="num">${p.sal||''}</td></tr>`; }));
}
// todo lo que hay de una persona
function smPersona(L,V){
  const S=SMD(), nom=([...S.doc,...S.com,...S.sal,...S.dom].find(r=>r.leg===L)||{}).n||L;
  const fs=[...V.D.map(d=>smFdoc(d)),...V.D.map(d=>{ const R=smRango(d); return R&&R.b; }),...V.Cm.map(c=>c.f),...V.Sl.map(s=>s.f),...V.Dm.map(v=>v.f)].filter(Boolean).sort(), P=fs.length?{a:fs[0],b:fs[fs.length-1]}:null;
  const T=smTot(V), er=smEnfReloj(L,P);
  const ev=[...V.D.map(d=>{ const R=smRango(d); return {f:smFdoc(d),t:'Certificado',d:`${d.tipo}${d.rep?` · ${d.rep} día(s) de reposo (${R?dmy(R.a)+' al '+dmy(R.b):''})`:''}${d.pat?' · '+d.pat:''}${d.med?' · '+d.med:''}${d.centro?' ('+d.centro+')':''}`}; }),
    ...V.Cm.map(c=>({f:c.f,t:smEsEnf(c)?'Ausencia por enfermedad':'Comunicación',d:`${c.mot} · ${c.cont} (avisó por ${c.modo||'—'}${c.rem&&!/MISMO/i.test(c.rem)?', '+c.rem:''})`})),
    ...V.Sl.map(s=>({f:s.f,t:'Salida por consulta',d:`${s.tipo} a las ${s.hora||'—'} · ${s.obs}`})),
    ...V.Dm.map(v=>({f:v.f,t:SM_NEG.test(v.inf)?'Médico a domicilio: no lo encontraron':'Médico a domicilio',d:v.inf,neg:SM_NEG.test(v.inf)}))].filter(e=>e.f).sort((a,b)=>b.f.localeCompare(a.f));
  return `<div class="card" style="margin-top:12px"><div class="card-b">
    <div class="rs-who">${fotoAv(L,nom,'rs-av',true)}<div><b>${esc(nom)}</b><small>Legajo ${esc(L)}${P?` · período: ${smPerTxt(P)} (${smDias(P.a,P.b)} días)`:''}${smS.mes?` · ${MESES_N[+smS.mes.slice(5)-1]} ${smS.mes.slice(0,4)}`:''}</small></div></div>
    <div class="rs-kpis sm-kpis">
      <div><b>${T.enf}</b><span>ausencias avisadas por enfermedad</span></div>
      <div><b>${T.doc}</b><span>certificados</span></div>
      <div><b>${T.rep}</b><span>días de reposo indicados</span></div>
      <div><b>${er==null?'—':er}</b><span>días de enfermedad según el reloj</span></div>
      <div class="${T.neg?'bad':''}"><b>${T.dom}</b><span>visitas a domicilio · ${T.neg} sin encontrarlo</span></div>
      <div><b>${T.sal}</b><span>salidas por consulta</span></div></div>
    <h4 class="sm-h4">Historial</h4>
    ${smT(['Fecha','Qué','Detalle','Ese día en el reloj'],ev.map(e=>`<tr class="${e.neg?'sm-al':''}"><td>${dmy(e.f)}</td><td><b>${esc(e.t)}</b></td><td>${esc(e.d)}</td><td>${smFichTxt(smFich(L,e.f))}</td></tr>`))}
  </div></div>`;
}
function smWire(){
  const on=(id,ev,fn)=>{ const x=document.getElementById(id); if(x) x[ev]=fn; };
  on('sm-file','onchange',e=>{ const f=e.target.files[0]; e.target.value=''; if(f) smImportar(f); });
  document.querySelectorAll('[data-smt]').forEach(b=>b.onclick=()=>{ smS.tab=b.dataset.smt; renderSmed(); });
  on('sm-mes','onchange',e=>{ smS.mes=e.target.value; renderSmed(); });
  on('sm-q','oninput',e=>{ const v=e.target.value, m=v.match(/·\s*(\d+)\s*$/), d=v.trim();
    if(m||/^\d{4,}$/.test(d)){ const l=m?m[1]:d.replace(/^0+/,''); if(SMD()&&[...SMD().doc,...SMD().com,...SMD().sal,...SMD().dom].some(r=>r.leg===l)){ smS.leg=l; renderSmed(); } }
    else if(!d&&smS.leg){ smS.leg=''; renderSmed(); } });
  on('sm-px','onclick',()=>{ smS.leg=''; renderSmed(); });
  on('sm-xls','onclick',()=>smExcel());
  document.querySelectorAll('[data-smper]').forEach(a=>a.onclick=e=>{ e.preventDefault(); smS.leg=a.dataset.smper; renderSmed(); window.scrollTo({top:0,behavior:'smooth'}); });
}
function smExcel(){
  const S=SMD(); if(!S) return; const tab=smS.leg?'per':smS.tab, x2=x=>!x||x.vino===null?'sin dato':x.vino?`fichó ${smHM(x.ent)}${x.sal!=null?' – '+smHM(x.sal):''}`:'no fichó'+(x.mot.length?' ('+x.mot.join(', ')+')':'');
  let H=[], R=[];
  if(tab==='inf'){ const M={}; const g=k=>M[k]||(M[k]={enf:0,doc:0,rep:0,dom:0,neg:0,sal:0});
    smFiltro(S.com).filter(smEsEnf).forEach(c=>g((c.f||'').slice(0,7)).enf++); smFiltro(S.doc).forEach(d=>{ const x=g((d.f||'').slice(0,7)); x.doc++; x.rep+=d.rep||0; });
    smFiltro(S.dom).forEach(v=>{ const x=g((v.f||'').slice(0,7)); x.dom++; if(SM_NEG.test(v.inf)) x.neg++; }); smFiltro(S.sal).forEach(s=>g((s.f||'').slice(0,7)).sal++);
    H=['Mes','Ausencias por enfermedad','Certificados','Días de reposo','Visitas a domicilio','No lo encontraron','Salidas por consulta']; R=Object.keys(M).filter(Boolean).sort().map(k=>[`${MESES_N[+k.slice(5)-1]} ${k.slice(0,4)}`,M[k].enf,M[k].doc,M[k].rep,M[k].dom,M[k].neg,M[k].sal]); }
  if(tab==='per'){ H=['Fecha','Legajo','Apellido y nombre','Qué','Detalle','Reloj ese día'];
    const L=[...smFiltro(S.doc).map(d=>[smFdoc(d),d,'Certificado',`${d.tipo} · ${d.rep} día(s) · ${d.pat} · ${d.med}`]),...smFiltro(S.com).map(c=>[c.f,c,smEsEnf(c)?'Ausencia por enfermedad':'Comunicación',`${c.mot} · ${c.cont} (${c.modo})`]),
      ...smFiltro(S.sal).map(s=>[s.f,s,'Salida por consulta',`${s.tipo} ${s.hora} · ${s.obs}`]),...smFiltro(S.dom).map(v=>[v.f,v,SM_NEG.test(v.inf)?'Médico a domicilio: no lo encontraron':'Médico a domicilio',v.inf])].filter(x=>x[0]).sort((a,b)=>b[0].localeCompare(a[0]));
    R=L.map(([f,r,t,d])=>[dmy(f),+r.leg,r.n,t,d,x2(smFich(r.leg,f))]); }
  if(tab==='doc'){ H=['Registro','Legajo','Apellido y nombre','Turno','Documento','Reposo','Desde','Hasta','Entrega','Alta','Incorporación','Patología','Centro','Médico','Matrícula','Fichó en el reposo']; R=smFiltro(S.doc).map(d=>{ const Rg=smRango(d), dias=[]; if(Rg) for(let f=Rg.a; f<=Rg.b&&dias.length<60; f=addD(f,1)) dias.push(f);
    const tr=dias.slice(1).filter(f=>{ const x=smFich(d.leg,f); return x&&x.vino; }); return [dmy(d.f),+d.leg,d.n,d.turno,d.tipo,d.rep,Rg?dmy(Rg.a):'',Rg?dmy(Rg.b):'',dmy(d.fent),dmy(d.falta),dmy(d.finc),d.pat,d.centro,d.med,d.mat,tr.map(dmy).join(', ')]; }); }
  if(tab==='com'){ H=['Fecha','Legajo','Apellido y nombre','Turno','Remitente','Modo','Motivo','Contenido','Reloj ese día','Certificado']; R=smFiltro(S.com).map(c=>[dmy(c.f),+c.leg,c.n,c.turno,c.rem,c.modo,c.mot,c.cont,x2(c.f&&smFich(c.leg,c.f)),c.f&&smCubre(c.leg,c.f)?'sí':'no']); }
  if(tab==='sal'){ H=['Fecha','Legajo','Apellido y nombre','Turno','Consulta','Observaciones','Hora (SM)','Reloj ese día']; R=smFiltro(S.sal).map(s=>[dmy(s.f),+s.leg,s.n,s.turno,s.tipo,s.obs,s.hora,x2(s.f&&smFich(s.leg,s.f))]); }
  if(tab==='dom'){ H=['Fecha','Legajo','Apellido y nombre','Informe','Resultado','Certificado vigente','Reloj ese día']; R=smFiltro(S.dom).map(v=>[dmy(v.f),+v.leg,v.n,v.inf,SM_NEG.test(v.inf)?'No lo encontraron':'',smCubre(v.leg,v.f)?'sí':'no',x2(smFich(v.leg,v.f))]); }
  const ws=XLSX.utils.aoa_to_sheet([H].concat(R)); ws['!cols']=H.map(h=>({wch:Math.max(10,Math.min(40,h.length+4))}));
  const wb=XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb,ws,(SM_TABS.find(t=>t[0]===tab)||[0,'Datos'])[1].slice(0,30)); XLSX.writeFile(wb,`servicio_medico_${smS.leg?'legajo_'+smS.leg:tab}_${hoy()}.xlsx`); App.toast('Excel descargado');
}
const _ovSm=App.onView; App.onView=(id,f)=>{ _ovSm(id,f); if(id==='v-smed') renderSmed(); };
