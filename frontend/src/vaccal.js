// ===================== VACACIONES · CALENDARIO POR EQUIPO =====================
// Vista estilo "calendario de equipo": una fila por persona, una columna por día, las vacaciones como barras.
// Por mes o por año completo (mes a mes). Filtra por nómina (efectivos, fuera de convenio, eventuales…), sector y turno.
// Domingos y feriados con color propio. Se descarga en Excel con el mismo formato.
let VC={mes:'',anio:'',modo:'mes',tipo:'',sector:'',turno:'',q:'',solo:true};
const VC_TIPOS={EF:'Efectivos',FC:'Fuera de convenio',EV:'Eventuales',EXT:'Personal externo'};
const VC_MC=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const vcLeg=l=>String(l||'').trim().replace(/^0+/,'');
const vcIso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
function vcSemana(iso){ const d=dObj(iso), t=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())), w=(t.getUTCDay()+6)%7; t.setUTCDate(t.getUTCDate()-w+3);
  const y0=new Date(Date.UTC(t.getUTCFullYear(),0,4)); return 1+Math.round(((t-y0)/864e5-3+((y0.getUTCDay()+6)%7))/7); }
const vcRango=(a,b)=>{ const A=dObj(a), B=dObj(b), m=(x)=>`${x.getDate()} ${VC_MC[x.getMonth()]}`;
  return a===b?`${m(A)} ${A.getFullYear()}`:A.getMonth()===B.getMonth()&&A.getFullYear()===B.getFullYear()?`${A.getDate()}–${B.getDate()} ${VC_MC[B.getMonth()]} ${B.getFullYear()}`:`${m(A)} – ${m(B)} ${B.getFullYear()}`; };
const vcDiasMes=mes=>{ const nd=new Date(+mes.slice(0,4),+mes.slice(5),0).getDate(); return [...Array(nd)].map((_,i)=>vcIso(new Date(+mes.slice(0,4),+mes.slice(5)-1,i+1))); };
const vcMeses=()=>VC.modo==='anio'?[...Array(12)].map((_,i)=>`${VC.anio}-${String(i+1).padStart(2,'0')}`):[VC.mes];
const vcCorte=(v,A,B)=>{ const a=v.d<A?A:v.d, b=v.h>B?B:v.h; return b>=a?Math.round((dObj(b)-dObj(a))/864e5)+1:0; };

// personas (nómina + plan de vacaciones + pedidos) con sus vacaciones
function vcDatos(){
  const P=new Map(), get=(leg,nombre)=>{ const k=vcLeg(leg); if(!k) return null; if(!P.has(k)) P.set(k,{leg:String(leg).trim(),nombre:nombre||'',tipo:'',sector:'',turno:'',vac:[]}); const o=P.get(k); if(!o.nombre&&nombre) o.nombre=nombre; return o; };
  try{ nmRows().forEach(r=>{ const o=get(r.leg,r.nombre); if(!o) return; o.tipo=r.tipo||''; o.sector=r.sector==='SIN SECTOR'?'':r.sector||''; o.turno=r.turno==='SIN TURNO'?'':r.turno||''; }); }catch(e){}
  const vist=new Set();
  vacRows().forEach(r=>{ if(!r.desde) return; const o=get(r.legajo,r.nombre); if(!o) return; if(!o.sector&&r.sector) o.sector=r.sector;
    const h=r.hasta||r.desde, k=vcLeg(r.legajo)+'|'+r.desde; if(vist.has(k)) return; vist.add(k); o.vac.push({d:r.desde,h,est:'plan'}); });
  try{ (VS.items||[]).filter(x=>x.estado==='pendiente'&&x.desde).forEach(x=>{ const o=get(x.legajo,x.nombre); if(!o) return; if(!o.sector&&x.sector) o.sector=x.sector;
    o.vac.push({d:x.desde,h:x.hasta||x.desde,est:'pendiente'}); }); }catch(e){}
  return [...P.values()];
}
// personas con los filtros; en cada una, sus vacaciones dentro del rango
function vcFiltro(T,A,B){
  const q=normTxt(VC.q||'');
  let L=T.filter(p=>(!VC.tipo||p.tipo===VC.tipo)&&(!VC.sector||p.sector===VC.sector)&&(!VC.turno||p.turno===VC.turno)&&(!q||normTxt(p.nombre).includes(q)||p.leg.includes(VC.q.trim())))
    .map(p=>Object.assign({},p,{en:p.vac.filter(v=>v.d<=B&&v.h>=A).sort((a,b)=>a.d.localeCompare(b.d))}));
  if(VC.solo) L=L.filter(p=>p.en.length);
  const k=p=>p.en[0]?p.en[0].d:'9';
  return L.sort((a,b)=>k(a)<k(b)?-1:k(a)>k(b)?1:a.nombre.localeCompare(b.nombre,'es'));
}
const vcClsDia=d=>{ const w=dObj(d).getDay(); return (w===0?' vc-do':w===6?' vc-sa':'')+(cxFer(d)?' vc-fe':'')+(d===hoy()?' vc-hoy':''); };
const vcInic=n=>{ const [ap,no]=String(n).split(','); return ((no||'').trim()[0]||'')+((ap||'').trim()[0]||''); };

function vcBloque(mes,T){
  const dias=vcDiasMes(mes), A=dias[0], B=dias[dias.length-1], L=vcFiltro(T,A,B);
  if(VC.modo==='anio'&&VC.solo&&!L.length) return '';
  const diasV=L.reduce((a,p)=>a+p.en.reduce((b,v)=>b+vcCorte(v,A,B),0),0);
  return `${VC.modo==='anio'?`<div class="vc-mt">${MESES_N[+mes.slice(5)-1]} ${mes.slice(0,4)}<span>${L.length} persona(s) · ${L.reduce((a,p)=>a+p.en.length,0)} salida(s) · ${diasV} días</span></div>`:''}
    <div class="vc-scroll"><div class="vc-grid" style="--vc-n:${dias.length}">
      <div class="vc-row vc-h1"><div class="vc-n"></div>${dias.map(d=>`<div class="vc-d${vcClsDia(d)}">${DOW[dObj(d).getDay()].slice(0,3).toLowerCase()}</div>`).join('')}</div>
      <div class="vc-row vc-h2"><div class="vc-n"></div>${dias.map(d=>`<div class="vc-d${vcClsDia(d)}" title="${cxFer(d)?esc(cxFer(d).n):''}"><span>${+d.slice(8)}</span></div>`).join('')}</div>
      <div class="vc-row vc-h3"><div class="vc-n"></div><div class="vc-mesb" style="grid-column:2 / span ${dias.length}">${MESES_N[+mes.slice(5)-1]} ${mes.slice(0,4)}</div></div>
      ${L.length?L.map(p=>`<div class="vc-row vc-p"><div class="vc-n"><span class="vc-av">${esc(vcInic(p.nombre))}</span><div><b>${esc(p.nombre)}</b><small>${esc([p.leg,VC_TIPOS[p.tipo]||'',p.sector,p.turno].filter(Boolean).join(' · '))}</small></div></div>
        ${dias.map((d,i)=>`<div class="vc-c${vcClsDia(d)}" style="grid-column:${i+2}"></div>`).join('')}
        ${p.en.map(v=>{ const a=v.d<A?A:v.d, b=v.h>B?B:v.h, ia=dias.indexOf(a), ib=dias.indexOf(b);
          return `<div class="vc-v ${v.est}${v.d<A?' cont-i':''}${v.h>B?' cont-d':''}" style="grid-column:${ia+2} / ${ib+3}" title="${v.est==='pendiente'?'Pedido pendiente':'Vacaciones'}: ${dmy(v.d)} al ${dmy(v.h)}"><b>${v.est==='pendiente'?'Pedido pendiente':'Vacaciones'}</b><small>${vcRango(v.d,v.h)}</small></div>`; }).join('')}</div>`).join('')
        :`<div class="vc-vacio">${VC.solo?'Nadie de esta selección tiene vacaciones programadas en el mes.':'No hay personas con estos filtros.'}</div>`}
    </div></div>`;
}

function renderVacCal(){
  const el=$('#vc-body'); if(!el) return;
  const h=hoy(); if(!VC.mes) VC.mes=h.slice(0,7); if(!VC.anio) VC.anio=String(+h.slice(0,4)+(+h.slice(5,7)>=10?1:0));
  const T=vcDatos(), M=vcMeses(), A=M[0]+'-01', B=vcDiasMes(M[M.length-1]).pop(), Lt=vcFiltro(T,A,B);
  const secs=[...new Set(T.map(p=>p.sector).filter(Boolean))].sort(), turs=[...new Set(T.map(p=>p.turno).filter(Boolean))].sort();
  const diasV=Lt.reduce((a,p)=>a+p.en.reduce((b,v)=>b+vcCorte(v,A,B),0),0);
  const opt=(v,t,sel)=>`<option value="${esc(v)}"${v===sel?' selected':''}>${esc(t)}</option>`;
  const anios=[...new Set([+h.slice(0,4)-1,+h.slice(0,4),+h.slice(0,4)+1].concat(T.flatMap(p=>p.vac.map(v=>+v.d.slice(0,4)))))].filter(y=>y>2000).sort();
  const blq=M.map(m=>vcBloque(m,T)).join('');
  el.innerHTML=`<div class="vc-bar">
      <div class="vc-nav"><div class="vc-modo"><button class="${VC.modo==='mes'?'on':''}" data-vcmodo="mes">Mes</button><button class="${VC.modo==='anio'?'on':''}" data-vcmodo="anio">Año</button></div>
        ${VC.modo==='mes'?`<button class="btn ghost sm" data-vcm="-1" title="Mes anterior">‹</button><button class="btn ghost sm" data-vcm="0">Hoy</button><button class="btn ghost sm" data-vcm="1" title="Mes siguiente">›</button>
          <b>${MESES_N[+VC.mes.slice(5)-1]} ${VC.mes.slice(0,4)}</b><span class="muted">${dmy(A)} al ${dmy(B)}</span>`
          :`<select id="vc-anio">${anios.map(y=>opt(String(y),String(y),VC.anio)).join('')}</select><b>Año ${VC.anio}</b><span class="muted">enero a diciembre, mes a mes</span>`}</div>
      <div class="vc-fil">
        <select id="vc-tipo">${opt('','Toda la nómina',VC.tipo)}${Object.entries(VC_TIPOS).map(([k,v])=>opt(k,v,VC.tipo)).join('')}</select>
        <select id="vc-sec">${opt('','Todos los sectores',VC.sector)}${secs.map(s=>opt(s,s,VC.sector)).join('')}</select>
        <select id="vc-tur">${opt('','Todos los turnos',VC.turno)}${turs.map(s=>opt(s,s,VC.turno)).join('')}</select>
        <input type="text" id="vc-q" placeholder="Apellido o legajo" value="${esc(VC.q)}">
        <label class="chk"><input type="checkbox" id="vc-solo"${VC.solo?' checked':''}> Solo con vacaciones${VC.modo==='anio'?' en el año':' en el mes'}</label>
        <button class="btn primary sm" id="vc-xls">Descargar Excel</button><button class="btn ghost sm" id="vc-prog" title="Todas las personas de la selección, en orden alfabético, con sus vacaciones por mes (todos los años cargados)">Vacaciones programadas</button><button class="btn ghost sm" id="vc-print">Imprimir</button>
      </div></div>
    <div class="vc-res"><b>${Lt.length}</b> persona(s) · <b>${Lt.reduce((a,p)=>a+p.en.length,0)}</b> salida(s) · <b>${diasV}</b> días de vacaciones ${VC.modo==='anio'?'en el año':'en el mes'}
      <span class="vc-ley"><i class="vc-l plan"></i>Programadas <i class="vc-l pendiente"></i>Pedido pendiente <i class="vc-l do"></i>Domingo <i class="vc-l fe"></i>Feriado</span></div>
    ${blq||`<div class="vc-vacio">Nadie de esta selección tiene vacaciones programadas en ${VC.anio}.</div>`}`;
}

// ---- Excel: una hoja por mes (y en el año, una hoja de resumen), con el mismo formato que la pantalla ----
async function vcExcel(){
  const T=vcDatos(), M=vcMeses(), wb=new ExcelJS.Workbook(); wb.creator='Panel RRHH I.Casanova';
  const C={verde:'FF22C55E',verdeF:'FFDCFCE7',nar:'FFF97316',narF:'FFFFEDD5',dom:'FFE0E7FF',fer:'FFFEF3C7',cab:'FF0F766E',cab2:'FFCCFBF1',gris:'FFF1F5F9',borde:'FFCBD5E1'};
  const fino={style:'thin',color:{argb:C.borde}}, B={top:fino,left:fino,bottom:fino,right:fino};
  const fill=c=>({type:'pattern',pattern:'solid',fgColor:{argb:c}});
  const filt=[VC.tipo?VC_TIPOS[VC.tipo]:'Toda la nómina',VC.sector||'',VC.turno||'',VC.q?`búsqueda "${VC.q}"`:''].filter(Boolean).join(' · ');
  let hojas=0;
  // resumen del año: días de vacaciones de cada persona en cada mes
  if(VC.modo==='anio'){
    const A=`${VC.anio}-01-01`, Bf=`${VC.anio}-12-31`, L=vcFiltro(T,A,Bf);
    const ws=wb.addWorksheet(`Resumen ${VC.anio}`,{views:[{state:'frozen',xSplit:2,ySplit:4}],pageSetup:{orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0}});
    ws.columns=[{width:34},{width:10},{width:18},{width:22},{width:14}].concat(MESES_N.map(()=>({width:8})),[{width:9}]);
    ws.mergeCells(1,1,1,18); Object.assign(ws.getCell(1,1),{value:`Vacaciones ${VC.anio} · ${filt}`}); ws.getCell(1,1).font={bold:true,size:15,color:{argb:'FFFFFFFF'}}; ws.getCell(1,1).fill=fill(C.cab); ws.getRow(1).height=26;
    ws.mergeCells(2,1,2,18); ws.getCell(2,1).value=`Días de vacaciones de cada persona por mes · emitido ${new Date().toLocaleDateString('es-AR')}`; ws.getCell(2,1).font={size:10,color:{argb:'FF475569'}};
    const h=ws.getRow(4); h.values=['Apellido y nombre','Legajo','Nómina','Sector','Turno'].concat(MESES_N.map(m=>m.slice(0,3)),['Total']);
    h.eachCell(c=>{ c.font={bold:true,size:10}; c.fill=fill(C.cab2); c.border=B; c.alignment={horizontal:'center',vertical:'middle'}; });
    L.forEach(p=>{ const por=MESES_N.map((_,i)=>{ const ds=vcDiasMes(`${VC.anio}-${String(i+1).padStart(2,'0')}`); return p.en.reduce((a,v)=>a+vcCorte(v,ds[0],ds[ds.length-1]),0); });
      const r=ws.addRow([p.nombre,+p.leg||p.leg,VC_TIPOS[p.tipo]||'',p.sector,p.turno].concat(por.map(n=>n||''),[por.reduce((a,b)=>a+b,0)]));
      r.eachCell({includeEmpty:true},(c,k)=>{ c.border=B; c.font={size:10,bold:k===18}; if(k>=6){ c.alignment={horizontal:'center'}; if(k<18&&c.value) c.fill=fill(C.verdeF); } }); });
    const tr=ws.addRow(['Total',`${L.length} persona(s)`,'','',''].concat(MESES_N.map((_,i)=>({formula:`SUM(${ws.getColumn(6+i).letter}5:${ws.getColumn(6+i).letter}${4+L.length})`})),[{formula:`SUM(R5:R${4+L.length})`}]));
    tr.eachCell({includeEmpty:true},c=>{ c.font={bold:true,size:10}; c.fill=fill(C.gris); c.border=B; c.alignment={horizontal:'center'}; }); tr.getCell(1).alignment={horizontal:'left'};
    hojas++;
  }
  for(const mes of M){
    const dias=vcDiasMes(mes), A=dias[0], Bf=dias[dias.length-1], L=vcFiltro(T,A,Bf);
    if(VC.modo==='anio'&&VC.solo&&!L.length) continue;
    const nom=`${MESES_N[+mes.slice(5)-1]} ${mes.slice(0,4)}`, nc=5+dias.length;
    const ws=wb.addWorksheet(VC.modo==='anio'?MESES_N[+mes.slice(5)-1]:nom,{views:[{state:'frozen',xSplit:2,ySplit:5}],pageSetup:{orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0,margins:{left:.3,right:.3,top:.4,bottom:.4,header:0,footer:0}}});
    ws.columns=[{width:32},{width:9},{width:16},{width:18},{width:12}].concat(dias.map(()=>({width:4.3})));
    // banda del mes bien marcada
    ws.mergeCells(1,1,1,nc); ws.getCell(1,1).value=`${nom.toUpperCase()}  ·  Vacaciones  ·  ${filt}`;
    ws.getCell(1,1).font={bold:true,size:15,color:{argb:'FFFFFFFF'}}; ws.getCell(1,1).fill=fill(C.cab); ws.getCell(1,1).alignment={vertical:'middle'}; ws.getRow(1).height=28;
    const diasV=L.reduce((a,p)=>a+p.en.reduce((b,v)=>b+vcCorte(v,A,Bf),0),0);
    ws.mergeCells(2,1,2,nc); ws.getCell(2,1).value=`${L.length} persona(s) · ${L.reduce((a,p)=>a+p.en.length,0)} salida(s) · ${diasV} días de vacaciones · del ${dmy(A)} al ${dmy(Bf)}`; ws.getCell(2,1).font={size:10,color:{argb:'FF334155'}};
    // encabezados: semana, día de la semana, número
    const r3=ws.getRow(3), r4=ws.getRow(4), r5=ws.getRow(5);
    ['Apellido y nombre','Legajo','Nómina','Sector','Turno'].forEach((t,i)=>{ ws.mergeCells(3,i+1,5,i+1); const c=ws.getCell(3,i+1); c.value=t; c.font={bold:true,size:10}; c.fill=fill(C.cab2); c.alignment={vertical:'middle',horizontal:'center',wrapText:true}; c.border=B; });
    ws.mergeCells(3,6,3,5+dias.length); { const c=ws.getCell(3,6); c.value=nom.toUpperCase(); c.font={size:12,bold:true,color:{argb:'FFFFFFFF'}}; c.alignment={horizontal:'center',vertical:'middle'}; c.fill=fill('FF0EA5E9'); c.border=B; } ws.getRow(3).height=20;
    dias.forEach((d,i)=>{ const w=dObj(d).getDay(), fe=cxFer(d), bg=w===0?C.dom:fe?C.fer:'FFFFFFFF';
      const a=r4.getCell(6+i), b=r5.getCell(6+i); a.value=DOW[w].slice(0,2).toLowerCase(); b.value=+d.slice(8);
      [a,b].forEach(c=>{ c.alignment={horizontal:'center'}; c.border=B; c.fill=fill(bg); c.font={size:9,bold:c===b,color:{argb:w===0?'FF4338CA':fe?'FFB45309':'FF0F172A'}}; });
      if(fe) b.note=fe.n; });
    r4.height=14; r5.height=16;
    // una fila por persona; los días de vacaciones pintados
    L.forEach(p=>{ const r=ws.addRow([p.nombre,+p.leg||p.leg,VC_TIPOS[p.tipo]||'',p.sector,p.turno]); r.height=18;
      r.eachCell({includeEmpty:true},c=>{ c.border=B; c.font={size:10}; c.alignment={vertical:'middle'}; }); r.getCell(1).font={size:10,bold:true};
      dias.forEach((d,i)=>{ const c=r.getCell(6+i), w=dObj(d).getDay(), v=p.en.find(x=>x.d<=d&&x.h>=d);
        c.border=B; c.alignment={horizontal:'center',vertical:'middle'}; c.font={size:8,bold:true,color:{argb:'FF14532D'}};
        if(v){ c.fill=fill(v.est==='pendiente'?C.narF:C.verdeF); c.value=v.est==='pendiente'?'P':'V'; if(v.est==='pendiente') c.font={size:8,bold:true,color:{argb:'FF9A3412'}};
          if(v.d===d){ c.border=Object.assign({},B,{left:{style:'medium',color:{argb:v.est==='pendiente'?C.nar:C.verde}}}); c.note=`${v.est==='pendiente'?'Pedido pendiente':'Vacaciones'}: ${dmy(v.d)} al ${dmy(v.h)}`; } }
        else if(w===0) c.fill=fill(C.dom); else if(cxFer(d)) c.fill=fill(C.fer); }); });
    if(!L.length){ const r=ws.addRow(['Nadie de esta selección tiene vacaciones en el mes.']); r.getCell(1).font={italic:true,color:{argb:'FF64748B'}}; }
    ws.addRow([]); const ly=ws.addRow(['Referencias:','V = vacaciones','P = pedido pendiente','Domingo','Feriado']);
    ly.getCell(1).font={bold:true,size:9}; ly.getCell(2).fill=fill(C.verdeF); ly.getCell(3).fill=fill(C.narF); ly.getCell(4).fill=fill(C.dom); ly.getCell(5).fill=fill(C.fer);
    [2,3,4,5].forEach(k=>{ ly.getCell(k).font={size:9}; ly.getCell(k).border=B; });
    hojas++;
  }
  if(!hojas){ App.toast('No hay vacaciones para descargar con estos filtros',true); return; }
  const buf=await wb.xlsx.writeBuffer(), a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
  a.download=`Vacaciones ${VC.modo==='anio'?VC.anio:MESES_N[+VC.mes.slice(5)-1]+' '+VC.mes.slice(0,4)}${VC.tipo?' - '+VC_TIPOS[VC.tipo]:''}${VC.sector?' - '+VC.sector:''}.xlsx`.replace(/[\\/:*?"<>|]/g,'');
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  App.toast(`Excel de vacaciones descargado${VC.modo==='anio'?` (${hojas} hojas)`:''}`);
}

// ---- Excel "Vacaciones programadas": todas las personas de la selección (con o sin vacaciones), en orden alfabético,
// con una columna por mes de cada año cargado (2026 y a la derecha 2027…) y las fechas de cada salida en el mes en que empieza ----
async function vcExcelProg(){
  const T=vcDatos(), q=normTxt(VC.q||'');
  const L=T.filter(p=>(!VC.tipo||p.tipo===VC.tipo)&&(!VC.sector||p.sector===VC.sector)&&(!VC.turno||p.turno===VC.turno)&&(!q||normTxt(p.nombre).includes(q)||p.leg.includes(VC.q.trim())))
    .filter(p=>p.nombre).sort((a,b)=>a.nombre.localeCompare(b.nombre,'es'));
  if(!L.length){ App.toast('No hay personas con estos filtros',true); return; }
  const y0=+hoy().slice(0,4), ys=new Set([y0,y0+1]); L.forEach(p=>p.vac.forEach(v=>ys.add(+v.d.slice(0,4))));
  const A=[...ys].filter(y=>y>=y0).sort();   // años: el actual y los siguientes con algo cargado (ej. 2026 y 2027)
  const wb=new ExcelJS.Workbook(); wb.creator='Panel RRHH I.Casanova';
  const ws=wb.addWorksheet('Vacaciones programadas',{views:[{state:'frozen',xSplit:2,ySplit:4}],pageSetup:{orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0,paperSize:9}});
  const fino={style:'thin',color:{argb:'FFCBD5E1'}}, B={top:fino,left:fino,bottom:fino,right:fino}, fill=c=>({type:'pattern',pattern:'solid',fgColor:{argb:c}});
  const COL_A=['FF0F766E','FF1D4ED8','FF7C3AED','FFB45309'], COL_F=['FFCCFBF1','FFDBEAFE','FFEDE9FE','FFFEF3C7'];
  const base=['Apellido y nombre','Legajo','Nómina','Sector','Turno'], nCol=base.length+A.length*13;
  ws.columns=[{width:34},{width:10},{width:16},{width:20},{width:12}].concat(A.flatMap(()=>MESES_N.map(()=>({width:15})).concat([{width:9}])));
  const filt=[VC.tipo?VC_TIPOS[VC.tipo]:'Toda la nómina',VC.sector||'',VC.turno||'',VC.q?`búsqueda "${VC.q}"`:''].filter(Boolean).join(' · ');
  ws.mergeCells(1,1,1,nCol); ws.getCell(1,1).value=`Vacaciones programadas ${A[0]}–${A[A.length-1]} · ${filt}`;
  ws.getCell(1,1).font={bold:true,size:15,color:{argb:'FFFFFFFF'}}; ws.getCell(1,1).fill=fill('FF0F172A'); ws.getCell(1,1).alignment={vertical:'middle'}; ws.getRow(1).height=28;
  ws.mergeCells(2,1,2,nCol); ws.getCell(2,1).value=`${L.length} persona(s) en orden alfabético · cada salida figura en el mes en que empieza, con sus fechas y días · emitido ${new Date().toLocaleDateString('es-AR')}`;
  ws.getCell(2,1).font={size:10,color:{argb:'FF475569'}};
  // fila 3: franja de cada año; fila 4: meses
  base.forEach((t,i)=>{ ws.mergeCells(3,i+1,4,i+1); const c=ws.getCell(3,i+1); c.value=t; c.font={bold:true,size:10}; c.fill=fill('FFF1F5F9'); c.border=B; c.alignment={horizontal:'center',vertical:'middle',wrapText:true}; });
  A.forEach((y,k)=>{ const c0=base.length+1+k*13; ws.mergeCells(3,c0,3,c0+12); const c=ws.getCell(3,c0); c.value=String(y);
    c.font={bold:true,size:13,color:{argb:'FFFFFFFF'}}; c.fill=fill(COL_A[k%4]); c.alignment={horizontal:'center',vertical:'middle'}; c.border=B;
    MESES_N.concat([`Días ${y}`]).forEach((m,i)=>{ const h=ws.getCell(4,c0+i); h.value=i<12?m:m; h.font={bold:true,size:10,color:{argb:i<12?'FF0F172A':'FFFFFFFF'}}; h.fill=fill(i<12?COL_F[k%4]:COL_A[k%4]); h.border=B; h.alignment={horizontal:'center',vertical:'middle'}; });
    ws.getCell(4,c0).border=Object.assign({},B,{left:{style:'medium',color:{argb:COL_A[k%4]}}}); });
  ws.getRow(3).height=22; ws.getRow(4).height=18;
  const dd=v=>Math.round((dObj(v.h)-dObj(v.d))/864e5)+1, fm=d=>`${d.slice(8,10)}/${d.slice(5,7)}`;
  L.forEach((p,i)=>{
    const vals=[p.nombre,+p.leg||p.leg,VC_TIPOS[p.tipo]||'',p.sector,p.turno], cel=[];
    A.forEach(y=>{ let tot=0; for(let m=1;m<=12;m++){ const mm=`${y}-${String(m).padStart(2,'0')}`, vs=p.vac.filter(v=>v.d.slice(0,7)===mm).sort((a,b)=>a.d.localeCompare(b.d));
        tot+=vs.filter(v=>v.est!=='pendiente').reduce((a,v)=>a+dd(v),0);
        cel.push(vs); vals.push(vs.map(v=>`${fm(v.d)} al ${fm(v.h)}${v.h.slice(0,4)!==v.d.slice(0,4)?'/'+v.h.slice(0,4):''} (${dd(v)} d)${v.est==='pendiente'?' pendiente':''}`).join('\n')); }
      cel.push(null); vals.push(tot||''); });
    const r=ws.addRow(vals); const lineas=Math.max(1,...cel.map(c=>c?c.length:0)); r.height=Math.max(18,lineas*14);
    r.eachCell({includeEmpty:true},(c,k)=>{ c.border=B; c.font={size:10,bold:k===1}; c.alignment={vertical:'middle',wrapText:k>base.length};
      if(i%2) c.fill=fill('FFF8FAFC'); });
    cel.forEach((vs,j)=>{ const c=r.getCell(base.length+1+j); if(vs===null){ c.font={size:10,bold:true}; c.alignment={horizontal:'center',vertical:'middle'}; return; }
      if(vs.length){ const pend=vs.every(v=>v.est==='pendiente'); c.fill=fill(pend?'FFFFEDD5':'FFDCFCE7'); c.font={size:9.5,color:{argb:pend?'FF9A3412':'FF14532D'}}; c.alignment={horizontal:'center',vertical:'middle',wrapText:true}; }
      if(j%13===0) c.border=Object.assign({},B,{left:{style:'medium',color:{argb:COL_A[Math.floor(j/13)%4]}}}); });
  });
  ws.addRow([]); const ly=ws.addRow(['Referencias:','','','Con vacaciones programadas','Pedido pendiente']);
  ly.getCell(1).font={bold:true,size:9}; ly.getCell(4).fill=fill('FFDCFCE7'); ly.getCell(5).fill=fill('FFFFEDD5'); [4,5].forEach(k=>{ ly.getCell(k).font={size:9}; ly.getCell(k).border=B; });
  const buf=await wb.xlsx.writeBuffer(), a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
  a.download=`Vacaciones programadas ${A[0]}-${A[A.length-1]}${VC.tipo?' - '+VC_TIPOS[VC.tipo]:''}${VC.sector?' - '+VC.sector:''}.xlsx`.replace(/[\\/:*?"<>|]/g,'');
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  App.toast(`Vacaciones programadas: ${L.length} persona(s), ${A.join(' y ')}`);
}

document.addEventListener('click',e=>{
  const v=document.getElementById('pv-cal'); if(!v) return;
  if(e.target.closest('[data-p="pv-cal"]')){ setTimeout(renderVacCal,0); return; }
  if(!v.contains(e.target)) return;
  const md=e.target.closest('[data-vcmodo]'); if(md){ VC.modo=md.dataset.vcmodo; renderVacCal(); return; }
  const m=e.target.closest('[data-vcm]'); if(m){ const k=+m.dataset.vcm; if(!k) VC.mes=hoy().slice(0,7); else { const d=new Date(+VC.mes.slice(0,4),+VC.mes.slice(5)-1+k,1); VC.mes=vcIso(d).slice(0,7); } renderVacCal(); return; }
  if(e.target.id==='vc-xls'){ vcExcel(); return; }
  if(e.target.id==='vc-prog'){ vcExcelProg(); return; }
  if(e.target.id==='vc-print'){ document.body.classList.add('vc-printing'); setTimeout(()=>{ window.print(); setTimeout(()=>document.body.classList.remove('vc-printing'),500); },50); }
});
document.addEventListener('change',e=>{
  if(!e.target.closest||!e.target.closest('#pv-cal')) return;
  const id=e.target.id;
  if(id==='vc-tipo') VC.tipo=e.target.value; else if(id==='vc-sec') VC.sector=e.target.value; else if(id==='vc-tur') VC.turno=e.target.value; else if(id==='vc-solo') VC.solo=e.target.checked; else if(id==='vc-anio') VC.anio=e.target.value; else return;
  renderVacCal();
});
document.addEventListener('input',e=>{ if(e.target.id!=='vc-q') return; VC.q=e.target.value; clearTimeout(VC._t); VC._t=setTimeout(()=>{ renderVacCal(); const i=$('#vc-q'); if(i){ i.focus(); i.setSelectionRange(i.value.length,i.value.length); } },250); });
const _ovVc=App.onView; App.onView=(id,f)=>{ _ovVc(id,f); if(id==='v-vacaciones'&&document.querySelector('#pv-cal.on')) renderVacCal(); };
