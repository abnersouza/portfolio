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
  const panel = $('#angles');
  const slider = $('#angle');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const color = (a,b,t) => 'rgb(' + a.map((v,i) => Math.round(v+(b[i]-v)*t)).join(',') + ')';
  const ink = [5,26,89], sea = [20,80,218];
  const palette = Array.from({ length:rows }, (_, j) => {
    const t = j/(rows-1);
    return t < .47 ? color([208,224,255],sea,t/.47) : color(sea,ink,(t-.47)/.53);
  });
  const ripples = Float32Array.from({length:cols}, (_, k) => Math.sin(k*.081));
  const crests = Float32Array.from({length:cols}, (_, k) => Math.cos(k*.081));
  let angle = 0, wire = false, frame = 0, settle, preview = false, lastView;

  function draw() {
    frame = 0;
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    const mobile = width < 740;
    const actionsEnd = mobile ? actions.getBoundingClientRect().bottom - canvas.getBoundingClientRect().top : 0;
    const ratio = Math.min(2, devicePixelRatio || 1);
    const view = [width, height, actionsEnd, ratio, angle, wire, preview].join('/');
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
    const radians = angle*Math.PI/180;
    const sin = Math.sin(radians), cos = Math.cos(radians);
    const stride = preview ? 2 : 1;
    context.lineWidth = wire ? .8 : .68;
    context.lineJoin = 'round';

    // Project the height grid around the central ridge, back to front.
    // At zero degrees this matches the original view of the island.
    for (let j=0; j<rows; j+=stride) {
      const t = j/(rows-1);
      const scale = (mobile ? 1.37 : 1.16) + t*.22;
      const depth = t-.34;
      const shift = sin*(.27 - depth*.51);
      const stepX = scale/cols;
      const startX = .76 - .72*scale;
      const low = Math.max(0, Math.floor(-startX/stepX)-2);
      const high = Math.min(cols-1, Math.ceil((1-startX)/stepX)+2);
      const horizon = edge + (1.044-edge)*(.34 + depth*cos);
      const wave = 1.3*Math.cos(t*18), phase = 1.3*Math.sin(t*18);
      const path = new Path2D();
      const offset = j*cols;
      for (let k=low; k<=high; k+=stride) {
        const x = startX + k*stepX;
        // Taper horizontal movement near the edges so the finite grid covers the viewport.
        const u = x + 3*x*(1-x)*(shift + (cos-1)*(x-.76));
        const depthShift = sin*(x-.76)*.14;
        const emphasis = mobile ? .76+.24*u : .25+.75/(1+Math.exp(-11*(u-.583)));
        const altitude = samples[offset+k]/232;
        const y = (horizon+depthShift+(mobile ? .036 : .15)*(1-u))*height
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
  function finish() {
    clearTimeout(settle);
    preview = false;
    schedule();
  }
  function setAngle(value, moving = false) {
    slider.value = String(Math.round(value));
    if (angle === slider.valueAsNumber && moving) return;
    angle = slider.valueAsNumber;
    slider.setAttribute('aria-valuetext', angle + '°');
    preview = moving;
    clearTimeout(settle);
    if (moving) settle = setTimeout(finish, 140);
    schedule();
  }
  function togglePanel(open, restore = false) {
    panel.hidden = !open;
    rotate.setAttribute('aria-expanded', String(open));
    if (open) slider.focus({preventScroll:true});
    else if (restore) rotate.focus({preventScroll:true});
  }
  control.onclick = () => {
    wire = !wire;
    control.querySelector('span').textContent = wire ? control.dataset.solid : control.dataset.wire;
    header.classList.toggle('wire',wire);
    finish();
  };
  rotate.onclick = () => togglePanel(panel.hidden);
  $('#close').onclick = () => togglePanel(false,true);
  $('#reset').onclick = () => setAngle(0);
  $('#left').onclick = () => setAngle(angle-5);
  $('#right').onclick = () => setAngle(angle+5);
  slider.oninput = () => setAngle(slider.valueAsNumber,true);
  slider.onchange = finish;
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.hidden) togglePanel(false,true);
  });
  for (const name of ['pointerdown','focusin']) {
    document.addEventListener(name, event => {
      if (!panel.hidden && !event.target.closest('#angles, #rotate')) togglePanel(false);
    });
  }

  let drag;
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { id:event.pointerId, x:event.clientX, angle, scale:70/canvas.clientWidth };
    canvas.classList.add('dragging');
  });
  canvas.addEventListener('pointermove', event => {
    if (drag?.id === event.pointerId) {
      setAngle(drag.angle + (event.clientX-drag.x)*drag.scale,true);
    } else if (!reduce.matches && event.pointerType === 'mouse') {
      canvas.style.setProperty('--offset', (1-2*event.clientX/canvas.clientWidth)+'%');
    }
  });
  canvas.addEventListener('lostpointercapture', event => {
    if (drag?.id !== event.pointerId) return;
    drag = null;
    canvas.classList.remove('dragging');
    finish();
  });

  const changes = new ResizeObserver(schedule);
  changes.observe(canvas);
  changes.observe($('.intro'));
  if (typeof IntersectionObserver === 'function') {
    const visibility = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting && !panel.hidden) togglePanel(false);
    });
    visibility.observe(header);
  }
  draw();
  $('.island-tools').hidden = false;
})().catch(() => { /* Keep the CSS landscape and hide controls when terrain is unavailable. */ });
