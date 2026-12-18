(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const form=$('login-form'), screen=$('login-screen'), app=$('operator-app');
  const account=$('login-id'), password=$('login-password'), submit=$('login-submit');
  const status=$('login-status'), reveal=$('login-reveal');
  const utf8=new TextEncoder(), MAGIC='ECOBI001', ITERATIONS=600000;
  let encrypted=null, busy=false, unlocked=false;
  const msg=(value,error=false)=>{status.textContent=value;status.classList.toggle('error',error);};
  reveal.addEventListener('click',()=>{
    const show=password.type==='password';
    password.type=show?'text':'password';reveal.textContent=show?'隐藏':'显示';
    reveal.setAttribute('aria-label',show?'隐藏密码':'显示密码');
    reveal.setAttribute('aria-pressed',String(show));
  });
  function drawWaves(){
    if(screen.hidden)return;
    const canvas=$('login-waves'),ctx=canvas.getContext('2d');
    if(!ctx)return;
    const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(window.devicePixelRatio||1,2);
    canvas.width=Math.max(1,w*dpr);canvas.height=Math.max(1,h*dpr);ctx.scale(dpr,dpr);
    const band=Math.min(140,h*.18), base=h*.73, amp=Math.min(h*.14,w*.10);
    for(let j=0;j<24;j++){
      const t=j/23, offset=(t-.5)*band;
      ctx.beginPath();
      ctx.strokeStyle='rgba(43,112,209,'+(0.10+0.19*Math.sin(Math.PI*t))+')';
      ctx.lineWidth=.85;
      for(let x=0;x<=w+4;x+=4){
        const f=x/Math.max(1,w);
        const y=base + amp*Math.sin(f*Math.PI*2-.85)+amp*.25*Math.sin(f*Math.PI*4+.9)+offset*(.62+.38*Math.cos(f*Math.PI*2));
        if(x===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
      }
      ctx.stroke();
    }
  }
  drawWaves();window.addEventListener('resize',drawWaves,{passive:true});
  async function getCipher(){
    if(encrypted)return encrypted;
    msg('正在加载加密数据…');
    const controller=new AbortController(), timeout=setTimeout(()=>controller.abort(),45000);
    try{
      const res=await fetch('./facts.enc',{cache:'no-store',signal:controller.signal});
      if(!res.ok)throw Error('HTTP '+res.status);
      const bytes=new Uint8Array(await res.arrayBuffer());
      if(bytes.length<64||new TextDecoder().decode(bytes.slice(0,8))!==MAGIC)throw Error('Invalid data');
      encrypted=bytes;
      return bytes;
    } catch(error){throw new Error('无法加载经营数据，请检查网络后重新登录。',{cause:error});}
    finally{clearTimeout(timeout)}
  }
  async function unlock(id,secret){
    if(!window.isSecureContext||!crypto.subtle)throw Error('当前浏览器不支持安全解密，请使用最新版 Chrome 或 Edge，并通过 HTTPS 访问。');
    if(typeof DecompressionStream!=='function')throw Error('当前浏览器不支持数据解压，请升级至最新版 Chrome 或 Edge。');
    if(id!=='LXF')throw Error('账号或密码不正确，请重新输入。');
    const bytes=await getCipher();
    msg('正在验证账号并解密数据…');
    const keyMaterial=await crypto.subtle.importKey('raw',utf8.encode(id+'\0'+secret),'PBKDF2',false,['deriveKey']);
    const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt:bytes.slice(8,24),iterations:ITERATIONS,hash:'SHA-256'},keyMaterial,{name:'AES-GCM',length:256},false,['decrypt']);
    let plain;
    try{
      plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(24,36),additionalData:bytes.slice(0,36),tagLength:128},key,bytes.slice(36));
    } catch {throw Error('账号或密码不正确，请重新输入。');}
    msg('正在整理经营数据…');
    try{
      return await new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
    }catch{throw Error('经营数据解压失败，请刷新页面后重试。');}
    finally{new Uint8Array(plain).fill(0)}
  }
  form.addEventListener('submit',async e=>{
    e.preventDefault();if(busy||unlocked)return;busy=true;
    const id=account.value.trim(), secret=password.value;
    password.value='';password.type='password';reveal.textContent='显示';reveal.setAttribute('aria-label','显示密码');reveal.setAttribute('aria-pressed','false');
    submit.disabled=account.disabled=password.disabled=reveal.disabled=true;
    submit.textContent='正在登录…';msg('正在验证…');
    try{
      const snapshot=await unlock(id,secret);
      if(typeof window.EcomUnlock!=='function')throw Error('运营中心组件加载失败，请刷新页面后重试。');
      // Display behind the login screen so dashboards can calculate their real widths.
      app.hidden=false;app.inert=false;
      try{await window.EcomUnlock(snapshot);}
      catch(error){console.error(error);app.hidden=true;app.inert=true;throw Error('经营中心初始化失败，请刷新页面后重试。');}
      unlocked=true;encrypted=null;screen.hidden=true;msg('');
      window.scrollTo(0,0);requestAnimationFrame(()=>document.querySelector('.nav.active')?.focus({preventScroll:true}));
    }catch(error){msg(error.message||'登录失败，请重试。',true);}
    finally{
      busy=false;submit.disabled=account.disabled=password.disabled=reveal.disabled=false;submit.textContent='登录';
      if(!unlocked)password.focus();
    }
  });
  $('login-signout').addEventListener('click',()=>location.reload());
  window.addEventListener('pageshow',e=>{if(e.persisted&&unlocked)location.reload()});
})();
