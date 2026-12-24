'use strict';
// Navigation only: never grants or infers access to administrator data.
(() => {
 const sidebar=document.getElementById('adminSidebar'), toggle=document.querySelector('[data-admin-menu]'), backdrop=document.querySelector('[data-admin-backdrop]');
 if(!sidebar||!toggle||!backdrop)return;
 const mq=matchMedia('(max-width: 900px)');
 const visible=()=>!sidebar.hidden && !sidebar.closest('[hidden]');
 function sync(){
  const open=visible()&&mq.matches&&sidebar.classList.contains('open');
  if(!mq.matches)sidebar.classList.remove('open');
  sidebar.inert=mq.matches&&!open;
  toggle.setAttribute('aria-expanded',String(open));
  toggle.setAttribute('aria-label',open?'Close navigation':'Open navigation');
  backdrop.hidden=!open;
  document.body.classList.toggle('admin-drawer-open',open);
 }
 function close(focus=false){const wasOpen=sidebar.classList.contains('open');sidebar.classList.remove('open');sync();if(focus&&wasOpen&&visible()&&mq.matches)toggle.focus();}
 function open(){if(!mq.matches||!visible())return;sidebar.classList.add('open');sync();sidebar.querySelector('[data-admin-close]')?.focus();}
 toggle.addEventListener('click',()=>sidebar.classList.contains('open')?close(true):open());
 sidebar.querySelector('[data-admin-close]')?.addEventListener('click',()=>close(true));
 backdrop.addEventListener('click',()=>close(true));
 sidebar.addEventListener('click',e=>{if(e.target.closest('a[href]'))close(false);});
 document.addEventListener('keydown',e=>{
  if(!sidebar.classList.contains('open')||!mq.matches)return;
  if(e.key==='Escape'){e.preventDefault();close(true);return;}
  if(e.key==='Tab'){
   const items=[...sidebar.querySelectorAll('button:not([disabled]),a[href]')].filter(el=>!el.hidden&&el.getClientRects().length);
   if(!items.length)return;
   const first=items[0],last=items.at(-1);
   if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  }
 });
 mq.addEventListener('change',()=>{close(false);});
 window.AdminNavigation={close,sync};sync();
})();
