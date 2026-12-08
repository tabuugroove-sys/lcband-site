(() => {
  for (const reel of document.querySelectorAll('[data-resident-reel]')) {
    const port = reel.querySelector('[data-r-window]'), strip = port.firstElementChild;
    if (strip.children.length < 2) continue;
    const controls = reel.querySelector('.res-live__buttons'), toggle = controls.querySelector('[data-r-pause]');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let paused = motion.matches, visible = false, over = false, touching = false, resumeAt = 0, frame = 0, last = 0, carry = 0;
    const step = () => strip.children[1].offsetLeft - strip.children[0].offsetLeft;
    function label() {
      toggle.textContent = paused ? '\u25b6' : '\u2161'; toggle.setAttribute('aria-label', paused ? toggle.dataset.resume : toggle.dataset.pause);
    }
    // Keep a complete neighbouring cycle on each side, including during native swipes.
    const originals=Array.from(strip.children);
    const copy=()=>{const frag=document.createDocumentFragment();for(const el of originals){
      const twin=el.cloneNode(true);twin.setAttribute('aria-hidden','true');
      twin.querySelectorAll('a,button,[tabindex]').forEach(a=>a.tabIndex=-1);
      frag.append(twin);
    }return frag;};
    strip.prepend(copy());strip.append(copy());
    let cycle=0,start=0;
    function measure(){
      const first=originals[0].getBoundingClientRect();
      cycle=first.left-strip.firstElementChild.getBoundingClientRect().left;
      start=first.left-port.getBoundingClientRect().left+port.scrollLeft;
    }
    function align(){
      if(!cycle)return;const x=port.scrollLeft;
      // Rebase well away from physical ends, without cancelling ordinary arrow animations.
      if(x<start-cycle*.45||x>=start+cycle*1.35){
        const at=start+((x-start)%cycle+cycle)%cycle;
        port.scrollTo({left:at,behavior:'instant'});
      }
    }
    measure();port.scrollLeft=start;
    port.addEventListener('scroll',align,{passive:true});
    if(window.ResizeObserver)new ResizeObserver(()=>{measure();align()}).observe(port);
    function running() { return visible && !document.hidden && !paused && !over && !touching && !reel.contains(document.activeElement) && !document.querySelector('dialog[open], .lightbox.is-open, .video-lightbox.is-open'); }
    function animate(t) {
      frame = 0;
      if (!visible || document.hidden || paused) { last = 0;return; }
      if (running() && t >= resumeAt) {
        carry += Math.min(60, last ? t-last : 0)*0.026;
        if (carry >= 1) { align(1);const px = Math.floor(carry);port.scrollLeft += px;carry -= px; }
      }
      last=t; frame=requestAnimationFrame(animate);
    }
    function wake() { if (!frame && visible && !document.hidden && !paused) {last=0;frame=requestAnimationFrame(animate);} }
    function jump(dir) { align(dir);resumeAt=performance.now()+1100;port.scrollBy({left:dir*step(),behavior:motion.matches?'instant':'smooth'}); }
    controls.hidden=false; label();
    const center=originals.find(el=>el.dataset.residentId==='alisa');
    if (center) port.scrollLeft+=center.getBoundingClientRect().left-port.getBoundingClientRect().left-(port.clientWidth-center.offsetWidth)/2;
    let firstView=true;
    controls.querySelector('[data-r-prev]').onclick=()=>jump(-1); controls.querySelector('[data-r-next]').onclick=()=>jump(1);
    toggle.onclick=()=>{paused=!paused;label();if(!paused){toggle.blur();over=false;}wake();};
    port.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();jump(e.key==='ArrowLeft'?-1:1);}});
    port.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')over=true;});
    port.addEventListener('pointerleave',()=>{over=false;});
    port.addEventListener('pointerdown',()=>{touching=true;});
    function end(){touching=false;resumeAt=performance.now()+700;}
    window.addEventListener('pointerup',end);window.addEventListener('pointercancel',end);
    port.addEventListener('wheel',()=>{resumeAt=performance.now()+1000;},{passive:true});
    document.addEventListener('visibilitychange',wake);
    motion.addEventListener('change',e=>{paused=e.matches;label();wake();});
    if ('IntersectionObserver' in window) new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible && firstView){resumeAt=performance.now()+3200;firstView=false;}wake();}).observe(reel);
    else {visible=true;wake();}
  }
})();
