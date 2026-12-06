/* ===================== NAVIDAD: nieve sutil + guirnalda de pino ===================== */
// Solo del 1/12 al 6/1. Se apaga con el interruptor "Nieve navideña", en Modo Gris y si el sistema pide menos movimiento.
const XMAS=(()=>{
  const d=new Date(), temporada=d.getMonth()===11||(d.getMonth()===0&&d.getDate()<=6);
  let cv=null, ctx=null, fl=[], raf=0, last=0, W=0, H=0, dpr=1, garl=null;
  const quiere=()=>temporada&&UI.nieve!==false&&!UI.gris&&!reduced;
  function medir(){ dpr=Math.min(2,devicePixelRatio||1); W=innerWidth; H=innerHeight; cv.width=W*dpr; cv.height=H*dpr; ctx.setTransform(dpr,0,0,dpr,0,0);
    const n=Math.round(Math.min(70,Math.max(22,W*H/26000))); while(fl.length<n) fl.push(copo(true)); fl.length=n; }
  function copo(arriba){ const z=Math.random(); return {x:Math.random()*W,y:arriba?Math.random()*H:-8,r:.8+z*2.1,v:.25+z*.75,a:.22+z*.45,o:Math.random()*6.28,w:.004+Math.random()*.01}; }
  function paso(t){ raf=requestAnimationFrame(paso); if(t-last<33) return; const dt=Math.min(3,(t-last)/16.7||1); last=t;
    ctx.clearRect(0,0,W,H);
    for(const f of fl){ f.o+=f.w*dt; f.y+=f.v*dt; f.x+=Math.sin(f.o)*.35*dt; if(f.y>H+6){ Object.assign(f,copo(false)); }
      if(f.x<-6) f.x=W+6; else if(f.x>W+6) f.x=-6;
      ctx.beginPath(); ctx.arc(f.x,f.y,f.r,0,6.283); ctx.fillStyle=`rgba(235,245,255,${f.a})`; ctx.fill(); } }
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
  function guirnalda(){ const tb=document.querySelector('.ticker')||document.querySelector('.topbar'); if(!tb) return;
    if(!garl){ garl=document.createElement('div'); garl.className='xmas-garl'; garl.setAttribute('aria-hidden','true'); tb.appendChild(garl); }
    const w=Math.round(tb.clientWidth); if(garl.dataset.w==w) return; garl.dataset.w=w; garl.innerHTML=guirnaldaSvg(w); }
  function aplicar(){
    const on=quiere();
    document.documentElement.classList.toggle('xmas',on);
    if(on){ guirnalda(); if(!cv){ cv=document.createElement('canvas'); cv.id='xmas-snow'; cv.setAttribute('aria-hidden','true'); document.body.appendChild(cv); ctx=cv.getContext('2d'); medir(); }
      if(!raf&&!document.hidden) raf=requestAnimationFrame(paso); }
    else { cancelAnimationFrame(raf); raf=0; if(cv){ cv.remove(); cv=null; fl=[]; } }
  }
  addEventListener('resize',()=>{ if(cv){ medir(); guirnalda(); } });
  document.addEventListener('visibilitychange',()=>{ if(document.hidden){ cancelAnimationFrame(raf); raf=0; } else aplicar(); });
  setInterval(()=>{ if(!!cv!==quiere()) aplicar(); },1500); // sigue al Modo Gris sin tocar su código
  // interruptores (barra lateral y Configuración): solo se muestran en temporada
  function engancharSw(){
    [['optNieve',null],['cf-nieve',null]].forEach(([id])=>{ const el=document.getElementById(id); if(!el) return;
      el.parentElement.style.display=temporada?'':'none'; el.checked=UI.nieve!==false;
      el.onchange=e=>{ UI.nieve=e.target.checked; saveUI(); ['optNieve','cf-nieve'].forEach(k=>{ const o=document.getElementById(k); if(o) o.checked=UI.nieve; }); aplicar(); }; });
  }
  engancharSw(); aplicar();
  return {aplicar,engancharSw,temporada};
})();
