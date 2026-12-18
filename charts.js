(() => {
  const palette=['#147f94','#285fc3','#a94b7f','#1b8463','#a76116','#7758b7','#c85148','#3d7782','#5364a6','#897016','#238560','#9e4070'];
  const clip=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
  const shortDate=d=>BI.dateISO(d).slice(5).replace('-','/');
  const weekLabel=w=>shortDate(w.from)+'–'+shortDate(w.to);
  const h=(v)=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const tick=(v,type)=>{
    if(type==='rate')return (100*v).toLocaleString('zh-CN',{maximumFractionDigits:1})+'%';
    if(Math.abs(v)>=10000)return (v/10000).toLocaleString('zh-CN',{maximumFractionDigits:1})+'万';
    return v.toLocaleString('zh-CN',{maximumFractionDigits:0});
  };
  function line(points){
    let d='',last=null;
    for(const point of points){
      if(!point){last=null;continue}
      const [x,y]=point;
      if(!last)d+='M'+x+','+y;
      else{
        const middle=(last[0]+x)/2;
        d+='C'+middle+','+last[1]+' '+middle+','+y+' '+x+','+y;
      }
      last=point;
    }
    return d;
  }
  const changeText=(now,prev)=>{
    const change=BI.wow(now,prev);
    return change==null?'环比 —':change===0?'环比持平':'环比'+(change>0?'上涨 ':'下跌 ')+(Math.abs(change)*100).toFixed(2)+'%';
  };
  function draw(el,periods,input,{large=false,type='',format,showArea=true,pointLabels=false}){
    const width=Math.max(270, Math.round(el.clientWidth || (large?1000:390)));
    const height=large?270:198, left=pointLabels?55:45,right=width-(pointLabels?29:15),top=pointLabels?29:14,bottom=height-28;
    const series=input.filter(s=>!s.hidden).map((s,i)=>({...s,color:s.color||palette[i%palette.length]}));
    const vals=series.flatMap(s=>s.values.slice(1)).filter(v=>v!=null);
    let lo=Math.min(0,...vals), hi=Math.max(0,...vals);
    if(hi===lo)hi=type==='rate'?.01:1;
    const raw=(hi-lo)/4, power=10**Math.floor(Math.log10(raw));
    const step=[1,2,2.5,5,10].find(x=>x*power>=raw)*power;
    lo=Math.floor(lo/step)*step;
    hi=Math.ceil(hi/step)*step;
    const x=i=>left+(right-left)*i/7;
    const y=v=>bottom-(v-lo)/(hi-lo)*(bottom-top);
    const points=series.map(s=>s.values.slice(1).map((v,i)=>v==null?null:[x(i),y(v)]));
    let grid='';
    for(let t=lo;t<=hi+step/100;t+=step){
      const ty=y(t);
      grid+='<line class="guide" x1="'+left+'" x2="'+right+'" y1="'+ty+'" y2="'+ty+'"/><text x="'+(left-6)+'" y="'+(ty+4)+'" text-anchor="end">'+tick(t,type)+'</text>';
    }
    const labels=periods.slice(1).map((w,i)=>{
      if(pointLabels&&width<330&&i%2===0)return '';
      const label=large&&width>710?weekLabel(w):shortDate(w.from);
      return '<text x="'+x(i)+'" y="'+(height-8)+'" text-anchor="'+(pointLabels?'middle':i===0?'start':i===7?'end':'middle')+'">'+label+'</text>';
    }).join('');
    const area=points[0]&&points[0].every(Boolean)&&showArea?'<path fill="'+series[0].color+'" fill-opacity=".09" d="'+line(points[0])+' L'+x(7)+','+y(0)+' L'+x(0)+','+y(0)+'Z"/>':'';
    const paths=series.map((s,index)=>{
      const curve='<path fill="none" vector-effect="non-scaling-stroke" stroke-width="2" stroke="'+s.color+'" d="'+line(points[index])+'"/>';
      return curve+points[index].filter(Boolean).map(([px,py])=>'<circle cx="'+px+'" cy="'+py+'" r="3" fill="white" stroke="'+s.color+'" stroke-width="1.5"/>').join('');
    }).join('');
    const spacing=(right-left)/7;
    const valueLabels=pointLabels&&points.length===1?points[0].map((point,i)=>{
      if(!point)return '';
      const [px,py]=point,v=series[0].values[i+1];
      let label=format(v);
      if(type==='money'&&spacing<112)label=Math.abs(v)>=10000?(v/10000).toFixed(spacing<52?1:2)+'万':tick(v,'money');
      if(type==='count'&&spacing<47)label=tick(v,'count');
      const shift=spacing<47&&i%2===0?19:10;
      const anchor='middle';
      return '<text class="point-value" aria-hidden="true" text-anchor="'+anchor+'" x="'+px+'" y="'+(py-shift)+'">'+h(label)+'</text>';
    }).join(''):'';
    const targets=periods.slice(1).map((w,i)=>{
      const slot=(right-left)/7,start=i===0?0:x(i)-slot/2,end=i===7?width:x(i)+slot/2;
      const summary=series.map(s=>s.name+' '+format(s.values[i+1])+'，'+changeText(s.values[i+1],s.values[i])).join('。');
      return '<rect data-week="'+i+'" tabindex="0" role="img" aria-label="'+h(weekLabel(w)+'。'+summary)+'" x="'+start+'" y="0" width="'+(end-start)+'" height="'+bottom+'"/>';
    }).join('');
    el.innerHTML='<svg style="height:'+height+'px" viewBox="0 0 '+width+' '+height+'" role="group" aria-label="最近八个完整自然周趋势">'+grid+labels+'<g class="traces">'+area+paths+valueLabels+'</g><line class="hoverline" y1="'+top+'" y2="'+bottom+'" hidden/>'+targets+'</svg><div class="tooltip" hidden></div>';
    el.querySelectorAll('.point-value').forEach(node=>{
      const limit=Math.min(spacing-5,2*(width-Number(node.getAttribute('x'))-2));
      if(node.getComputedTextLength()>limit){
        node.setAttribute('textLength',limit);
        node.setAttribute('lengthAdjust','spacingAndGlyphs');
      }
    });
    const tip=el.querySelector('.tooltip'),marker=el.querySelector('.hoverline');
    function reveal(i){
      const w=periods[i+1], caption=BI.dateISO(w.from)+' 至 '+BI.dateISO(w.to);
      tip.innerHTML='<b>'+caption+'</b>'+series.map(s=>'<div class="tip-row"><span><i class="dot" style="background:'+s.color+'"></i>'+h(s.name)+'</span><strong>'+h(format(s.values[i+1]))+'</strong><small>'+h(changeText(s.values[i+1],s.values[i]))+'</small></div>').join('')+(series.length?'':'<small>请选择负责人</small>');
      tip.hidden=false;
      tip.style.left=clip(x(i)+7,0,Math.max(0,width-tip.offsetWidth))+'px';
      marker.setAttribute('x1',x(i));marker.setAttribute('x2',x(i));marker.removeAttribute('hidden');
    }
    function hide(){tip.hidden=true;marker.setAttribute('hidden','')}
    el.onpointermove=event=>{
      const i=event.target.dataset.week;
      if(i!==undefined)reveal(Number(i));else hide();
    };
    el.onpointerleave=hide;
    el.onfocusin=event=>{if(event.target.dataset.week!==undefined)reveal(Number(event.target.dataset.week))};
    el.onfocusout=hide;
  }
  globalThis.BIChart={draw,palette,weekLabel};
})();
