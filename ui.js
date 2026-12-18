(() => {
  const $=id=>document.getElementById(id), get=(id,k)=>$(id+'-'+k);
  const text = value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const n0=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:0});
  const n2=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2});
  const rmb=new Intl.NumberFormat('zh-CN',{style:'currency',currency:'CNY',currencyDisplay:'narrowSymbol'});
  const metric={
    visits:['商品访客数','count'],searchCtr:['搜索点击率','rate'],qty:['成交件数','count'],gmv:['成交金额','money'],
    cvr:['成交转化率','rate'],aov:['客单价','money'],spend:['广告花费','money'],adSales:['广告成交金额','money'],
    adCvr:['广告转化率','rate'],roi:['广告 ROI','ratio'],qtyShare:['销量占SPU比重','rate'],gmvShare:['成交占SPU比重','rate'],
    impressions:['展现数','count'],clicks:['点击数','count'],ctr:['点击率(%)','rate'],direct:['直接订单行','count'],
    adOrders:['总订单行','count'],fee:['费比','rate'],searchImp:['搜索曝光次数','count'],searchClicks:['搜索点击次数','count'],
    buyers:['成交客户数','count'],orders:['成交单量','count'],available:['11仓可用库存','count'],transit:['11仓已发在途','count'],
    pending:['11仓待发货','count'],last7:['11仓近7天销量','count'],last30:['11仓近30天销量','count'],
    turnover:['现货周转天数','decimal'],withTransit:['含在途周转天数','decimal'],allTransit:['综合周转天数','decimal']
  };
  const overview=['visits','searchCtr','qty','gmv','cvr','aov','spend','adSales','adCvr','roi'];
  const trends=['visits','qty','gmv','cvr','spend','adSales'];
  const salesCols=['visits','searchCtr','qty','qtyShare','gmv','gmvShare','cvr','aov'];
  const adCols=['impressions','clicks','ctr','spend','direct','adOrders','adSales','adCvr','fee'];
  const trafficCols=['visits','searchImp','searchClicks','searchCtr','buyers','cvr'];
  const inventoryCols=['available','transit','pending','last7','last30','turnover','withTransit','allTransit'];
  const facetNames={brand:'品牌',category:'三级类目',owner:'负责人',scene:'营销场景'};
  const config={
    dashboard:['经营驾驶舱','概览、周度趋势与 SPU 销售表现。','gmv'],products:['商品分析中心','按 SPU 比较销售与推广指标，点击商品查看 SKU。','gmv'],
    ads:['广告分析中心','按 SPU 和营销场景比较推广效果。','spend'],traffic:['流量分析中心','追踪搜索曝光、点击和成交转化。','visits'],
    inventory:['库存供应链中心','查看 11 仓库存、在途、销量和周转。','available']
  };
  const navNames={dashboard:'经营驾驶舱',products:'商品分析',ads:'广告分析',traffic:'流量分析',inventory:'库存供应链',
    profit:'利润分析',reports:'报告中心',imports:'数据接入中心',images:'主图测试中心',settings:'系统管理'};
  const makeState=(id)=>({order:config[id][2],desc:true,page:0,size:id==='dashboard'?10:25,tab:'all'});
  const state=Object.fromEntries(Object.keys(config).map(id=>[id,makeState(id)]));
  const labels={spend:'广告归因报表',adSales:'广告归因总订单金额',visits:'商智 SKU 日访客数',qty:'财务销量',gmv:'去退财务收入',
    searchCtr:'搜索点击次数 ÷ 搜索曝光次数',cvr:'成交客户数 ÷ 商品访客数',aov:'财务收入 ÷ 成交客户数',
    adCvr:'总订单行 ÷ 广告点击数',roi:'广告成交金额 ÷ 广告花费'};
  let data, active='dashboard', debounce, drawer, weekly, minSales=1015;
  const ownerHidden=new Set([BI.unassignedOwner]);
  const bounds=id=>id==='ads'?data.meta.ranges.ads:id==='traffic'?data.meta.ranges.sales:data.meta.ranges.finance;
  const range=([a,b])=>BI.dateISO(a)+' 至 '+BI.dateISO(b);
  function format(k,v){
    if(v==null||!Number.isFinite(v))return '—';
    const kind=metric[k][1];
    if(kind==='rate')return n2.format(v*100)+'%';
    if(kind==='ratio')return n2.format(v)+'×';
    return kind==='money'?rmb.format(v):kind==='decimal'?n2.format(v):n0.format(v);
  }
  const count=v=>n0.format(v);
  const opts=(value,name)=>'<option value="'+text(value)+'">'+text(name)+'</option>';
  const button=(name,attrs,kind='')=>'<button class="btn '+kind+'" type="button" '+attrs+'>'+name+'</button>';
  const layout=(title,note,actions='')=>'<div class="titlebar"><div><h1>'+title+'</h1><div class="sub">'+note+'</div></div><div class="actions">'+actions+'</div></div>';
  const panel=(title,note,body,extra='')=>'<section class="panel '+extra+'"><div class="panelhead"><div><h2>'+title+'</h2><div class="sub">'+note+'</div></div></div>'+body+'</section>';
  const gridCard=(label,val,sublabel='')=>'<article class="card"><div class="metric">'+label+'</div><div class="value">'+text(val)+'</div><div class="hint">'+sublabel+'</div></article>';
  function filters(id){
    const dims=['brand','category','owner',...(id==='ads'?['scene']:[])];
    const date=id==='inventory'?'':'<label>周期<select id="'+id+'-period"><option value="week">最近完整自然周</option><option value="month">最近完整自然月</option><option value="7">近 7 天</option><option value="30">近 30 天</option><option value="all">全部日期</option><option value="custom">自定义</option></select></label>'+
      '<label>统计日期<span class="days"><input type="date" aria-label="开始日期" id="'+id+'-from">至<input type="date" aria-label="结束日期" id="'+id+'-to"></span></label>';
    return '<form class="filters" aria-label="筛选条件" id="'+id+'-filter">'+date+
      dims.map(k=>'<label>'+facetNames[k]+'<select id="'+id+'-'+k+'"></select></label>').join('')+
      '<label>搜索范围<select id="'+id+'-scope"><option value="">全部</option><option value="spu">仅 SPU 编码</option><option value="sku">仅 SKU 编码</option></select></label>'+
      '<label>商品搜索<input type="search" id="'+id+'-q" placeholder="SPU、SKU 或商品名称"></label>'+
      '<label class="shelf"><input type="checkbox" id="'+id+'-shelf">排除下柜</label>'+button('重置','data-reset="'+id+'"')+'</form>';
  }
  function reset(id){
    state[id].page=0;
    for(const key of ['brand','category','owner','q','scope','scene'])if(get(id,key))get(id,key).value='';
    get(id,'shelf').checked=id==='dashboard';
    if(id!=='inventory'){
      get(id,'period').value=id==='dashboard'?'week':'all';
      applyPeriod(id);
    }
  }
  function lastMonth(end){
    const to=BI.shift(end,1)%100===1?end:BI.shift(end,-(end%100));
    return {from:to-to%100+1,to};
  }
  function applyPeriod(id){
    const [first,last]=bounds(id), p=get(id,'period').value;
    if(p==='custom')return;
    const chosen=p==='month'?lastMonth(last):p==='week'?BI.weeks(last,1)[0]:{from:p==='all'?first:Math.max(first,BI.shift(last,1-Number(p))),to:last};
    get(id,'from').value=BI.dateISO(chosen.from);get(id,'to').value=BI.dateISO(chosen.to);
  }
  function readFilters(id){
    const f={shelf:get(id,'shelf').checked};
    for(const k of ['brand','category','owner','scene','q','scope'])f[k]=get(id,k)?.value||'';
    if(id!=='inventory'){f.from=BI.dateId(get(id,'from').value);f.to=BI.dateId(get(id,'to').value)}
    return f;
  }
  function setup(id){
    const el=$(id), [title,note]=config[id];
    el.innerHTML=layout(title,note,button('指标口径','data-rules')+button('导出当前结果','data-export="'+id+'"','primary'))+filters(id)+
      '<div id="'+id+'-error" class="notice" hidden>请选择有效的起止日期。</div>'+
      (id==='dashboard'?'<div class="dash"><div id="dashboard-cards"></div><div id="dashboard-trends"></div><div id="dashboard-owners"></div><div id="dashboard-moves"></div><div id="dashboard-shares"></div><div id="dashboard-table"></div></div>':
      '<div id="'+id+'-cards" class="grid simple-cards"></div>'+(id==='ads'?'<div id="ads-scenes" style="margin-bottom:14px"></div>':'')+'<div id="'+id+'-table"></div>');
    for(const [k,i] of Object.entries(BI.dimensions)){
      const values=[...new Set([...data.products.filter(BI.visible).map(p=>p[i]||BI.absent),BI.absent])].sort((a,b)=>a.localeCompare(b,'zh-CN'));
      get(id,k).innerHTML=opts('','全部'+facetNames[k])+values.map(v=>opts(v,v)).join('');
    }
    if(id==='ads')get(id,'scene').innerHTML=opts('','全部场景')+data.scenes.map(v=>opts(v,v)).join('');
    reset(id);
    const form=get(id,'filter');
    form.onsubmit=e=>e.preventDefault();
    form.onchange=e=>{
      const k=e.target.id;
      if(k===id+'-q')return;
      if(k===id+'-period')applyPeriod(id);
      if(k===id+'-from'||k===id+'-to')get(id,'period').value='custom';
      state[id].page=0;update(id);
    };
    get(id,'q').oninput=()=>{
      clearTimeout(debounce);
      debounce=setTimeout(()=>{state[id].page=0;if(active===id)update(id)},80);
    };
  }
  function dashboardCards(total){
    const f=readFilters('dashboard');
    let comparison='',prior={};
    if(weekly){
      const {from,to}=f, end=BI.shift(from,-1);
      const days=1+(Date.parse(BI.dateISO(to))-Date.parse(BI.dateISO(from)))/86400000;
      const month=from%100===1&&lastMonth(to).from===from&&lastMonth(to).to===to;
      const start=month?lastMonth(end).from:BI.shift(from,-days);
      const title=month?'自然月环比':days===7&&BI.weeks(to,1)[0].to===to?'自然周环比':'等长周期环比';
      comparison='<p class="overview-period">'+title+' <span><b>'+range([from,to])+'</b><b>对比 '+range([start,end])+'</b></span></p>';
      prior=BI.summarize(data,{...f,from:start,to:end},'dashboard').total;
      for(const k of overview){
        const source=adCols.includes(k)||k==='roi'?'ads':['gmv','qty','aov'].includes(k)?'finance':'sales';
        const [first,last]=data.meta.ranges[source];
        if(start<first||to>last||k==='aov'&&start<data.meta.ranges.sales[0])prior[k]=null;
      }
    }
    return '<section aria-label="经营概览">'+comparison+'<div class="overview">'+overview.map(k=>{
      const change=BI.wow(total[k],prior[k]);
      const trend=change==null?'环比 —':change===0?'环比持平':'环比 '+(change>0?'上涨 ':'下跌 ')+n2.format(Math.abs(change)*100)+'%';
      const tone=change>0?'up':change<0?'down':'';
      return '<article class="metric-card"><span class="eyeline">'+metric[k][0]+'</span><strong class="metric-value">'+format(k,total[k])+
        '</strong><span class="metric-wow '+tone+'">'+trend+'</span><span class="metric-note">'+labels[k]+'</span></article>';
    }).join('')+'</div></section>';
  }
  function normalCards(id,result){
    const m=result.total;
    if(id==='inventory')return ['available','transit','pending','last7'].map(k=>gridCard(metric[k][0],format(k,m[k]),'库存概览')).join('');
    if(id==='traffic')return ['visits','searchImp','searchClicks','searchCtr'].map(k=>gridCard(metric[k][0],format(k,m[k]),'当前筛选')).join('');
    const keys=id==='ads'?['spend','adSales','adCvr']:['gmv','qty','spend'];
    return gridCard('SPU / SKU',count(result.count)+' / '+count(result.skuCount),'当前筛选')+keys.map(k=>gridCard(metric[k][0],format(k,m[k]),labels[k])).join('');
  }
  function inventory(f) {
    const mask=BI.basis(data,f);
    const rows=data.inventory.filter(r=>mask[r[0]]).map(([i,available,transit,pending,last7,last30])=>{
      const p=BI.identity(data.products[i]);
      const daily=last7/7;
      return {...p,code:p.sku,available,transit,pending,last7,last30,turnover:daily>0&&available>=0?available/daily:null,
        withTransit:daily>0&&available>=0?(available+transit)/daily:null,
        allTransit:daily>0&&available>=0?(available+transit+pending)/daily:null};
    });
    const total=Object.fromEntries(inventoryCols.slice(0,5).map(k=>[k,rows.reduce((n,r)=>n+r[k],0)]));
    return {rows,total,count:rows.length,skuCount:rows.length,unknown:0};
  }
  let shareCategoryBrand='',shareMaterialBrand='',shareCategory='',materialIndex;
  let sharePeriod='follow',shareFrom=null,shareTo=null;
  // Chart segments stay pointer-operated. Keyboard users can use the corresponding buttons.
  function bindRing(root,attr,highlight){
    let pinned=null;
    const controls=[...root.querySelectorAll('[data-'+attr+']')];
    function paint(i){
      highlight(i);
      controls.filter(el=>el.tagName==='BUTTON').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset[attr]===pinned)));
    }
    paint(null);
    controls.forEach(el=>{
      const i=el.dataset[attr];
      if(el.matches('svg *'))el.onpointerdown=e=>e.preventDefault();
      el.onpointerenter=()=>paint(i);
      el.onpointerleave=()=>paint(pinned);
      el.onfocus=()=>paint(i);
      el.onblur=()=>paint(pinned);
      el.onclick=()=>{pinned=pinned===i?null:i;paint(pinned??i)};
    });
  }
  function shareDates(global){
    const [first,last]=data.meta.ranges.finance;
    if(sharePeriod==='follow')return {from:global.from,to:global.to};
    if(sharePeriod==='custom')return {from:shareFrom,to:shareTo};
    if(sharePeriod==='week')return BI.weeks(last,1)[0];
    if(sharePeriod==='month')return lastMonth(last);
    return {from:sharePeriod==='all'?first:Math.max(first,BI.shift(last,1-Number(sharePeriod))),to:last};
  }
  function financeShares(f){
    const mask=BI.basis(data,f),map=new Map();
    for(const [day,rows] of data.finance){
      if(day<f.from||day>f.to)continue;
      for(let i=0;i<rows.length;i+=3){
        const idx=rows[i];
        if(mask[idx])map.set(idx,(map.get(idx)||0)+rows[i+2]);
      }
    }
    return {rows:[{items:[...map].map(([i,gmv])=>({...BI.identity(data.products[i]),gmv}))}]};
  }
  const validGroup=x=>x&&!/^(?:未登记|未归类|未分类|未匹配|未知|无|异常|待核对|[-/—]+|#.*|N\/?A|null)$/i.test(x.trim());
  function shareData(result,f,categoryBrand,materialBrand,category){
    if(!materialIndex)materialIndex=new Map(data.products.map((p,i)=>[p[0],data.variants[i][2].trim().replace(/^pvc$/i,'PVC')]));
    const from=Math.max(f.from,data.meta.ranges.finance[0]),to=Math.min(f.to,data.meta.ranges.finance[1]);
    let months=0;
    for(let d=from;d<=to;){
      const dt=new Date(BI.dateISO(d)+'T00:00:00Z');
      const days=new Date(Date.UTC(dt.getUTCFullYear(),dt.getUTCMonth()+1,0)).getUTCDate();
      const n=Math.min(days-d%100+1,to-d+1);
      months+=n/days;d=BI.shift(d,n);
    }
    const rows=result.rows.flatMap(r=>r.items).filter(x=>x.gmv!=null&&validGroup(x.brand));
    const groups=(items,key)=>{
      const map=new Map();
      for(const item of items){
        const name=key==='material'?materialIndex.get(item.sku):item[key];
        if(!validGroup(name))continue;
        if(!map.has(name))map.set(name,{name,sum:0,ids:new Set()});
        const g=map.get(name);g.sum+=item.gmv;g.ids.add(item.sku);
      }
      const all=[...map.values()].sort((a,b)=>b.sum-a.sum),list=all.filter(x=>x.sum>0);
      const total=list.reduce((a,x)=>a+x.sum,0);
      list.forEach(x=>{x.share=x.sum/total;x.yield=months?x.sum/x.ids.size/months:null});
      return {list,total,options:all.map(x=>x.name),excluded:all.length-list.length};
    };
    const brands=groups(rows,'brand');
    if(!brands.options.includes(categoryBrand))categoryBrand='';
    if(!brands.options.includes(materialBrand))materialBrand='';
    const categoryRows=rows.filter(x=>!categoryBrand||x.brand===categoryBrand);
    const categories=groups(categoryRows,'category');
    const materialRows=rows.filter(x=>!materialBrand||x.brand===materialBrand);
    const materialCategories=groups(materialRows,'category').options;
    if(!materialCategories.includes(category))category='';
    const eligible=materialRows.filter(x=>validGroup(x.category)&&(!category||x.category===category));
    const materials=groups(eligible,'material');
    materials.invalid=eligible.filter(x=>!validGroup(materialIndex.get(x.sku))).reduce((n,x)=>n+x.gmv,0);
    return {charts:[brands,categories,materials],categoryBrand,materialBrand,materialCategories,category,months};
  }
  function drawShares(onlyCard=null){
    const root=$('dashboard-shares'),global=readFilters('dashboard');
    if(!weekly){root.innerHTML='';return}
    const f={...global,...shareDates(global)};
    const [first,last]=data.meta.ranges.finance, min=BI.dateISO(first),max=BI.dateISO(last);
    const valid=Boolean(f.from&&f.to&&f.from<=f.to);
    const options=[['follow','跟随驾驶舱'],['week','最近完整自然周'],['month','最近完整自然月'],['7','近 7 天'],['30','近 30 天'],['90','近 90 天'],['all','全部日期'],['custom','自定义']];
    if(onlyCard===null){
      root.innerHTML='<div class="share-toolbar"><div><h2>销售结构</h2><span>去退财务收入</span></div><div class="share-date-controls"><label>统计周期<select data-share-date="period" aria-label="销售结构统计周期">'+options.map(([v,n])=>opts(v,n)).join('')+'</select></label><label>统计日期 <span class="share-date-range"><input type="date" data-share-date="from" aria-label="销售结构开始日期" min="'+min+'" max="'+max+'" value="'+(f.from?BI.dateISO(f.from):'')+'"><span>至</span><input type="date" data-share-date="to" aria-label="销售结构结束日期" min="'+min+'" max="'+max+'" value="'+(f.to?BI.dateISO(f.to):'')+'"></span></label></div></div><div class="share-grid"></div>';
      root.querySelector('[data-share-date="period"]').value=sharePeriod;
      root.querySelectorAll('[data-share-date]').forEach(el=>{
        el.onchange=()=>{
          const key=el.dataset.shareDate;
          if(key==='period'){
            if(el.value==='custom'){shareFrom=f.from;shareTo=f.to}
            sharePeriod=el.value;
          }else{
            sharePeriod='custom';
            shareFrom=BI.dateId(root.querySelector('[data-share-date="from"]').value);
            shareTo=BI.dateId(root.querySelector('[data-share-date="to"]').value);
          }
          drawShares();
          root.querySelector('[data-share-date="'+key+'"]').focus({preventScroll:true});
        };
      });
    }
    const grid=root.querySelector('.share-grid');
    if(!valid){grid.innerHTML='<p class="notice share-error">请选择有效的统计起止日期。</p>';return}
    const {charts,categoryBrand,materialBrand,materialCategories,category}=shareData(financeShares(f),f,shareCategoryBrand,shareMaterialBrand,shareCategory);
    shareCategoryBrand=categoryBrand;shareMaterialBrand=materialBrand;shareCategory=category;
    const select=(key,label,values,accessibleLabel)=>'<label>'+label+'<select aria-label="'+accessibleLabel+'" data-share="'+key+'">'+opts('','全部'+label)+values.map(v=>opts(v,v)).join('')+'</select></label>';
    charts.forEach(({list,total,excluded},k)=>{
      if(onlyCard!==null&&onlyCard!==k)return;
      const card=document.createElement('section');card.className='panel share-card';
      if(onlyCard===null)grid.append(card);else grid.children[k].replaceWith(card);
      const title=['品牌销售占比','三级类目销售占比','材质销售占比'][k];
      const controls=k===1?select('category-brand','品牌',charts[0].options,'三级类目销售占比品牌'):k===2?select('material-brand','品牌',charts[0].options,'材质销售占比品牌')+select('category','三级类目',materialCategories,'材质销售占比三级类目'):'';
      const palette=['#2866db','#08a294','#f2a139','#8461ce','#de6084','#3894ca','#78a93a','#ad6948'];
      const color=i=>palette[i]||'hsl('+Math.round(i*137.508%360)+' 60% 46%)';
      const pct=x=>(x.share*100).toFixed(2)+'%';
      let angle=0;
      const arcs=list.map((x,i)=>{
        const a=x.share*360,mid=(angle+a/2)*Math.PI/180;
        const arc='<g transform="rotate('+angle+' 110 110)"><circle data-slice="'+i+'" cx="110" cy="110" r="80" fill="none" stroke="'+color(i)+'" stroke-width="35" pathLength="360" stroke-dasharray="'+(a-Math.min(a*.04,list.length===1?0:.6))+' 360" style="--sx:'+Math.cos(a*Math.PI/360)*4+'px;--sy:'+(Math.sin(a*Math.PI/360)*4)+'px"/></g>';
        angle+=a;return arc;
      }).join('');
      const legend=list.map((x,i)=>'<button type="button" data-slice="'+i+'" aria-label="'+text(x.name)+' '+pct(x)+'"><i style="background:'+color(i)+'"></i><span>'+text(x.name)+'</span><span class="legend-money">'+rmb.format(x.sum)+'</span><b>'+pct(x)+'</b></button>').join('');
      card.innerHTML='<div class="share-head"><h3>'+title+'</h3><div>'+ (controls||'<span class="share-count">'+list.length+' 个品牌</span>')+'</div></div>'+
        (list.length?'<div class="share-content"><div class="share-pie"><svg viewBox="0 0 220 220" focusable="false" aria-hidden="true"><g transform="rotate(-90 110 110)">'+arcs+'</g></svg><div></div></div><div class="share-legend"><div class="legend-head"><span>'+['品牌','三级类目','材质'][k]+'</span><span>销售金额</span><span>占比</span></div><div class="share-key">'+legend+'</div></div></div><div class="share-info" aria-live="polite"></div>':'<div class="empty">当前筛选下暂无可展示的正收入</div>');
      card.querySelectorAll('select').forEach(el=>{
        const key=el.dataset.share;
        el.value=key==='category-brand'?categoryBrand:key==='material-brand'?materialBrand:category;
        el.onchange=()=>{
          if(key==='category-brand')shareCategoryBrand=el.value;
          else if(key==='material-brand')shareMaterialBrand=el.value;
          else shareCategory=el.value;
          drawShares(k);grid.children[k].querySelector('[data-share="'+key+'"]').focus({preventScroll:true});
        };
      });
      if(!list.length)return;
      const center=card.querySelector('.share-pie div'),info=card.querySelector('.share-info');
      const highlight=i=>{
        const x=list[i];
        card.querySelectorAll('[data-slice]').forEach(el=>el.classList.toggle('selected',el.dataset.slice===i));
        center.innerHTML=x?'<b>'+pct(x)+'</b><span>销售占比</span>':'<b>'+n2.format(total>=10000?total/10000:total)+'</b><span>'+(total>=10000?'万元':'元')+'</span>';
        info.innerHTML=x?'<strong>'+text(x.name)+'</strong> · '+rmb.format(x.sum)+' · '+pct(x)+(k?'<br>SKU 数 '+count(x.ids.size)+'　SKU 月均单产 '+rmb.format(x.yield):''):'<strong>合计 '+rmb.format(total)+'</strong> · '+list.length+' 项<br>悬停或点选查看'+(k?'金额、SKU 数与月均单产':'销售金额与占比');
      };
      bindRing(card,'slice',highlight);
    });
    root.querySelector('.share-note')?.remove();
    root.insertAdjacentHTML('beforeend','<p class="share-note">图内时间筛选仅影响本区三个图表。两张图的品牌筛选独立，三级类目筛选仅影响材质。有效分组正收入合计为占比分母，异常项不计入。SKU 月均单产 = 去退收入 ÷ 有财务记录的去重 SKU 数 ÷ 折算月数。'+(Math.abs(charts[2].invalid)>=.005?' 未计入的异常材质收入 '+rmb.format(charts[2].invalid)+'。':'')+(f.from<first||f.to>last?' 数据覆盖 '+range([first,last])+'，仅按覆盖期间统计。':'')+'</p>');
  }
  function update(id){
    const f=readFilters(id),invalid=id!=='inventory'&&(!f.from||!f.to||f.from>f.to);
    get(id,'error').hidden=!invalid;
    const r=invalid?{rows:[],total:{},count:0,skuCount:0,unknown:0,scenes:[]}:id==='inventory'?inventory(f):BI.summarize(data,f,id);
    const s=state[id];s.result=r;
    if(id==='ads')renderScenes(r.scenes,f.scene);
    if(id==='dashboard'){
      weekly=invalid?null:BI.trend(data,f,f.to,minSales);
      renderWeekly();
      renderMoves();
      drawShares();
    }
    get(id,'cards').innerHTML=id==='dashboard'?dashboardCards(r.total):normalCards(id,r);
    if(id==='dashboard')drawCharts();
    renderTable(id);
  }
  function renderWeekly(){
    const trend=$('dashboard-trends'),owners=$('dashboard-owners');
    if(!weekly){trend.innerHTML='';owners.innerHTML='';return}
    const end=weekly.periods.at(-1),start=weekly.periods[1];
    const note='周一至周日 · '+range([start.from,end.to]);
    trend.innerHTML='<h2 class="section-title">近 8 周经营趋势 <span>'+note+'</span></h2>'+
      '<div class="trend-grid">'+trends.map(k=>panel(metric[k][0],labels[k],'<div class="chart-area" id="chart-'+k+'"></div>','trend-card')).join('')+'</div>';
    owners.innerHTML=panel('负责人近 8 周成交金额',note+' · 去退财务收入',
      '<div id="owner-legend" class="owner-legend"></div><div class="chart-area" id="owner-chart"></div>','owner-panel');
  }
  function drawCharts(){
    if(active!=='dashboard'||!weekly)return;
    trends.forEach((k,i)=>{
      BIChart.draw($('chart-'+k),weekly.periods,[{name:metric[k][0],values:weekly.totals.map(w=>w[k]),color:['#2867db','#00877c','#794bc3','#c53d74','#ca640e','#43822b'][i]}],
        {type:metric[k][1],format:v=>format(k,v),pointLabels:true});
    });
    drawOwners();
  }
  function drawOwners(){
    const el=$('owner-legend');
    const values=weekly.owners.map((o,i)=>({...o,color:BIChart.palette[i%BIChart.palette.length],hidden:ownerHidden.has(o.name)}));
    el.innerHTML=values.map((o,i)=>'<button type="button" data-owner-series="'+i+'" aria-pressed="'+!o.hidden+'"><span class="dot" style="background:'+o.color+'"></span>'+text(o.name)+'</button>').join('');
    BIChart.draw($('owner-chart'),weekly.periods,values,{large:true,showArea:false,format:v=>format('gmv',v)});
  }
  function renderMoves(){
    const root=$('dashboard-moves');
    if(!weekly){root.innerHTML='';return}
    const prev=weekly.periods[7], now=weekly.periods[8];
    const comparison='本周 '+range([now.from,now.to])+' · 上周 '+range([prev.from,prev.to]);
    const heading='<h2 class="section-title">自然周销售环比 <span>'+comparison+'</span></h2>';
    root.innerHTML=heading+'<div class="move-grid">'+[true,false].map(rising=>moveTable(rising,comparison)).join('')+'</div>';
  }
  function moveTable(rising,note){
    const rows=rising?weekly.rising:weekly.falling;
    const cols=['排名','商品图片','商品 / SPU','三级类目','负责人','上周销量','本周销量','上周销售额','本周销售额',rising?'增长金额':'下跌金额','环比涨跌幅'];
    const label=rising?'周销售额增长排行':'周销售额下降排行';
    const content=rows.map((m,i)=>'<tr><td>'+(i+1)+'</td><td><div class="move-photos" aria-label="商品图片待补"></div></td><td class="name-cell" title="'+text(m.name)+'">'+text(m.name)+'<small>'+text(m.code)+'</small></td><td>'+text(m.category)+'</td><td>'+text(m.owner)+'</td>'+
      m.qty.map(x=>'<td>'+format('qty',x)+'</td>').join('')+m.gmv.map(x=>'<td>'+format('gmv',x)+'</td>').join('')+
      '<td class="'+(rising?'up':'down')+'">'+(rising?'+':'−')+format('gmv',Math.abs(m.delta))+'</td><td class="'+(rising?'up':'down')+'">'+(rising?'+':'−')+n2.format(Math.abs(m.change)*100)+'%</td></tr>').join('');
    return panel(label,(rising?'本周':'上周')+'销售额大于 ¥'+count(minSales)+' · '+count(rows.length)+' 个 SPU',
      '<div class="tablewrap" tabindex="0"><table><thead><tr>'+cols.map(k=>'<th scope="col">'+k+'</th>').join('')+'</tr></thead><tbody>'+
      (content||'<tr><td colspan="'+cols.length+'" class="empty">当前条件暂无符合口径的 SPU</td></tr>')+'</tbody></table></div>'+
      '<p class="table-help">两周均有财务记录且上周销售额大于 0，按环比'+(rising?'涨幅':'跌幅')+'从大到小排列。</p>');
  }
  function renderScenes(scenes,activeScene){
    const el=$('ads-scenes');
    if(!scenes.length){el.innerHTML='';return}
    const head='<th scope="col">营销场景</th>'+adCols.map(k=>'<th scope="col">'+metric[k][0]+'</th>').join('');
    const body=scenes.map((s,i)=>'<tr'+(s.name===activeScene?' class="total-row"':'')+'><td><button class="scene-button" data-scene="'+i+'">'+text(s.name)+'</button></td>'+adCols.map(k=>'<td>'+format(k,s[k])+'</td>').join('')+'</tr>').join('');
    el.innerHTML=panel('营销场景对比','点击场景筛选 SPU 排名。场景费比使用该场景投放 SKU 的去退财务收入。','<div class="tablewrap" tabindex="0"><table><thead><tr>'+head+'</tr></thead><tbody>'+body+'</tbody></table></div>');
  }
  function colsFor(id,all=false){
    if(id==='dashboard')return salesCols;
    if(id==='ads')return adCols;
    if(id==='traffic')return trafficCols;
    if(id==='inventory')return inventoryCols;
    if(all)return [...salesCols,...adCols];
    const tab=state[id].tab;
    return tab==='all'?[...salesCols,...adCols]:tab==='base'?salesCols:adCols;
  }
  function sorted(rows,key,desc){
    return [...rows].sort((a,b)=>{
      if(a.code==='未关联 SPU'||b.code==='未关联 SPU')return a.code===b.code?0:a.code==='未关联 SPU'?1:-1;
      const x=a[key],y=b[key];
      if(x==null)return y==null?a.code.localeCompare(b.code):1;
      if(y==null)return -1;
      return (desc?-1:1)*(typeof x==='string'?x.localeCompare(y,'zh-CN'):x-y)||a.code.localeCompare(b.code);
    });
  }
  function renderTable(id){
    const s=state[id],r=s.result, cols=colsFor(id);
    s.rows=sorted(r.rows,s.order,s.desc);
    const pages=Math.max(1,Math.ceil(s.rows.length/s.size));
    s.page=Math.min(pages-1,s.page);
    const offset=s.page*s.size;
    const head=[['code',id==='inventory'?'SKU / 商品':'SPU / 商品名称'],['brand','品牌'],['category','三级类目'],['owner','负责人'],...cols.map(k=>[k,metric[k][0]])];
    const th='<th scope="col">排名</th>'+head.map(([k,t])=>'<th scope="col"'+(s.order===k?' aria-sort="'+(s.desc?'descending':'ascending')+'"':'')+'><button class="sort-button" data-sort="'+id+'|'+k+'">'+t+(s.order===k?(s.desc?' ▾':' ▴'):'')+'</button></th>').join('');
    const tbody=s.rows.slice(offset,offset+s.size).map((row,i)=>{
      const name=text(row.name);
      const primary=id==='inventory'?name:'<button class="rank-link" data-detail="'+id+'|'+(offset+i)+'">'+name+'</button>';
      return '<tr><td>'+(row.code==='未关联 SPU'?'—':offset+i+1)+'</td><td class="name-cell" title="'+name+'">'+primary+'<small>'+text(row.code)+'</small></td>'+
        ['brand','category','owner'].map(k=>'<td>'+text(row[k])+'</td>').join('')+cols.map(k=>'<td>'+format(k,row[k])+'</td>').join('')+'</tr>';
    }).join('');
    const total=tbody?'<tr class="total-row"><td colspan="5">当前筛选合计</td>'+cols.map(k=>'<td>'+format(k,r.total[k])+'</td>').join('')+'</tr>':'';
    const tabs=id==='dashboard'?'<button data-jump="products">基础明细</button><button data-jump="ads">广告明细</button>':id==='products'?'<div class="tabs" aria-label="指标切换">'+[['all','全部指标'],['base','基础数据'],['ads','付费推广']].map(([k,t])=>'<button data-tab="'+id+'|'+k+'" aria-pressed="'+(s.tab===k)+'">'+t+'</button>').join('')+'</div>':'';
    const dropdown=id==='dashboard'?'<label>排名区间 <select data-rank-page="'+id+'" aria-label="SPU 排名区间">'+
      Array.from({length:pages},(_,p)=>'<option value="'+p+'" '+(p===s.page?'selected':'')+'>'+ (s.rows.length?(p*10+1)+'–'+Math.min(s.rows.length,p*10+10)+' 名':'暂无记录')+'</option>').join('')+'</select></label>':'';
    const sub=id==='inventory'?count(r.count)+' 个 SKU · 2026-12-16 库存概览':count(r.count)+' 个 SPU · '+count(r.skuCount)+' 个 SKU'+(r.unknown?' · '+count(r.unknown)+' 个 SKU 暂无 SPU 关联':'')+' · 点击商品下钻';
    const title=id==='ads'?'推广 SPU 排名':id==='inventory'?'库存 SKU 明细':'SPU 排名';
    get(id,'table').innerHTML='<section class="panel"><div class="panelhead"><div><h2>'+title+'</h2><div class="sub">'+sub+'</div></div><div class="right-controls">'+tabs+dropdown+'</div></div>'+
      '<div class="tablewrap" tabindex="0" aria-label="横向滚动查看全部指标"><table><thead><tr>'+th+'</tr></thead><tbody>'+total+
      (tbody||'<tr><td colspan="'+(5+cols.length)+'" class="empty">当前筛选没有记录</td></tr>')+'</tbody></table></div>'+
      '<footer class="band-footer"><span>'+(tbody?'显示 '+(offset+1)+'–'+Math.min(offset+s.size,s.rows.length)+' 条，共 '+count(s.rows.length)+' 条':'共 0 条')+'</span>'+
      '<div class="right-controls">'+button('上一页','data-pager="'+id+'|-1" '+(s.page===0?'disabled':''))+'<span>'+(s.page+1)+' / '+pages+'</span>'+
      button('下一页','data-pager="'+id+'|1" '+(s.page+1>=pages?'disabled':''))+'</div></footer></section>';
  }
  function breakdown(row,dim){
    const f=readFilters('dashboard'),end=Math.min(f.to,data.meta.ranges.finance[1]);
    const periods=BI.weeks(end,4).reverse(), start=BI.shift(end,-29);
    const mask=BI.basis(data,f),groups=new Map(),first=data.meta.ranges.finance[0];
    const fresh=name=>({name,qty:[0,0,0,0],gmv:[0,0,0,0],sum:0});
    const total=fresh('当前合计');
    for(const [day,records] of data.finance){
      if(day>end||day<Math.min(start,periods[3].from))continue;
      const j=periods.findIndex(w=>day>=w.from&&day<=w.to);
      for(let i=0;i<records.length;i+=3){
        const idx=records[i],p=data.products[idx];
        if(!mask[idx]||(p[1]||'未关联 SPU')!==row.code)continue;
        let name=data.variants[idx][dim];

        if(!groups.has(name))groups.set(name,fresh(name));
        for(const g of [groups.get(name),total]){
          if(j>=0){g.qty[j]+=records[i+1];g.gmv[j]+=records[i+2]}
          if(day>=start)g.sum+=records[i+2];
        }
      }
    }
    const list=[...groups.values()].sort((a,b)=>b.sum-a.sum);
    return {list,total,periods,start,end,first};
  }
  function variantPanel(btn,row,dim=0,change=false){
    const old=$('mix-row'),tr=btn.closest('tr');
    if(old&&!change){
      const prior=old.previousElementSibling,close=prior===tr;
      prior.querySelector('.rank-link').setAttribute('aria-expanded','false');
      old.remove();
      if(close){btn.focus({preventScroll:true});return}
    }
    btn.setAttribute('aria-expanded','true');
    const line=change?old:tr.parentElement.insertRow(tr.sectionRowIndex+1);
    line.id='mix-row';
    const {list,total,periods,start,end,first}=breakdown(row,dim);
    const names=['颜色/款式','尺寸'],key=names[dim];
    const short=d=>BI.dateISO(d).slice(5).replace('-','/');
    const dates=periods.map(w=>'<th title="'+range([w.from,w.to])+'">'+short(w.from)+'–'+short(w.to)+'</th>').join('');
    const color=i=>['#2866da','#00a394','#f19b36','#825acf','#dc5d83','#4097c4','#78a447','#b87750'][i]||'hsl('+Math.round(i*137.508%360)+' 57% 47%)';
    const swatch=i=>'<i style="background:'+color(i)+'"></i>';
    const cells=g=>['qty','gmv'].map(k=>g[k].map((v,i)=>'<td>'+format(k,periods[i].from<first?null:v)+'</td>').join('')).join('');
    const money=n=>format('gmv',n),pct=g=>total.sum>0?(100*g.sum/total.sum).toFixed(2)+'%':'—';
    const desc=g=>g.name+' · '+money(g.sum)+' · '+pct(g);
    const positive=list.reduce((a,g)=>a+Math.max(0,g.sum),0);
    let angle=0;
    const arcs=list.map((g,i)=>{
      if(g.sum<=0||total.sum<=0)return '';
      const arc=g.sum/positive*360,mid=(angle+arc/2)*Math.PI/180;
      const svg='<circle data-part="'+i+'" cx="100" cy="100" r="76" pathLength="360" transform="rotate('+(angle-90)+' 100 100)" stroke="'+color(i)+'" stroke-dasharray="'+arc+' 360" style="--dx:'+Math.sin(mid)*5+'px;--dy:'+(-Math.cos(mid)*5)+'px"/>';
      angle+=arc;return svg;
    }).join('');
    const legend=list.map((g,i)=>'<button type="button" data-part="'+i+'" title="'+text(desc(g))+'">'+swatch(i)+'<span>'+text(g.name)+'</span><span class="legend-money">'+money(g.sum)+'</span><b>'+pct(g)+'</b></button>').join('');
    const note=total.sum<=0?'净收入非正，暂无可比占比。':positive>total.sum+0.001?'环形图按正收入绘制，百分比按含负数的净收入计算。':'';
    line.innerHTML='<td colspan="'+tr.cells.length+'"><div class="mix-slide"><div><section class="mix">'+
      '<header><strong>'+text(row.name)+' · 近 4 个完整自然周</strong><div class="tabs">'+names.map((v,i)=>'<button data-dim="'+i+'" aria-pressed="'+(i===dim)+'">'+v+'</button>').join('')+'</div><button class="mix-close">收起 ⌃</button></header>'+
      '<div class="mix-grid"><div class="mix-scroll"><table><thead><tr><th rowspan="2">'+key+'</th><th colspan="4">销量（件）</th><th colspan="4">成交金额（元）</th></tr><tr>'+dates+dates+'</tr></thead><tbody>'+
      list.map((g,i)=>'<tr data-part="'+i+'"><td>'+swatch(i)+text(g.name)+'</td>'+cells(g)+'</tr>').join('')+
      '</tbody><tfoot><tr><td>合计</td>'+cells(total)+'</tr></tfoot></table></div>'+
      '<aside><strong>'+(start<first?'可用期间':'近 30 天')+'成交金额占比 · '+key+'</strong><small>'+range([Math.max(first,start),end])+'</small>'+
      '<div class="mix-chart" style="--ring-size:'+Math.min(188,Math.max(112,90+list.length*15))+'px"><div class="ring"><svg viewBox="0 0 200 200" focusable="false" aria-hidden="true"><circle cx="100" cy="100" r="76" stroke="#edf2fa"/>'+arcs+'</svg><div></div></div><div class="mix-legend"><div class="legend-head"><span>'+key+'</span><span>成交金额</span><span>占比</span></div><div class="mix-list">'+legend+'</div></div></div><div class="mix-tip" aria-live="polite"></div></aside></div>'+
      '<footer>按筛选结束日回溯，周一至周日。同一 SPU 同款仅在有多种明确颜色或形状时按对应属性拆分，深浅色分开，缺失项单列。仅细棉绒和丝圈区分 1.0 和 2.0。'+(periods[3].from<first?' 数据覆盖不足的周显示 —。':'')+note+'</footer></section></div></div></td>';
    const pane=line.querySelector('.mix'),ring=pane.querySelector('.ring div'),tip=pane.querySelector('.mix-tip');
    const highlight=i=>{
      const g=list[i];
      pane.querySelectorAll('[data-part]').forEach(el=>el.classList.toggle('lit',el.dataset.part===i));
      ring.innerHTML='<b>'+(g?pct(g):money(total.sum))+'</b><small>'+(g?'成交占比':'成交金额')+'</small>';
      tip.textContent=g?desc(g):list.length?'合计 '+money(total.sum)+' · '+list.length+' 项':'该时段暂无财务记录';
    };
    bindRing(pane,'part',highlight);
    pane.querySelectorAll('[data-dim]').forEach(el=>el.onclick=()=>variantPanel(btn,row,+el.dataset.dim,true));
    pane.querySelector('.mix-close').onclick=()=>variantPanel(btn,row);
    if(change)pane.querySelector('[aria-pressed=true]').focus({preventScroll:true});
    else{
      const wrap=tr.closest('.tablewrap');wrap.scrollLeft=0;
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)pane.parentElement.parentElement.animate([{gridTemplateRows:'0fr'},{gridTemplateRows:'1fr'}],{duration:280,easing:'ease-out'});
      tr.style.scrollMarginTop=(filterBottom+10)+'px';
      tr.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    }
  }
  function detail(id,row){
    drawer={id,row};const f=readFilters(id);const cols=colsFor(id,true);
    $('dialog-title').textContent=row.code+' · '+row.name;
    $('dialog-meta').textContent=[row.brand,row.category,row.owner,range([f.from,f.to]),count(row.items.length)+' 个 SKU'].join(' · ');
    $('dialog-body').innerHTML='<div class="tablewrap" tabindex="0"><table><thead><tr>'+['SKU','商品名称','品牌','三级类目','负责人',...cols.map(k=>metric[k][0])].map(t=>'<th scope="col">'+t+'</th>').join('')+
      '</tr></thead><tbody>'+row.items.map(x=>'<tr><td>'+text(x.sku)+'</td><td class="name-cell" title="'+text(x.name)+'">'+text(x.name)+'</td>'+
        ['brand','category','owner'].map(k=>'<td>'+text(x[k])+'</td>').join('')+cols.map(k=>'<td>'+format(k,x[k])+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
    $('dialog-footer').hidden=false;$('bi-dialog').showModal();
  }
  function rules(){
    drawer=null;
    $('dialog-title').textContent='指标口径';
    $('dialog-meta').textContent='成交口径与流量、客户、广告口径分别取自对应原表。';
    $('dialog-body').innerHTML='<ul class="rules"><li>成交金额取三店去退表「收入」，成交件数取「财务销量」。整个平台的排名、环比和导出使用统一口径。</li>'+
      '<li>访客、搜索点击及曝光、成交客户数取商智表。成交转化率为成交客户数除以商品访客数，客单价为财务收入除以成交客户数。</li>'+
      '<li>广告成交金额取推广报表总订单金额。广告转化率为总订单行除以广告点击数，广告 ROI 为广告成交额除以广告花费。</li>'+
      '<li>费比 = 广告花费 ÷ 三店去退财务收入。分营销场景时按该场景有投放记录的 SKU 汇总财务收入。收入缺失或不大于零，费比显示空值。</li>'+
      '<li>概览按所选完整自然月对比上月，其他区间对比紧邻的等长前期。前期覆盖不足或基数非正时显示 —。自然周为周一至周日。趋势以所选结束日期为锚点，向前取八个完整自然周。缺少相应来源数据时显示空值，上周为零或缺失时不计算环比。</li>'+
      '<li>通过新版主档确定唯一 SPU 负责人。同 SPU 下缺少负责人的 SKU 继承对应负责人。主档完全未分配的 SPU 显示未登记。</li>'+
      '<li>SKU 销量、成交占比以相同统计条件下该 SPU 的销售指标作分母，商品搜索条件仅筛选分子。</li></ul>';
    $('dialog-footer').hidden=true;$('bi-dialog').showModal();
  }
  function exportCsv(id,row){
    const s=state[id],f=readFilters(id),cols=colsFor(id,true);
    const rows=row?row.items:s.rows;
    if(!rows.length)return;
    const ad=id==='ads'?['营销场景']:[];
    const dates=[f.from?BI.dateISO(f.from):'',f.to?BI.dateISO(f.to):''];
    const quote=input=>{
      let v=String(input??'');
      if(typeof input==='string'&&/^\s*[=+@-]/.test(v))v="'"+v;
      return '"'+v.replaceAll('"','""')+'"';
    };
    const skuLevel=!!row||id==='inventory';
    const fields=['开始日期','结束日期',...ad,'SPU','SPU 名称',...(skuLevel?['SKU','SKU 名称']:[]),'品牌','三级类目','负责人',...cols.map(k=>metric[k][0])];
    const grid=[fields,...rows.map(x=>[...dates,...(ad.length?[f.scene||'全部场景']:[]),
      skuLevel?x.spu:x.code, row?row.name:id==='inventory'?data.spuNames?.[x.spu]||'':x.name,
      ...(skuLevel?[x.sku,x.name]:[]),x.brand,x.category,x.owner,
      ...cols.map(k=>x[k]==null?'':metric[k][1]==='rate'?(100*x[k]).toFixed(4)+'%':Number(x[k].toFixed(8)))])];
    const link=document.createElement('a');
    const url=URL.createObjectURL(new Blob(['\uFEFF'+grid.map(r=>r.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
    link.href=url;link.download=navNames[id]+(row?'_SKU':'')+'_'+(dates[1]||'库存')+'.csv';
    link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function dataPages(){
    const m=data.meta, s=m.stats;
    const info=[
      ['新版商品主档','master',count(s.master)+' 个 SKU · '+count(s.inherited)+' 个 SKU 继承负责人'],
      ['去退财务收入与销量','finance',count(s.finance)+' 条 · '+range(m.ranges.finance)],
      ['搜索与访客','sales',count(s.sales)+' 条 · '+range(m.ranges.sales)],
      ['广告归因','ads',count(s.ads)+' 条 · '+range(m.ranges.ads)],
      ['云仓 SKU 维度','warehouse',count(s.warehouse)+' 个 SKU'],
      ['库存概览','inventory',count(s.inventory)+' 个 SKU'],
      ['优先成本','shipment',count(m.cost['出货明细']||0)+' 个 SKU'],
      ['备选成本','cost',count(m.cost['商品成本']||0)+' 个 SKU']
    ];
    $('imports').innerHTML=layout('数据接入中心','本期经营数据来源')+
      panel('已接入文件','财务销量与收入用于成交口径，商智表提供搜索与流量指标。',
        '<div class="tablewrap"><table><thead><tr><th>用途</th><th>文件</th><th>覆盖</th></tr></thead><tbody>'+
        info.map(([label,k,n])=>'<tr><td>'+label+'</td><td>'+text(m.files[k])+'</td><td>'+n+'</td></tr>').join('')+
        (m.spuNames?'<tr><td>SPU 名称对照</td><td>'+text(m.spuNames.file)+'</td><td>已匹配 '+count(m.spuNames.matched)+' / '+count(m.spuNames.count)+' 个 SPU，未覆盖编码沿用原展示名称</td></tr>':'')+
        '</tbody></table></div>')+
      '<p class="table-help">财务记录缺少 SPU 关联 '+count(s.financeUnknown)+' 条，保留在未关联 SPU 分组。整份快照共 '+count(s.unownedSPU)+' 个 SPU 没有可继承的负责人。</p>'+
      (Object.keys(m.conflicts).length?panel('负责人待核对','同一 SPU 在新版主档中登记了多位负责人。对应业绩统一列入「负责人待核对」。',
        '<div class="tablewrap"><table><thead><tr><th>SPU 编码</th><th>主档登记人</th></tr></thead><tbody>'+
        Object.entries(m.conflicts).map(([spu,names])=>'<tr><td>'+text(spu)+'</td><td>'+text(names.join('、'))+'</td></tr>').join('')+'</tbody></table></div>'):'');
    $('profit').innerHTML=layout('利润分析中心','UPC 成本关联覆盖')+
      '<div class="notice">优先采用出货明细成本，其余采用商品成本表。平台扣点、联合营销费及其他费用暂未纳入利润计算。</div>'+
      '<div class="grid">'+['出货明细','商品成本','存在多价'].map(k=>gridCard(k,count(m.cost[k]||0),'SKU 数量')).join('')+'</div>';
  }
  const icons=[
    'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M8 5l9 5',
    'M3 9h5l12-5v16L8 15H3zM8 9v6M6 15l2 6h3l-2-6',
    'M3 3v17h18M6 15l5-6 4 3 6-8',
    'M6 4l6 7 6-7M5 11h14M5 15h14M12 11v10',
    'M2 21V8l10-6 10 6v13zM6 21V10h12v11M6 14h12M6 18h12',
    'M3 3h18v18H3zM3 18l6-7 5 5 3-4 4 5M16 7h.1',
    'M4 3h16v18H4zM8 16v-4M12 16V7M16 16v-6',
    'M3 15v6h18v-6M12 16V3M6 9l6-6 6 6',
    'M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z'
  ];
  document.querySelectorAll('.side .nav').forEach((b,i)=>{
    b.setAttribute('aria-label',b.lastElementChild.textContent);
    b.querySelector('.ico').insertAdjacentHTML('beforeend','<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[i]+'"/></svg>');
  });
  const anchors=['.titlebar','#dashboard-trends','#dashboard-owners','#dashboard-moves','#dashboard-shares','#dashboard-table'];
  const jumpbar=document.createElement('nav');
  jumpbar.className='jumpbar';jumpbar.setAttribute('aria-label','驾驶舱分区');
  document.querySelector('.top').prepend(jumpbar);
  const sections=['经营概览','周趋势','负责人','周涨跌','销售结构','SPU 排名'].map((name,i)=>{
    const b=document.createElement('button');b.textContent=name;jumpbar.append(b);
    b.onclick=()=>{
      const target=$('dashboard').querySelector(anchors[i]);
      if(!target)return;
      target.tabIndex=-1;target.focus({preventScroll:true});
      target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    };return b;
  });
  let filterBottom=50;
  function measureFilters(){
    if(!config[active])return;
    const top=document.querySelector('.top').offsetHeight;
    filterBottom=top+get(active,'filter').offsetHeight;
    $(active).style.setProperty('--top-height',top+'px');
    $(active).style.setProperty('--jump-offset',(filterBottom+16)+'px');
  }
  function syncNav(){
    if(active!=='dashboard'||!data)return;
    let n=0;
    anchors.forEach((sel,i)=>{if($('dashboard').querySelector(sel)?.getBoundingClientRect().top<=filterBottom+24)n=i});
    if(scrollY+innerHeight>=document.documentElement.scrollHeight-2)n=anchors.length-1;
    sections.forEach((b,i)=>{if(i===n)b.setAttribute('aria-current','location');else b.removeAttribute('aria-current')});
  }
  window.addEventListener('scroll',syncNav,{passive:true});
  function show(id){
    if(active!==id)window.scrollTo({top:0,behavior:'instant'});
    active=id;
    $('dashboard').classList.toggle('entering',id==='dashboard');
    clearTimeout(show.timer);
    show.timer=setTimeout(()=>$('dashboard').classList.remove('entering'),1100);
    document.querySelectorAll('.section').forEach(el=>el.classList.toggle('active',el.id===id));
    document.querySelectorAll('button.nav').forEach(el=>{
      const current=el.dataset.page===id;
      el.classList.toggle('active',current);
      if(current)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');
    });
    $('crumb').textContent=navNames[id];
    document.title=navNames[id]+'｜大江电商运营中心';
    if(data&&config[id]){update(id);measureFilters()}syncNav();
  }
  document.addEventListener('click',e=>{
    const btn=e.target.closest('button');
    if(!btn){
      e.target.closest('#dashboard-table tbody > tr:not(#mix-row)')?.querySelector('.rank-link')?.click();
      return;
    }
    const d=btn.dataset;
    if(d.page){show(d.page);return}
    if(!data)return;
    if(d.jump){
      const id=d.jump;
      state[id]=makeState(id);
      reset(id);
      for(const k of ['period','from','to','brand','category','owner','scope','q'])get(id,k).value=get('dashboard',k).value;
      get(id,'shelf').checked=get('dashboard','shelf').checked;
      if(id==='products')state[id].tab='base';
      show(id);$(id).scrollIntoView({block:'start'});window.scrollTo(0,0);return;
    }
    if(d.rules!==undefined)rules();
    if(d.close!==undefined)$('bi-dialog').close();
    if(d.reset){if(d.reset==="dashboard"){shareCategoryBrand=shareMaterialBrand=shareCategory="";sharePeriod='follow';shareFrom=shareTo=null}reset(d.reset);update(d.reset)}
    if(d.tab){const [id,k]=d.tab.split('|');state[id].tab=k;renderTable(id);document.querySelector('[data-tab="'+d.tab+'"]')?.focus()}
    if(d.sort){
      const [id,k]=d.sort.split('|'),s=state[id];
      s.desc=s.order===k?!s.desc:!!metric[k];s.order=k;s.page=0;renderTable(id);
      document.querySelector('[data-sort="'+d.sort+'"]')?.focus();
    }
    if(d.pager){const [id,p]=d.pager.split('|');state[id].page+=Number(p);renderTable(id)}
    if(d.detail){const [id,i]=d.detail.split('|');id==='dashboard'?variantPanel(btn,state[id].rows[Number(i)]):detail(id,state[id].rows[Number(i)])}
    if(d.scene!==undefined){
      const select=$('ads-scene'), name=state.ads.result.scenes[Number(d.scene)].name;
      select.value=select.value===name?'':name;state.ads.page=0;update('ads');select.focus();
    }
    if(d.ownerSeries!==undefined){
      const name=weekly.owners[Number(d.ownerSeries)].name;
      if(ownerHidden.has(name))ownerHidden.delete(name);else ownerHidden.add(name);
      drawOwners();document.querySelector('[data-owner-series="'+d.ownerSeries+'"]')?.focus();
    }
    if(d.export)exportCsv(d.export);
    if(d.exportSku!==undefined&&drawer)exportCsv(drawer.id,drawer.row);
  });
  document.addEventListener('change',e=>{
    const id=e.target.dataset.rankPage;
    if(id){state[id].page=Number(e.target.value);renderTable(id);document.querySelector('[data-rank-page="'+id+'"]')?.focus()}
  });
  let resizeTimer;
  window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(drawCharts,90)});
  async function boot(){
    const embedded=$('data-snapshot');
    if(embedded){
      const binary=Uint8Array.from(atob(embedded.textContent.trim()),char=>char.charCodeAt(0));
      data=await new Response(new Blob([binary]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
    }else{
      const reply=await fetch('./facts.bin');
      if(!reply.ok)throw Error('Data fetch failed');
      data=await new Response(reply.body.pipeThrough(new DecompressionStream('gzip'))).json();
    }
    BI.prepare(data);
    $('coverage').textContent='财务覆盖至 '+BI.dateISO(data.meta.ranges.finance[1]);
    Object.keys(config).forEach(setup);
    const observer=new ResizeObserver(()=>{measureFilters();syncNav()});
    Object.keys(config).forEach(id=>observer.observe(get(id,'filter')));
    observer.observe(document.querySelector('.top'));
    dataPages();show(active);
  }
  boot().catch(error=>{
    console.error(error);
    $('dashboard').innerHTML='<p class="notice">经营数据未能加载，请刷新页面后重试。</p>';
  });
})();
