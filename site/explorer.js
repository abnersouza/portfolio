// GLO-30 from scripts/terrain.py. One arc second at 27.6° S.
const W = 961, H = 1777, east = .887, vertical = 5 * 2.25 / 30.88;

export async function load(canvas,image) {
  await image.decode();
  if (image.naturalWidth !== W || image.naturalHeight !== H) throw Error('Unexpected terrain dimensions');
  const atlas = document.createElement('canvas');
  atlas.width = W;
  atlas.height = H;
  const ctx = atlas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,0,0);
  const pixels = ctx.getImageData(0,0,W,H);
  const rgba = pixels.data;
  const height = new Uint8Array(W*H);
  for (let i=0; i<height.length; i++) height[i] = rgba[4*i];

  // Bake hillshade once. Alpha carries elevation to the contour shader.
  const gl = canvas.getContext('webgl2',{alpha:false,antialias:false});
  for (let i=0; i<height.length; i++) {
    const z = height[i];
    if (!z) { rgba[4*i+3] = 0; continue; }
    const dx = (height[i+1]-height[i-1])*.085;
    const dy = (height[i+W]-height[i-W])*.075;
    const sun = (.72+.56*dx+.41*dy)/Math.sqrt(1+dx*dx+dy*dy);
    const t = Math.sqrt(z/240);
    const shade = (sun-.72)*(.36+t*.75);
    const j = i*4;
    rgba[j] = 178-230*t+135*shade;
    rgba[j+1] = 224-176*t+133*shade;
    rgba[j+2] = 255-72*t*t+107*shade;
    rgba[j+3] = gl ? z : 255;
  }
  if (gl) return terrain(gl,rgba,height);

  // A shaded raster still supports rotation, pan and zoom without WebGL.
  ctx.putImageData(pixels,0,0);
  const fallback = canvas.getContext('2d');
  function flat({width,height,cx,cy,x,y,yaw,pitch,scale}) {
    resize(canvas,width,height,1);
    fallback.resetTransform();
    fallback.clearRect(0,0,width,height);
    fallback.translate(cx,cy);
    fallback.scale(scale,scale*Math.cos(pitch));
    fallback.rotate(yaw);
    fallback.translate(-x,y);
    fallback.scale(east,1);
    fallback.drawImage(atlas,-W/2,-H/2);
  }
  flat.flat = true;
  return flat;
}

function resize(canvas,width,height,ratio) {
  const w = Math.round(width*ratio), h = Math.round(height*ratio);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
}

function terrain(gl,rgba,heights) {
  const program = gl.createProgram();
  function attach(type,source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader,'#version 300 es\n'+source);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER,`
    layout(location=0) in vec3 grid;
    uniform vec4 axes;
    uniform vec4 frame;
    uniform vec2 origin;
    out vec2 uv;
    void main() {
      uv = (grid.xy + .5) / vec2(961.,1777.);
      vec2 d = (grid.xy - vec2(480.,888.)) * vec2(${east},-1.) - origin;
      float u = dot(d,axes.xy);
      float v = dot(d,vec2(-axes.y,axes.x));
      float z = max(grid.z-1.,0.) * ${vertical};
      vec2 plane = vec2(u, v*axes.z+z*axes.w);
      gl_Position = vec4(plane*frame.xy+frame.zw,(v*axes.w-z*axes.z)/2500.,1.);
    }`);
  attach(gl.FRAGMENT_SHADER,`
    precision highp float;
    uniform sampler2D surface;
    in vec2 uv;
    out vec4 color;
    void main() {
      vec4 texel = texture(surface,uv);
      float level = (texel.a*255.-1.)*2.25;
      float slope = max(.05,fwidth(level));
      float delta = abs(fract(level/25.+.5)-.5)*25.;
      float line = (1.-smoothstep(.0,.86,delta/slope))*(1.-smoothstep(12.,28.,slope));
      if (level < -.85) discard;
      color = vec4(mix(texel.rgb,vec3(.92,.98,1.),line*.45*step(10.,level)),1.);
    }`);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const axes = gl.getUniformLocation(program,'axes');
  const frame = gl.getUniformLocation(program,'frame');
  const origin = gl.getUniformLocation(program,'origin');
  gl.clearColor(244/255,248/255,1,1);
  gl.enable(gl.DEPTH_TEST);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  for (const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,rgba);

  // Keep static meshes on the GPU. Include coastal cells even if all corners are water.
  function mesh(step) {
    const vertices = new Int16Array((W-1)*(H-1)/step/step*18);
    let last = 0;
    function add(i,j) {
      vertices[last++] = i;
      vertices[last++] = j;
      vertices[last++] = heights[i+j*W];
    }
    for (let j=0; j<H-1; j+=step) {
      cells: for (let i=0; i<W-1; i+=step) {
        for (let y=j; y<=j+step; y++) {
          for (let x=i; x<=i+step; x++) {
            if (!heights[y*W+x]) continue;
            add(i,j); add(i,j+step); add(i+step,j);
            add(i+step,j); add(i,j+step); add(i+step,j+step);
            continue cells;
          }
        }
      }
    }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,vertices.subarray(0,last),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0,3,gl.SHORT,false,0,0);
    return {vao,count:last/3};
  }
  const coarse = mesh(12);
  let medium, full;
  return function draw({width,height,cx,cy,x,y,yaw,pitch,scale,zoom},moving) {
    const preview = zoom > 1.7 ? (medium ||= mesh(6)) : coarse;
    const {vao,count} = moving ? preview : (full ||= mesh(3));
    // Bound fragment and compositing costs even on dense, large displays.
    const ratio = moving ? Math.min(1,Math.sqrt(450000/(width*height)))
      : Math.min(devicePixelRatio,2,Math.sqrt(3500000/(width*height)));
    resize(gl.canvas,width,height,ratio);
    gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(axes,Math.cos(yaw),Math.sin(yaw),Math.cos(pitch),Math.sin(pitch));
    gl.uniform4f(frame,2*scale/width,2*scale/height,2*cx/width-1,1-2*cy/height);
    gl.uniform2f(origin,x,y);
    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLES,0,count);
  };
}
