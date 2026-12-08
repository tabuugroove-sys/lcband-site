(() => {
  const box=document.querySelector('#artist-contact-options');
  if(!box || !window.HTMLDialogElement) return;
  const en=document.documentElement.lang==='en', modal=document.createElement('dialog');
  modal.className='lcb-contact-dialog';modal.setAttribute('aria-labelledby','lcb-contact-title');
  const title=document.createElement('h2');title.id='lcb-contact-title';title.textContent=en?'Contact the band':'Связаться с группой';
  const close=document.createElement('button');close.type='button';close.className='lcb-contact-close';close.textContent='×';close.setAttribute('aria-label',en?'Close':'Закрыть');close.onclick=()=>modal.close();
  modal.append(title,close,...Array.from(box.querySelectorAll('a'),a=>a.cloneNode(true)));document.body.append(modal);
  document.querySelectorAll('a[href="#artist-contact-options"]').forEach(a=>{a.setAttribute('aria-haspopup','dialog');a.addEventListener('click',e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();modal.showModal()})});
  modal.addEventListener('click',e=>{if(e.target!==modal)return;const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()});
})();
