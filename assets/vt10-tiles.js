(() => {
  const box = document.getElementById('vt-filters');
  if (!box || box.dataset.bound || box.dataset.site!=='tiles' || window.Shopify?.designMode) return;
  const d=box.dataset;
  const url=new URL(location.href);
  const path=url.pathname.replace(/\/$/,'');
  if (path!==d.path?.replace(/\/$/,'') || !path.endsWith('/collections/tiles')) return;
  // Never take over a native filter link or a page with more than one grid.
  if ([...url.searchParams.keys()].some(key=>key.startsWith('filter.'))) return;
  // Without the extension CSS, old and new products could be visible together.
  if(window.getComputedStyle && window.getComputedStyle(box).getPropertyValue('--vt10-ready').trim()!=='1') return;
  const grids=document.querySelectorAll('collection-section #product-grid');
  if(grids.length!==1 || !grids[0].dataset.id) return;
  const grid=grids[0], host=grid.closest('collection-section');
  const aside=host?.querySelector('aside.wt-filter');
  const body=aside?.querySelector('.wt-filter__body');
  const sort=host?.querySelector('#SortBy');
  const sortTrigger=host?.querySelector('[custom-select-trigger]');
  if(!aside || !body || !host.querySelector('.collection__filter-trigger') ||
     !aside.querySelector('.wt-cart__cta') || body.querySelector('[name^="filter."]') || !d.total || !d.groups) return;

  // Use the native page's actual card count, even when the last page is short.
  function readCards(parent) {
    const nodes=Array.from(parent.children);
    const map=new Map();
    for(const el of nodes) {
      const link=el.querySelector('a.card');
      if(!link) return new Map();
      const raw=el.querySelector('[data-uri]')?.dataset.uri;
      let handle=raw;
      if(!handle) {
        try {handle=decodeURIComponent(new URL(link.getAttribute('href'),url).pathname.split('/products/')[1]||'');}
        catch {return new Map();}
      }
      if(!handle || handle.includes('/') || map.has(handle)) return new Map();
      map.set(handle,el);
    }
    return map;
  }
  const nativeCards=readCards(grid);
  const nativePage=Number(url.searchParams.get('page')||1);
  const pagination=host.querySelector('.wt-pagination-wrapper');
  const pageSize=nativePage>1 && !pagination?.querySelector('a.wt-pagination__item--prev')
    ? (+d.total-nativeCards.size)/(nativePage-1) : nativeCards.size;
  if(!nativeCards.size || !Number.isSafeInteger(nativePage) || nativePage<1 ||
     !Number.isInteger(pageSize) || pageSize<1 || pageSize>250 ||
     nativeCards.size!==Math.min(pageSize,+d.total-(nativePage-1)*pageSize)) return;
  const fields = ['room','size','color','finish','look','material'];
  const optionNames = d.groups.split('|');
  if (!Number.isSafeInteger(+d.total) || +d.total<1 ||
      optionNames.length!==fields.length || optionNames.some(name=>!name.trim())) return;
  const controls = box.querySelector('.vt-options');
  const info = box.querySelector('.vt-info');
  const [low, high] = controls.querySelectorAll('input');
  const state = new URLSearchParams(location.hash.startsWith('#vt=') ? location.hash.slice(4) : '');
  const original = [...grid.childNodes];
  const counts = [...host.querySelectorAll('.counter__value')].map(el => [el,el.textContent]);
  const nav = document.createElement('div');
  const groups = [];
  const positions=new Map();
  const cache = new Map();
  const cacheKey = 'vt10.catalog.2';
  const localSource=box.querySelector('[data-vt-local]');
  const navigation=performance.getEntriesByType?.('navigation')?.[0]?.type;
  const reloaded=navigation==='reload';
  const revision=reloaded?Date.now():Math.floor(Date.now()/60000);
  let sequence=0, cooldown=0, limited=false, recoveryTimer;
  d.version='10.1';
  function stamp(u,total,fresh) {
    u.searchParams.set('vt_rev',total+'-'+revision);
    if(fresh) u.searchParams.set('vt_retry',Date.now()+'-'+(++sequence));
  }
  let context = [d.context,d.total,d.sort].join(':');
  let indexRequests=0, cardRequests=0;
  const started = () => performance.now();
  function valid(rows,total=+d.total) {
    return Array.isArray(rows) && rows.length===total &&
      rows.every(r=>r && typeof r.handle==='string' && r.handle.length && (r.price===null || Number.isInteger(r.price)) &&
        Array.isArray(r.attrs) && r.attrs.length===fields.length && r.attrs.every(l=>Array.isArray(l)&&l.every(x=>typeof x==='string'))) &&
      new Set(rows.map(r=>r.handle)).size===rows.length;
  }
  function recent() {
    if(!d.context || reloaded) return null;
    try {
      const v=JSON.parse(sessionStorage.getItem(cacheKey));
      if(!v) return null;
      const age=Date.now()-v.time;
      if (v.context!==context || !(age>=0 && age<30000) || !valid(v.rows)) return null;
      return samePage(v.rows) ? v.rows : null;
    } catch { return null; }
  }
  // A reorder or replacement can change the visible page without changing the total.
  function samePage(rows) {
    const offset=(nativePage-1)*pageSize;
    const handles=[...nativeCards.keys()];
    return handles.length>0 && handles.length===Math.min(pageSize,rows.length-offset) &&
      handles.every((h,i)=>rows[offset+i]?.handle===h);
  }
  function remember(rows) {
    if(!d.context) return;
    try {sessionStorage.setItem(cacheKey,JSON.stringify({context,time:Date.now(),rows}));} catch {}
  }
  let records, generation = 0, timer, current, loading, pendingEdit=false;
  const make = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  };
  function invalidPrice() {
    return !low.validity.valid || !high.validity.valid ||
      !!(low.value && high.value && +low.value>+high.value);
  }
  // Keep the server order intact for native-page verification and recovery.
  const priceModes=new Map([['price-ascending','Price/m², low to high'],['price-descending','Price/m², high to low']]);
  let mode=d.sort;
  function byUnitPrice(rows,order) {
    const sign=order==='price-ascending'?1:-1;
    return rows.sort((a,b)=>{
      // Unpriced and non-m² products stay last in both directions.
      if((a.price===null)!==(b.price===null)) return a.price===null?1:-1;
      const delta=(a.price-b.price)*sign;
      return delta || (a.handle<b.handle?-1:a.handle>b.handle?1:0);
    });
  }
  if (sort) sort.addEventListener('input', event => {
    // Only the native sort input must not bubble to the theme's Ajax filter form.
    event?.stopPropagation?.();
    if(!sort.value || sort.value===mode) return;
    const target=new URL(location.href);
    target.searchParams.set('sort_by',sort.value);
    target.searchParams.delete('page');
    if(pendingEdit) address(1,invalidPrice());
    const params=new URLSearchParams(location.hash.startsWith('#vt=')?location.hash.slice(4):'');
    params.delete('p');
    target.hash=params.size?'vt='+params.toString():location.hash.startsWith('#vt=')?'':location.hash;
    if(!priceModes.has(sort.value)) {location.assign(target);return;}
    // A price change never needs a different server index.
    mode=sort.value;
    state.delete('p');
    history.replaceState(history.state,'',target);
    if(repair) repair.page=1;
    if(records) update(1);
    else {sortMessage('Sorting by price per m²…');if(!loading) start();}
  });
  box.dataset.bound = 'true';
  const sortMenu=host.querySelector('custom-select.collection__sort');
  if(sortMenu) {
    for(const option of sortMenu.querySelectorAll('[custom-select-list] [value]')) {
      const label=priceModes.get(option.getAttribute('value'));
      if(label) option.textContent=label;
    }
    if(priceModes.has(mode)) {
      const current=sortMenu.querySelector('[custom-select-current]');
      if(current) current.textContent=priceModes.get(mode);
      sortMenu.setAttribute('selected-label',priceModes.get(mode));
    }
  }
  host.classList.add('vt-custom');
  body.prepend(box);
  box.hidden = false;
  if(!aside.id) aside.id = 'wt-filter-drawer';
  const drawerMode = matchMedia(host.dataset.filterPosition==='drawer' ? 'all' : '(max-width:1199px)');
  // Match the native theme CSS, which uses the sidebar from 1200px.
  if (window.customElements) window.customElements.whenDefined('collection-section').then(()=>{
    if(host.isConnected && host.breakpoint===1200) {
      host.breakpoint=1199;
      host.handleResize?.();
    }
  });
  // Use the theme's own drawer dimensions, header and open/close behaviour.
  const priceSection=controls.querySelector('details');
  const priceTitle=priceSection.querySelector('summary');
  const unitTitle=priceTitle.textContent;
  priceTitle.after(make('div','vt-price-unit',unitTitle));
  function heading(i,count) {
    return 'By '+optionNames[i]+(count?' ('+count+')':'');
  }
  priceTitle.textContent='Filter By Price';
  priceSection.open=false;
  let priceSlider, priceCeiling;
  function syncPrice() {
    if(priceSlider) priceSlider.set([low.value || 0, high.value || priceCeiling],false);
  }
  // noUiSlider stacks one thumb over the other. Resolve ambiguous hits before
  // the library starts its mouse/touch drag, leaving its keyboard support intact.
  function bindOverlappingThumbs(track,api) {
    if(!window.PointerEvent) return;
    const thumbs=[...track.querySelectorAll('.noUi-handle')];
    if(thumbs.length!==2) return;
    let drag=null;
    const block=e=>{if(drag) e.stopImmediatePropagation();};
    for(const type of ['mousedown','touchstart']) track.addEventListener(type,block,true);
    track.addEventListener('pointerdown',e=>{
      if(drag || !e.isPrimary || e.button!==0 || !e.target.closest('.noUi-handle')) return;
      const rects=thumbs.map(t=>t.getBoundingClientRect());
      if(!rects.every(r=>e.clientX>=r.left && e.clientX<=r.right)) return;
      const width=track.getBoundingClientRect().width;
      if(!width) return;
      const centers=rects.map(r=>(r.left+r.right)/2);
      const mid=(centers[0]+centers[1])/2;
      const rtl=track.classList.contains('noUi-rtl');
      const dir=rtl?-1:1;
      const radius=e.pointerType==='touch'?6:1;
      const tied=Math.abs(centers[0]-centers[1])<1 || Math.abs(e.clientX-mid)<radius;
      const handle=tied?null:Number((e.clientX-mid)*dir>0);
      track.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,x:e.clientX,width,dir,handle,from:api.get(true).map(Number),moved:false};
      e.preventDefault();
      e.stopImmediatePropagation();
    },true);
    function move(e) {
      if(!drag || drag.id!==e.pointerId) return;
      const dx=(e.clientX-drag.x)*drag.dir;
      if(!drag.moved && Math.abs(dx)<1) return;
      if(drag.handle===null) drag.handle=Number(dx>0);
      const k=drag.handle;
      if(!drag.moved) {
        clearTimeout(timer);
        thumbs[k].focus({preventScroll:true});
        thumbs[k].classList.add('vt-dragging');
      }
      drag.moved=true;
      api.setHandle(k,drag.from[k]+dx*priceCeiling/drag.width,false);
    }
    function finish(e) {
      if(!drag || drag.id!==e.pointerId) return;
      if(e.type==='pointerup') move(e);
      const {handle,moved}=drag;
      drag=null;
      if(!moved) return;
      thumbs[handle].classList.remove('vt-dragging');
      if(e.type!=='pointerup') {syncPrice();if(pendingEdit) schedule();return;}
      commitThumb(handle,api.get(true));
    }
    track.addEventListener('pointermove',move,true);
    for(const type of ['pointerup','pointercancel','lostpointercapture']) track.addEventListener(type,finish,true);
  }
  function commitThumb(handle,raw) {
    const v=Math.round(raw[handle]*100)/100;
    if(handle) high.value=v===priceCeiling?'':String(v);
    else low.value=v===0?'':String(v);
    schedule(140);
  }
  async function initSlider() {
    const node=controls.querySelector('.vt-slider');
    if(!node || !d.slider) return;
    priceCeiling=Math.ceil(records.reduce((m,r)=>Math.max(m,r.price||0),0)/100);
    if(!priceCeiling) return;
    try {
      if(priceSlider) {
        priceSlider.updateOptions({range:{min:0,max:priceCeiling}},false);
        syncPrice();
        return;
      }
      const {default:slider}=await import(d.slider);
      priceSlider=slider.create(node,{
        range:{min:0,max:priceCeiling},start:[0,priceCeiling],connect:true,step:0.01,
        handleAttributes:[{ 'aria-label':'Minimum price per m²' },{ 'aria-label':'Maximum price per m²' }]
      });
      priceSlider.on('change',(_,handle,raw)=>commitThumb(handle,raw));
      bindOverlappingThumbs(node,priceSlider);
      syncPrice();
      node.hidden=false;
    } catch { node.hidden=true; }
  }
  aside.dataset.toggleTabindex = (aside.dataset.toggleTabindex || '.wt-filter__close')+', #vt-filters :is(button,input,summary), .vt-clear';
  const trigger = host.querySelector('.collection__filter-trigger');
  if(trigger) {
    trigger.setAttribute('aria-controls',aside.id);
    trigger.addEventListener('keydown',e=>{
      if(e.key==='Enter'||e.key===' ') {e.preventDefault();e.stopPropagation();if(!e.repeat)trigger.click();}
    });
    // The original drawer leaves inert focus targets and fixed offsets on resize.
    let openedHere=false;
    const syncDrawer=()=>{
      const open=aside.classList.contains('wt-filter--drawer-open');
      const wasInert=aside.inert;
      aside.inert=drawerMode.matches && !open;
      if(drawerMode.matches && open && wasInert) aside.querySelector('.wt-filter__close')?.focus({preventScroll:true});
      if(openedHere && !drawerMode.matches && !host.isOpen?.()) {
        const top=-parseInt(document.body.style.top,10);
        if(Number.isFinite(top) && document.body.style.left==='0px') {
          document.body.style.top=document.body.style.left='';
          window.scrollTo(0,top);
        }
        resetDraft();
      }
      openedHere=drawerMode.matches && open;
      trigger.setAttribute('aria-expanded',String(drawerMode.matches && open));
    };
    new MutationObserver(syncDrawer).observe(aside,{attributes:true,attributeFilter:['class']});
    drawerMode.addEventListener('change',syncDrawer);
    syncDrawer();
  }
  const clear = box.querySelector('[data-clear]');
  const selections=make('div','vt-selections');
  selections.hidden=true;
  controls.before(selections);
  function showSelections(skipPrice) {
    const buttons=[];
    const chip=(text,remove)=>{
      const b=make('button','vt-chip',text);
      b.type='button';
      b.setAttribute('aria-label',d.remove+' '+text);
      const index=buttons.length;
      b.onclick=()=>{
        remove();
        dismissRemoved();
        const inDrawer=drawerMode.matches && host.isOpen?.();
        // A chip must not bypass the same validation as the Apply button.
        if(inDrawer && apply && invalidPrice()) {
          showSelections(true);
          schedule();
        } else update(1);
        const remaining=selections.querySelectorAll('.vt-chip');
        const fallback=inDrawer?aside.querySelector('.wt-filter__close'):(drawerMode.matches?trigger:sortTrigger);
        (remaining[Math.min(index,remaining.length-1)] || fallback)?.focus({preventScroll:true});
      };
      buttons.push(b);
    };
    for(const g of groups) for(const value of g.selected) {
      chip(heading(fields.indexOf(g.field),0)+': '+value,()=>{
        g.selected.delete(value);
        g.options.get(value).input.checked=false;
      });
    }
    const min=low.value,max=high.value;
    if(!skipPrice && (min || max)) {
      const price=min && max ? '$'+min+'–$'+max : min ? '≥ $'+min : '≤ $'+max;
      chip(price+'/m²',()=>{low.value=high.value='';});
    }
    selections.replaceChildren(...buttons);
    selections.hidden=!buttons.length;
  }
  const footer = aside.querySelector('facet-remove');
  const reset = make('button','vt-clear',clear.textContent);
  reset.hidden=true;
  footer?.replaceWith(reset);
  function showReset() {
    reset.hidden=!(low.value || high.value || groups.some(g=>g.selected.size) || !low.validity.valid || !high.validity.valid);
  }
  nav.className = 'vt-pages wt-pagination-wrapper';
  nav.hidden = true;
  grid.after(nav);
  nav.style.display='none';
  const say = msg => { info.textContent = msg; };
  // The closed mobile drawer is inert. Keep errors and recovery in the page too.
  const removedGroups=new Set();
  const warning=make('div','vt-notice');
  warning.setAttribute('role','status');
  warning.hidden=true;
  // Keep status UI out of the parent grid's named rows.
  const feedback=make('div','vt-feedback');
  const header=host.querySelector('.collection__header');
  if(header) header.append(feedback); else grid.before(feedback);
  feedback.append(warning);
  function showRemoved() {
    warning.hidden=removedGroups.size===0;
    warning.textContent=warning.hidden?'': 'Some filter options are no longer available ('+
      [...removedGroups].join(', ')+'). Showing results without those options.';
  }
  function dismissRemoved() {
    if(removedGroups.size) {removedGroups.clear();showRemoved();}
  }
  const sortStatus=make('div','vt-sort-status');
  sortStatus.hidden=true;
  sortStatus.setAttribute('role','status');
  feedback.append(sortStatus);
  function sortMessage(text) {
    sortStatus.hidden=!text;
    sortStatus.textContent=text;
  }
  const status=make('div','vt-index-status');
  status.setAttribute('role','status');
  status.hidden=true;
  feedback.append(status);
  function pageMessage(message,retry) {
    status.hidden=!message;
    status.replaceChildren();
    if(message) status.append(make('span','',message));
    if(retry) status.append(retry);
  }
  let backoff=false;
  function parallelism(index=false) {
    const link=window.navigator?.connection;
    if(!index)return backoff || link?.saveData || /2g|3g/.test(link?.effectiveType)?2:4;
    if(backoff) return 2;
    if(link?.saveData || ['slow-2g','2g','3g'].includes(link?.effectiveType)) return 3;
    return 4;
  }
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  async function pause(signal) {
    const delay=cooldown-Date.now();
    if(delay>10000) throw Object.assign(Error('Rate limited'),{status:429});
    if(delay>0) await wait(delay);
    if(signal.aborted) throw Error('Cancelled');
  }
  const textOf = async (u, signal, retry=true, fresh=false) => {
    if(signal.aborted) throw Error("Cancelled");
    if (url.searchParams.has('preview_theme_id')) u.searchParams.set('preview_theme_id',url.searchParams.get('preview_theme_id'));
    if(cooldown>Date.now()) await pause(signal);
    const ctl = new AbortController();
    const cancel = () => ctl.abort();
    const timeout = setTimeout(cancel,18000);
    signal.addEventListener('abort',cancel,{once:true});
    let status;
    try {
      const res = await fetch(u,{signal:ctl.signal,credentials:'same-origin',cache:fresh?'no-store':'default'});
      status=res.status;
      if(status===429 || status===503) {
        const hint=res.headers?.get?.('retry-after');
        const ms=hint && (/^\d+$/.test(hint)?Number(hint)*1000:Date.parse(hint)-Date.now());
        if(status===429 || ms>0) cooldown=Math.max(cooldown,Date.now()+(ms>0?ms:1100));
      }
      if (!res.ok) throw Object.assign(Error('Response '+status),{status});
      return await res.text();
    } catch(error) {
      if(!signal.aborted && (status===429 || status>=500 || !status || status===200)) backoff=true;
      // Index retries are handled per packet. Native reads get one bounded retry.
      if(!retry || signal.aborted || ctl.signal.aborted ||
         !([429,500,502,503,504].includes(status) || (error.name==='TypeError' && (!status || status===200)))) throw error;
    } finally {
      clearTimeout(timeout);
      signal.removeEventListener('abort',cancel);
    }
    await wait(350+Math.random()*200);
    stamp(u,d.total,true);
    if(signal.aborted) throw Error('Cancelled');
    if(u.searchParams.get('view')==='vt10-index') indexRequests++;
    else if(u.searchParams.has('section_id')) cardRequests++;
    return textOf(u,signal,false,fresh);
  };
  async function pool(items,fn,signal,index=false) {
    let next = 0;
    const output = [];
    async function run(_,worker) {
      while (next < items.length && worker<parallelism(index)) {
        if(signal.aborted) throw Error('Cancelled');
        const i = next++;
        output[i] = await fn(items[i],signal);
      }
    }
    await Promise.all(Array.from({length:Math.min(parallelism(index),items.length)},run));
    return output;
  }
  // A few hundred option labels repeat across thousands of tiles.
  const decoded=new Map();
  function decodeLabel(x) {
    if(typeof x!=='string') return '';
    if(!decoded.has(x)) {
      let v;
      try { v=decodeURIComponent(x.replaceAll('+',' ')); }
      catch { v=x; }
      decoded.set(x,v.trim());
    }
    return decoded.get(x);
  }
  function rowOf(item) {
    if(!Array.isArray(item) || typeof item[0]!=='string' || !item[0]) throw Error('Missing product handle');
    const attrs=fields.map((_,i)=>{
      const values=item[i+2];
      return Array.isArray(values)?[...new Set(values.map(decodeLabel).filter(Boolean))]:[];
    });
    return {handle:item[0],price:Number.isSafeInteger(item[1]) && item[1]>=0?item[1]:null,attrs};
  }
  class CatalogueChanged extends Error {}
  async function chunkOnce(page,signal,total,fresh) {
    const u=new URL(d.path,location.origin);
    u.searchParams.set('view','vt10-index');
    u.searchParams.set('sort_by',d.sort);
    u.searchParams.set('page',page);
    stamp(u,total,fresh);
    indexRequests++;
    const raw=await textOf(u,signal,false,fresh||reloaded);
    const json=raw.match(/<script[^>]+id="vt-data"[^>]*>([\s\S]*?)<\/script>/);
    if(!json) throw Error('Missing index');
    const [at,pages,count,items]=JSON.parse(json[1]);
    if(!Number.isSafeInteger(count) || count<0 || !Array.isArray(items)) throw Error('Invalid page');
    if(count!==total) throw new CatalogueChanged();
    if(at!==page || pages!==Math.ceil(count/250) || items.length!==Math.min(250,count-250*(page-1))) throw Error('Incomplete page');
    const rows=items.map(rowOf);
    if(new Set(rows.map(r=>r.handle)).size!==rows.length) throw Error('Repeated handle');
    return rows;
  }
  async function chunk(page,signal,total,fresh) {
    for(let attempt=0;;attempt++) {
      try { return await chunkOnce(page,signal,total,fresh||attempt>0); }
      catch(error) {
        if(signal.aborted || attempt>=2 || cooldown-Date.now()>10000 ||
           (error.status>=400 && error.status<500 && ![408,429].includes(error.status)) ||
           error.name==='AbortError') throw error;
        backoff=true;
        await wait((180+Math.random()*100)*(attempt?3:1));
      }
    }
  }
  // Get the original Shopify grid, with its current merchant settings. There is
  // no product alternate, replica card, or client-side monetary markup.
  async function nativeSection(n,signal,fresh) {
    const u=new URL(d.path,location.origin);
    if(url.searchParams.get('view')==='tiles-v10')u.searchParams.set('view','tiles-v10');
    u.searchParams.set('section_id',grid.dataset.id);
    u.searchParams.set('sort_by',d.sort);
    if(n>1) u.searchParams.set('page',n);
    stamp(u,d.total,fresh);
    const tpl=document.createElement('template');
    tpl.innerHTML=await textOf(u,signal,true,fresh);
    const returned=tpl.content.querySelector('#product-grid');
    if(!returned || returned.dataset.id!==grid.dataset.id || tpl.content.querySelector('[name^="filter."]')) throw new CatalogueChanged();
    const cards=readCards(returned);
    if(!cards.size) throw new CatalogueChanged();
    const count=tpl.content.querySelector('.counter__value')?.textContent;
    const total=Number(count?.match(/[\d][\d,.\s]*/)?.[0].replace(/\D/g,''));
    return {cards,total,links:tpl.content.querySelector('.wt-pagination-wrapper')};
  }
  async function resultCards(wanted,signal) {
    const byPage=new Map(), selected=new Map();
    const now=Date.now();
    for(const {handle} of wanted) {
      if(nativeCards.has(handle)) {
        selected.set(handle,nativeCards.get(handle));
        continue;
      }
      const saved=cache.get(handle);
      if(saved && now-saved.time<60000) {
        selected.set(handle,saved.node.cloneNode(true));
        continue;
      }
      const n=1+Math.floor(positions.get(handle)/pageSize);
      if(!byPage.has(n)) byPage.set(n,[]);
      byPage.get(n).push(handle);
    }
    // One request per distinct native page, and bounded memory for unused cards.
    await pool([...byPage],async ([n,needed])=>{
      cardRequests++;
      let result;
      try { result=await nativeSection(n,signal,freshCards); }
      catch(e) {
        if(!signal.aborted && (e.status===404 || e.status===410 || e instanceof CatalogueChanged)) return;
        throw e;
      }
      if(signal.aborted) return;
      const {cards,total}=result;
      if(total!==+d.total || cards.size!==Math.min(pageSize,total-(n-1)*pageSize))return;
      const time=Date.now();
      for(const [handle,node] of cards) {
        if(!positions.has(handle)) continue;
        if(needed.includes(handle)) selected.set(handle,node.cloneNode(true));
        cache.delete(handle);
        if(cache.size>=Math.min(144,Math.max(72,pageSize*5))) cache.delete(cache.keys().next().value);
        cache.set(handle,{time,node});
      }
    },signal);
    return wanted.map(row=>selected.get(row.handle)||null);
  }
  function group(field,i) {
    const detail = make('details');
    const title = make('summary','',heading(i,0));
    const list = make('div','vt-list');
    const selected = new Set(state.getAll(field));
    detail.open = false;
    detail.append(title);
    const options = new Map();
    let find;
    if (field==='size' || field==='color') {
      find = make('input');
      find.type='search';
      find.placeholder = d.find+' '+optionNames[i].toLowerCase();
      find.setAttribute('aria-label',find.placeholder);
      find.oninput = () => {
        const norm = s => s.toLowerCase().replace(/[×*]/g,'x').replace(/\s+/g,'');
        options.forEach((o,k) => o.label.hidden = !norm(k).includes(norm(find.value)));
      };
      detail.append(find);
    }
    function addOption(v) {
      const label = make('label','vt-option');
      const input = make('input');
      const number = make('span');
      number.setAttribute('aria-hidden','true');
      input.type='checkbox';
      input.value=v;
      input.checked=selected.has(v);
      input.onchange = () => {
        if (input.checked) selected.add(v); else selected.delete(v);
        schedule();
      };
      label.append(input,document.createTextNode(v),number);
      list.append(label);
      options.set(v,{label,input,number});
    }
    detail.append(list);
    controls.append(detail);
    const populate = (rows,complete) => {
      const values=new Map();
      for(const row of rows) for(const v of row.attrs[i]) values.set(v,(values.get(v)||0)+1);
      if(complete) {
        if(limited) for(const v of selected) if(!values.has(v)) values.set(v,0);
        detail.hidden=values.size===0;
        for(const v of selected) if(!values.has(v)) {
          selected.delete(v);
          removedGroups.add(optionNames[i]);
        }
        for(const [v,o] of options) if(!values.has(v)){o.label.remove();options.delete(v);}
      }
      const ranked=[...values].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
      // Keep an open list still under the user's finger during the final merge.
      for(const [v] of ranked) {
        if(!options.has(v)) addOption(v);
        if(complete && !detail.open) list.append(options.get(v).label);
      }
      if(find?.value) find.oninput();
    };
    return {field,options,selected,title,populate,find,detail};
  }
  function filtered(skipPrice=false) {
    const min=skipPrice || low.value === '' ? null : Math.round(+low.value*100);
    const max=skipPrice || high.value === '' ? null : Math.round(+high.value*100);
    const tallies=groups.map(() => new Map());
    const matches=[];
    for (const row of records) {
      if ((min!==null || max!==null) && (row.price===null || (min!==null && row.price<min) || (max!==null && row.price>max))) continue;
      let miss=-1;
      for (let i=0;i<groups.length;i++) {
        const chosen=groups[i].selected;
        if (chosen.size && !row.attrs[i].some(x=>chosen.has(x))) {
          if (miss!==-1) {miss=-2;break;}
          miss=i;
        }
      }
      if (miss===-2) continue;
      if (miss===-1) matches.push(row);
      row.attrs.forEach((values,i) => {
        if (miss===-1 || i===miss) for (const v of values) tallies[i].set(v,(tallies[i].get(v)||0)+1);
      });
    }
    groups.forEach(({options,title,selected},i) => {
      title.textContent = heading(i,selected.size);
      options.forEach(({input,number},v) => {
        const n=tallies[i].get(v)||0;
        const disabled=!input.checked && !n;
        if(input.disabled!==disabled) input.disabled=disabled;
        if(number.textContent===String(n)) return;
        number.textContent=String(n);
        input.setAttribute('aria-label',v+', '+n+' '+(n===1?d.single:d.products));
      });
    });
    return matches;
  }
  function address(page,skipPrice=false) {
    const p=new URLSearchParams();
    for (const group of groups) for (const v of group.selected) p.append(group.field,v);
    if(!skipPrice && low.value) p.set('min',low.value);
    if(!skipPrice && high.value) p.set('max',high.value);
    if(page>1) p.set('p',page);
    const u=new URL(location.href);
    if (p.size) u.hash='vt='+p.toString();
    else if(u.hash.startsWith('#vt=')) u.hash='';
    if(u.href!==location.href)history.replaceState(history.state,'',u);
  }
  function pages(page,total) {
    nav.replaceChildren();
    nav.hidden=total<=1;
    nav.style.display=nav.hidden?'none':'block';
    if(nav.hidden) return;
    const shell=make('nav','wt-pagination');
    shell.setAttribute('aria-label','Pagination');
    const list=make('ul','wt-pagination__list list-unstyled');
    list.setAttribute('role','list');
    shell.append(list);
    nav.append(shell);
    function add(n,dir) {
      const current=n===page;
      const li=make('li');
      const el=make(!n||current?'span':'a','wt-pagination__item'+(!n||current?'':' link'));
      if(current) {
        el.setAttribute('aria-current','page');
        el.classList.add('wt-pagination__item--current');
      }
      if(n&&!current) {
        const target=new URL(location.href);
        const params=new URLSearchParams(target.hash.startsWith('#vt=')?target.hash.slice(4):'');
        if(n>1)params.set('p',n);else params.delete('p');
        target.hash=params.size?'vt='+params.toString():'';
        el.href=target.href;
        el.onclick=e=>{
          if(e && (e.metaKey||e.ctrlKey||e.shiftKey||e.altKey))return;
          e?.preventDefault();
          update(n,true);
        };
      }
      if(dir) {
        const cls='wt-pagination__item--'+(dir<0?'next':'prev');
        el.classList.add(cls,'wt-pagination__item-arrow','motion-reduce');
        el.setAttribute('aria-label',dir<0?d.prev:d.next);
        const arrow=pagination?.querySelector('.wt-pagination__item-arrow svg');
        if(arrow)el.append(arrow.cloneNode(true));else el.textContent=dir<0?'‹':'›';
      }else {
        el.textContent=n||'…';
        if(n)el.setAttribute('aria-label','Page '+n);
      }
      li.append(el);list.append(li);
    }
    if(page>1)add(page-1,-1);
    const first=Math.max(1,Math.min(page-2,total-4));
    if(first>1)add(1);
    if(first>2)add(null);
    for(let i=first;i<=Math.min(total,first+4);i++)add(i);
    if(first+5<total)add(null);
    if(first+4<total)add(total);
    if(page<total)add(page+1,1);
  }
  // Do not disconnect native quick-add elements: a second connection duplicates
  // their listeners. Grid order handles native products whose box and m² ranks differ.
  const originals=new Set(original);
  const savedOrder=new Map();
  let changedGrid=false;
  let inserted=[];
  function displayResults(nodes) {
    if(!nodes && !changedGrid && !inserted.length)return;
    changedGrid=!!nodes;
    for(const node of inserted) node.remove();
    inserted=[];
    const visible=new Set(nodes || []);
    const byPrice=!!nodes && priceModes.has(mode);
    grid.classList.toggle('vt-price-grid',byPrice);
    for(const el of nativeCards.values()) {
      el.classList.toggle('vt-suppressed',!!nodes && !visible.has(el));
      if(savedOrder.has(el)) {
        const prior=savedOrder.get(el);
        if(prior)el.style.order=prior;else el.style.removeProperty('order');
        savedOrder.delete(el);
      }
    }
    if(!nodes) return;
    let before=null;
    for(let i=nodes.length-1;i>=0;i--) {
      const node=nodes[i];
      if(byPrice) {
        if(originals.has(node))savedOrder.set(node,node.style.order);
        node.style.order=String(i+1);
      }
      if(!originals.has(node)) {
        // Theme scroll observers were initialized before these cards existed.
        node.classList.remove('scroll-trigger','animate--slide-in','scroll-trigger--offscreen');
        grid.insertBefore(node,before);
        inserted.push(node);
      }
      before=node;
    }
  }
  function notice(msg) {
    const el=make('p','vt-notice',msg);
    grid.prepend(el);
    inserted.push(el);
  }
  function restore() {
    displayResults(null);
    pagination?.classList.remove('vt-suppressed');
    counts.forEach(([el,v])=>{if(el.textContent!==v)el.textContent=v;});
    pages(1,0);
    grid.removeAttribute('aria-busy');
  }
  const apply=aside.querySelector('.wt-cart__cta');
  const applyText=apply?.textContent.trim();
  let dirty=false;
  const emptyText=()=>limited?(d.partialEmpty||'No matches in loaded products.'):d.empty;
  function schedule(delay=240) {
    if(records) dismissRemoved();
    pendingEdit=true;
    showReset();
    clearTimeout(timer);
    if(!records) {
      dirty=!!(drawerMode.matches && host.isOpen?.() && apply);
      clear.hidden=false;
      return;
    }
    if(drawerMode.matches && host.isOpen?.() && apply) {
      dirty=true;
      const invalid=invalidPrice();
      apply.disabled=!!invalid;
      const n=invalid?0:filtered().length;
      apply.textContent=applyText;
      if(!invalid) timer=setTimeout(()=>update(1),500);
      say(invalid ? d.invalid : n ? n+' '+(n===1?d.single:d.products) : emptyText());
      return;
    }
    timer=setTimeout(()=>update(1),delay);
  }
  function resetDraft() {
    // A search only narrows the drawer, never the applied product list.
    for(const g of groups) if(g.find?.value) {
      g.find.value='';
      g.options.forEach(o=>o.label.hidden=false);
    }
    if(drawerMode.matches) {
      priceSection.open=false;
      groups.forEach(g=>g.detail.open=false);
    }
    if (!dirty || (!records && recovering)) return;
    // The native theme updates while open. Flush a pending valid edit on close.
    if(records && !apply.disabled) {update(1);return;}
    dirty=false;
    pendingEdit=false;
    const p=new URLSearchParams(location.hash.startsWith('#vt=')?location.hash.slice(4):'');
    groups.forEach(g=>{
      g.selected.clear();
      const selected=new Set(p.getAll(g.field));
      g.options.forEach(({input},k)=>{ input.checked=selected.has(k); if(input.checked)g.selected.add(k); });
    });
    low.value=p.get('min')||'';
    high.value=p.get('max')||'';
    syncPrice();
    showReset();
    if(!records) return;
    showSelections(false);
    filtered();
    say('');
    apply.disabled=false;
    apply.textContent=applyText;
  }
  if(apply) {
    apply.removeAttribute('aria-label');
    apply.addEventListener('click',()=>{if(dirty)update(1);},true);
    new MutationObserver(()=>{if(!host.isOpen?.()) resetDraft();}).observe(aside,{attributes:true,attributeFilter:['class']});
  }
  let repair=null, freshCards=false;
  async function update(wanted,scroll=false,rechecked=false) {
    dirty=false;
    if (!records) return;
    pendingEdit=false;
    showReset();
    if(apply) {apply.disabled=invalidPrice();apply.textContent=applyText;}
    clearTimeout(timer);
    const id=++generation;
    const t=started();
    current?.abort();
    const ctl=current=new AbortController();
    // Keep all valid facets in the URL, even before a pending sort navigates.
    const invalid=invalidPrice();
    const active=groups.reduce((a,g)=>a+g.selected.size,0)+Number(!invalid && !!(low.value||high.value));
    if(!invalid) syncPrice();
    showSelections(invalid);
    const rows=filtered(invalid);
    const unitSort=priceModes.has(mode);
    if(unitSort) byUnitPrice(rows,mode);
    const total=Math.ceil(rows.length/pageSize);
    const page=Math.max(1,Math.min(total,Math.trunc(wanted)||1));
    trigger?.querySelector('.wt-filter__trigger__counter')?.remove();
    clear.hidden=!active && !invalid;
    if (!active && !unitSort) {
      restore(); sortMessage(''); say(invalid?d.invalid:''); address(1,invalid); return;
    }
    if(active) trigger?.append(make('span','wt-filter__trigger__counter',active));
    if(unitSort) sortMessage('Sorting by price per m²…');
    else sortMessage(d.loading);
    address(page,invalid);
    say(invalid ? d.invalid : rows.length ? d.loading : emptyText());
    grid.setAttribute('aria-busy','true');
    try {
      const nodes=await resultCards(rows.slice((page-1)*pageSize,page*pageSize),ctl.signal);
      if (id!==generation) return;
      const available=nodes.filter(Boolean);
      const missing=available.length!==nodes.length;
      if(missing && !rechecked && !pendingEdit && !limited) {
        // Refresh once per action, bypassing both browser and session caches.
        // Never reuse a missing product URL in a loop.
        repair={page,scroll};
        ctl.abort();
        cache.clear();
        partial.clear();
        if(d.context) {
          try { sessionStorage.removeItem(cacheKey); } catch {}
        }
        freshCards=true;
        refreshRequired=true;
        loading=false;
        records=null;
        restore();
        return start();
      }
      // A missing page can contain many of the requested tiles. Never
      // present a partial grid as a complete set after the bounded retry.
      if(missing)throw new CatalogueChanged();
      displayResults(nodes.length ? available : [make('p','vt-notice',emptyText())]);
      sortMessage(unitSort && rows.at(-1)?.price===null?'Tiles without a price per m² are listed last.':'');
      pagination?.classList.add('vt-suppressed');
      const count=rows.length+' '+(rows.length===1 ? d.single : d.products);
      counts.forEach(([el])=>el.textContent=count);
      if(!dirty) say(invalid ? d.invalid : rows.length ? count : emptyText());
      pages(page,total);
      box.dataset.cardRequests=String(cardRequests);
      box.dataset.resultsMs=String(Math.round(started()-t));
      if(scroll || (!host.currentDrawerMode && grid.getBoundingClientRect().bottom<0)) {
        grid.setAttribute('tabindex','-1');
        grid.focus({preventScroll:true});
        grid.scrollIntoView({block:'start'});
      }
    } catch(e) {
      if(id===generation) {
        cache.clear();
        ctl.abort();restore();sortMessage('');say(drawerMode.matches && host.isOpen?.()?d.error:'');
        if(unitSort) sortMessage('Price per m² sorting is unavailable. Showing the original collection.');
        notice(d.error);
        addRetry(page);
      }
    } finally {
      if(id===generation) grid.removeAttribute('aria-busy');
    }
  }
  function addRetry(page) {
    const again=make('button','vt-retry-cards',d.retry);
    again.type='button';
    again.onclick=()=>{again.disabled=true;update(page);};
    inserted.at(-1).append(again);
  }
  function clearAll() {
    dismissRemoved();
    if(!groups.length)return;
    low.value=high.value='';
    syncPrice();
    groups.forEach(g => {
      g.selected.clear();
      g.options.forEach(o=>{o.input.checked=false;o.label.hidden=false;});
    });
    for(const el of controls.querySelectorAll('input[type=search]')) el.value='';
    const inDrawer=drawerMode.matches && host.isOpen?.();
    if(!records || inDrawer) schedule(); else update(1);
    if(inDrawer) aside.querySelector?.('.wt-filter__close')?.focus({preventScroll:true});
    else if(!drawerMode.matches) priceTitle.focus?.({preventScroll:true});
  }
  clear.onclick=reset.onclick=clearAll;
  for (const el of [low,high]) {
    el.oninput=()=>{syncPrice();schedule(450);};
    el.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();if(drawerMode.matches && apply)apply.click();else update(1);}};
  }
  // A short, in-memory retry window for this document's guest index only.
  const partial=new Map();
  let partialSince=0;
  // Never compress gaps into earlier Shopify pages. Only trust rows with known
  // positions, plus server-rendered rows matching actual native product cards.
  function subset(batches) {
    const offset=(nativePage-1)*pageSize;
    const native=[...nativeCards.keys()];
    const map=new Map(), seen=new Set(), bad=new Set();
    for(const [page,rows] of batches) {
      rows.forEach((r,j)=>{
        const pos=(page-1)*250+j;
        if(seen.has(r.handle) || (nativeCards.has(r.handle) && native[pos-offset]!==r.handle) ||
           (native[pos-offset] && native[pos-offset]!==r.handle)) bad.add(r.handle);
        seen.add(r.handle);
        map.set(r.handle,{...r,pos});
      });
    }
    for(const handle of bad) map.delete(handle);
    if(localSource) {
      try {
        for(const item of JSON.parse(localSource.textContent)) {
          const j=native.indexOf(item?.[0]);
          if(j>=0 && !map.has(item[0])) map.set(item[0],{...rowOf(item),pos:offset+j});
        }
      } catch {}
    }
    return [...map.values()].sort((a,b)=>a.pos-b.pos);
  }
  // A count change invalidates the native cards and pagination as well as
  // every previously read index page. Stage the Shopify section off-screen.
  async function readSection(signal) {
    const {cards,total,links}=await nativeSection(nativePage,signal,true);
    const offset=(nativePage-1)*pageSize;
    if(!Number.isSafeInteger(total) || total<=offset || !!links!==!!pagination ||
       cards.size!==Math.min(pageSize,total-offset)) throw new CatalogueChanged();
    return {total,offset,cards,links};
  }
  function installSection({total,offset,cards,links},rows) {
    if(![...cards.keys()].every((h,i)=>rows[offset+i]?.handle===h)) throw new CatalogueChanged();
    // Never reconnect existing quick-add components or replace the open drawer.
    grid.replaceChildren(...cards.values());
    originals.clear();savedOrder.clear();
    nativeCards.clear();
    for(const [handle,el] of cards) {
      originals.add(el);
      nativeCards.set(handle,el);
    }
    if(pagination) pagination.replaceChildren(...links.childNodes);
    const count=total+' '+(total===1?d.single:d.products);
    for(const entry of counts) entry[0].textContent=entry[1]=count;
    d.total=String(total);
    context=[d.context,d.total,d.sort].join(':');
  }
  let recovering=false, refreshRequired=false;
  function retryButton(reload) {
    const btn=make('button','vt-index-retry',d.retry);
    btn.type='button';
    btn.onclick=()=>{
      if(loading) return;
      if(!reload) {start();return;}
      // e.g. the collection now has native filters or the last page vanished.
      if(pendingEdit) address(1,invalidPrice());
      const target=new URL(location.href);
      target.searchParams.delete('page');
      if(target.href===location.href) location.reload();
      else location.replace(target.href);
    };
    return btn;
  }
  async function start() {
    if(loading) return;
    const t=started();
    loading=true;
    say(d.loading);
    const visibleStatus=state.size>0 || recovering || !!repair;
    if(priceModes.has(mode)) sortMessage('Sorting by price per m²…');
    if(visibleStatus) pageMessage(d.loading);
    let ctl=new AbortController();
    let reload=false;
    try {
      if(!groups.length) {
        groups.push(...fields.map(group));
        low.value=state.get('min')||'';
        high.value=state.get('max')||'';
      }
      controls.hidden=state.size>0 || !!repair;
      if(repair) {
        clear.hidden=true;
        selections.hidden=true;
      }
      reset.disabled=controls.hidden;
      if(apply) {apply.disabled=true;apply.textContent=d.loading;}
      if(!d.context || t-partialSince>=30000 || refreshRequired) partial.clear();
      if(!partial.size) partialSince=t;
      function offer(rows) {
        groups.forEach(g=>g.populate(rows,false));
        box.dataset.firstOptionsMs??=String(Math.round(started()-t));
      }
      const batches=new Map();
      let batchTotal, failed=0, mismatches=0;
      async function readAll(total,fresh) {
        batches.clear();
        batchTotal=total;
        failed=mismatches=0;
        const n=Math.ceil(total/250);
        const loadPage=async (i,signal)=>{
          if(failed>=3 || cooldown-Date.now()>10000) {failed++;return;}
          let rows;
          try { rows=partial.get(i) || await chunk(i,signal,total,fresh); }
          catch(e) {
            if(signal.aborted || (e instanceof CatalogueChanged && ++mismatches>1)) throw e;
            failed++;
            return;
          }
          if(signal.aborted) return;
          batches.set(i,rows);
          if(batches.size===1) {
            box.dataset.firstBatchMs=String(Math.round(started()-t));
            if(!controls.hidden && n>1 && !fresh) offer(rows);
          }
          say(d.loading+' '+Math.floor(batches.size*100/n)+'%');
          return rows;
        };
        const result=(await pool(Array.from({length:n},(_,i)=>i+1),loadPage,ctl.signal,true)).flat();
        if(mismatches) throw new CatalogueChanged();
        if(failed) throw Error('Index read failed');
        if(!valid(result,total)) throw new CatalogueChanged();
        return result;
      }
      try {
        records=refreshRequired || recovering || navigation==='navigate' ? null : recent();
        if(!records) {
          if(!refreshRequired) {
            try {
              records=await readAll(+d.total,recovering);
              if(!samePage(records)) throw new CatalogueChanged();
            } catch(e) {
              if(!(e instanceof CatalogueChanged)) throw e;
              records=null;
              ctl.abort();
              partial.clear();
              refreshRequired=true;
              ctl=new AbortController();
            }
          }
          if(refreshRequired) {
            say(d.loading);
            const snapshot=await readSection(ctl.signal);
            if(mismatches===1 && snapshot.total===+d.total &&
               [...snapshot.cards.keys()].every((h,j)=>[...nativeCards.keys()][j]===h)) {
              refreshRequired=false;
              throw Error('Index read failed');
            }
            const freshRows=await readAll(snapshot.total,true);
            installSection(snapshot,freshRows);
            records=freshRows;
            refreshRequired=false;
          }
          remember(records);
        }
        limited=false;
        partial.clear();
      } catch(e) {
        ctl.abort();
        partial.clear();
        const safe=batchTotal===+d.total && !refreshRequired;
        // A failed re-sync must not splice two different catalogue versions.
        records=subset(safe?batches:[]);
        if(!records.length) throw e;
        if(safe && d.context) {
          for(const [i,rows] of batches) partial.set(i,rows);
        }
        limited=true;
      }
      positions.clear();
      records.forEach((r,i)=>positions.set(r.handle,limited?r.pos:i));
      box.dataset.indexed=String(records.length);
      box.dataset.indexState=limited?'partial':'ready';
      box.dataset.indexMs=String(Math.round(started()-t));
      box.dataset.indexRequests=String(indexRequests);
      groups.forEach(g=>g.populate(records,true));
      showRemoved();
      box.dataset.firstOptionsMs??=String(Math.round(started()-t));
      initSlider();
      controls.hidden=false;
      reset.disabled=false;
      recovering=false;
      if(limited) {
        const retry=make('button','vt-index-retry',d.retry);
        retry.type='button';
        const retryMissing=()=>{
          if(retry.disabled || !limited || retry.parentNode===null) return;
          retry.disabled=true;
          clearTimeout(timer);
          repair={page:new URLSearchParams(location.hash.slice(4)).get('p')||1,scroll:false};
          recovering=true;
          current?.abort();
          ++generation;
          records=null;
          loading=false;
          start();
        };
        retry.onclick=retryMissing;
        pageMessage((d.coverage||'Filters currently cover [n] of [total] products.').replace('[n]',records.length).replace('[total]',d.total),retry);
        if(!recoveryTimer && !refreshRequired && failed<3 && cooldown-Date.now()<10000) {
          recoveryTimer=setTimeout(()=>{
            if(!dirty && !pendingEdit && !invalidPrice() && !grid.hasAttribute?.('aria-busy')) retryMissing();
          },Math.max(5000,cooldown-Date.now()));
        }
      } else pageMessage('');
      const resume=repair;
      repair=null;
      if(resume && !(dirty && drawerMode.matches && host.isOpen?.())) update(resume.page,resume.scroll,true);
      else if(dirty && drawerMode.matches && host.isOpen?.()) schedule();
      else update(state.get('p'));
    } catch(e) {
      ctl.abort();
      if(refreshRequired || e.message!=='Index read failed') partial.clear();
      reload=e instanceof CatalogueChanged;
      recovering=true;
      loading=false;records=null;controls.hidden=true;
      d.indexState='unavailable';
      say('');clear.hidden=true;reset.disabled=true;
      if(apply) apply.textContent=applyText;

      sortMessage(priceModes.has(mode)?'Price per m² sorting is unavailable. Showing the original collection.':'');
      pageMessage(d.error,retryButton(reload));
    }
  }
  clear.hidden=true;
  if (state.size || priceModes.has(mode) || !('IntersectionObserver' in window)) start();
  else {
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(x=>x.isIntersecting)){observer.disconnect(); start();}
    },{rootMargin:'1600px 0px'});
    if(!drawerMode.matches) observer.observe(grid);
    drawerMode.addEventListener('change',()=>{if(!drawerMode.matches&&!loading)observer.observe(grid);});
    trigger?.addEventListener('click',start,{once:true});
  }
})();
