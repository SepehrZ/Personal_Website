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
  if(eb)eb.addEventListener('click',function(e){e.preventDefault();mp.classList.toggle('show')});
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
  var spy=[].slice.call(document.querySelectorAll('.nav a,.menu a'));
  function onScroll(){
    /* the current section is the one that has reached the middle of the screen */
    var cur='top',vh=window.innerHeight,line=vh*.5;
    ['about','projects','skills','education','contact'].forEach(function(id){
      var el=document.getElementById(id);
      if(el&&el.getBoundingClientRect().top<=line)cur=id;
    });
    /* at the very bottom, Contacts takes over once it is clearly on screen */
    var ct=document.getElementById('contact');
    if(vh+window.pageYOffset>=document.documentElement.scrollHeight-4&&ct&&ct.getBoundingClientRect().top<vh*.75)cur='contact';
    if(locked)cur=locked;                                   /* a button you just used stays lit until you scroll yourself */
    spy.forEach(function(a){a.classList.toggle('active',a.getAttribute('href')==='#'+cur)});
  }
  window.addEventListener('scroll',onScroll,{passive:true});onScroll();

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
