document.documentElement.classList.add('js');
/* Christmas layer: automatic from Dec 18 to Jan 1, and any time at /christmas */
(function(){
  var d=new Date(),m=d.getMonth(),day=d.getDate();
  var season=(m===11&&day>=18)||(m===0&&day<=1);
  var forced=/^\/christmas\/?(index\.html)?$/i.test(location.pathname);
  if(season||forced)document.documentElement.classList.add('xmas');
})();
