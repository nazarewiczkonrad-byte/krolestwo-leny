/**
 * Królestwo Leny v11.3 — Silnik WebGL Chroma-Key dla żywych pętli wideo (green / magenta)
 * 60 fps | Dominancja kanału + despill + miękki edgeMask (zero ostrej ramki!) | 100% muted
 */

const VERT_SRC = `
  attribute vec2 a_pos;
  attribute vec2 a_uv;
  varying vec2 v_uv;
  void main() {
    v_uv = a_uv;
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

// Wycinanie po dominancji kanału + despill + łagodne wygaszenie samej krawędzi klatki (zero ramki!)
const FRAG_GREEN = `
  precision mediump float;
  uniform sampler2D u_tex;
  uniform float u_keyLow;
  uniform float u_keyHigh;
  varying vec2 v_uv;
  void main() {
    vec4 c = texture2D(u_tex, v_uv);
    float maxRB = max(c.r, c.b);
    float spill = c.g - maxRB;
    float alpha = 1.0 - smoothstep(u_keyLow, u_keyHigh, spill);
    float cleanG = min(c.g, mix(c.g, maxRB * 0.96, smoothstep(0.02, 0.16, spill)));
    vec2 e = min(v_uv, 1.0 - v_uv);
    float edgeMask = smoothstep(0.0, 0.022, e.x) * smoothstep(0.0, 0.022, e.y);
    alpha *= edgeMask;
    gl_FragColor = vec4(vec3(c.r, cleanG, c.b) * alpha, alpha);
  }
`;

const FRAG_MAGENTA = `
  precision mediump float;
  uniform sampler2D u_tex;
  uniform float u_keyLow;
  uniform float u_keyHigh;
  varying vec2 v_uv;
  void main() {
    vec4 c = texture2D(u_tex, v_uv);
    float minRB = min(c.r, c.b);
    float spill = minRB - c.g;
    float alpha = 1.0 - smoothstep(u_keyLow, u_keyHigh, spill);
    float cleanR = mix(c.r, min(c.r, c.g * 1.08), smoothstep(0.04, 0.18, spill));
    float cleanB = mix(c.b, min(c.b, c.g * 1.08), smoothstep(0.04, 0.18, spill));
    vec2 e = min(v_uv, 1.0 - v_uv);
    float edgeMask = smoothstep(0.0, 0.022, e.x) * smoothstep(0.0, 0.022, e.y);
    alpha *= edgeMask;
    gl_FragColor = vec4(vec3(cleanR, c.g, cleanB) * alpha, alpha);
  }
`;

function compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function makeProgram(gl, fragSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

/**
 * Tworzy odtwarzacz Chroma-Key na podanym elemencie <canvas>.
 */
export function createChromaVideoLayer(canvas, {
  src,
  keyColor = 'green',
  keyLow = 0.08,
  keyHigh = 0.24,
  loop = true,
  onReady = null,
  onError = null
} = {}) {
  if (!canvas || !src) return null;

  let gl = null;
  try {
    gl = canvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
      powerPreference: 'default',
      preserveDrawingBuffer: true
    }) || canvas.getContext('experimental-webgl', { alpha: true, premultipliedAlpha: true });
  } catch {
    gl = null;
  }
  if (!gl) {
    onError?.();
    return null;
  }

  const prog = makeProgram(gl, keyColor === 'magenta' ? FRAG_MAGENTA : FRAG_GREEN);
  if (!prog) {
    onError?.();
    return null;
  }

  gl.useProgram(prog);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const verts = new Float32Array([
    -1, -1, 0, 0,
     1, -1, 1, 0,
    -1,  1, 0, 1,
     1,  1, 1, 1
  ]);
  const vbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);

  const locPos = gl.getAttribLocation(prog, 'a_pos');
  const locUv = gl.getAttribLocation(prog, 'a_uv');
  gl.enableVertexAttribArray(locPos);
  gl.vertexAttribPointer(locPos, 2, gl.FLOAT, false, 16, 0);
  gl.enableVertexAttribArray(locUv);
  gl.vertexAttribPointer(locUv, 2, gl.FLOAT, false, 16, 8);

  gl.uniform1i(gl.getUniformLocation(prog, 'u_tex'), 0);
  gl.uniform1f(gl.getUniformLocation(prog, 'u_keyLow'), keyLow);
  gl.uniform1f(gl.getUniformLocation(prog, 'u_keyHigh'), keyHigh);

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  const video = document.createElement('video');
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.loop = loop;
  video.preload = 'auto';
  video.crossOrigin = 'anonymous';
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  video.setAttribute('webkit-playsinline', '');

  let destroyed = false;
  let ready = false;
  let visible = true;
  let lastVideoTime = -1;
  let hasDrawnFrame = false;

  const fitCanvasToVideo = () => {
    const vw = video.videoWidth || 0;
    const vh = video.videoHeight || 0;
    if (!vw || !vh) return;
    const maxDim = 720;
    const scale = Math.min(1, maxDim / Math.max(vw, vh));
    const cw = Math.max(2, Math.round(vw * scale));
    const ch = Math.max(2, Math.round(vh * scale));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    // Ustawienie CSS aspectRatio gwarantuje zero zniekształceń i zero ucinania!
    const ar = vw / vh;
    canvas.style.aspectRatio = `${vw} / ${vh}`;
    if (ar >= 1) {
      // Kadr poziomy / kwadratowy — dopasuj szerokość proporcjonalnie
      canvas.style.width = `${Math.round(ar * 100)}%`;
      canvas.style.height = '100%';
    } else {
      // Kadr pionowy (9:16) — pełna wysokość, szerokość proporcjonalna
      canvas.style.width = 'auto';
      canvas.style.height = '100%';
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
  };

  const renderFrame = (force = false) => {
    if (destroyed || !ready || !visible) return;
    if (video.readyState < 2 || !video.videoWidth) return;
    if (!force && video.currentTime === lastVideoTime && hasDrawnFrame) return;
    lastVideoTime = video.currentTime;
    try {
      fitCanvasToVideo();
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!hasDrawnFrame) {
        hasDrawnFrame = true;
        onReady?.({ width: video.videoWidth, height: video.videoHeight });
      }
    } catch {
      /* ignore transient decode frame */
    }
  };

  const onCanPlay = () => {
    if (destroyed) return;
    ready = true;
    const pp = video.play();
    if (pp && typeof pp.catch === 'function') pp.catch(() => {});
    renderFrame(true);
  };
  const onErrorEvt = () => {
    if (destroyed) return;
    ready = false;
    onError?.();
  };
  const onVis = () => {
    if (destroyed) return;
    if (document.hidden) video.pause();
    else if (ready && visible) {
      const pp = video.play();
      if (pp && typeof pp.catch === 'function') pp.catch(() => {});
    }
  };

  video.addEventListener('loadeddata', onCanPlay);
  video.addEventListener('canplay', onCanPlay);
  video.addEventListener('error', onErrorEvt);
  document.addEventListener('visibilitychange', onVis);
  video.src = src;
  video.load();

  return {
    tick: () => renderFrame(false),
    isReady: () => ready && hasDrawnFrame,
    setVisible(v) {
      visible = Boolean(v);
      if (visible && ready && !document.hidden) {
        const pp = video.play();
        if (pp && typeof pp.catch === 'function') pp.catch(() => {});
        renderFrame(true);
      } else if (!visible) {
        video.pause();
      }
    },
    restart() {
      if (destroyed || !ready) return;
      try { video.currentTime = 0; } catch { /* ignore */ }
      const pp = video.play();
      if (pp && typeof pp.catch === 'function') pp.catch(() => {});
      renderFrame(true);
    },
    drawToCtx(ctx, dx, dy, dw, dh) {
      if (!ctx || !hasDrawnFrame || !canvas.width || !canvas.height) return false;
      const ar = canvas.width / canvas.height;
      let rw = dw; let rh = dw / ar;
      if (rh > dh) { rh = dh; rw = dh * ar; }
      ctx.drawImage(canvas, dx + (dw - rw) / 2, dy + (dh - rh), rw, rh);
      return true;
    },
    destroy() {
      destroyed = true;
      ready = false;
      document.removeEventListener('visibilitychange', onVis);
      video.removeEventListener('loadeddata', onCanPlay);
      video.removeEventListener('canplay', onCanPlay);
      video.removeEventListener('error', onErrorEvt);
      try { video.pause(); video.removeAttribute('src'); video.load(); } catch { /* ignore */ }
      try { gl.deleteTexture(tex); gl.deleteBuffer(vbo); gl.deleteProgram(prog); } catch { /* ignore */ }
    }
  };
}
