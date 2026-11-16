(function(){
  var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $=function(id){return document.getElementById(id)};

  function put(el,s){el.textContent=s}

  /* ---------- typing engine ---------- */
  /* types `text` into `el` one letter at a time; a newer call on the same element cancels the older one */
  function typeText(el,text,done,speed,cur){
    var tk=el._tk=(el._tk||0)+1,i=0;
    if(reduce){put(el,text);if(cur)cur.hidden=true;if(done)done();return}
    put(el,'');if(cur)cur.hidden=false;
    (function step(){
      if(el._tk!==tk)return;
      if(i<text.length){put(el,text.slice(0,++i));setTimeout(step,(speed||60)+Math.random()*45)}
      else if(done)done();
    })();
  }
  function eraseText(el,done,cur){
    var tk=el._tk=(el._tk||0)+1;
    (function step(){
      if(el._tk!==tk)return;
      var t=el.textContent;
      if(t.length){el.textContent=t.slice(0,-1);setTimeout(step,22)}
      else if(done)done();
    })();
  }

  /* ---------- hero: "> hi, i'm" -> SEPEHR -> rotating role line ---------- */
  var hi=$('hi'),name=$('name'),role=$('role'),cH=$('curHi'),cN=$('curName'),cR=$('curRole');
  var FULL='Sepehr\nSheikhani';              /* change to 'Sepehr' to go back to the short name */
  var heroOff=false,phrases=['Computer Information Systems student','learning Java, Python, C++ and C#'],pi=0,heroRun=0;
  function roleLoop(my){
    if(reduce||my!==heroRun)return;
    if(heroOff||document.hidden){setTimeout(function(){roleLoop(my)},500);return}
    var p=phrases[pi%phrases.length];pi++;
    typeText(role,p,function(){
      setTimeout(function(){
        if(my!==heroRun)return;
        eraseText(role,function(){setTimeout(function(){roleLoop(my)},250)});
      },pi===1?2600:1900);
    },45,cR);
    cR.hidden=false;
  }
  function playHero(){
    var my=++heroRun;
    if(reduce){hi.textContent="hi, i'm";put(name,FULL);role.textContent=phrases[0];return}
    hi.textContent='';put(name,'');role.textContent='';cH.hidden=false;cN.hidden=true;cR.hidden=true;
    typeText(hi,"hi, i'm",function(){
      cH.hidden=true;
      typeText(name,FULL,function(){
        setTimeout(function(){cN.hidden=true;pi=0;roleLoop(my)},500);
      },115,cN);
    },70,cH);
  }
  name.addEventListener('click',playHero);
  playHero();

  /* ---------- section titles type in when first seen; click or arrive to type again ---------- */
  var titles=[].slice.call(document.querySelectorAll('.sec-title'));
  function typeTitle(h){
    var ty=h.querySelector('.ty'),cur=h.querySelector('.cur');
    var full=h._full;
    typeText(ty,full,function(){setTimeout(function(){cur.hidden=true},700)},85,cur);
  }
  titles.forEach(function(h){
    h.addEventListener('click',function(){typeTitle(h)});
    h._full=h.querySelector('.ty').textContent;
  });

  /* ---------- reveal on scroll (titles start typing as they appear) ---------- */
  var els=document.querySelectorAll('.rv');
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(entries){
      entries.forEach(function(en){
        if(!en.isIntersecting)return;
        en.target.classList.add('in');io.unobserve(en.target);
        if(en.target.classList.contains('sec-title'))typeTitle(en.target);
      });
    },{threshold:.35});
    els.forEach(function(el){io.observe(el)});
    var hero=document.querySelector('.hero');
    new IntersectionObserver(function(en){heroOff=!en[0].isIntersecting}).observe(hero);
  }else{els.forEach(function(el){el.classList.add('in')})}

  /* ---------- phone menu ---------- */
  var btn=$('menuBtn'),menu=$('menu'),mtxt=$('menuTxt');
  function setOpen(open){
    menu.classList.toggle('open',open);btn.classList.toggle('open',open);
    btn.setAttribute('aria-expanded',open?'true':'false');
    btn.setAttribute('aria-label',open?'Close menu':'Open menu');
    mtxt.textContent=open?'Close':'Menu';
  }
  btn.addEventListener('click',function(e){e.stopPropagation();setOpen(!menu.classList.contains('open'))});
  menu.addEventListener('click',function(e){if(e.target.closest('a'))setOpen(false)});
  document.addEventListener('click',function(e){if(!menu.contains(e.target))setOpen(false)});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'){setOpen(false);btn.focus()}});

  /* ---------- email picker ---------- */
  var mail='sepehr.sheikhani2002@gmail.com',eb=$('emailBtn'),mp=$('mailPick'),mc=$('mailCopy'),mt=null;
  function mcReset(){clearTimeout(mt);if(mc){mc.textContent='Copy address';mc.classList.remove('raw');mc.style.minWidth='';mc.style.minWidth=mc.offsetWidth+'px'}}
  function mcShow(txt,raw){mc.textContent=txt;mc.classList.toggle('raw',!!raw);clearTimeout(mt);mt=setTimeout(mcReset,2200)}
  if(eb)eb.addEventListener('click',function(e){e.preventDefault();mp.classList.toggle('show');mcReset();if(window.__m)window.__m()});
  if(mc)mc.addEventListener('click',function(){
    var ok=function(){mcShow('Copied!')},no=function(){mcShow(mail,true)};
    try{
      if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(mail).then(ok,no);
      else no();
    }catch(x){no()}
  });

  /* ---------- buttons: glide to the section, then its title types again on arrival ---------- */
  var pend=0,clr=null,locked=null;
  function arrive(el){
    clearTimeout(clr);
    [].forEach.call(document.querySelectorAll('.block.arrive'),function(x){x.classList.remove('arrive')});
    if(el.id==='top'){playHero();return}
    void document.body.offsetWidth;
    var h=el.querySelector('.sec-title');
    if(h){h.classList.add('in');typeTitle(h)}
    if(!reduce){el.classList.add('arrive');clr=setTimeout(function(){el.classList.remove('arrive')},1400)}
  }
  ['wheel','touchstart','keydown'].forEach(function(t){window.addEventListener(t,function(){pend++;locked=null},{passive:true})});
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('.nav a,.menu a,.brand,.say,.cta');
    if(!a)return;
    var id=(a.getAttribute('href')||'').slice(1),el=id&&$(id);
    if(!el)return;
    e.preventDefault();
    var my=++pend;locked=null;
    var hh=parseInt(getComputedStyle(document.documentElement).getPropertyValue('--hh'))||60;
    var max=document.documentElement.scrollHeight-window.innerHeight;
    var to=id==='top'?0:Math.min(max,Math.max(0,el.getBoundingClientRect().top+window.pageYOffset-hh));
    var from=window.pageYOffset,dist=Math.abs(to-from);
    var dur=reduce?0:Math.min(750,Math.max(380,dist*.35));
    var t0=performance.now(),fired=false;
    function frame(now){
      if(my!==pend)return;
      var p=dur?Math.min(1,(now-t0)/dur):1,k=1-Math.pow(1-p,3);
      window.scrollTo(0,from+(to-from)*k);
      if(!fired&&p>=.45){fired=true;arrive(el)}
      if(p<1)requestAnimationFrame(frame);else{locked=(id==='top')?null:id;onScroll()}
    }
    requestAnimationFrame(frame);
  });

  /* ---------- which top link is lit: section positions measured once, scrolling only reads a number ---------- */
  var spy=[].slice.call(document.querySelectorAll('.nav a,.menu a')),shown=null;
  var ids=['about','projects','skills','education','contact'],tops=[],docH=0;
  function measure(){
    var y=window.pageYOffset;
    tops=ids.map(function(id){var el=$(id);return el?el.getBoundingClientRect().top+y:1e9});
    docH=document.documentElement.scrollHeight;
  }
  function onScroll(){
    var y=window.pageYOffset,vh=window.innerHeight,cur='top',line=y+vh*.5;
    for(var k=0;k<ids.length;k++)if(tops[k]<=line)cur=ids[k];
    if(y+vh>=docH-4&&tops[4]<y+vh*.75)cur='contact';
    if(locked)cur=locked;
    if(cur===shown)return;
    shown=cur;
    spy.forEach(function(a){a.classList.toggle('active',a.getAttribute('href')==='#'+cur)});
  }
  var rz=0,tick=false;
  window.addEventListener('resize',function(){cancelAnimationFrame(rz);rz=requestAnimationFrame(function(){measure();onScroll()})});
  window.addEventListener('load',function(){measure();onScroll()});
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){measure();onScroll()});
  window.addEventListener('scroll',function(){
    if(tick)return;tick=true;
    requestAnimationFrame(function(){tick=false;onScroll()});
  },{passive:true});
  window.__m=function(){measure();onScroll()};
  measure();onScroll();
})();
