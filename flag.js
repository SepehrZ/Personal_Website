/* Self-destruct: if this browser opened two different kinds of bait, everything personal is taken off the page */
(function(){
  var hit=function(){return new Set(document.cookie.match(/\bv[abcd]=1/g)).size>1};
  var wipe=function(){
    try{if(!hit())return false}catch(e){return false}
    document.title='';
    if(document.body)document.body.textContent='';
    document.documentElement.hidden=true;
    try{localStorage.clear();sessionStorage.clear()}catch(e){}
    location.replace('/gone.html');
    return true;
  };
  window.wiped=wipe;
  if(wipe())return;
  window.addEventListener('focus',wipe);
  window.addEventListener('pageshow',wipe);
  document.addEventListener('visibilitychange',wipe);
  setInterval(wipe,1500);
})();
document.documentElement.classList.add('js');
/* Seasonal layers. This runs before the page is drawn, so nothing flashes.
   Dec 15-31: Christmas. Dec 26-31: Christmas + countdown. Jan 1: fireworks and greeting.
   It always uses the visitor's own clock.
   Previews: /christmas, /newyear, or the hashes #christmas, #countdown, #newyear,
   #demo (a 60 second countdown). Reload the page after changing the hash. */
(function(){
  var root=document.documentElement,path=location.pathname,hash=location.hash;

  /* which classes belong to a date */
  function look(date){
    var month=date.getMonth(),day=date.getDate();        /* months start at 0: 0 = Jan, 11 = Dec */
    if(month===0&&day===1)return 'ny-go';
    if(month===11&&day>=26)return 'xmas ny-wait';
    if(month===11&&day>=15)return 'xmas';
    return '';
  }

  var preview='';
  if(hash==='#christmas'||/^\/christmas\/?(index\.html)?$/i.test(path))preview='xmas';
  else if(hash==='#countdown'||hash==='#demo')preview='xmas ny-wait';
  else if(hash==='#newyear'||/^\/newyear\/?(index\.html)?$/i.test(path))preview='ny-go';

  var now=preview||look(new Date());
  if(now)now.split(' ').forEach(function(name){root.classList.add(name)});

  /* newyear.js needs these two */
  window.season={look:look,preview:preview};
})();
