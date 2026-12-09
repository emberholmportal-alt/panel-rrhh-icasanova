/* ===================== NAVIDAD: nieve sutil + guirnalda de pino ===================== */
// Solo del 1/12 al 6/1. Se apaga con el interruptor "Nieve navideña" y si el sistema pide menos movimiento.
const XMAS=(()=>{
  const d=new Date(), temporada=d.getMonth()===11||(d.getMonth()===0&&d.getDate()<=6);
  let cv=null, ctx=null, fl=[], raf=0, last=0, W=0, H=0, dpr=1, garl=null;
  const quiere=()=>temporada&&UI.nieve!==false&&!reduced;
  // copos con forma de cristal (seis brazos con ramitas), dibujados una vez y reutilizados
  // copos con forma de cristal (seis brazos con ramitas); en Modo Gris llevan un contorno gris para verse sobre fondo claro
  const SPR=[], SPRG=[]; function sprites(){ if(SPR.length) return; for(const borde of [false,true]) for(let v=0;v<3;v++){ const R=16, c=document.createElement('canvas'); c.width=c.height=R*2+6; const g=c.getContext('2d');
      g.translate(R+3,R+3); g.lineCap='round';
      const trazo=()=>{ for(let k=0;k<6;k++){ g.save(); g.rotate(k*Math.PI/3); g.beginPath(); g.moveTo(0,0); g.lineTo(0,-R);
        const b=[[.42,.34],[.68,.26]].concat(v===1?[[.22,.22]]:[]); b.forEach(([p,l])=>{ g.moveTo(0,-R*p); g.lineTo(-R*l,-R*p-R*l*(v===2?.55:.8)); g.moveTo(0,-R*p); g.lineTo(R*l,-R*p-R*l*(v===2?.55:.8)); });
        g.stroke(); g.restore(); } g.beginPath(); g.arc(0,0,2.4,0,6.283); g.fill(); };
      if(borde){ g.strokeStyle=g.fillStyle='rgba(71,85,105,.75)'; g.lineWidth=4.4; trazo(); }
      else { g.shadowColor='rgba(200,225,255,.9)'; g.shadowBlur=3; }
      g.strokeStyle=g.fillStyle='#f8fbff'; g.lineWidth=2.2; trazo(); (borde?SPRG:SPR).push(c); } }
  const gris=()=>document.documentElement.classList.contains('gris');
  // nieve acumulada abajo: un perfil de alturas que crece con cada copo que llega al piso
  let suelo=[], SP=6; const TOPE=()=>Math.min(24,Math.max(14,H*.026));
  function armarSuelo(){ const n=Math.ceil(W/SP)+2, viejo=suelo; suelo=Array.from({length:n},(_,i)=>viejo[i]!=null?viejo[i]:8+Math.sin(i*.31)*1.6+Math.sin(i*.07+1)*2.2+Math.random()*.8); }
  function posar(x,cant){ const i=Math.round(x/SP), top=TOPE(); for(let k=-3;k<=3;k++){ const j=i+k; if(j<0||j>=suelo.length) continue;
      const lim=top*(.78+.22*Math.sin(j*.19)); suelo[j]=Math.min(lim,suelo[j]+cant*(1-Math.abs(k)/4)); } }
  function dibujarSuelo(){ if(!suelo.length) return; ctx.beginPath(); ctx.moveTo(0,H); ctx.lineTo(0,H-suelo[0]);
    for(let i=1;i<suelo.length;i++){ const x=i*SP, xm=x-SP/2; ctx.quadraticCurveTo(x-SP,H-suelo[i-1],xm,H-(suelo[i-1]+suelo[i])/2); }
    ctx.lineTo(W,H); ctx.closePath();
    const top=TOPE(), gr=ctx.createLinearGradient(0,H-top,0,H); gr.addColorStop(0,'rgba(248,251,255,.95)'); gr.addColorStop(.55,'rgba(226,236,250,.9)'); gr.addColorStop(1,'rgba(196,212,235,.85)');
    const g2=gris(); ctx.save(); ctx.shadowColor=g2?'rgba(51,65,85,.35)':'rgba(180,210,255,.55)'; ctx.shadowBlur=g2?6:8; ctx.fillStyle=gr; ctx.fill(); ctx.restore();
    if(g2){ ctx.save(); ctx.lineWidth=1.3; ctx.strokeStyle='rgba(100,116,139,.8)'; ctx.stroke(); ctx.restore(); }
    // brillitos sobre la nieve
    ctx.fillStyle='rgba(255,255,255,.9)'; for(let i=2;i<suelo.length;i+=7){ const y=H-suelo[i]+2+(i%3); ctx.fillRect(i*SP+(i%5),y,1.2,1.2); } }
  function medir(){ dpr=Math.min(2,devicePixelRatio||1); W=innerWidth; H=innerHeight; cv.width=W*dpr; cv.height=H*dpr; ctx.setTransform(dpr,0,0,dpr,0,0);
    sprites(); armarSuelo(); const n=Math.round(Math.min(80,Math.max(26,W*H/24000))); while(fl.length<n) fl.push(copo(true)); fl.length=n; }
  function copo(arriba){ const z=Math.random(), cristal=z>.5;
    return {x:Math.random()*W,y:arriba?Math.random()*H:-12,r:cristal?2.2+(z-.5)*4.4:.7+z*1.4,cr:cristal,s:Math.floor(Math.random()*3),
      v:.3+z*.7,a:cristal?.42+Math.random()*.3:.22+z*.33,o:Math.random()*6.28,w:.004+Math.random()*.01,g:Math.random()*6.28,gv:(Math.random()-.5)*.03}; }
  function paso(t){ raf=requestAnimationFrame(paso); if(t-last<33) return; const dt=Math.min(3,(t-last)/16.7||1); last=t;
    ctx.clearRect(0,0,W,H); const gr=gris();
    for(const f of fl){ f.o+=f.w*dt; f.y+=f.v*dt; f.x+=Math.sin(f.o)*.35*dt; f.g+=f.gv*dt;
      if(f.x<-8) f.x=W+8; else if(f.x>W+8) f.x=-8;
      const piso=H-(suelo[Math.round(f.x/SP)]||0);
      if(f.y>=piso-f.r*.3){ if(f.x>=0&&f.x<=W) posar(f.x,f.cr?1.4:.5); Object.assign(f,copo(false)); continue; }
      if(f.cr){ const sz=f.r*1.6; ctx.save(); ctx.globalAlpha=gr?Math.min(1,f.a+.25):f.a; ctx.translate(f.x,f.y); ctx.rotate(f.g); ctx.drawImage((gr?SPRG:SPR)[f.s],-sz,-sz,sz*2,sz*2); ctx.restore(); }
      else { ctx.beginPath(); ctx.arc(f.x,f.y,f.r,0,6.283); ctx.fillStyle=`rgba(248,251,255,${gr?Math.min(1,f.a+.3):f.a})`; ctx.fill(); if(gr){ ctx.lineWidth=.8; ctx.strokeStyle=`rgba(71,85,105,${Math.min(.8,f.a+.2)})`; ctx.stroke(); } } }
    dibujarSuelo(); }
  // gorrito de Papá Noel sobre la esquina del logo
  function gorro(){ const chip=document.querySelector('.brand .lg-chip'); if(!chip||chip.querySelector('.xmas-hat')) return;
    const h=document.createElement('span'); h.className='xmas-hat'; h.setAttribute('aria-hidden','true'); h.dataset.nogris='';
    h.innerHTML=`<svg viewBox="0 0 64 56" width="40" height="35"><defs><linearGradient id="xh-r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ef4444"/><stop offset="1" stop-color="#991b1b"/></linearGradient></defs>
      <path d="M10 42 C12 24 22 8 40 6 C50 5 57 12 58 24 C55 18 49 15 44 17 C47 24 48 33 50 42 Z" fill="url(#xh-r)"/>
      <path d="M40 6 C33 12 30 26 31 42" stroke="rgba(0,0,0,.18)" stroke-width="2" fill="none"/>
      <rect x="5" y="38" width="50" height="12" rx="6" fill="#f8fafc"/><path d="M9 41h42M11 46h38" stroke="#dbe4ee" stroke-width="1.4" stroke-dasharray="2 3"/>
      <circle cx="57" cy="26" r="6.5" fill="#f8fafc"/><circle cx="55" cy="24" r="2" fill="#fff"/></svg>`;
    chip.appendChild(h); }
  // guirnalda de pino: tramos colgados entre ganchos, con agujas verdes, moños rojos, bolitas y luces encima
  function guirnaldaSvg(Wt){
    let sd=7; const rnd=()=>(sd=(sd*9301+49297)%233280)/233280;
    const tramo=Wt<900?170:230, n=Math.max(3,Math.round(Wt/tramo)), L=Wt/n, top=5, sag=11;
    const yAt=x=>{ const t=(x%L)/L; return top+sag*Math.sin(Math.PI*t); };
    let osc='', med='', cla='', bol='', luz='', mon='';
    for(let x=0;x<=Wt;x+=1.6){ const y=yAt(x);
      for(let k=0;k<3;k++){ const a=rnd()*6.283, len=3+rnd()*5.5, x2=x+Math.cos(a)*len, y2=y+Math.sin(a)*len*.75, seg=`M${x.toFixed(1)} ${y.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`;
        const c=rnd(); if(c<.42) osc+=seg; else if(c<.85) med+=seg; else cla+=seg; } }
    const colB=['#dc2626','#f59e0b','#e5e7eb','#2563eb'], colL=['r','y','b','g'];
    for(let s=0;s<n;s++){ const x0=s*L;
      [.28,.5,.72].forEach((f,q)=>{ const x=x0+L*f, y=yAt(x)+4.5; bol+=`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6" fill="${colB[(s+q)%4]}"/><circle cx="${(x-.8).toFixed(1)}" cy="${(y-.9).toFixed(1)}" r=".8" fill="#fff" opacity=".7"/>`; });
      for(let q=0;q<6;q++){ const x=x0+L*(q+.5)/6; luz+=`<i class="${colL[(s*6+q)%4]}" style="left:${(x/Wt*100).toFixed(2)}%;top:${(yAt(x)-3).toFixed(1)}px;animation-delay:${((s*6+q)*.37%2.4).toFixed(2)}s"></i>`; }
      if(s>0) mon+=`<g transform="translate(${x0.toFixed(1)} ${top-1})"><path d="M0 0 C-6 -5 -9 1 -7 4 C-5 6 -2 3 0 0 C2 3 5 6 7 4 C9 1 6 -5 0 0Z" fill="#b91c1c"/><path d="M0 0 L-4 10 M0 0 L4 10" stroke="#b91c1c" stroke-width="2" stroke-linecap="round"/><circle r="1.8" fill="#991b1b"/></g>`;
    }
    for(let k=0;k<n*5;k++){ const x=rnd()*Wt, y=yAt(x)+(rnd()-.5)*5; bol+=`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.3" fill="#ef4444"/>`; }
    return `<svg width="${Wt}" height="30" viewBox="0 0 ${Wt} 30"><path d="${osc}" stroke="#14532d" stroke-width="1.6" stroke-linecap="round"/><path d="${med}" stroke="#15803d" stroke-width="1.4" stroke-linecap="round"/><path d="${cla}" stroke="#4ade80" stroke-width="1" stroke-linecap="round" opacity=".8"/>${bol}${mon}</svg>${luz}`;
  }
  // cuelga bajo la barra de novedades; quien no la tiene (solo la ven los administradores) la ve bajo el encabezado
  function guirnalda(){ const tk=document.querySelector('.ticker'), tb=(tk&&tk.offsetParent&&tk.offsetHeight)?tk:document.querySelector('.topbar'); if(!tb) return;
    if(!garl){ garl=document.createElement('div'); garl.className='xmas-garl'; garl.setAttribute('aria-hidden','true'); garl.dataset.nogris=''; }
    if(garl.parentElement!==tb){ tb.appendChild(garl); garl.dataset.w=''; }
    const w=Math.round(tb.clientWidth); if(garl.dataset.w==w) return; garl.dataset.w=w; garl.innerHTML=guirnaldaSvg(w); }
  function aplicar(){
    const on=quiere();
    document.documentElement.classList.toggle('xmas',on);
    if(on){ guirnalda(); gorro(); if(!cv){ cv=document.createElement('canvas'); cv.id='xmas-snow'; cv.setAttribute('aria-hidden','true'); document.body.appendChild(cv); ctx=cv.getContext('2d'); medir(); }
      if(!raf&&!document.hidden) raf=requestAnimationFrame(paso); }
    else { cancelAnimationFrame(raf); raf=0; if(cv){ cv.remove(); cv=null; fl=[]; } }
  }
  addEventListener('resize',()=>{ if(cv){ medir(); guirnalda(); } });
  document.addEventListener('visibilitychange',()=>{ if(document.hidden){ cancelAnimationFrame(raf); raf=0; } else aplicar(); });
  setInterval(()=>{ if(!!cv!==quiere()) aplicar(); else if(cv) guirnalda(); },1500); // sigue al Modo Gris sin tocar su código
  // interruptores (barra lateral y Configuración): solo se muestran en temporada
  function engancharSw(){
    [['optNieve',null],['cf-nieve',null]].forEach(([id])=>{ const el=document.getElementById(id); if(!el) return;
      el.parentElement.style.display=temporada?'':'none'; el.checked=UI.nieve!==false;
      el.onchange=e=>{ UI.nieve=e.target.checked; saveUI(); ['optNieve','cf-nieve'].forEach(k=>{ const o=document.getElementById(k); if(o) o.checked=UI.nieve; }); aplicar(); }; });
  }
  engancharSw(); aplicar();
  return {aplicar,engancharSw,temporada};
})();
