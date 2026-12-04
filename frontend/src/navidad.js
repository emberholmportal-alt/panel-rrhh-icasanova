/* ===================== NAVIDAD: nieve sutil + guirnalda de luces ===================== */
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
  function guirnalda(){ const tb=document.querySelector('.topbar'); if(!tb||garl) return;
    garl=document.createElement('div'); garl.className='xmas-garl'; garl.setAttribute('aria-hidden','true');
    const col=['r','g','y','b'], n=Math.ceil(innerWidth/38);
    garl.innerHTML='<svg preserveAspectRatio="none" viewBox="0 0 100 10"><path d="M0 2 Q 5 9 10 2 T 20 2 T 30 2 T 40 2 T 50 2 T 60 2 T 70 2 T 80 2 T 90 2 T 100 2"/></svg>'+
      Array.from({length:n},(_,i)=>`<i class="${col[i%4]}" style="left:${(i+.5)*100/n}%;animation-delay:${(i*.37%2.4).toFixed(2)}s"></i>`).join('');
    tb.appendChild(garl); }
  function aplicar(){
    const on=quiere();
    document.documentElement.classList.toggle('xmas',on);
    if(on){ guirnalda(); if(!cv){ cv=document.createElement('canvas'); cv.id='xmas-snow'; cv.setAttribute('aria-hidden','true'); document.body.appendChild(cv); ctx=cv.getContext('2d'); medir(); }
      if(!raf&&!document.hidden) raf=requestAnimationFrame(paso); }
    else { cancelAnimationFrame(raf); raf=0; if(cv){ cv.remove(); cv=null; fl=[]; } }
  }
  addEventListener('resize',()=>{ if(cv) medir(); });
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
