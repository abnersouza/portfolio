// Mapzen/SRTM elevation samples. Each unit is 2 m, rows run from west to east.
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
  const control = $('#terrain');
  const rotate = $('#rotate');
  const color = (a,b,t) => 'rgb(' + a.map((v,i) => Math.round(v+(b[i]-v)*t)).join(',') + ')';
  const ink = [5,26,89], sea = [20,80,218];
  const palette = Array.from({ length:rows }, (_, j) => {
    const t = j/(rows-1);
    return t < .47 ? color([208,224,255],sea,t/.47) : color(sea,ink,(t-.47)/.53);
  });
  const ripples = Float32Array.from({length:cols}, (_, k) => Math.sin(k*.081));
  const crests = Float32Array.from({length:cols}, (_, k) => Math.cos(k*.081));
  let wire = false, frame = 0, lastView;

  function draw() {
    frame = 0;
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    const mobile = width < 740;
    const actionsEnd = mobile ? actions.getBoundingClientRect().bottom - canvas.getBoundingClientRect().top : 0;
    const ratio = Math.min(2, devicePixelRatio || 1);
    const view = [width, height, actionsEnd, ratio, wire].join('/');
    if (view === lastView) return;
    lastView = view;
    if (canvas.width !== Math.round(width*ratio) || canvas.height !== Math.round(height*ratio)) {
      canvas.width = Math.round(width*ratio);
      canvas.height = Math.round(height*ratio);
    }
    context.setTransform(ratio,0,0,ratio,0,0);
    context.fillStyle = '#f4f8ff';
    context.fillRect(0,0,width,height);
    const edge = mobile ? .76 : .625;
    const maxY = mobile ? Math.min(height*.35,Math.max(0,height*edge-actionsEnd-38)) : height*.57;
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
      for (let k=low; k<=high; k++) {
        const u = startX + k*stepX;
        const emphasis = mobile ? .76+.24*u : .25+.75/(1+Math.exp(-11*(u-.583)));
        const altitude = samples[offset+k]/232;
        const y = (horizon+(mobile ? .036 : .15)*(1-u))*height
          - maxY*emphasis*altitude + wave*ripples[k] + phase*crests[k];
        if (k===low) path.moveTo(u*width,y);
        else path.lineTo(u*width,y);
      }
      path.lineTo(width+5,height+5);
      path.lineTo(-5,height+5);
      path.closePath();
      context.fillStyle = wire ? '#f4f8ff' : palette[j];
      context.strokeStyle = wire ? palette[j] : (t<.26 ? 'rgba(255,255,255,.75)' : 'rgba(179,220,255,.65)');
      context.fill(path);
      context.stroke(path);
    }
    canvas.classList.add('ready');
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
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
  if (!$('#map').showModal) return;
  rotate.hidden = false;

  const map = $('#map');
  const view = $('#globe-view');
  const status = $('#map-status');
  const pointers = new Map();
  const clamp = (value,min,max) => Math.max(min,Math.min(value,max));
  let render, module, pending, image, drag, panMode = false, timer, raf, preview;
  let bearing, tilt, zoom, x, y, scale, width, height, cx, cy;
  const rad = Math.PI/180;
  function position() {
    const compact = width <= 860 && height > 525;
    cx = width / 2;
    cy = height / 2 - (compact ? 4 : 0);
    // Fit the long axis between the controls, including when rotated to portrait.
    const a = (bearing+18)*rad, s = Math.abs(Math.sin(a)), c = Math.abs(Math.cos(a));
    const w = Math.hypot(1760*s,665*c);
    const h = Math.hypot(1760*c,665*s)*Math.cos(tilt*rad)+75;
    const spaceX = Math.max(160,width-(compact?56:112));
    const spaceY = Math.max(120,height-(compact?272:154));
    const fit = Math.min(spaceX/w,spaceY/h);
    // At close range keep the same ground scale while orbiting a ridge.
    const base = Math.max(spaceX,spaceY)/1700;
    scale = fit + (zoom-1)*base;
  }
  function paint(moving) {
    if (!map.open || !render) return;
    position();
    render({width,height,cx,cy,scale,zoom,x,y,yaw:bearing*rad,pitch:tilt*rad},moving);
    $('#compass span').style.transform = `rotate(${bearing}deg)`;
    if (!view.classList.contains('ready')) view.classList.add('ready');
  }
  function update(moving = false) {
    if (!map.open) return;
    preview = moving;
    clearTimeout(timer);
    if (moving && !pointers.size) timer = setTimeout(() => update(),175);
    if (!raf) raf = requestAnimationFrame(() => {
      raf = 0;
      paint(preview);
    });
  }
  function centre(area) {
    const portrait = height > width;
    const preset = {
      north:[593,374], centre:[407,799], south:[260,1390]
    }[area];
    bearing = portrait ? -12 : 53;
    tilt = portrait ? 30 : 48;
    zoom = 1;
    x = -38;
    y = 10;
    if (preset) {
      zoom = portrait ? 2.15 : 2.7;
      tilt = 55;
      x = (preset[0]-480)*.887;
      y = 888-preset[1];
    }
    position();
    update();
  }
  function elevation() {
    if (!image) {
      image = new Image();
      image.src = '/assets/floripa.png';
    }
    return image;
  }
  function prepare() {
    return module ||= import('/explorer.js');
  }
  async function open() {
    if (map.open) return;
    map.showModal();
    setPan(false);
    width = view.clientWidth;
    height = view.clientHeight;
    centre();
    if (render) return;
    status.textContent = status.dataset.loading;
    try {
      const raster = elevation();
      pending ||= prepare().then(m => m.load(view,raster));
      render = await pending;
      status.textContent = '';
      if (render.flat) $('#exaggeration').textContent = status.dataset.flat;
      update(true);
    } catch {
      pending = null;
      module = image = null;
      status.textContent = status.dataset.error;
    }
  }
  rotate.onpointerenter = rotate.onfocus = () => prepare().catch(() => { module = null; });
  rotate.onclick = open;
  $('#close').onclick = () => map.close();
  map.onclose = () => {
    if (location.hash === '#map') {
      history.replaceState(null,'',location.pathname+location.search);
      window.dispatchEvent(new Event('hashchange'));
    }
    pointers.clear();
    drag = null;
    clearTimeout(timer);
    rotate.focus({preventScroll:true});
  };
  new ResizeObserver(() => {
    if (!map.open) return;
    width = view.clientWidth;
    height = view.clientHeight;
    update();
  }).observe(view);

  function orbit(dx,dy) {
    bearing = (bearing + dx) % 360;
    tilt = clamp(tilt + dy,0,78);
  }
  function pan(dx,dy) {
    const u = dx/scale, v = -dy/scale/Math.cos(tilt*rad);
    const c = Math.cos(bearing*rad), s = Math.sin(bearing*rad);
    x = clamp(x-u*c+v*s,-420,420);
    y = clamp(y-u*s-v*c,-850,850);
  }
  function magnify(factor,px = cx,py = cy) {
    const old = scale;
    zoom = clamp(zoom*factor,1,18);
    position();
    pan((px-cx)*(1-scale/old),(py-cy)*(1-scale/old));
    if (zoom === 1) { x = -38; y = 10; }
  }
  function gesture() {
    const [a,b] = pointers.values();
    if (!b) return a;
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.hypot(a.x-b.x,a.y-b.y)};
  }
  function start(event) {
    const hero = event.target === canvas;
    if ((hero && (!event.isPrimary || event.button)) || pointers.size >= 2) return;
    const point = {x:event.clientX,y:event.clientY,pan:event.shiftKey || event.button===2};
    if (hero) {
      drag = point;
      prepare().catch(() => { module = null; });
    }
    event.target.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId,point);
  }
  canvas.onpointerdown = view.onpointerdown = start;
  view.oncontextmenu = e => e.preventDefault();
  document.addEventListener('pointermove', e => {
    const point = pointers.get(e.pointerId);
    if (!point) return;
    if (drag) {
      const horizontal = Math.abs(e.clientX-drag.x), vertical = Math.abs(e.clientY-drag.y);
      if (e.pointerType === 'touch' && vertical > horizontal) return;
      if (Math.max(horizontal,vertical)<5) return;
      drag = null;
      open();
      view.setPointerCapture(e.pointerId);
    }
    const before = gesture();
    pointers.set(e.pointerId,{...point,x:e.clientX,y:e.clientY});
    const after = gesture(), dx = after.x-before.x, dy = after.y-before.y;
    if (before.distance) magnify(after.distance/before.distance,before.x,before.y);
    if (before.distance || point.pan || panMode) pan(dx,dy);
    else orbit(dx*360/Math.min(width,950),dy*130/height);
    update(true);
  });
  function end(e) {
    if (!pointers.delete(e.pointerId)) return;
    if (drag && e.type==='pointerup' && drag.y > canvas.getBoundingClientRect().top+canvas.clientHeight*.55) open();
    drag = null;
    if (!pointers.size) update();
  }
  document.addEventListener('pointerup',end);
  document.addEventListener('pointercancel',end);
  window.addEventListener('blur', () => {
    if (!pointers.size) return;
    pointers.clear();
    drag = null;
    update();
  });
  view.onwheel = e => {
    e.preventDefault();
    magnify(Math.exp(-clamp(e.deltaY*(e.deltaMode?16:1),-200,200)*.0025),e.clientX,e.clientY);
    update(true);
  };
  view.ondblclick = e => { magnify(2,e.clientX,e.clientY); update(); };
  $('#reset').onclick = () => centre();
  $('#compass').onclick = () => { bearing = 0; update(); };
  for (const button of map.querySelectorAll('[data-area]')) button.onclick = () => centre(button.dataset.area);
  function setPan(enabled) {
    panMode = enabled;
    $('#orbit').setAttribute('aria-pressed',String(!panMode));
    $('#move').setAttribute('aria-pressed',String(panMode));
    view.classList.toggle('pan',panMode);
  }
  $('#orbit').onclick = () => setPan(false);
  $('#move').onclick = () => setPan(true);
  const actionsByKey = {};
  for (const [id,key,dx,dy] of [['left','ArrowLeft',-1,0],['right','ArrowRight',1,0],['up','ArrowUp',0,-1],['downward','ArrowDown',0,1]]) {
    actionsByKey[key] = $('#'+id).onclick = e => {
      if (panMode || e.shiftKey) pan(dx*width*.12,dy*height*.12);
      else orbit(dx*15,dy*10);
      update(e.repeat);
    };
  }
  actionsByKey['+'] = actionsByKey['='] = $('#zoom-in').onclick = () => { magnify(1.5); update(); };
  actionsByKey['-'] = $('#zoom-out').onclick = () => { magnify(1/1.5); update(); };
  actionsByKey.Home = $('#reset').onclick;
  map.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || !Object.hasOwn(actionsByKey,e.key)) return;
    e.preventDefault();
    actionsByKey[e.key](e);
  });
  function linkedView() {
    if (location.hash === '#map') open();
    else if (map.open) map.close();
  }
  window.addEventListener('hashchange',linkedView);
  linkedView();
})().catch(() => { /* Keep the CSS landscape when terrain is unavailable. */ });
