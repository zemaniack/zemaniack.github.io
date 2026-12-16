// The object is sampled as a 3D curve with a ring of filaments around each point.
// Cache 3D coordinates and redraw only on rotation, resize or palette change.
(() => {
  const canvas = document.querySelector('#art');
  const ctx = canvas.getContext('2d');
  const label = document.querySelector('#figure-label');
  const pause = document.querySelector('#pause');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = Math.PI * 2, {sin,cos,hypot} = Math;
  const forms = [
    {name:'Trefoil knot', radius:.80, twist:1, angles:[.18,.26,.32],
     at:t=>[sin(t)+2*sin(2*t),cos(t)-2*cos(2*t),-1.45*sin(3*t)]},
    {name:'Figure eight', radius:.62, twist:4, angles:[.5,.19,.7],
     at:t=>[(2+cos(2*t))*cos(3*t),(2+cos(2*t))*sin(3*t),1.45*sin(4*t)]},
    {name:'Torus', radius:1.08, twist:5, angles:[.79,.44,-.2],
     at:t=>[2.45*cos(t),2.45*sin(t),.68*sin(4*t)]}
  ];
  let form=0, pitch=0, yaw=0, phase=0, drag, playing=!reduce.matches, visible=true;
  let bounds, last=0, timer=0, invalid=true;
  let dark=document.documentElement.dataset.theme==='dark';
  const sampleCount=324, strandCount=120, rings=[];
  const unit=(x,y,z)=>{ const l=hypot(x,y,z);return [x/l,y/l,z/l] };
  function build(){
    const {at,twist,radius}=forms[form];
    rings.length=0;
    for(let j=0;j<=sampleCount;j++){
      const t=tau*j/sampleCount, a=at(t-.001), b=at(t+.001);
      const [tx,ty,tz]=unit(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
      const [nx,ny]=unit(-ty,tx,0);
      const binormal=[-tz*ny,tz*nx,tx*ny-ty*nx];
      const center=at(t), ring=[];
      for(let i=0;i<strandCount;i++){
        const ang=tau*i/strandCount+twist*t;
        const u=radius*cos(ang), v=radius*sin(ang);
        ring.push([center[0]+u*nx+v*binormal[0],center[1]+u*ny+v*binormal[1],center[2]+v*binormal[2]]);
      }
      rings.push(ring);
    }
    label.innerHTML='Fig. 0'+(form+1)+' <b>/</b> '+forms[form].name;
    invalid=true;
  }
  function render(){
    const [a,b,c]=forms[form].angles;
    const x=a+pitch+.075*sin(phase), y=b+yaw+.095*sin(phase*.8), z=c+.06*(cos(phase)-1);
    const A=cos(x),B=sin(x),C=cos(y),D=sin(y),E=cos(z),F=sin(z);
    const xx=C*E, xy=B*D*E-A*F, xz=A*D*E+B*F;
    const yx=C*F, yy=B*D*F+A*E, yz=A*D*F-B*E;
    const {w,h,dpr}=bounds;
    let left=10,top=10,right=-10,bottom=-10;
    const lines=[];
    for(let i=0;i<strandCount;i++){
      const path=new Path2D();
      for(let j=0;j<=sampleCount;j++){
        const vec=rings[j][i], u=vec[0],v=vec[1],q=vec[2];
        const l=1+.033*(-D*u+C*B*v+C*A*q);
        const px=(u*xx+v*xy+q*xz)*l,py=(u*yx+v*yy+q*yz)*l;
        if(px<left)left=px;if(py<top)top=py;if(px>right)right=px;if(py>bottom)bottom=py;
        path.lineTo(px,py);
      }
      lines.push(path);
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,w,h);
    const s=Math.min(w*.95/(right-left),h*.95/(bottom-top));
    ctx.translate(w/2,h/2);ctx.scale(s,s);ctx.translate(-(left+right)/2,-(bottom+top)/2);
    const g=ctx.createLinearGradient(left,top,right,bottom);
    const colors=dark?['#a78ae8','#e5e5fe','#aa93e9','#7757d7','#b4aef8']:['#654ecc','#292044','#7363b4','#473970','#9274d3'];
    colors.forEach((v,i)=>g.addColorStop(i/4,v));
    ctx.globalCompositeOperation=dark?'lighter':'source-over';
    ctx.strokeStyle=g;ctx.lineWidth=Math.max(.43,w/800)/s;
    for(let i=0;i<lines.length;i++){
      ctx.globalAlpha=(dark ? .49 : .42)*(.72+.28*cos(i*tau/12));
      ctx.stroke(lines[i]);
    }
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  }
  function frame(now){
    timer=0;
    if(!visible||!bounds||document.hidden||document.querySelector("#reader").open)return;
    const run=playing&&!drag;
    if(invalid || (run && now-last>=50)){
      if(run)phase+=Math.min(90,now-last)*.00042;
      render();last=now;invalid=false;
    }
    if(run)schedule();
  }
  function schedule(){if(!timer)timer=requestAnimationFrame(frame)}
  function draw(){invalid=true;schedule()}
  function setPlay(on){
    playing=on;
    pause.setAttribute('aria-label',on?'Pause motion':'Play motion');
    pause.querySelector('path').setAttribute('d',on?'M8 5v14M16 5v14':'M6 4 19 12 6 20Z');
    draw();
  }
  function change(step){
    form=(form+step+forms.length)%forms.length;
    phase=pitch=yaw=0;build();draw();
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,yaw,pitch];
  });
  canvas.addEventListener('pointermove',e=>{
    if(!e.isPrimary||!drag)return;
    yaw=drag[2]+(e.clientX-drag[0])*.009;
    pitch=drag[3]-(e.clientY-drag[1])*.009;draw();
  });
  canvas.addEventListener('lostpointercapture',()=>{drag=null;draw()});
  canvas.addEventListener('keydown',e=>{
    const arrows={ArrowLeft:[-.15,0],ArrowRight:[.15,0],ArrowDown:[0,-.15],ArrowUp:[0,.15]};
    if(!Object.hasOwn(arrows,e.key))return;
    e.preventDefault();yaw+=arrows[e.key][0];pitch+=arrows[e.key][1];draw();
  });
  pause.onclick=()=>setPlay(!playing);
  document.querySelector('#prev').onclick=()=>change(-1);
  document.querySelector('#next').onclick=()=>change(1);
  document.addEventListener('palette',()=>{dark=document.documentElement.dataset.theme==='dark';draw()});
  document.addEventListener('visibilitychange',draw);
  document.addEventListener('readerchange',draw);
  reduce.addEventListener('change',e=>setPlay(!e.matches));
  new ResizeObserver(([entry])=>{
    const {width:w,height:h}=entry.contentRect,dpr=Math.min(2,Math.max(1.4,devicePixelRatio));
    if(!w||!h)return;
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);bounds={w,h,dpr};draw();
  }).observe(canvas);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;draw()}).observe(canvas);
  build();setPlay(playing);
})();