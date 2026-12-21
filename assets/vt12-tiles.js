(() => {
  const box = document.getElementById('vt-filters');
  if (!box || box.dataset.bound || box.dataset.site!=='tiles' || window.Shopify?.designMode) return;
  const d=box.dataset;
  if(d.engine!=='12')return;
  const boot=performance.now();
  const url=new URL(location.href);
  const path=url.pathname.replace(/\/$/,'');
  if (path!==d.path?.replace(/\/$/,'') || !path.endsWith('/collections/tiles')) return;
  if ([...url.searchParams.keys()].some(key=>key.startsWith('filter.'))) return;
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
  const VT=(()=>{
    const keys=['suitable-location','size','color-pattern','finish','tile-look','tile-material'];
    const idPrefix='gid://shopify/Metaobject/';
    const seed=[[["Wall Tiles",["113911758985"]],["Kitchen Tiles",["113911562377"]],["Bathroom Tiles",["113911464073"]],["Floor Tiles",["113911791753"]],["Living Room Tiles",["113911496841"]],["Outdoor Tiles",["114191532169"]],["Feature Wall Tiles",["114181275785"]],["Pool Tiles",["114193072265"]]],[["600x600mm",["113915429001"]],["300x600mm",["113914708105"]],["600x1200mm",["113910874249"]],["Small Tiles",["113915920521"]],["300x300mm",["113914544265"]],["75x300mm",["113915756681"]],["200x200mm",["113914380425"]],["450x450mm",["113915068553"]],["400x600mm",["151200694409"]],["150x150mm",["113914314889"]],["100x100mm",["113913561225"]],["Large Tiles",["113915986057"]],["1200x1200mm",["126617092233"]],["200x1200mm",["113914347657"]],["50x150mm",["113915232393"]],["500x500mm",["113915166857"]],["60x240mm",["144731897993"]],["70x250mm",["151355555977"]],["1600x3200mm",["375322837129"]],["400x600x20",["151077617801"]],["75x150mm",["113915625609"]],["50x250mm",["113915265161"]],["306x306mm",["375322869897"]],["65x265mm",["374531555465"]],["130x130mm",["178308776073"]],["65x200mm",["113915592841"]],["120x120mm",["155566571657"]],["100x500mm",["113914249353"]],["250x250mm",["144771711113"]],["50x300mm",["150965846153"]],["75x230mm",["151212916873"]],["750x1500mm",["162027700361"]],["50x200mm",["150984523913"]],["300x400mm",["113914642569"]],["400x800mm",["177121820809"]],["60x250mm",["150993010825"]],["75x200mm",["113915658377"]],["100x600mm",["114212929673"]],["296x300mm",["375322902665"]],["282x308mm",["375322935433"]],["400x400mm",["113915035785"]],["100x200mm",["113913987209"]],["100x300mm",["113914085513"]],["600x900mm",["218398720137"]],["200x400mm",["114231050377"]],["296x299mm",["375322968201"]],["305x305mm",["375323000969"]],["147x147mm",["375323033737"]],["450x900mm",["113915101321"]],["125x250mm",["113914282121"]],["125x125mm",["375323066505"]],["64x223mm",["375323099273"]],["200x600mm",["113914445961"]],["300x1200mm",["221867344009"]],["75x400mm",["154771423369"]],["60x260mm",["375323132041"]],["150x173mm",["375323164809"]],["240x1500mm",["375323197577"]],["45x230mm",["375323230345"]],["100x400mm",["113914183817"]],["50X400mm",["177724719241"]],["15x150mm",["151351951497"]],["50X450MM",["353314209929"]],["73x73mm",["355438395529"]],["1630x3240mm",["375323263113"]],["285x305mm",["375323328649"]],["298x305mm",["375323295881"]],["327x327mm",["375323361417"]],["300x450mm",["113914675337"]],["150x600mm",["114231083145"]],["60x150mm",["151598858377"]],["98x98mm",["355425845385"]],["296x315mm",["375323394185"]],["900x900mm",["113915854985"]],["22x145mm",["355437838473"]],["48x450mm",["375323426953"]],["50x500mm",["375323459721"]],["305x610mm",["375323492489"]],["250x290mm",["375323525257"]],["281x317mm",["375323558025"]],["284x295mm",["375323590793"]],["76x300mm",["375323623561"]],["281x287mm",["375323656329"]],["200X1500MM",["221850206345"]],["226x326mm",["375323689097"]],["22.5x146.5mm",["151089971337"]],["53x300mm",["151082565769"]],["200x300mm",["113914413193"]],["300x305mm",["375323721865"]],["298x298mm",["375323754633"]],["45x95mm",["355395666057"]],["20x145mm",["355397107849"]],["48x48mm",["355397959817"]],["520x600mm",["375323820169"]],["260x300mm",["375323787401"]],["252x298mm",["375323852937"]],["255x353mm",["375323885705"]],["294x315mm",["375323918473"]],["165x165mm",["375323951241"]],["500x1000mm",["177122410633"]],["23x600mm",["375324016777"]],["598x598mm",["375324082313"]],["298x598mm",["375324049545"]],["150x850mm",["375324147849"]],["1200x2700mm",["375324115081"]],["150x260mm",["375324213385"]],["120x346mm",["375324180617"]],["305x605mm",["375324246153"]],["1200x2780mm",["375324278921"]],["605x605mm",["375324311689"]],["610x610mm",["375324344457"]],["288x305mm",["375324377225"]],["303x325mm",["375324409993"]],["296x296mm",["375324442761"]],["301x306mm",["375324475529"]],["260x315mm",["375324508297"]],["284x299mm",["375324541065"]],["267x309mm",["375323984009"]],["1000x1000mm",["375324573833"]],["225x900mm",["155448869001"]],["70x280mm",["355387932809"]],["301x301mm",["375324606601"]],["299x299mm",["375324639369"]],["282x285mm",["375324672137"]],["1200x2800mm",["375324704905"]],["1620x3240mm",["375324737673"]],["1640x3230mm",["375324770441"]],["900x2700mm",["375324803209"]],["605x1210mm",["375324835977"]],["257x315mm",["375324868745"]],["305x325mm",["375324901513"]],["255x295mm",["375324934281"]],["280x320mm",["375325065353"]],["265x298mm",["375324967049"]],["230x285mm",["375325032585"]],["251x296mm",["375324999817"]],["270x312mm",["375325130889"]],["368x600mm",["375325098121"]],["307x307mm",["375325163657"]],["291x315mm",["375325196425"]],["76x302mm",["375325229193"]],["190x220mm",["375325261961"]],["350x600mm",["375325294729"]],["250x400mm",["113914511497"]],["290x350mm",["375325327497"]],["290x305mm",["375325360265"]],["309x309mm",["375325393033"]],["298x308mm",["375325425801"]],["305x310mm",["375325458569"]],["290x315mm",["375325491337"]],["283x283mm",["375325524105"]],["281x281mm",["375325556873"]],["152x152mm",["375325589641"]],["296x297mm",["375325622409"]],["309x315mm",["375325655177"]],["291x297mm",["375325687945"]],["300x605mm",["375325720713"]],["1250x3050mm",["375325753481"]],["290x290mm",["375325819017"]],["258x263mm",["375325917321"]],["280x295mm",["375325786249"]],["238x245mm",["375325851785"]],["285x290mm",["375325884553"]],["258x315mm",["375325950089"]],["300x306mm",["375325982857"]],["250x285mm",["375326048393"]],["250x286mm",["375326015625"]],["265x310mm",["375326081161"]],["390x600mm",["375326212233"]],["288x294mm",["375326245001"]],["62x186mm",["375326277769"]],["316x396mm",["375326310537"]],["97x97mm",["375326343305"]],["235x245mm",["375326408841"]],["293x315mm",["375326474377"]],["245x283mm",["375326376073"]],["252x292mm",["375326441609"]],["73x298mm",["375326507145"]],["305x400mm",["375326539913"]]],[["Grey",["115649904777"]],["White",["107429200009"]],["Beige",["107429789833"]],["Ivory",["113917821065"]],["Black",["107079073929"]],["Blue",["107433558153"]],["Charcoal",["113918148745"]],["Green",["109431652489"]],["Brown",["109494501513"]],["Silver",["107077664905"]],["Pink",["107459870857"]],["Red",["109446824073"]],["Multicolor",["109408190601"]],["Sage Green",["150967582857"]],["Dark Grey",["143001518217"]],["Cream",["297320611977"]],["Gold",["109436076169"]],["Wood",["123976614025"]],["Yellow",["111146991753"]],["Gray",["107317002377","151328555145"]],["Amber",["356024778889"]],["Orange",["154886996105"]],["Navy",["151353458825"]],["Aged Brass",["135718731913"]],["Bronze",["156169732233"]]],[["Matt",["113911201929"]],["Gloss",["114002493577"]],["Grip",["114002788489"]],["Natural",["114004099209"]],["Polished",["113963860105"]],["Honed",["114002886793"]],["SmoothGrip",["114004361353"]],["Lappato",["113950261385"]],["Satin",["114004230281"]],["Structured",["114004492425"]],["Soft Matt",["115242696841"]],["StoneTouch Tec",["115229491337"]]],[["Stone Look Tiles",["114141003913"]],["Subway Tiles",["114006229129"]],["Travertine Look Tiles",["114143035529"]],["Concrete Look Tiles",["113911300233"]],["Marble Look Tiles",["114006589577"]],["Hand Made Tiles",["114006556809"]],["Pattern Tiles",["114140709001"]],["Terrazzo Look Tiles",["114141823113"]],["Timber Look Tiles",["114142478473"]],["Stone",["107429855369"]],["3D",["152389124233"]],["Marble",["107471274121"]],["French Pattern Tiles",["114392563849"]]],[["Porcelain Tiles",["114004623497"]],["Ceramic",["114004590729"]],["Mosaic Tiles",["114005835913"]],["Natural Stones",["114005901449"]],["Porcelain Pavers & Copping",["114006130825"]],["Porcelain Panels",["114006163593"]],["Glass",["157057515657"]]]];
    const queries={
      tiles:'query Tiles($filters:[ProductFilter!]!,$a:String,$b:String) @inContext(country:AU,language:EN){collection(handle:"tiles"){id forward:products(first:250,after:$a,filters:$filters,sortKey:COLLECTION_DEFAULT){nodes{id handle}pageInfo{hasNextPage endCursor}} backward:products(first:250,after:$b,filters:$filters,sortKey:COLLECTION_DEFAULT,reverse:true){nodes{id handle}pageInfo{hasNextPage endCursor}}}}',
      menu:'query TileMenu @inContext(country:AU,language:EN){collection(handle:"tiles"){id forward:products(first:1,sortKey:COLLECTION_DEFAULT){filters{id values{label count input}}} backward:products(first:1,sortKey:COLLECTION_DEFAULT,reverse:true){filters{id values{label count input}}}}}'
    };
    const check=ok=>{if(!ok) throw Error('Unconfirmed collection');};
    function presence(n) {
      check(Number.isInteger(n) && n>=1 && n<=10);
      const defs=[],items=[];
      for(let i=0;i<n;i++){
        defs.push('$p'+i+':[ProductFilter!]!');
        items.push('f'+i+':products(first:1,filters:$p'+i+',sortKey:COLLECTION_DEFAULT){nodes{handle}} r'+i+':products(first:1,filters:$p'+i+',sortKey:COLLECTION_DEFAULT,reverse:true){nodes{handle}}');
      }
      return 'query TilePresence('+defs.join(',')+') @inContext(country:AU,language:EN){collection(handle:"tiles"){id '+items.join(' ')+'}}';
    }
    function dictionary(defs,local,decode,canSeed){
      const maps=[],complete=[];
      keys.forEach((key,i)=>{
        const m=new Map(), entries=defs?.[i]?.[1];
        const raw=Array.isArray(entries)?entries:[];
        let valid=raw.length>0 && raw.length===defs[i][0];
        const live=new Map();
        for(const entry of raw) {
          const label=decode(entry?.[1]),id=String(entry?.[0]||'').replace(idPrefix,'');
          if(!label || !/^\d+$/.test(id)){valid=false;continue;}
          if(!live.has(label)) live.set(label,new Set());
          live.get(label).add(id);
        }
        if(canSeed)for(const [label,ids] of seed[i]) {
          if(!valid || live.has(label)) m.set(label,live.get(label)||new Set(ids));
        }
        for(const [name,ids] of live)m.set(name,ids);
        for(const item of local)for(const v of item.attrs[i])if(!m.has(v)){
          m.set(v,new Set());valid=false;
        }
        maps.push(m);complete.push(valid);
      });
      return {maps,complete};
    }
    function terms(sets,maps){
      const filters=[];
      for(let i=0;i<sets.length;i++) for(const name of sets[i]){
        const ids=maps[i].get(name);
        if(!ids?.size) return null;
        for(const id of ids) {
          if(!/^\d+$/.test(id))return null;
          filters.push({taxonomyMetafield:{namespace:'shopify',key:keys[i],value:idPrefix+id}});
        }
      }
      return filters.length && filters.length<=64?filters:null;
    }
    function range(min,max){
      const convert=x=>{
        if(x==='')return null;
        if(!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(x))return NaN;
        const [unit,frac='']=x.split('.');
        const n=Number(unit)*100+Number(frac.padEnd(2,'0'));
        return Number.isSafeInteger(n)?n:NaN;
      };
      const lo=convert(min),hi=convert(max);
      return {lo,hi,invalid:Number.isNaN(lo)||Number.isNaN(hi)||(lo!==null&&hi!==null&&lo>hi)};
    }
    function take(r,sets,price,skip=-1) {
      if(price.lo!==null||price.hi!==null){
        if(!Number.isSafeInteger(r.price) || (price.lo!==null&&r.price<price.lo) || (price.hi!==null&&r.price>price.hi))return false;
      }
      return sets.every((want,i)=>i===skip || !want.size || r.attrs[i].some(x=>want.has(x)));
    }
    function ordered(rows,method) {
      if(!['price-ascending','price-descending'].includes(method))return rows;
      const sign=method==='price-ascending'?1:-1;
      return rows.sort((x,y)=>{
        if((x.price===null)!==(y.price===null))return x.price===null?1:-1;
        return (x.price-y.price)*sign || (x.handle<y.handle?-1:x.handle>y.handle?1:0);
      });
    }
    function stitch(front,back,exhausted,total) {
      const a=new Set(front),b=new Set(back);
      check(a.size===front.length && b.size===back.length && a.size<=total && b.size<=total);
      const right=back.slice().reverse(),overlap=right.filter(h=>a.has(h)).length;
      if(!overlap){check(!exhausted);return null;}
      check(front.slice(-overlap).every((h,i)=>h===right[i]));
      const union=new Set([...front,...right]);
      check(union.size<=total && union.size>0);
      return union;
    }
    async function paired(filters,request,total){
      check(filters && total>0 && total<10000);
      const left=[],right=[],byID=new Map();
      let a=null,b=null;
      for(let i=0;i<12;i++){
        const data=await request(queries.tiles,{a,b,filters});
        const cursor=(group,seen,last)=>{
          const {nodes,pageInfo}=group;
          check(Array.isArray(nodes)&&nodes.length<=250&&typeof pageInfo.hasNextPage==='boolean');
          for(const node of nodes){check(typeof node?.handle==='string' && node.handle.length>0);const id=String(node.id||'').split('/').at(-1);
            check(/^\d+$/.test(id)&&(!byID.has(id)||byID.get(id)===node.handle));
            byID.set(id,node.handle);seen.push(node.handle);}
          if(!pageInfo.hasNextPage)return null;
          check(nodes.length>0 && pageInfo.endCursor && pageInfo.endCursor!==last);
          return pageInfo.endCursor;
        };
        a=cursor(data.forward,left,a); b=cursor(data.backward,right,b);
        const result=stitch(left,right,!a||!b,total);
        if(result){check(byID.size===result.size);result.byID=byID;return result;}
      }
      throw Error('Unconfirmed overlap');
    }
    function verifyPage(numbers,all,total,sort,known,offset){
      const seen=new Set(),rows=[];
      for(const i of numbers){
        const page=all.get(i);
        check(page && page.length===Math.min(250,total-(i-1)*250));
        for(let j=0;j<page.length;j++){
          const pos=(i-1)*250+j, r=page[j];
          check(!seen.has(r.handle) && (!known.has(r.handle)||known.get(r.handle)===pos) && (!offset.has(pos)||offset.get(pos)===r.handle));
          seen.add(r.handle);
          rows.push({...r,pos});
        }
      }
      return rows;
    }
    return {keys,queries,presence,check,dictionary,terms,range,take,ordered,stitch,paired,verifyPage};
  })();
  const navigation=performance.getEntriesByType?.('navigation')?.[0]?.type;
  const reloaded=navigation==='reload';
  const revision=reloaded?Date.now():Math.floor(Date.now()/30000);
  let sequence=0, cooldown=0;
  d.version='12.0';
  function stamp(u,total,fresh) {
    u.searchParams.set('vt_rev',total+'-'+revision);
    if(fresh) u.searchParams.set('vt_retry',Date.now()+'-'+(++sequence));
  }

  let indexRequests=0, cardRequests=0;
  const started = () => performance.now();
  let generation=0,timer,current,pendingEdit=false;
  const make = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  };

  function invalidPrice(){
    return !low.validity.valid || !high.validity.valid || VT.range(low.value,high.value).invalid;
  }
  const priceModes=new Map([['price-ascending',d.asc],['price-descending',d.desc]]);
  let mode=d.sort;
  if (sort) sort.addEventListener('input', event => {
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
    mode=sort.value;
    state.delete('p');
    history.replaceState(history.state,'',target);
    update(1);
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
  if (window.customElements) window.customElements.whenDefined('collection-section').then(()=>{
    if(host.isConnected && host.breakpoint===1200) {
      host.breakpoint=1199;
      host.handleResize?.();
    }
  });
  const priceSection=controls.querySelector('details');
  const priceTitle=priceSection.querySelector('summary');
  const unitTitle=priceTitle.textContent;
  priceTitle.after(make('div','vt-price-unit',unitTitle));
  function heading(i,count) {
    return 'By '+optionNames[i]+(count?' ('+count+')':'');
  }
  priceTitle.textContent='Filter By Price';
  priceSection.open=false;
  let priceSlider, priceCeiling, sliderStarting=false;
  function syncPrice() {
    if(priceSlider) priceSlider.set([low.value || 0, high.value || priceCeiling],false);
  }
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
  async function initSlider(inputRows) {
    const node=controls.querySelector('.vt-slider');
    if(!node || !d.slider) return;
    priceCeiling=Math.max(inputRows===local?500:1,Math.ceil(inputRows.reduce((m,r)=>Math.max(m,r.price||0),0)/100));
    if(!priceCeiling) return;
    try {
      if(priceSlider) {
        priceSlider.updateOptions({range:{min:0,max:priceCeiling}},false);
        syncPrice();
        return;
      }
      if(sliderStarting)return;
      sliderStarting=true;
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

        const inDrawer=drawerMode.matches && host.isOpen?.();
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
        const option=g.options.get(value);if(option)option.input.checked=false;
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
  const feedback=make('div','vt-feedback');
  const header=host.querySelector('.collection__header');
  if(header) header.append(feedback); else grid.before(feedback);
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
    const raw=await textOf(u,signal,false,true);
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
        if(positions.get(handle)!==(n-1)*pageSize+[...cards.keys()].indexOf(handle))throw new CatalogueChanged();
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
      for(const v of selected) if(!values.has(v))values.set(v,0);
      if(complete) {
        detail.hidden=values.size===0;
        for(const [v,o] of options) if(!values.has(v)){o.label.remove();options.delete(v);}
      }
      const ranked=[...values].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
      for(const [v] of ranked) {
        if(!options.has(v)) addOption(v);
        if(complete && !detail.open) list.append(options.get(v).label);
      }
      if(values.size)detail.hidden=false;
      if(find?.value) find.oninput();
    };
    return {field,options,selected,title,populate,find,detail};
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
        node.classList.remove('scroll-trigger','animate--slide-in','scroll-trigger--offscreen');
        grid.insertBefore(node,before);
        inserted.push(node);
      }
      before=node;
    }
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
  async function readSection(signal) {
    const {cards,total,links}=await nativeSection(nativePage,signal,true);
    const offset=(nativePage-1)*pageSize;
    if(!Number.isSafeInteger(total) || total<=offset || !!links!==!!pagination ||
       cards.size!==Math.min(pageSize,total-offset)) throw new CatalogueChanged();
    return {total,offset,cards,links};
  }
  function installSection({total,offset,cards,links},rows) {
    if(![...cards.keys()].every((h,i)=>rows[offset+i]?.handle===h)) throw new CatalogueChanged();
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

  }
  function localJSON(selector) {
    try {return JSON.parse(box.querySelector(selector)?.textContent||'[]');} catch {return [];}
  }
  let local=[];
  for(const item of localJSON('[data-vt-local]')) {
    try {local.push(rowOf(item));} catch {}
  }
  const site=d.catalog==='305284448393';
  const direct=site && d.country==='AU' && d.money==='AUD' && d.language==='en' && !!d.context;
  const directory=VT.dictionary(localJSON('[data-vt-menu]'),local,decodeLabel,site&&d.language==='en');
  const fullMaps=directory.maps;
  // Only a first-paint hint. Shopify shares definitions across all collections.
  // An entry can return via local products, a deep link, or any live lookup.
  const unconfirmedAtFirstPaint=new Set(["107427135625","107427168393","107427201161","107427233929","107427266697","107427299465","107427332233","107427365001","107427397769","111340650633","113914478729","113915822217","123227799689","123227897993","123229929609","123230158985","123376337033","123772567689","123773288585","123774304393","124546973833","124547629193","125087547529","146074730633","146075582601","146086854793","149782003849","181275459721","181275590793","181275689097","115785695369","115788382345","115788480649","115836747913","119747051657","119778508937","120101208201","123376369801","123527135369","123769913481","123769979017","123854454921","123932082313","135709917321","145960042633","152029266057","181278343305","195354329225","234006216841","323935076489","323935273097","338556453001","347879833737","347879866505","348050653321","115668975753","126079697033","146089705609","201495478409","107472453769","107472650377","107316969609","157057450121","157057482889","157057548425","157057581193","157057613961","157057646729","157057679497","157057712265"]);
  function initialOptions(i,selected){
    const used=new Set(local.flatMap(r=>r.attrs[i]));
    const visible=new Set();
    for(const [name,ids] of fullMaps[i]){
      if(used.has(name)||!ids.size||[...ids].some(id=>!unconfirmedAtFirstPaint.has(id)))visible.add(name);
    }
    for(const name of selected)visible.add(name);
    return visible;
  }
  const unknown=()=>fields.map(()=>new Set());
  const epochMs=30000;
  let firstRead=0, searchCalls=0, priceCalls=0, priceRows=null;
  let catalog=null, openMenu=null, verifiedMenu=null, forceNative=false;
  let orderCalls=0,ranks=new Map();
  let slices=new Map(),pairs=new Map(), menuJobs=new Set();
  const stopMenu=()=>{openMenu?.abort();openMenu=null;};
  function discard(){
    stopMenu();verifiedMenu=null;menuJobs.clear();
    firstRead=0;catalog=priceRows=null;d.indexState='interactive';delete d.indexed;
    slices=new Map();pairs=new Map();ranks.clear();cache.clear();
    for(const g of groups) for(const [v,o] of g.options){
      o.input.disabled=false;o.number.textContent='';o.input.setAttribute('aria-label',v);
    }
  }
  function newSession(){
    if(firstRead && Date.now()-firstRead>=epochMs)discard();
    if(!firstRead)firstRead=Date.now();
  }
  function active(signal){
    if(signal.aborted) throw new DOMException('Cancelled','AbortError');
  }
  function metadata(rows,complete=false){
    groups.forEach(g=>g.populate(rows,complete));
    if(complete){
      for(let i=0;i<groups.length;i++){
        const names=new Set(rows.flatMap(r=>r.attrs[i]));
        for(const v of names)if(!fullMaps[i].has(v)) fullMaps[i].set(v,new Set());
      }
    }
  }
  function justNames(i,names,complete){
    const entries=Array.from(names,v=>({attrs:fields.map((k,j)=>j===i?[v]:[])}));
    groups[i].populate(entries,complete);
  }
  async function api(query,variables,signal){
    active(signal);
    VT.check(direct && cooldown<=Date.now());
    const ctl=new AbortController(), cancel=()=>ctl.abort();
    const deadline=setTimeout(cancel,7500);
    signal.addEventListener('abort',cancel,{once:true});
    try{
      d.queryRequests=String(++searchCalls);
      const res=await fetch(new URL('/api/2026-10/graphql.json',location.origin),{
        method:'POST',credentials:'same-origin',signal:ctl.signal,cache:'no-store',
        headers:{'Content-Type':'application/json','Accept':'application/json'},
        body:JSON.stringify({query,variables})
      });
      if(res.status===429){backoff=true;forceNative=true;}
      VT.check(res.ok);
      const body=await res.json(), c=body.data?.collection;
      active(signal);
      VT.check(!body.errors?.length && c?.id==='gid://shopify/Collection/'+d.catalog && body.extensions?.context?.country==='AU');
      return c;
    }finally{clearTimeout(deadline);signal.removeEventListener('abort',cancel);}
  }
  function inspect(rows,total,checkNative=true){
    const known=new Map(),offset=new Map();
    if(checkNative){
      let pos=(nativePage-1)*pageSize;
      for(const h of nativeCards.keys()){known.set(h,pos);offset.set(pos++,h);}
    }
    try{return VT.verifyPage([...rows.keys()].sort((a,b)=>a-b),rows,total,d.sort,known,offset);}
    catch {throw new CatalogueChanged();}
  }
  async function readRange(numbers,signal,total=+d.total,fresh=false,tables=slices){
    const output=new Map();
    const packet=await pool(numbers,async i=>{
      if(tables.has(i))return tables.get(i);
      const rows=await chunk(i,signal,total,fresh);
      active(signal);
      tables.set(i,rows);d.indexRequests=String(indexRequests);
      return rows;
    },signal,true);
    active(signal);
    numbers.forEach((i,j)=>output.set(i,packet[j]));
    return output;
  }
  const batches=(total)=>Array.from({length:Math.ceil(total/250)},(_,i)=>i+1);
  function publish(rows){
    catalog=rows;priceRows=null;
    d.indexed=String(rows.length);d.indexState='complete';
    metadata(rows,true);initSlider(rows);
  }
  async function nativeAll(signal,refresh=false){
    if(catalog&&!refresh)return catalog;
    const section=refresh?await readSection(signal):null;
    const total=section?.total??+d.total, map=refresh?new Map():slices;
    const chunks=await readRange(batches(total),signal,total,refresh,map);
    const rows=inspect(chunks,total,!refresh);
    active(signal);
    if(section){
      installSection(section,rows);slices=map;cache.clear();pairs.clear();
      local=[];forceNative=true;freshCards=true;
    }
    publish(rows);
    return rows;
  }
  async function priceTable(signal,offer){
    if(catalog || priceRows)return catalog||priceRows;
    const total=+d.total, numbers=batches(total);
    const ready=new Map();let nextPage=1;
    function add(i,rows){
      active(signal);
      if(offer){
        ready.set(i,rows);
        let changed=false;
        while(ready.has(nextPage)){changed=true;nextPage++;}
        if(changed){
          const verified=inspect(new Map(numbers.slice(0,nextPage-1).map(n=>[n,ready.get(n)])),total);
          if(offer(verified))offer=null;
        }
      }
      return rows;
    }
    const list=await pool(numbers,async i=>{
      if(slices.has(i))return add(i,slices.get(i));
      const u=new URL(d.path,location.origin);
      u.searchParams.set('view','vt12-prices');u.searchParams.set('sort_by',d.sort);u.searchParams.set('page',i);
      stamp(u,total,false);
      d.priceRequests=String(++priceCalls);
      const txt=await textOf(u,signal,true,true);
      const payload=txt.match(/<script[^>]+id="vt12-prices"[^>]*>([\s\S]*?)<\/script>/);
      VT.check(payload);
      const [at,n,count,items]=JSON.parse(payload[1]);
      if(count!==total || n!==numbers.length || at!==i || !Array.isArray(items))throw new CatalogueChanged();
      return add(i,items.map(x=>{
        VT.check(Array.isArray(x)&&x.length===2 && (x[1]===null||Number.isSafeInteger(x[1])&&x[1]>=0));
        return rowOf(x);
      }));
    },signal,true);
    active(signal);
    priceRows=inspect(new Map(numbers.map((n,i)=>[n,list[i]])),total);
    initSlider(priceRows);
    return priceRows;
  }
  async function menuFor(i,ctl){
    const signal=ctl.signal;
    if(!direct||forceNative||!directory.complete[i]||+d.total>=10000) {
      await nativeAll(signal);return;
    }
    if(!verifiedMenu) {
      const raw=await api(VT.queries.menu,{},signal);
      const all=VT.keys.map((key,j)=>{
        const names=new Set();
        for(const source of [raw.forward,raw.backward]){
          const box=source.filters.find(v=>v.id==='filter.v.t.shopify.'+key);
          VT.check(Array.isArray(box?.values));
          for(const val of box.values){
            const name=val.label?.trim(), t=JSON.parse(val.input).taxonomyMetafield;
            VT.check(name && t.namespace==='shopify' && t.key===key && /^gid:\/\/shopify\/Metaobject\/\d+$/.test(t.value));
            if(!fullMaps[j].has(name))fullMaps[j].set(name,new Set());
            fullMaps[j].get(name).add(t.value.split('/').at(-1));
            if(val.count>0)names.add(name);
          }
        }
        return names;
      });
      active(signal);
      if(catalog)return;
      verifiedMenu=all;
      all.forEach((vals,j)=>justNames(j,vals,false));
    }
    const names=new Set(verifiedMenu[i]), missing=[...fullMaps[i].keys()].filter(v=>!names.has(v));
    // Recheck unseen definitions first. Never exclude a definition from queries.
    missing.sort((a,b)=>Number(groups[i].options.has(a))-Number(groups[i].options.has(b)));
    for(let start=0;start<missing.length;start+=10){
      if(catalog)return;
      const part=missing.slice(start,start+10),vars={};
      part.forEach((name,n)=>{
        const selected=unknown();selected[i].add(name);
        vars['p'+n]=VT.terms(selected,fullMaps);VT.check(vars['p'+n]);
      });
      const results=await api(VT.presence(part.length),vars,signal);
      active(signal);
      if(catalog)return;
      part.forEach((name,n)=>{
        for(const edge of ['f','r']){
          const found=results[edge+n]?.nodes;
          VT.check(Array.isArray(found)&&found.length<=1);
          if(found[0]?.handle)names.add(name);
        }
      });
      const added=part.filter(v=>names.has(v)&&!groups[i].options.has(v));
      if(added.length)justNames(i,added,false);
    }
    active(signal);
    if(!catalog)justNames(i,names,true);
  }
  async function openGroup(i){
    if(!groups[i].detail.open)return;
    if(firstRead && Date.now()-firstRead>=epochMs && !grid.hasAttribute('aria-busy')) discard();
    if(catalog || menuJobs.has(i) || grid.hasAttribute('aria-busy'))return;
    newSession();
    stopMenu();
    const ctl=openMenu=new AbortController();
    try{
      await menuFor(i,ctl);active(ctl.signal);
      menuJobs.add(i);
    }catch(error){
      if(ctl.signal.aborted)return;
      if(error instanceof CatalogueChanged) {forceNative=true;return;}
      if(direct && directory.complete[i] && !forceNative){
        try {await nativeAll(ctl.signal);} catch {}
      }
    }finally{if(openMenu===ctl)openMenu=null;}
  }
  async function candidates(sets,signal){
    if(!direct || forceNative || +d.total>=10000 || catalog)return null;
    const filters=VT.terms(sets,fullMaps);
    if(!filters)return null;
    const key=JSON.stringify(filters);
    if(pairs.has(key))return pairs.get(key);
    try{
      const matches=await VT.paired(filters,(q,v)=>api(q,v,signal),+d.total);
      active(signal);
      if(matches.size===+d.total)return null;
      if(pairs.size>=8)pairs.delete(pairs.keys().next().value);
      pairs.set(key,matches);
      return matches;
    }catch {active(signal);return null;}
  }
  async function orderBatch(i,signal,total){
    if(ranks.has(i))return ranks.get(i);
    const u=new URL(d.path,location.origin);
    u.searchParams.set('view','vt12-order');u.searchParams.set('sort_by',d.sort);u.searchParams.set('page',i);
    stamp(u,total,false);
    d.orderRequests=String(++orderCalls);
    const txt=await textOf(u,signal,true,true);
    active(signal);
    const payload=txt.match(/<script[^>]+id="vt12-order"[^>]*>([\s\S]*?)<\/script>/);
    VT.check(payload);
    const [at,n,count,items]=JSON.parse(payload[1]);
    if(count!==total || n!==Math.ceil(total/250)||at!==i)throw new CatalogueChanged();
    VT.check(Array.isArray(items)&&items.length===Math.min(250,total-(i-1)*250)&&items.every(v=>typeof v==='string'&&/^\d+$/.test(v)));
    ranks.set(i,items);
    return items;
  }
  async function nextMatches(ids,first,need,signal,total){
    const byID=ids.byID,found=first.slice(),occupied=new Set(),seen=new Set(found.map(v=>v.handle));
    let scanned=1;
    const pages=Math.ceil(total/250);
    while(found.length<need&&scanned<pages){
      const n=Math.min(pages-scanned,4,Math.max(1,Math.ceil((need-found.length)*scanned/Math.max(1,found.length))));
      const incoming=await pool(Array.from({length:n},(_,j)=>scanned+j+1),i=>orderBatch(i,signal,total),signal,true);
      active(signal);
      for(const batch of incoming){
        const offset=scanned++*250;
        for(let k=0;k<batch.length;k++){
          const value=batch[k];
          VT.check(!occupied.has(value));occupied.add(value);
          const handle=byID.get(value);
          if(handle){
            VT.check(!seen.has(handle));seen.add(handle);found.push({handle,pos:offset+k});
          }
        }
      }
    }
    VT.check(found.length>=need && (scanned!==pages||found.length===ids.size));
    return found;
  }
  async function solve(sets,price,method,wanted,signal,preview){
    const attr=sets.some(set=>set.size);
    const valued=price.lo!==null||price.hi!==null||priceModes.has(method);
    const full=async (fresh=false)=>{
      const src=await nativeAll(signal,fresh);
      active(signal);
      return slice(src.filter(row=>VT.take(row,sets,price)),'native');
    };
    const slice=(rows,route)=>{
      VT.ordered(rows,method);
      const count=rows.length,num=Math.max(1,Math.min(wanted,Math.ceil(count/pageSize)));
      return {rows:rows.slice((num-1)*pageSize,num*pageSize),count,num,route};
    };
    const total=+d.total;
    if(catalog || forceNative && attr)return full();
    if(!attr&&valued){
      const child=new AbortController(),cancel=()=>child.abort();
      signal.addEventListener('abort',cancel,{once:true});
      try {
        const units=await priceTable(child.signal,wanted===1 && !priceModes.has(method)?rows=>{
          const got=rows.filter(r=>VT.take(r,sets,price));
          if(got.length<pageSize)return false;
          preview(got.slice(0,pageSize));return true;
        }:null);
        return slice(units.filter(row=>VT.take(row,sets,price)),'units');
      }catch(e){
        cancel();active(signal);
        if(e instanceof CatalogueChanged)throw e;
        return full();
      }finally{signal.removeEventListener('abort',cancel);}
    }
    const match=candidates(sets,signal).catch(()=>null);
    const empty={lo:null,hi:null};
    const rows=inspect(await readRange([1],signal),total);
    const first=rows.filter(row=>VT.take(row,sets,empty));
    if(!valued && wanted===1 && first.length>=pageSize)preview(first.slice(0,pageSize));
    const ids=await match;
    active(signal);
    if(!ids || rows.some(r=>ids.has(r.handle)!==VT.take(r,sets,empty)))return full();
    if(valued) {
      const child=new AbortController(),cancel=()=>child.abort();
      signal.addEventListener('abort',cancel,{once:true});
      try{
        const units=await priceTable(child.signal);
        active(signal);
        const requested=units.filter(r=>ids.has(r.handle));
        VT.check(requested.length===ids.size);
        return slice(requested.filter(r=>VT.take(r,fields.map(()=>new Set()),price)),'matched-units');
      }catch(e){
        cancel();active(signal);
        if(e instanceof CatalogueChanged)throw e;
        return full();
      }finally{signal.removeEventListener('abort',cancel);}
    }
    const num=Math.max(1,Math.min(wanted,Math.ceil(ids.size/pageSize)));
    const need=Math.min(num*pageSize,ids.size);
    let found;
    try{ found=await nextMatches(ids,first,need,signal,total); }
    catch(e){
      active(signal);if(e instanceof CatalogueChanged)throw e;
      return full();
    }
    metadata([...slices.values()].flat());
    return {rows:found.slice((num-1)*pageSize,num*pageSize),count:ids.size,num,route:'paired'};
  }
  let freshCards=false,dirty=false;
  function clearNumbers(){
    for(const g of groups){
      g.title.textContent=heading(fields.indexOf(g.field),g.selected.size);
      for(const [v,o] of g.options){
        o.input.disabled=false;o.number.textContent='';o.input.setAttribute('aria-label',v);
      }
    }
  }
  function redrawCounts(sets,price){
    clearNumbers();
    if(!catalog)return;
    const maps=fields.map(()=>new Map());
    for(const row of catalog)for(let j=0;j<fields.length;j++){
      if(VT.take(row,sets,price,j))for(const v of row.attrs[j])maps[j].set(v,(maps[j].get(v)||0)+1);
    }
    groups.forEach((g,i)=>g.options.forEach(({input,number},v)=>{
      const n=maps[i].get(v)||0;
      input.disabled=!input.checked&&!n;
      number.textContent=String(n);
      input.setAttribute('aria-label',v+', '+n+' '+(n===1?d.single:d.products));
    }));
  }
  function stopWork(){
    ++generation;current?.abort();stopMenu();
    clearTimeout(timer);grid.removeAttribute('aria-busy');
  }
  function schedule(delay=160){
    stopWork();pendingEdit=true;
    dirty=!!(drawerMode.matches&&host.isOpen?.());
    showReset();clearNumbers();
    const invalid=invalidPrice();
    if(apply){apply.disabled=invalid;apply.textContent=applyText;}
    say(invalid?d.invalid:'');showSelections(invalid);
    clear.hidden=!(low.value||high.value||groups.some(g=>g.selected.size)||invalid);
    if(invalid){sortMessage('');pageMessage('');}
    if(!invalid)timer=setTimeout(()=>update(1),dirty?Math.max(340,delay):delay);
  }
  function resetDraft(){
    for(const g of groups)if(g.find?.value){g.find.value='';g.find.oninput();}
    if(drawerMode.matches){priceSection.open=false;groups.forEach(g=>g.detail.open=false);}
    if(!dirty)return;
    if(invalidPrice()){
      const params=new URLSearchParams(location.hash.startsWith('#vt=')?location.hash.slice(4):'');
      low.value=params.get('min')||'';high.value=params.get('max')||'';
      syncPrice();
    }
    update(1);
  }
  if(apply){
    apply.removeAttribute('aria-label');
    apply.addEventListener('click',()=>{
      if(invalidPrice())return;
      if(dirty)update(1);
      if(drawerMode.matches)queueMicrotask(()=>{
        if(host.isOpen?.())aside.querySelector('.wt-filter__close')?.click();
      });
    },true);
    new MutationObserver(()=>{if(!host.isOpen?.())resetDraft();}).observe(aside,{attributes:true,attributeFilter:['class']});
  }
  function requestPage(rows,signal){
    for(const r of rows)positions.set(r.handle,r.pos);
    return resultCards(rows,signal).then(nodes=>{
      active(signal);
      if(nodes.length!==rows.length||nodes.some(n=>!n))throw new CatalogueChanged();
      return nodes;
    });
  }
  function asCount(n){return n+' '+(n===1?d.single:d.products);}
  async function update(wanted=1,scroll=false,repair=false){
    stopWork();
    const id=generation,ctl=current=new AbortController(),signal=ctl.signal,t=started();
    pendingEdit=dirty=false;showReset();
    const sets=groups.map(g=>new Set(g.selected));
    const price=VT.range(low.value,high.value);
    const invalid=invalidPrice();
    if(apply){apply.disabled=invalid;apply.textContent=applyText;}
    showSelections(invalid);clearNumbers();
    clear.hidden=!(low.value||high.value||groups.some(g=>g.selected.size)||invalid);
    if(invalid){say(d.invalid);sortMessage('');return;}
    pageMessage('');syncPrice();
    const applied=sets.reduce((s,q)=>s+q.size,0)+Number(price.lo!==null||price.hi!==null);
    const unitSort=priceModes.has(mode);
    trigger?.querySelector('.wt-filter__trigger__counter')?.remove();
    if(!applied&&!unitSort){
      restore();sortMessage('');say('');address(1);d.resultMode='original';delete d.resultCount;
      redrawCounts(sets,price);return;
    }
    if(applied)trigger?.append(make('span','wt-filter__trigger__counter',applied));
    let page=Math.max(1,Math.trunc(Number(wanted))||1);
    address(page);say('');
    d.resultMode='pending';delete d.resultCount;
    grid.setAttribute('aria-busy','true');
    sortMessage(unitSort?d.priceSort:d.checking);
    newSession();positions.clear();
    let early=null,shown=false;
    function preview(rows){
      if(signal.aborted||repair||early)return;
      early=requestPage(rows,signal).then(nodes=>{
        active(signal);
        displayResults(nodes);
        pagination?.classList.add('vt-suppressed');pages(1,0);
        counts.forEach(([el])=>el.textContent='');
        d.firstPageMs=String(Math.round(started()-t));shown=true;
        return rows.map(x=>x.handle);
      }).catch(()=>null);
    }
    try{
      if(repair)await nativeAll(signal,true);
      const result=await solve(sets,price,mode,page,signal,preview);
      active(signal);
      const {rows,count,num,route}=result;
      const received=early?await early:null;
      active(signal);
      if(!shown || received?.length!==rows.length || rows.some((r,j)=>r.handle!==received?.[j])){
        const nodes=await requestPage(rows,signal);
        active(signal);
        displayResults(nodes.length?nodes:[make('p','vt-notice',d.empty)]);
      }
      d.resultMode=route;d.indexRequests=String(indexRequests);d.cardRequests=String(cardRequests);
      d.resultsMs=String(Math.round(started()-t));d.resultCount=String(count);
      address(num);showSelections(false);showReset();
      pagination?.classList.add('vt-suppressed');
      const message=asCount(count);
      counts.forEach(([el])=>el.textContent=message);
      say(count?message:d.empty);pages(num,Math.ceil(count/pageSize));
      sortMessage(unitSort && price.lo===null && price.hi===null && rows.some(r=>r.price===null)?d.unpriced:'');
      redrawCounts(sets,price);
      if(scroll || (!host.currentDrawerMode&&grid.getBoundingClientRect().bottom<0)){
        grid.setAttribute('tabindex','-1');grid.focus({preventScroll:true});grid.scrollIntoView({block:'start'});
      }
    }catch(error){
      if(signal.aborted||generation!==id)return;
      ctl.abort();discard();restore();sortMessage('');
      if(!repair && error instanceof CatalogueChanged){
        freshCards=true;return update(page,scroll,true);
      }
      d.resultMode='retry';delete d.resultCount;
      const again=make('button','vt-index-retry',d.retry);again.type='button';
      again.onclick=()=>{
        if(error instanceof CatalogueChanged){
          const path=new URL(location.href);path.searchParams.delete('page');
          if(path.href===location.href)location.reload();else location.replace(path);
        }else update(page,scroll);
      };
      pageMessage(d.error,again);say(host.isOpen?.()?d.error:'');
    }finally{if(generation===id)grid.removeAttribute('aria-busy');}
  }
  function clearAll(){
    low.value=high.value='';syncPrice();
    for(const g of groups){
      g.selected.clear();
      g.options.forEach(o=>{o.input.checked=false;o.input.disabled=false;o.label.hidden=false;});
      if(g.find)g.find.value='';
    }
    update(1);
    if(drawerMode.matches&&host.isOpen?.())aside.querySelector('.wt-filter__close')?.focus({preventScroll:true});
    else if(!drawerMode.matches)priceTitle.focus({preventScroll:true});
  }
  clear.onclick=reset.onclick=clearAll;
  for(const el of [low,high]){
    el.oninput=()=>{syncPrice();schedule(420);};
    el.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();if(!invalidPrice()){if(drawerMode.matches&&host.isOpen?.()&&apply)apply.click();else update(1);}}};
  }
  groups.push(...fields.map(group));
  low.value=state.get('min')||'';high.value=state.get('max')||'';
  groups.forEach((g,i)=>{
    justNames(i,initialOptions(i,g.selected),false);
    g.detail.addEventListener('toggle',()=>openGroup(i));
  });
  clear.hidden=true;controls.hidden=false;showReset();apply.disabled=false;
  d.indexState='interactive';d.indexRequests='0';d.queryRequests='0';d.priceRequests='0';
  d.firstOptionsMs=String(Math.round(started()-boot));
  initSlider(local);
  window.addEventListener('pageshow',e=>{
    if(e.persisted){stopWork();discard();freshCards=true;update(new URLSearchParams(location.hash.slice(4)).get('p')||1);}
  });
  if(state.size||priceModes.has(mode))update(state.get('p')||1);
})();
