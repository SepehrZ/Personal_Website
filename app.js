(function(){
  var btn=document.getElementById('menuBtn'),
      menu=document.getElementById('menu'),
      last=document.getElementById('lastTube');

  function setOpen(open){
    menu.classList.toggle('open',open);
    btn.classList.toggle('open',open);
    btn.setAttribute('aria-expanded',open?'true':'false');
    btn.setAttribute('aria-label',open?'Close menu':'Open menu');
  }
  /* tap or click the big name and it flickers like a neon sign */
  var nm=document.querySelector('.hero .neon');
  nm.addEventListener('click',function(){
    nm.classList.remove('flicker');
    void nm.offsetWidth;
    nm.classList.add('flicker');
  });
  nm.addEventListener('animationend',function(e){if(e.target===nm)nm.classList.remove('flicker')});
  /* the section titles (About me, Projects, Skills, Education, Contacts) flicker the same way when tapped */
  [].forEach.call(document.querySelectorAll('.sec-title'),function(t){
    t.addEventListener('click',function(){
      t.classList.remove('flicker');
      void t.offsetWidth;
      t.classList.add('flicker');
    });
    t.addEventListener('animationend',function(){t.classList.remove('flicker')});
  });

  /* email: icon opens a small picker (Gmail / Outlook / Yahoo / copy) so the page never navigates away */
  var mail='sepehr.sheikhani2002@gmail.com',eb=document.getElementById('emailBtn'),mp=document.getElementById('mailPick'),mc=document.getElementById('mailCopy');
  if(eb)eb.addEventListener('click',function(e){e.preventDefault();mp.classList.toggle('show');if(window.__m)window.__m()});
  if(mc)mc.addEventListener('click',function(){
    mc.textContent=mail;
    try{navigator.clipboard.writeText(mail).then(function(){mc.textContent='Copied!'},function(){})}catch(x){}
  });

  /* menu buttons: glide to the section, then light it up on arrival; the button of the section you are in stays lit */
  var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  var pend=0,clr=null,locked=null;
  function clearArrive(){
    clearTimeout(clr);
    [].forEach.call(document.querySelectorAll('.block.arrive'),function(x){x.classList.remove('arrive')});
    nm.classList.remove('flicker');
  }
  function arrive(el){
    if(reduce)return;
    clearArrive();void document.body.offsetWidth;          /* reset first, so repeated taps restart instead of stacking */
    if(el.id==='top'){nm.classList.add('flicker');return;}
    el.classList.add('arrive');
    clr=setTimeout(function(){el.classList.remove('arrive')},1400);
  }
  /* own quick glide: fixed short time however far the section is, and any new tap or touch cancels it */
  ['wheel','touchstart','keydown'].forEach(function(t){window.addEventListener(t,function(){pend++;locked=null},{passive:true})});
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('.nav a,.menu a,.brand');
    if(!a)return;
    var id=(a.getAttribute('href')||'').slice(1),el=id&&document.getElementById(id);
    if(!el)return;
    e.preventDefault();
    var my=++pend;locked=null;
    var hh=parseInt(getComputedStyle(document.documentElement).getPropertyValue('--hh'))||72;
    var max=document.documentElement.scrollHeight-window.innerHeight;
    var to=id==='top'?0:Math.min(max,Math.max(0,el.getBoundingClientRect().top+window.pageYOffset-hh));
    var from=window.pageYOffset,dist=Math.abs(to-from);
    var dur=reduce?0:Math.min(750,Math.max(380,dist*.35));
    var t0=performance.now(),fired=false;
    function frame(now){
      if(my!==pend)return;
      var p=dur?Math.min(1,(now-t0)/dur):1,k=1-Math.pow(1-p,3);
      window.scrollTo(0,from+(to-from)*k);
      if(!fired&&p>=.45){fired=true;arrive(el)}              /* light up while still gliding in */
      if(p<1)requestAnimationFrame(frame);else{locked=(id==='top')?null:id;onScroll()}
    }
    requestAnimationFrame(frame);
  });
  if('IntersectionObserver' in window){
    var hero=document.querySelector('.hero');
    new IntersectionObserver(function(en){hero.classList.toggle('off',!en[0].isIntersecting)}).observe(hero);
  }
  var spy=[].slice.call(document.querySelectorAll('.nav a,.menu a')),shown=null;
  /* section positions are measured once (and again on resize / late load), so scrolling itself never forces the browser to re-measure the page */
  var ids=['about','projects','skills','education','contact'],tops=[],docH=0;
  function measure(){
    var y=window.pageYOffset;
    tops=ids.map(function(id){var el=document.getElementById(id);return el?el.getBoundingClientRect().top+y:1e9});
    docH=document.documentElement.scrollHeight;
  }
  function onScroll(){
    /* the current section is the one that has reached the middle of the screen */
    var y=window.pageYOffset,vh=window.innerHeight,cur='top',line=y+vh*.5;
    for(var k=0;k<ids.length;k++)if(tops[k]<=line)cur=ids[k];
    /* at the very bottom, Contacts takes over once it is clearly on screen */
    if(y+vh>=docH-4&&tops[4]<y+vh*.75)cur='contact';
    if(locked)cur=locked;                                   /* a button you just used stays lit until you scroll yourself */
    if(cur===shown)return;                                  /* nothing changed: touch nothing */
    shown=cur;
    spy.forEach(function(a){a.classList.toggle('active',a.getAttribute('href')==='#'+cur)});
  }
  var rz=0;
  window.addEventListener('resize',function(){cancelAnimationFrame(rz);rz=requestAnimationFrame(function(){measure();onScroll()})});
  window.addEventListener('load',function(){measure();onScroll()});
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){measure();onScroll()});
  measure();window.__m=function(){measure();onScroll()};
  var tick=false;                                          /* at most one highlight check per screen refresh, not one per scroll event */
  window.addEventListener('scroll',function(){
    if(tick)return;tick=true;
    requestAnimationFrame(function(){tick=false;onScroll()});
  },{passive:true});onScroll();

  btn.addEventListener('click',function(e){
    e.stopPropagation();

    setOpen(!menu.classList.contains('open'));
  });
  menu.addEventListener('click',function(e){
    if(e.target.closest('a'))setOpen(false);
  });
  document.addEventListener('click',function(e){
    if(!menu.contains(e.target))setOpen(false);
  });
  document.addEventListener('keydown',function(e){
    if(e.key==='Escape'){setOpen(false);btn.focus();}
  });

  /* fade sections in as they scroll into view */
  var els=document.querySelectorAll('.rv');
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(entries){
      entries.forEach(function(en){
        if(en.isIntersecting){en.target.classList.add('in');io.unobserve(en.target);}
      });
    },{threshold:.12});
    els.forEach(function(el){io.observe(el)});
  }else{
    els.forEach(function(el){el.classList.add('in')});
  }
})();
