/* Shared helpers for index.html and gallery.html */
(function(){
const local=/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
/* every photo is pre-resized at build time into /img/_w/<name>-<width>.jpg (see build.mjs);
   the browser picks the smallest copy that is still sharp on its screen */
let dims={};
const cdn=(p,w)=>{if(!p||!p.startsWith('/img/')||p.startsWith('/img/_w/'))return p;const d=dims[p];if(!d||w>=d[0])return p;
 return `/img/_w/${p.slice(5).replace(/\.[^.]+$/,'')}-${w}.jpg`};
const WIDTHS=[480,800,1200,1600,2000,2600,3200,3840];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const srcset=p=>{const d=dims[p];if(!d||!p.startsWith('/img/'))return '';return [...WIDTHS.filter(w=>w<d[0]).map(w=>`${cdn(p,w)} ${w}w`),`${p} ${d[0]}w`].join(', ')};
/* <img> markup with responsive sizes; falls back to the original file if the CDN ever fails */
const img=(p,{sizes='100vw',alt='',pos='',eager=false}={})=>
 `<img src="${esc(cdn(p,1600))}" srcset="${esc(srcset(p))}" sizes="${esc(sizes)}" alt="${esc(alt)}"${pos?` style="object-position:${esc(pos)}"`:''} ${eager?'fetchpriority="high"':'loading="lazy"'} decoding="async" data-orig="${esc(p)}">`;
/* picture with an optional phone-only image and separate focal points for desktop / phone */
const pic=(p,mob,{sizes='100vw',alt='',pos='50% 50%',posm='',eager=false}={})=>
 `<picture style="--pos:${esc(pos||'50% 50%')};--posm:${esc(mob?'50% 50%':(posm||pos||'50% 50%'))}">${mob?`<source media="(max-width:700px)" srcset="${esc(srcset(mob))}" sizes="100vw">`:''}${img(p,{sizes,alt,eager})}</picture>`;
/* tell the browser the real on-screen width of every photo in a grid, so it downloads a file at least that sharp (x screen density) */
const fitSizes=root=>(root||document).querySelectorAll('.jrows .ph img, .film .ph img').forEach(i=>{const w=Math.ceil(i.closest('.ph').getBoundingClientRect().width);if(w>0)i.sizes=w+'px'});
/* justified rows: every row is exactly as wide as the column and all photos in a row share one height.
   data-pattern="2,3" on a .jrows fixes how many photos go in each row; otherwise rows are filled to the target height (--rh). */
const layout=root=>{root=root||document;[...(root.matches&&root.matches('.jrows')?[root]:[]),...root.querySelectorAll('.jrows')].forEach(c=>{
 const items=[...c.querySelectorAll('.ph')];if(!items.length)return;
 const W=c.clientWidth;if(!W)return;
 const probe=document.createElement('div');probe.style.cssText='position:absolute;visibility:hidden;height:var(--rh,320px);width:var(--g,12px)';c.appendChild(probe);
 const rh=probe.offsetHeight||320,g=probe.offsetWidth||12;probe.remove();
 const arOf=el=>parseFloat(el.style.getPropertyValue('--ar'))||1.5;
 const rows=[];
 const pat=(c.dataset.pattern||'').split(',').map(Number).filter(Boolean);
 if(pat.length){let i=0,k=0;while(i<items.length){const n=pat[k%pat.length];rows.push(items.slice(i,i+n));i+=n;k++}}
 else{let row=[],sum=0;for(const el of items){row.push(el);sum+=arOf(el);if(sum*rh+g*(row.length-1)>=W){rows.push(row);row=[];sum=0}}
  if(row.length){const last=rows[rows.length-1];
   if(last){const all=last.concat(row),h=(W-g*(all.length-1))/all.reduce((a,e)=>a+arOf(e),0);if(h>=rh*.6){rows[rows.length-1]=all;row=[]}}
   if(row.length){row.partial=true;rows.push(row)}}}
 c.querySelectorAll(':scope > .jr').forEach(r=>{while(r.firstChild)c.appendChild(r.firstChild);r.remove()});
 c.classList.add('jl');
 for(const r of rows){const d=document.createElement('div');d.className='jr';
  if(r.partial){const sum=r.reduce((a,e)=>a+arOf(e),0);d.style.maxWidth=Math.round(sum*rh+g*(r.length-1))+'px'}
  r.forEach(el=>d.appendChild(el));c.appendChild(d)}
})};
let rsT,lastW=innerWidth;addEventListener('resize',()=>{clearTimeout(rsT);rsT=setTimeout(()=>{if(innerWidth!==lastW){lastW=innerWidth;layout(document)}fitSizes(document)},200)});
const settle=root=>{layout(root);fitSizes(root);root.querySelectorAll('img').forEach(i=>{
 const ok=()=>i.classList.add('ok');
 i.addEventListener('error',()=>{if(i.dataset.orig&&!i.dataset.fb){i.dataset.fb=1;i.removeAttribute('srcset');i.src=i.dataset.orig}},{once:false});
 if(i.complete&&i.naturalWidth)ok();else i.addEventListener('load',ok)})};
const loadDims=async()=>{try{dims=await (await fetch('/content/dims.json',{cache:'no-store'})).json()}catch(e){dims={}}};
const ar=p=>{const d=dims[p];return d?d[0]/d[1]:1.5};
/* photos laid out as justified rows; fixes the ratio of any photo we didn't know yet once it loads */
const jrow=(list,{sizes='(max-width:700px) 50vw, 33vw'}={})=>list.map((p,i)=>
 `<button class="ph rv" data-i="${i}" style="--ar:${ar(p).toFixed(4)}" aria-label="Open photo ${i+1}">${img(p,{sizes})}</button>`).join('');
const fixAr=root=>root.querySelectorAll('.ph img').forEach(i=>{const set=()=>{if(i.naturalWidth){i.closest('.ph').style.setProperty('--ar',(i.naturalWidth/i.naturalHeight).toFixed(4));layout(i.closest('.jrows')?.parentNode);fitSizes(document)}};
 const p=i.dataset.orig;if(!dims[p]){i.complete?set():i.addEventListener('load',set)}});
const reveal=()=>{const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{rootMargin:'0px 0px -6% 0px'});
 document.querySelectorAll('.rv:not(.in)').forEach(el=>io.observe(el))};

/* viewer: photos (swipe / arrows / keys, one photo per step) or a Vimeo film */
const lb=document.createElement('div');lb.className='lb';lb.setAttribute('role','dialog');lb.setAttribute('aria-modal','true');
lb.innerHTML=`<button class="x" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
<button class="pv" aria-label="Previous"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M15 5l-7 7 7 7"/></svg></button>
<div class="body"></div>
<button class="nx" aria-label="Next"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 5l7 7-7 7"/></svg></button><div class="n"></div>`;
document.addEventListener('DOMContentLoaded',()=>document.body.appendChild(lb));
const body=lb.querySelector('.body'),n=lb.querySelector('.n');let list=[],cur=0,mode='photo';
body.style.cssText='display:contents';
const show=()=>{body.innerHTML=`<img src="${esc(cdn(list[cur],3200))}" alt="">`;n.textContent=`${cur+1} / ${list.length}`;
 const nx=list[(cur+1)%list.length];if(nx){const pre=new Image();pre.src=cdn(nx,3200)}};
const openPhotos=(l,i)=>{mode='photo';list=l;cur=i;lb.querySelector('.pv').hidden=lb.querySelector('.nx').hidden=l.length<2;show();lb.classList.add('open');document.body.style.overflow='hidden'};
const openFilm=(id,title)=>{mode='film';lb.querySelector('.pv').hidden=lb.querySelector('.nx').hidden=true;n.textContent='';
 body.innerHTML=`<iframe src="https://player.vimeo.com/video/${encodeURIComponent(id)}?autoplay=1&title=0&byline=0&portrait=0" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="${esc(title)}"></iframe>`;
 lb.classList.add('open');document.body.style.overflow='hidden'};
const close=()=>{lb.classList.remove('open');body.innerHTML='';document.body.style.overflow=''};
const step=d=>{if(mode!=='photo'||list.length<2)return;cur=(cur+d+list.length)%list.length;show()};
lb.addEventListener('click',e=>{if(e.target.closest('.x'))close();else if(e.target.closest('.pv'))step(-1);else if(e.target.closest('.nx'))step(1);else if(e.target===lb)close()});
addEventListener('keydown',e=>{if(!lb.classList.contains('open'))return;if(e.key==='Escape')close();if(e.key==='ArrowRight')step(1);if(e.key==='ArrowLeft')step(-1)});
let tx=null;lb.addEventListener('touchstart',e=>{tx=e.touches[0].clientX},{passive:true});
lb.addEventListener('touchend',e=>{if(tx===null)return;const dx=e.changedTouches[0].clientX-tx;tx=null;if(Math.abs(dx)>45)step(dx<0?1:-1)},{passive:true});

/* header gets a hairline once you scroll */
addEventListener('scroll',()=>{const t=document.querySelector('.top');if(t)t.classList.toggle('lined',scrollY>8)},{passive:true});

window.NL={cdn,esc,img,pic,settle,layout,fitSizes,loadDims,ar,jrow,fixAr,reveal,openPhotos,openFilm};
})();
