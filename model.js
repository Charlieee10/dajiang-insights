(() => {
  const keys = {
    sales: ['visits','searchImp','searchClicks','buyers','orders'],
    finance: ['qty','gmv'],
    ads: ['impressions','clicks','spend','direct','adOrders','adSales']
  };
  const absent = '未登记';
  const ratio = (n,d) => n!=null && d>0 ? n/d : null;
  const math = m => ({
    ...m, searchCtr:ratio(m.searchClicks,m.searchImp), cvr:ratio(m.buyers,m.visits),
    aov:ratio(m.gmv,m.buyers), ctr:ratio(m.clicks,m.impressions), adCvr:ratio(m.adOrders,m.clicks),
    fee:ratio(m.spend,m.gmv), roi:ratio(m.adSales,m.spend)
  });
  const dateISO = id => String(id).replace(/^(\d{4})(\d{2})(\d{2})$/,'$1-$2-$3');
  const dateId = text => Number(text.replaceAll('-',''));
  const toDate = id => new Date(dateISO(id)+'T00:00:00Z');
  const shift = (id,n) => {
    const d=toDate(id);d.setUTCDate(d.getUTCDate()+n);
    return dateId(d.toISOString().slice(0,10));
  };
  function weeks(end,n=8){
    const dow=toDate(end).getUTCDay();
    const lastSunday=shift(end,-dow);
    return Array.from({length:n},(_,i)=>{
      const to=shift(lastSunday,-7*(n-i-1));
      return {from:shift(to,-6),to};
    });
  }
  function wow(now,prev){return now!=null && prev>0 ? (now-prev)/prev : null}
  function merge(target,source){
    for(const k of Object.keys(source))target[k]=(target[k]??0)+source[k];
    return target;
  }
  const dimensions = {brand:3,category:4,owner:5};
  const unassignedOwner='无';
  const canonicalName=(data,spu,fallback)=>Object.hasOwn(data.spuNames||{},spu)?data.spuNames[spu]:fallback;
  const chartOwner=owner=>!owner||[absent,'负责人待核对','待核对'].includes(owner)?unassignedOwner:owner;
  const missing=v=>/^(?:#?N\/?A!?|#REF!|#VALUE!|NULL|未匹配|未登记|无|[-—]*)$/i.test(String(v??'').trim());
  const excluded=new Set(['100093791784','100335393086']);
  function visible(p){
    return !(excluded.has(p[1])&&missing(p[3])&&missing(p[4]));
  }
  function styleName(raw,material,parts=false){
    let s=String(raw||'').normalize('NFKC').replace(/\s+/g,'').replace(/[—_－]/g,'-')
      .replace(/^大江(?=.{2,}-)/,'').replace(/^\(XN\)/i,'')
      .replace(/^(?:KJZR|KJR|ZR|KJ|GZN|XDJ|YD|YSD|TLS|DLXNE|KCX|XN)(?:[12]\.0)?(?![A-Z\d])-?/i,'')
      .replace(/\(简约(?:款)?\)/g,'').replace(/^欧普圆点/,'欧普');
    const family=/^(细棉绒|丝圈)([12]\.0)?/.exec(s)||/^(细棉绒|丝圈)([12]\.0)?/.exec(material);
    const version=family?family[1]+(family[2]||(/2\.0/.test(material)?'2.0':'1.0')):'';
    s=s.replace(/^(?:细棉绒|丝圈|科技绒|植绒|凯尼绒|法棉绒|短毛羊羔绒|无毛雪尼尔|华纳绒|克莱绒|平绒)(?:[12]\.0)?-?(?=[^-])/,'');
    s=s.replace(/升级版|新版|旧版|经典版|(?<![\d.])(?:[1-9]\d*\.0(?:版)?|[1-9]\d*版)(?![\d.米]|mm|cm|m²)/gi,'').replace(/\(\)/g,'');
    let shape='';
    s=s.replace(/\((椭圆形?|矩形|长方形|圆形?|正方形|异形|异型|半圆形?|方)\)/g,(_,x)=>{
      shape=({椭圆形:'椭圆',长方形:'矩形',圆:'圆形',异型:'异形',半圆形:'半圆'})[x]||x;return '';
    }).replace(/-+/g,'-').replace(/^-|-$/g,'');
    const color=/(?:-|\()((?:浅|深|暗|亮|淡|墨|藏|天|宝|湖|雾霾|奶油|米|酒|橘|灰|暖|冷)?(?:奶茶棕|黑灰|香草白|黑红|浅栗咖|素色米驼|经典卡其|珍珠灰|中灰|草绿|灰银|蓝|红|灰|白|紫|绿|粉|黄|橙|黑|棕|咖|米|青|卡其|黄绿|奶茶|咖啡|象牙白|驼|藕粉))色?\)?$/;
    const match=s.match(color);
    if(match)s=s.slice(0,match.index);
    else s=s.replace(/([蓝红灰白紫绿粉黄橙黑棕咖米青]|卡其)色$/,'$1');
    s=s.replace(/,/g,'，');
    if(!s||s.length>24)s='未识别';
    if(parts)return {style:s,shape,color:match?'-'+match[1]:'',version:version?' · '+version:''};
    return s+(shape?'（'+shape+'）':'')+(match?'-'+match[1]:'')+(version?' · '+version:'');
  }
  function prepare(data){
    for(const p of data.products){
      for(const i of Object.values(dimensions))p[i]=missing(p[i])?absent:String(p[i]).trim();
    }
    // Determine shape and color ambiguity from the entire SPU before applying time or SKU filters.
    const shapes=new Map(),colors=new Map();
    const parts=data.variants.map((v,i)=>{
      if(missing(v[2]))v[2]=absent;
      const item=styleName(v[0],v[2],true);
      const p=data.products[i],key=JSON.stringify([p[1]||p[0],item.style]);
      if(!shapes.has(key))shapes.set(key,new Set());
      if(!colors.has(key))colors.set(key,new Set());
      if(visible(p)){
        if(item.shape)shapes.get(key).add(item.shape);
        if(item.color)colors.get(key).add(item.color);
      }
      return {...item,key};
    });
    parts.forEach(({style,shape,color,version,key},i)=>{
      const label=shapes.get(key).size>1?'（'+(shape||'形状未标注')+'）':'';
      const shade=colors.get(key).size>1?(color||'-颜色未标注'):'';
      data.variants[i][0]=style+label+shade+version;
    });
  }
  function basis(data,f,search=true){
    const q=(f.q||'').trim().toLowerCase();
    return data.products.map(p=>{
      if(!visible(p))return false;
      if(f.shelf&&p[6]==='下柜')return false;
      for(const [k,i] of Object.entries(dimensions))if(f[k]&&f[k] !== (p[i]||absent))return false;
      if(!search||!q)return true;
      const official=canonicalName(data,p[1],'');
      const sources=f.scope==='spu'?[p[1]]:f.scope==='sku'?[p[0]]:[...p.slice(0,3),official];
      return sources.some(v=>v.toLowerCase().includes(q));
    });
  }
  function collect(data,f,allowed,sceneMask){
    const skus=[];
    const scenes=new Map();
    for(const [type,columns] of Object.entries(keys)){
      const head=type==='ads'?2:1;
      const stride=head+columns.length;
      for(const [day,rows] of data[type]){
        if(day<f.from||day>f.to)continue;
        for(let i=0;i<rows.length;i+=stride){
          const sku=rows[i];
          if(!allowed[sku])continue;
          if(type==='ads'){
            const scene=data.scenes[rows[i+1]];
            if(sceneMask?.[sku]){
              const entry=scenes.get(scene)||{metrics:{},members:new Set()};
              for(let j=0;j<columns.length;j++)entry.metrics[columns[j]]=(entry.metrics[columns[j]]??0)+rows[i+head+j];
              entry.members.add(sku);
              scenes.set(scene,entry);
            }
            if(f.scene&&scene!==f.scene)continue;
          }
          const current=skus[sku]||(skus[sku]={});
          for(let j=0;j<columns.length;j++)current[columns[j]]=(current[columns[j]]??0)+rows[i+head+j];
        }
      }
    }
    return {skus,scenes};
  }
  function identity(p){
    return {sku:p[0],spu:p[1]||'未关联 SPU',name:p[2]||p[0],brand:p[3]||absent,category:p[4]||absent,owner:p[5]||absent};
  }
  function summarize(data,f,mode){
    const all=basis(data,f,false), match=basis(data,f);
    const {skus,scenes}=collect(data,f,all,mode==='ads'?match:null);
    const parents=new Map(), groups=new Map(), total={}, financeBySpu=new Map();
    let allMatchedRevenue;
    let skuCount=0, unknown=0;
    skus.forEach((raw,index)=>{
      const id=identity(data.products[index]);
      if(raw.gmv!=null){
        const base=parents.get(id.spu)||{gmv:0,qty:0};
        base.gmv+=raw.gmv;base.qty+=raw.qty;
        parents.set(id.spu,base);
        if(mode==='ads'&&!f.scene&&match[index]){
          financeBySpu.set(id.spu,(financeBySpu.get(id.spu)??0)+raw.gmv);
          allMatchedRevenue=(allMatchedRevenue??0)+raw.gmv;
        }
      }
      if(!match[index] || (mode==='ads'&&raw.spend==null) || (mode==='traffic'&&raw.visits==null))return;
      const group=groups.get(id.spu)||{code:id.spu,items:[],sum:{}};
      group.items.push({...id,...math(raw)});
      merge(group.sum,raw);merge(total,raw);
      groups.set(id.spu,group);
      skuCount++; if(!data.products[index][1])unknown++;
    });
    const rows=[...groups.values()].map(group=>{
      const base=group.code==='未关联 SPU'?null:parents.get(group.code);
      const sortKey=mode==='ads'?'spend':'gmv';
      group.items.sort((a,b)=>(b[sortKey]??-Infinity)-(a[sortKey]??-Infinity)||a.sku.localeCompare(b.sku));
      const sum=math(group.sum);
      if(mode==='ads'&&!f.scene)sum.fee=ratio(sum.spend,financeBySpu.get(group.code));
      for(const item of group.items){
        item.qtyShare=ratio(item.qty,base?.qty);item.gmvShare=ratio(item.gmv,base?.gmv);
      }
      const facets=Object.fromEntries(Object.keys(dimensions).map(key=>[key,[...new Set(group.items.map(r=>r[key]))].join(' / ')]));
      return {...group,...sum,...facets,qtyShare:ratio(sum.qty,base?.qty),gmvShare:ratio(sum.gmv,base?.gmv),
        name:group.code==='未关联 SPU'?'待补商品档案':canonicalName(data,group.code,group.items[0].name)};
    });
    const values=math(total);
    if(mode==='ads'&&!f.scene)values.fee=ratio(values.spend,allMatchedRevenue);
    const sceneRows=[...scenes].map(([name,{metrics,members}])=>{
      let revenue;
      for(const sku of members){
        if(skus[sku]?.gmv!=null)revenue=(revenue??0)+skus[sku].gmv;
      }
      return {name,...math({...metrics,gmv:revenue})};
    }).sort((a,b)=>b.spend-a.spend);
    return {rows,total:values,skuCount,unknown,count:rows.length-(unknown>0?1:0),scenes:sceneRows};
  }
  function trend(data,f,end,minSales){
    // Load one extra full week to calculate the first displayed point’s comparison.
    const periods=weeks(end,9);
    const mask=basis(data,f);
    const weekByDay=new Map();
    const totals=periods.map(()=>({}));
    const ownerSeries=new Map(), spuComparison=new Map();
    periods.forEach((w,i)=>{for(let d=0;d<7;d++)weekByDay.set(shift(w.from,d),i)});
    for(const [type,columns] of Object.entries(keys)){
      const head=type==='ads'?2:1;
      const stride=head+columns.length;
      for(const [d,rows] of data[type]){
        const w=weekByDay.get(d);
        if(w==null)continue;
        for(let i=0;i<rows.length;i+=stride){
          const index=rows[i];
          if(!mask[index])continue;
          const total=totals[w];
          for(let j=0;j<columns.length;j++)total[columns[j]]=(total[columns[j]]??0)+rows[i+head+j];
          if(type!=='finance')continue;
          const sku=data.products[index],owner=chartOwner(sku[5]);
          const entry=ownerSeries.get(owner)||Array(periods.length).fill(null);
          entry[w]=(entry[w]??0)+rows[i+2]; ownerSeries.set(owner,entry);
          if(w<7||!sku[1])continue;
          const g=spuComparison.get(sku[1])||{code:sku[1],name:canonicalName(data,sku[1],sku[2]||sku[1]),
            owner:sku[5]||absent,categories:new Set(),qty:[0,0],gmv:[0,0],seen:[false,false]};
          if(sku[4])g.categories.add(sku[4]);
          const slot=w-7;
          g.qty[slot]+=rows[i+1];g.gmv[slot]+=rows[i+2];g.seen[slot]=true;
          spuComparison.set(sku[1],g);
        }
      }
    }
    const movements=[...spuComparison.values()].flatMap(g=>{
      const [prior,now]=g.gmv,delta=now-prior;
      if(!g.seen.every(Boolean)||prior<=0||delta===0)return [];
      return [{...g,category:[...g.categories].sort((a,b)=>a.localeCompare(b,'zh-CN')).join(' / ')||absent,delta,change:delta/prior}];
    });
    return {periods,totals:totals.map(math),
      owners:[...ownerSeries].map(([name,values])=>({name,values})).sort((a,b)=>(b.values[8]??0)-(a.values[8]??0)),
      rising:movements.filter(m=>m.delta>0&&m.gmv[1]>minSales).sort((a,b)=>b.change-a.change||b.delta-a.delta),
      falling:movements.filter(m=>m.delta<0&&m.gmv[0]>minSales).sort((a,b)=>a.change-b.change||a.delta-b.delta)};
  }
  globalThis.BI={prepare,visible,styleName,dateISO,dateId,shift,weeks,wow,math,basis,summarize,trend,identity,dimensions,absent,unassignedOwner};
})();
