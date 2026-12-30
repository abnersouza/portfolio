// Height samples of the central ridges of Santa Catarina Island. Each unit = 2 m.
// Rows go from west to east. Elevation is exaggerated for an oblique drawing.
(async () => {
  const canvas = document.querySelector('#land');
  const context = canvas.getContext('2d', {alpha: false});
  const control = document.querySelector('#terrain');
  if (!context) return;
  const response = await fetch('/assets/ilha.bin');
  if (!response.ok) return;
  const samples = new Uint8Array(await response.arrayBuffer());
  const cols = 720, rows = 240;
  if (samples.length !== rows * cols) return;

  let frame = 0;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const color = (a,b,t) => 'rgb(' + a.map((v,i)=>Math.round(v+(b[i]-v)*t)).join(',') + ')';
  const ink = [5, 26, 89], sea = [20, 80, 218], sky = [244, 248, 255];
  function draw() {
    frame = 0;
    const width = canvas.clientWidth, height = canvas.clientHeight;
    const ratio = Math.min(2, devicePixelRatio || 1);
    if (!width || !height) return;
    if (canvas.width !== Math.round(width*ratio) || canvas.height !== Math.round(height*ratio)) {
      canvas.width = Math.round(width*ratio);
      canvas.height = Math.round(height*ratio);
    }
    const wire = control.getAttribute('aria-pressed') === 'true';
    context.setTransform(ratio,0,0,ratio,0,0);
    context.fillStyle = '#f4f8ff';
    context.fillRect(0,0,width,height);
    const mobile = width < 740;
    const edge = mobile ? .76 : .625;
    const actionsEnd = document.querySelector('.actions').getBoundingClientRect().bottom - canvas.getBoundingClientRect().top;
    const maxY = mobile ? Math.min(height*.35,Math.max(0,height*edge-actionsEnd-38)) : height*.57;
    context.lineWidth = wire ? .8 : .68;
    context.lineJoin='round';
    for(let j=0;j<rows;j++) {
      const t = j/(rows-1);
      const scale = (mobile ? 1.37 : 1.16) + t*.22;
      const y0 = (edge + (1.044-edge)*t )*height;
      const pos = .76*width;
      const low = Math.max(0,Math.floor((.72-pos/(width*scale))*cols)-2);
      const high = Math.min(cols-1, Math.ceil((.72+(1-pos/width)/scale)*cols)+2);
      const path = new Path2D();
      let x;
      for(let k=low;k<=high;k++){
        x = pos+(k/cols-.72)*width*scale;
        const u=x/width;
        const emphasis = mobile ? .76+.24*u : .25+.75*(1/(1+Math.exp(-11*(u-.583))));
        const alt = samples[j*cols+k]/232;
        const y=y0+(mobile ? .036 : .15)*(1-u)*height - maxY*emphasis*alt + 1.3*Math.sin(k*.081+t*18);
        path.lineTo(x,y);
      }
      const fill=t<.47?color([208,224,255],sea,t/.47):color(sea,ink,(t-.47)/.53);
      context.strokeStyle = wire ? fill : (t<.26?'rgba(255,255,255,.75)':'rgba(179,220,255,.65)');
      context.fillStyle = wire ? '#f4f8ff' : fill;
      path.lineTo(x,height+5);
      path.lineTo(-5,height+5);
      path.closePath();
      context.fill(path);
      context.stroke(path);
    }
    canvas.classList.add('ready');
  }
  const schedule=()=>{if(!frame) frame=requestAnimationFrame(draw)};
  control.hidden = false;
  control.addEventListener('click',()=>{
    const state=control.getAttribute('aria-pressed')!=='true';
    control.setAttribute('aria-pressed',String(state));
    document.querySelector('#home').classList.toggle('wire',state);
    schedule();
  });
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
    canvas.parentElement.addEventListener('pointermove',e=>{
      if (reduce.matches || e.pointerType!=='mouse') return;
      canvas.style.setProperty('--offset', (1-2*e.clientX/canvas.clientWidth)+'%');
    });
  }
  const changes = new ResizeObserver(schedule);
  changes.observe(canvas);
  changes.observe(document.querySelector('.intro'));
  draw();
})().catch(()=>{ /* The header has a CSS fallback if the relief data is unavailable. */ });

