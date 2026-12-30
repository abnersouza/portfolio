// Mapzen/SRTM elevation samples. The central crop uses 2 m per level.
(async () => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const canvas = $('#land');
  const context = canvas.getContext('2d', { alpha:false });
  if (!context) return;
  const response = await fetch('/assets/ilha.bin');
  if (!response.ok) return;
  const samples = new Uint8Array(await response.arrayBuffer());
  const cols = 720, rows = 240;
  if (samples.length !== rows * cols) return;

  const header = $('#home');
  const actions = $('.actions');
  const name = $('h1');
  const control = $('#terrain');
  const rotate = $('#rotate');
  const color = (a,b,t) => a.map((v,i) => Math.round(v+(b[i]-v)*t));
  const ink = [5,26,89], sea = [20,80,218];
  const palette = Array.from({ length:rows }, (_, j) => {
    const t = j/(rows-1);
    return t < .47 ? color([208,224,255],sea,t/.47) : color(sea,ink,(t-.47)/.53);
  });
  const ripples = Float32Array.from({length:cols}, (_, k) => Math.sin(k*.081));
  const crests = Float32Array.from({length:cols}, (_, k) => Math.cos(k*.081));
  let wire = false, frame = 0, lastView;

  const reset = $('#reset');
  const hit = document.createElement('div');
  hit.id = 'land-hit';
  hit.setAttribute('aria-hidden','true');
  canvas.after(hit);
  const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
  const home = { angle:0, tilt:0, zoom:1, x:470, y:85 };
  const pose = { ...home };
  const aspect = 2*.887; // The original grid spans two longitude seconds per row.
  let extended, requested = false, moving = false, settle;
  const fullTurn = Math.PI*2;

  // Extend the central crop only after interaction. The first drag already works
  // with the original samples even on a slow connection or without WebGL.
  async function extend() {
    requested = true;
    try {
      const image = new Image();
      image.src = '/assets/floripa.png';
      await image.decode();
      const w = image.naturalWidth, h = image.naturalHeight;
      if (w!==961 || h!==1777) return;
      const atlas = document.createElement('canvas');
      atlas.width = w;
      atlas.height = h;
      const ctx = atlas.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(image,0,0);
      const rgba = ctx.getImageData(0,0,w,h).data;
      extended = new Uint8Array(w*h);
      for (let i=0; i<extended.length; i++) extended[i] = rgba[4*i];
      schedule();
    } catch {
      // Still allow free rotation around the central hills offline.
    }
  }

  function sample(data,stride,x,y) {
    const i = Math.min(x|0,stride-2);
    const j = Math.min(y|0,data.length/stride-2);
    const offset = i+j*stride;
    const dx = x-i, dy = y-j;
    const a = data[offset], b = data[offset+stride];
    return (a+(data[offset+1]-a)*dx)*(1-dy) + (b+(data[offset+stride+1]-b)*dx)*dy;
  }
  function elevation(k,j) {
    const margin = Math.min(k,j,cols-1-k,rows-1-j);
    if (margin>=0) return sample(samples,cols,k,j);
    // Approximate registration of the Mapzen crop in the north-up GLO-30 tile.
    const x = 599-2*j, y = 1238-k;
    if (!extended || x<0 || y<0 || x>=960 || y>=1776) return 0;
    const z = Math.max(0,sample(extended,961,x,y)-1)*1.125;
    if (margin<=-8) return z;
    const edge = sample(samples,cols,clamp(k,0,cols-1),clamp(j,0,rows-1));
    return edge+(edge-z)*margin/8;
  }

  // Limit peaks under the profile, then let them rise to the right of the text.
  function amplitudeAt(u,view) {
    const {mobile,height,edge,slope,actionsEnd,maxY} = view;
    const emphasis = mobile ? .76+.24*u : .25+.75/(1+Math.exp(-11*(u-.583)));
    const belowActions = actionsEnd - (mobile ? 0 : height*clamp((u-.4)*1.6,0,1));
    const belowName = view.nameBottom-height*clamp((u-view.nameRight)*4,0,1);
    const safe = (edge+slope*(1-u))*height-Math.max(belowName,belowActions)-24;
    return Math.max(0,Math.min(maxY*(1+pose.tilt*.24)*emphasis/232,safe/268));
  }

  // For each screen column only pixels above the nearest ridge remain visible.
  // Paint those once, front to back, instead of filling 240 overlapping polygons.
  const rgba = (r,g,b) => (255<<24) | (Math.round(b)<<16) | (Math.round(g)<<8) | Math.round(r);
  const paper = rgba(244,248,255);
  const fill = palette.map(rgb => rgba(...rgb));
  const colors = palette.map(rgb => `rgb(${rgb})`);
  const strokes = palette.map((rgb,j) => [false,true].map(lines => {
    const base = lines ? [244,248,255] : rgb;
    const tint = lines ? rgb : (j<62 ? [255,255,255] : [179,220,255]);
    return Int32Array.from({length:17},(_,i) =>
      rgba(...base.map((v,c) => v+(tint[c]-v)*i/16)));
  }));
  let bitmap, pixels, ceiling, amplitude;
  function preview(view) {
    const {width,height} = canvas;
    const {edge,mobile,ratio,slope,c,s} = view;
    if (!bitmap || bitmap.width!==width || bitmap.height!==height) {
      bitmap = context.createImageData(width,height);
      pixels = new Int32Array(bitmap.data.buffer);
      ceiling = new Int32Array(width);
      amplitude = new Float32Array(width);
    }
    pixels.fill(paper);
    ceiling.fill(height);
    const weight = ratio*(wire ? 1.3 : .76);
    for (let x=0; x<width; x++) amplitude[x] = amplitudeAt(x/width,view)*ratio;
    for (let j=rows-1; j>=0; j-=2) {
      const t = j/(rows-1);
      const scale = (mobile ? 1.37 : 1.16)+t*.22;
      const dk = cols/scale/width;
      const start = cols*(.72-.76/scale)-home.x;
      const depth = (j-home.y)*aspect;
      let k = pose.x + c*start + s*depth;
      let row = pose.y + (c*depth - s*start)/aspect;
      const horizon = edge+(1.044-edge)*t;
      const fade = clamp((1-t)*4,0,1);
      const body = wire ? paper : fill[j];
      const line = strokes[j][+wire];
      for (let x=0; x<width; x++, k+=c*dk, row-=s*dk/aspect) {
        const u = x/width;
        const z = elevation(k,row);
        const y = (horizon+slope*(1-u))*height - amplitude[x]*z*fade
          + 1.3*ratio*Math.sin((start+home.x+dk*x)*.081+t*18);
        const top = Math.max(0,Math.floor(y));
        const end = ceiling[x];
        if (top>=end) continue;
        ceiling[x] = top;
        let i = top*width+x;
        pixels[i] = line[Math.round(16*Math.min(weight,1-y+top))];
        for (let py=top+1; py<end; py++) {
          i+=width;
          pixels[i] = py-y<weight ? line[Math.min(16,Math.round(16*(weight+y-py)))] : body;
        }
      }
    }
    context.putImageData(bitmap,0,0);
  }

  function draw() {
    frame = 0;
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    const mobile = width < 740;
    const bounds = canvas.getBoundingClientRect(), title = name.getBoundingClientRect();
    const nameRight = (title.right-bounds.left+16)/width, nameBottom = title.bottom-bounds.top;
    const actionsEnd = actions.getBoundingClientRect().bottom-bounds.top;
    const inPlace = !reset.hidden;
    const sky = mobile ? actionsEnd : Math.min(actionsEnd,height*.25);
    if (hit.style.top!==Math.round(sky)+'px') hit.style.top = Math.round(sky)+'px';
    const ratio = moving && inPlace ? Math.min(devicePixelRatio,1.25,Math.sqrt(350000/(width*height)))
      : Math.min(2,devicePixelRatio);
    const view = [width, height, actionsEnd, ratio, wire].join('/');
    if (!inPlace && view === lastView) return;
    lastView = inPlace ? null : view;
    if (canvas.width !== Math.round(width*ratio) || canvas.height !== Math.round(height*ratio)) {
      canvas.width = Math.round(width*ratio);
      canvas.height = Math.round(height*ratio);
    }
    const edge = mobile ? .76 : .625;
    const maxY = mobile ? Math.min(height*.35,Math.max(0,height*edge-actionsEnd-38)) : height*.57;
    const c = Math.cos(pose.angle)/pose.zoom, s = Math.sin(pose.angle)/pose.zoom;
    const slope = mobile ? .036 : .15;
    const projection = {height,edge,mobile,ratio,slope,c,s,actionsEnd,maxY,nameBottom,nameRight};
    if (moving && inPlace) return preview(projection);

    // At rest use the same anti-aliased curves as the opening illustration.
    context.setTransform(ratio,0,0,ratio,0,0);
    context.fillStyle = '#f4f8ff';
    context.fillRect(0,0,width,height);
    context.lineWidth = wire ? .8 : .68;
    context.lineJoin = 'round';

    // Project the height grid around the central ridge, back to front.
    for (let j=0; j<rows; j++) {
      const t = j/(rows-1);
      const scale = (mobile ? 1.37 : 1.16) + t*.22;
      const stepX = scale/cols;
      const startX = .76 - .72*scale;
      const low = Math.max(0, Math.floor(-startX/stepX)-2);
      const high = Math.min(cols-1, Math.ceil((1-startX)/stepX)+2);
      const horizon = edge + (1.044-edge)*t;
      const wave = 1.3*Math.cos(t*18), phase = 1.3*Math.sin(t*18);
      const path = new Path2D();
      const offset = j*cols;
      const depth = (j-home.y)*aspect;
      const fade = clamp((1-t)*4,0,1);
      for (let k=low; k<=high; k++) {
        const u = startX + k*stepX;
        let rise;
        if (inPlace) {
          const dx = k-home.x;
          const z = elevation(pose.x+c*dx+s*depth,pose.y+(c*depth-s*dx)/aspect);
          rise = amplitudeAt(u,projection)*z*fade;
        } else {
          const emphasis = mobile ? .76+.24*u : .25+.75/(1+Math.exp(-11*(u-.583)));
          rise = maxY*emphasis*samples[offset+k]/232;
        }
        const y = (horizon+slope*(1-u))*height - rise + wave*ripples[k] + phase*crests[k];
        if (k===low) path.moveTo(u*width,y);
        else path.lineTo(u*width,y);
      }
      path.lineTo(width+5,height+5);
      path.lineTo(-5,height+5);
      path.closePath();
      context.fillStyle = wire ? '#f4f8ff' : colors[j];
      context.strokeStyle = wire ? colors[j] : (t<.26 ? 'rgba(255,255,255,.75)' : 'rgba(179,220,255,.65)');
      context.fill(path);
      context.stroke(path);
    }
    canvas.classList.add('ready');
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function update(preview = false) {
    clearTimeout(settle);
    moving = preview;
    if (preview) settle = setTimeout(() => update(),140);
    pose.angle %= fullTurn;
    if (Math.abs(pose.angle)>fullTurn-.00001) pose.angle = 0;
    pose.tilt = clamp(pose.tilt,-1,1);
    pose.zoom = clamp(pose.zoom,.78,2.8);
    // Follow the north-south ridges and leave room for the coastal slopes.
    pose.x = clamp(pose.x,-380,1120);
    const centre = clamp(85-(pose.x-home.x)*.2,12,216);
    pose.y = clamp(pose.y,centre-62,centre+62);
    const atHome = Object.keys(home).every(key => Math.abs(pose[key]-home[key])<.00001);
    if (reset.hidden!==atHome) reset.hidden = atHome;
    if (!reset.hidden && !requested) extend();
    schedule();
  }
  function restore() {
    Object.assign(pose,home);
    if (document.activeElement===reset) rotate.focus({preventScroll:true});
    update();
  }
  function pan(origin,dx,dy) {
    const c = Math.cos(origin.angle)/origin.zoom, s = Math.sin(origin.angle)/origin.zoom;
    pose.x = origin.x - c*dx - s*dy;
    pose.y = origin.y + (s*dx - c*dy)/aspect;
  }
  const pointers = new Map();
  let gesture;
  function point() {
    const [a,b] = pointers.values();
    if (!b) return { x:a.clientX, y:a.clientY, span:0 };
    return { x:(a.clientX+b.clientX)/2, y:(a.clientY+b.clientY)/2,
      span:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY) };
  }
  function begin(event) {
    gesture = { ...point(), origin:{...pose}, pan:pointers.size>1 || event.shiftKey,
      width:canvas.clientWidth, height:canvas.clientHeight, active:false };
  }
  hit.onpointerdown = event => {
    if (event.button!==0 || pointers.size>=2) return;
    hit.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId,event);
    begin(event);
  };
  hit.onpointermove = event => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId,event);
    const p = point(), g = gesture;
    const dx = p.x-g.x, dy = p.y-g.y;
    if (!g.active) {
      if (Math.hypot(dx,dy)<4) return;
      if (event.pointerType==='touch' && !g.pan && Math.abs(dy)>Math.abs(dx)) return;
      g.active = true;
    }
    if (g.pan) {
      pan(g.origin,dx/g.width*550,dy/g.height*1050);
      if (g.span>0) pose.zoom = g.origin.zoom*p.span/g.span;
    } else {
      pose.angle = g.origin.angle + dx/g.width*fullTurn;
      pose.tilt = g.origin.tilt - dy/g.height*3;
    }
    update(true);
  };
  hit.onlostpointercapture = hit.onpointercancel = hit.onpointerup = event => {
    if (!pointers.delete(event.pointerId)) return;
    if (pointers.size) begin(event);
    else if (gesture.active) update();
  };
  rotate.onclick = () => {
    pose.angle += fullTurn/12;
    update();
  };
  reset.onclick = restore;
  rotate.onkeydown = event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const dx = (event.key==='ArrowRight')-(event.key==='ArrowLeft');
    const dy = (event.key==='ArrowDown')-(event.key==='ArrowUp');
    if (dx || dy) {
      if (event.shiftKey) pan({...pose},dx*60,dy*60);
      else {
        pose.angle += dx*fullTurn/36;
        pose.tilt -= dy*.2;
      }
    } else if (event.key==='+' || event.key==='=') pose.zoom *= 1.2;
    else if (event.key==='-') pose.zoom /= 1.2;
    else if (event.key==='Home' || event.key==='Escape') {
      event.preventDefault();
      return restore();
    }
    else return;
    event.preventDefault();
    update(event.repeat);
  };
  control.onclick = () => {
    wire = !wire;
    control.querySelector('span').textContent = wire ? control.dataset.solid : control.dataset.wire;
    header.classList.toggle('wire',wire);
    schedule();
  };
  const changes = new ResizeObserver(schedule);
  changes.observe(canvas);
  changes.observe($('.intro'));
  draw();
  $('.island-tools').hidden = false;
})().catch(() => { /* Keep the CSS landscape when terrain is unavailable. */ });
