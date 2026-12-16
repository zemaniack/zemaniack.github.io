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
  $('#layers').innerHTML='<defs><linearGradient id="fade" x1="0" y1="0" x2="1" y2=".7"><stop stop-color="#8f70ec" stop-opacity=".65"/><stop offset=".52" stop-color="#433865" stop-opacity=".76"/><stop offset="1" stop-color="#c5acff" stop-opacity=".38"/></linearGradient></defs><rect width="220" height="136" fill="#28213e"/>'+plates.join('');
  const curves=Array.from({length:35},(_,i)=>{
    const start=28+i*2.62;
    return '<path d="M-5 '+start+'C65 '+(start+36)+' 69 '+(i*4-7)+' 112 '+(29+i*1.15)+' S180 '+(i*3.6+121)+' 230 '+(i*3-5)+'" fill="none" stroke="#bceeee" stroke-width=".8" opacity="'+(.5+.45*Math.sin(i*.09))+'"/>';
  });
  $('#waves').innerHTML='<rect width="220" height="136" fill="#153239"/>'+curves.join('');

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
  const reader=$('#reader');
  const stories=new Map(Array.from(document.querySelectorAll('template[id]'),template=>['#'+template.id,template]));
  const plots=new Map([['#amd-handles',handlePlot],['#vulkan-rocm',timingPlot]]);
  let origin;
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
  reader.addEventListener('play',e=>{
    for(const player of reader.querySelectorAll('video,audio'))if(player!==e.target)player.pause();
  },true);
  const title=document.title;
  function route(){
    const id=location.hash;
    const story=stories.get(id);
    if(story){
      if(!reader.open)origin=document.activeElement;
      $('#story').replaceChildren(story.content.cloneNode(true));
      plots.get(id)?.();
      if(!reader.open)reader.showModal();
      reader.scrollTop=0;
      document.title=$('#story-title').textContent+' — Ethan Zemanick';
      document.dispatchEvent(new Event('readerchange'));
    }else{
      if(reader.open){
        reader.close();
        $('#story').replaceChildren();
        if(origin && origin!==document.body)origin.focus({preventScroll:true});
        document.dispatchEvent(new Event('readerchange'));
      }
      document.title=title;
      section();
    }
  }
  function closeNote(){
    history.replaceState(null,'','#notes');
    route();
    if($('#notes').getBoundingClientRect().top>innerHeight*.65)$('#notes').scrollIntoView();
  }
  reader.querySelector('button').onclick=closeNote;
  reader.querySelector('a').onclick=e=>{e.preventDefault();closeNote()};
  reader.oncancel=e=>{e.preventDefault();closeNote()};
  reader.addEventListener('click',e=>{
    const r=reader.getBoundingClientRect();
    if(e.target===reader&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))closeNote();
  });
  window.addEventListener('scroll',section,{passive:true});
  window.addEventListener('resize',section);
  window.addEventListener('hashchange',route);
  route();
})();