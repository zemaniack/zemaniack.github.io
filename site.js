(() => {
  const $=selector=>document.querySelector(selector);
  const root=document.documentElement;
  const theme=$('#theme');
  function applyTheme(value){
    const dark=value==='dark';
    root.dataset.theme=value;
    theme.setAttribute('aria-label',dark?'Switch to light theme':'Switch to dark theme');
    theme.querySelector('use').setAttribute('href',dark?'#sun':'#moon');
    $('meta[name=theme-color]').content=dark?'#101012':'#f9f8f6';
    document.dispatchEvent(new Event('palette'));
  }
  try{applyTheme(localStorage.getItem('ez-theme')==='light'?'light':'dark')}catch{applyTheme('dark')}
  theme.onclick=()=>{
    applyTheme(root.dataset.theme==='dark'?'light':'dark');
    try{localStorage.setItem('ez-theme',root.dataset.theme)}catch{}
  };

  // The thumbnails are diagrams constructed from repeated vector paths.
  const plates=Array.from({length:7},(_,i)=>{
    const y=38+10*(6-i);
    return '<g transform="translate(110 '+y+')"><path d="M-71 0 0-29 71 0 0 29Z" stroke="#cfbcff" stroke-width=".85" fill="url(#fade)" />'+
      '<path d="M-71 0 0 29 71 0" fill="none" stroke="#dacaff" stroke-width=".85" opacity=".9"/></g>';
  });
  if ($('#layers')) $('#layers').innerHTML='<defs><linearGradient id="fade" x1="0" y1="0" x2="1" y2=".7"><stop stop-color="#8f70ec" stop-opacity=".65"/><stop offset=".52" stop-color="#433865" stop-opacity=".76"/><stop offset="1" stop-color="#c5acff" stop-opacity=".38"/></linearGradient></defs><rect width="220" height="136" fill="#28213e"/>'+plates.join('');
  const curves=Array.from({length:35},(_,i)=>{
    const start=28+i*2.62;
    return '<path d="M-5 '+start+'C65 '+(start+36)+' 69 '+(i*4-7)+' 112 '+(29+i*1.15)+' S180 '+(i*3.6+121)+' 230 '+(i*3-5)+'" fill="none" stroke="#bceeee" stroke-width=".8" opacity="'+(.5+.45*Math.sin(i*.09))+'"/>';
  });
  if ($('#waves')) $('#waves').innerHTML='<rect width="220" height="136" fill="#153239"/>'+curves.join('');

  // Embedded values keep the graphs readable when opened offline from a file.
  const handles=[
    [13.99,28904,29184],[11.99,29234,29450],[9.99,29482,29662],[7.99,29696,29840],
    [5.99,29860,29968],[4,29986,30058],[1.89,30068,30102],[0,30104,30104]
  ];
  function handlePlot(){
    const container=$('.bars');
    function select(index){
      const [rate,before,after]=handles[index];
      for(const [i,bar] of Array.from(container.children).entries())bar.setAttribute('aria-pressed',i===index);
      $('#reading').textContent=before.toLocaleString('en-US')+' → '+after.toLocaleString('en-US')+' handles in '+(index===0?20:18)+' s · '+rate.toFixed(2)+'/s';
    }
    handles.forEach(([rate],i)=>{
      const bar=document.createElement('button');
      bar.setAttribute('aria-label',(7-i)+' older packages remaining, '+rate.toFixed(2)+' handles per second');
      bar.innerHTML=rate.toFixed(1)+'<i style="height:'+(rate*5.25)+'%"></i><span>'+(7-i)+'</span>';
      bar.onclick=()=>select(i);
      bar.onfocus=()=>select(i);
      bar.onpointerenter=e=>{if(e.pointerType==='mouse')select(i)};
      container.append(bar);
    });
    select(0);
  }
  function timingPlot(){
    const tests=[
      [[4.391,4.703,3.984],'3,802–3,803 input tokens · 128 output tokens · Median of three runs'],
      [[19.813,19.157,17.766],'18,968 input tokens · 256 output tokens · One run per setting'],
      [[166.578,null,149.765],'115,108 input tokens · 256 output tokens · One run per Vulkan setting']
    ];
    const labels=['Vulkan · 128','ROCm · 128','Vulkan · 192'];
    const buttons=Array.from(document.querySelectorAll('.segments button'));
    const rows=labels.map(label=>{
      const row=document.createElement('div');
      row.className='timing';
      row.innerHTML=label+'<span></span><div><i></i></div>';
      $('#times').append(row);
      return row;
    });
    function select(i){
      buttons.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
      const [values,context]=tests[i];
      const max=Math.max(...values);
      values.forEach((value,j)=>{
        rows[j].querySelector('span').textContent=value===null?'Untested':value.toFixed(3)+' s';
        rows[j].querySelector('i').style.width=(100*value/max)+'%';
      });
      $('#context').textContent=context;
    }
    buttons.forEach((b,i)=>b.onclick=()=>select(i));
    select(1);
  }
  function initStory(container) {
    if ($('.bars')) handlePlot();
    if ($('#times')) timingPlot();
    container.addEventListener('play',e=>{
      for (const player of container.querySelectorAll('video,audio')) if(player!==e.target) player.pause();
    },true);
  }
  const reader=$('#reader');
  if (!reader) {
    initStory($('.story'));
    return;
  }

  function section(){
    const navLinks=document.querySelectorAll('nav a');
    const atEnd=scrollY+innerHeight>=document.documentElement.scrollHeight-3;
    const current=atEnd||$('#about').getBoundingClientRect().top<innerHeight*.45?'#about':
      $('#notes').getBoundingClientRect().top<innerHeight*.45?'#notes':'#home';
    for(const link of navLinks){
      if(link.hash===current)link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    }
  }
  window.addEventListener('scroll',section,{passive:true});
  window.addEventListener('resize',section);
  section();

  // Keep shared links from the original single-page reader working.
  function legacy(){
    const link=Array.from(document.querySelectorAll('[data-legacy]')).find(a=>'#'+a.dataset.legacy===location.hash);
    if(link) location.replace(link.href);
  }
  window.addEventListener('hashchange',legacy);
  legacy();

  // Ordinary links also work without JavaScript and on direct visits.
  const homeTitle=document.title;
  const homeCanonical=$('link[rel=canonical]').href;
  const homeDescription=$('meta[name=description]').content;
  const cache=new Map();
  let pending;
  function show(page){
    const story=document.importNode(page.querySelector('.story'),true);
    $('#story').replaceChildren(story);
    initStory(story);
    document.title=page.title;
    $('link[rel=canonical]').href=page.querySelector('link[rel=canonical]').href;
    $('meta[name=description]').content=page.querySelector('meta[name=description]').content;
    reader.showModal();
    reader.scrollTop=0;
    document.dispatchEvent(new Event('readerchange'));
  }
  for (const link of document.querySelectorAll('.entry a')) {
    link.addEventListener('click',async e=>{
      if(e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.defaultPrevented||!reader.showModal) return;
      e.preventDefault();
      pending?.abort();
      const controller=pending=new AbortController();
      const url=link.href;
      try{
        if(!cache.has(url)){
          const response=await fetch(url,{signal:controller.signal});
          if(!response.ok) throw Error('Unavailable');
          const page=new DOMParser().parseFromString(await response.text(),'text/html');
          if(!page.querySelector('.story')) throw Error('Missing story');
          cache.set(url,page);
        }
        if(controller.signal.aborted) return;
        history.pushState({note:url},'',url);
        show(cache.get(url));
      }catch(err){
        if(!controller.signal.aborted) location.assign(url);
      }
    });
  }
  window.addEventListener('popstate',()=>{
    pending?.abort();
    if(cache.has(location.href)){
      show(cache.get(location.href));
    }else if(reader.open){
      reader.close();
      $('#story').replaceChildren();
      document.title=homeTitle;
      $('link[rel=canonical]').href=homeCanonical;
      $('meta[name=description]').content=homeDescription;
      document.dispatchEvent(new Event('readerchange'));
      section();
    }
  });
  function closeNote(){history.back()}
  reader.querySelector('button').onclick=closeNote;
  reader.querySelector('a').onclick=e=>{e.preventDefault();closeNote()};
  reader.oncancel=e=>{e.preventDefault();closeNote()};
  reader.addEventListener('click',e=>{
    const r=reader.getBoundingClientRect();
    if(e.target===reader&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))closeNote();
  });
})();
