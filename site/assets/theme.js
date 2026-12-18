(function(){
'use strict';
// Light / dark / system. Stored in this browser only. Runs in <head> so there is no flash.
var KEY='careerTheme.v1',root=document.documentElement;
function get(){try{return localStorage.getItem(KEY)||''}catch(e){return ''}}
function apply(v){if(v)root.setAttribute('data-theme',v);else root.removeAttribute('data-theme')}
apply(get());
function cur(){return get()||(window.matchMedia&&matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light')}
window.Theme={mount:function(bar){
  var b=document.createElement('button');b.type='button';b.className='ghost';
  function paint(){var d=cur()==='dark';b.setAttribute('aria-label',d?'Switch to light theme':'Switch to dark theme');b.title=b.getAttribute('aria-label');
    b.innerHTML=(d?'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>Light':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>Dark')}
  b.onclick=function(){var n=cur()==='dark'?'light':'dark';try{localStorage.setItem(KEY,n)}catch(e){}apply(n);paint()};
  paint();bar.appendChild(b)}};
})();
