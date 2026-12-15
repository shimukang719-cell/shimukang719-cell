(() => {
  const canvas = document.getElementById('water');
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return;

  const vertex = `
    attribute vec2 position;
    void main() { gl_Position = vec4(position, 0., 1.); }
  `;
  const fragment = `
    precision highp float;
    uniform sampler2D noiseMap;
    uniform vec2 size;
    uniform float t;
    uniform vec3 touch;
    uniform float wide;

    vec2 sea(vec2 p) {
      vec2 i = floor(p);
      vec2 a = fract(p);
      a = a*a*(3.-2.*a);
      return texture2D(noiseMap, (i + a + 0.5)/256.).rg - 0.5;
    }
    vec2 project(vec2 uv) {
      return (uv-0.5)*vec2(max(size.x/size.y,0.93),3.92)/(1.34-uv.y*0.68);
    }

    // Disturb the surface normal with travelling, dispersive waves.
    vec2 drop(vec2 p, float time, float scale) {
      float r = length(p) / scale;
      float phase = pow(r+0.001, 0.86)*44.0 - time*1.72;
      float wave = sin(phase) - 0.24*sin(phase*2.0+0.65);
      float envelope = (0.84+0.16*cos(phase*0.28 + time*0.19))*smoothstep(0.,0.034,r);
      return wave * envelope * p/max(0.0001,length(p)) * (0.185/(1.0+r*r*5.2));
    }

    float gaussian(float val) {return exp(-val*val);}
    void main() {
      vec2 uv = gl_FragCoord.xy / size;
      uv.y = 1.-uv.y;
      vec2 p = project(uv);
      vec2 d = vec2(t*0.09,t*0.04);
      mat2 rot = mat2(0.76, 0.65, -0.65, 0.76);
      vec2 broad = sea(p*5.0 + d);
      vec2 medium = sea(rot*p*12. - 1.1*d);
      vec2 fine = sea(p*vec2(20.,36.) + d*2.3);
      vec2 light = sea(rot*p*vec2(57.,63.) - d*1.7);
      vec2 small = sea(p*vec2(105.,145.) + d*4.2);

      float landscape = wide;
      vec2 center = mix(vec2(.038,.09),vec2(.137, .551),landscape);
      vec2 offset = p-project(center);
      float R = length(offset);
      float nearRing = 1.-smoothstep(.025,.68,R);
      vec2 distortion = 0.025*broad + 0.008*medium + 0.0025*fine;
      vec2 waves = broad * 0.054 + medium * 0.036 + fine * 0.028 + light*0.018 + small*0.011;
      waves *= (1.-.91*nearRing);
      p += distortion*(1.-.96*nearRing);
      waves += drop(p-project(center), t+1.6, 1.24);
      waves += drop(p-project(vec2(0.916,0.962)), t+3.1, 2.12)*.76;
      waves += drop(p-project(vec2(1.11,0.099)), t+2., 1.91)*0.9;
      waves += drop(p-project(vec2(-.04,-.085)), t+0.4, 2.33)*0.64;
      // A tap adds a short ripple expanding from the point of contact.
      float age = t-touch.z;
      if (age < 3.2) {
        vec2 delta = p-project(touch.xy);
        float r = length(delta);
        float s = r-age*.44;
        float pulse = gaussian(s*7.) * smoothstep(0.,.1,age) * (1.-smoothstep(.2,3.2,age));
        waves += delta / max(.002,r) * (.135*pulse*sin(s*78.));
      }
      vec2 ray = vec2((uv.x-.5)*0.19, (uv.y-.5)*0.093) + 2.0*waves;
      float sun = gaussian((ray.x-0.09)*3.9);
      float y = ray.y + 0.014*sin(25.*ray.x) + 0.002*sin(94.*ray.x);
      float sky = smoothstep(0.0,0.29,-y);
      float rim = gaussian((y+0.208)*11.);
      float sparkles = gaussian((y+0.212)*38.);
      vec3 color = vec3(0.007,0.036,0.115) + vec3(0.017,0.09,0.16)*gaussian((y+0.07)*6.5);
      color += vec3(0.15,0.38,0.5)*sky*(sun*0.35+0.65);
      color += vec3(0.21,0.32,0.365)*rim*(0.6+0.4*sun);
      color += vec3(0.82,0.93,1.)*sparkles*(0.1+0.9*sun);
      color += gaussian((y-.173)*15.)*vec3(1.,0.704,0.354)*gaussian((ray.x+.14)*9.);
      color += vec3(0.1,0.27,0.44)*smoothstep(0.044,0.245,y);
      color += vec3(0.65,0.79,0.89)*gaussian((y-.215)*36.)*gaussian((ray.x-0.18)*13.);
      color += vec3(0.92,0.86,0.61)*gaussian((y-.157)*58.)*gaussian((ray.x+0.12)*38.);
      vec2 edge = abs(uv-.5)*2.;
      float edgeX = smoothstep(mix(0.78,0.34,landscape),1.0,edge.x);
      float edgeY = smoothstep(mix(0.68,0.44,landscape),1.0,edge.y);
      float shade = max(edgeX,edgeY)*(.52+.33*landscape);
      float centerShade = smoothstep(.19,.37,abs(uv.x-.5)) * landscape;
      shade *= max(.56,centerShade);
      shade = max(shade, nearRing * 1.07);
      shade *= mix(1., 0.53+0.47*centerShade,landscape);
      vec3 base = mix(vec3(0.018,0.06,0.12),vec3(0.028,0.101,0.179),1.-uv.y);
      color = mix(base, color, 0.08+0.71*shade);
      color += vec3(.015,.09,.16)*gaussian((uv.y-.16)*2.0)*gaussian((uv.x-.91)*3.);
      color += vec3(.036,.105,.17)*gaussian((uv.y-.46)*4.)*gaussian((uv.x-.075)*4.);

      color += 0.018*(texture2D(noiseMap,gl_FragCoord.xy/256.).b-.5);

      gl_FragColor = vec4(color,1.);
    }
  `;
  const program=gl.createProgram();
  function attach(type, source) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER,vertex);
  attach(gl.FRAGMENT_SHADER,fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) return;
  gl.useProgram(program);
  const position=gl.getAttribLocation(program,'position');
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
  const data = new Uint8Array(256*256*4);
  let seed = 193;
  for (let i=0;i<data.length;i++) {
    seed=(Math.imul(seed,1664525)+1013904223)|0;
    data[i]=seed>>>24;
  }
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  const time=gl.getUniformLocation(program,'t');
  const size=gl.getUniformLocation(program,'size');
  const wide=gl.getUniformLocation(program,'wide');
  const touch=gl.getUniformLocation(program,'touch');
  const compact = matchMedia('(max-width: 950px), (max-aspect-ratio: 4/5)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  gl.uniform3f(touch,0,0,-10);
  let last=0, elapsed=0, frame;
  let budget=1760000, slowFrames=0;
  function paint(now) {
    if (now-last>32 || !last) {
      // Lower the drawing resolution if software rendering can't sustain 20 fps.
      if (last && !reduced.matches && budget > 400000) {
        slowFrames = now-last > 54 ? slowFrames+1 : Math.max(0,slowFrames-1);
        if (slowFrames >= 8) {
          budget=Math.max(400000,Math.min(budget,canvas.width*canvas.height)*0.55);
          return resize();
        }
      }
      if(last) elapsed+=Math.min(0.1,(now-last)/1000)*0.8;
      last=now;
      gl.uniform1f(time,elapsed);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
    if (!reduced.matches && !document.hidden) frame=requestAnimationFrame(paint);
  }
  function resize(){
    cancelAnimationFrame(frame);
    const w=canvas.clientWidth, h=canvas.clientHeight;
    const density=Math.min(window.devicePixelRatio || 1,Math.sqrt((reduced.matches ? 1760000 : budget)/(w*h)));
    canvas.width=Math.round(w*density);
    canvas.height=Math.round(h*density);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform2f(size,canvas.width,canvas.height);
    gl.uniform1f(wide,compact.matches ? 0 : 1);
    last=slowFrames=0;
    paint(performance.now());
  }
  window.addEventListener('pointerdown', event => {
    if (reduced.matches || event.button !== 0 || event.target.closest('figure, a')) return;
    gl.uniform3f(touch, event.clientX/canvas.clientWidth, event.clientY/canvas.clientHeight, elapsed);
  }, {passive:true});
  canvas.addEventListener('webglcontextlost', () => {
    cancelAnimationFrame(frame);
    canvas.classList.remove('active');
  });
  window.addEventListener('resize',resize);
  document.addEventListener('visibilitychange',resize);
  reduced.addEventListener?.('change',resize);
  resize();
  canvas.classList.add('active');
})();
