import { useEffect, useRef } from 'react';

const VERT = `
attribute vec2 p;
void main(){ gl_Position = vec4(p, 0.0, 1.0); }
`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uSeed;

float hash(vec2 p){
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i), b = hash(i + vec2(1,0));
  float c = hash(i + vec2(0,1)), d = hash(i + vec2(1,1));
  return mix(mix(a,b,f.x), mix(c,d,f.x), f.y);
}
float fbm(vec2 p){
  float v = 0.0, a = 0.5;
  mat2 r = mat2(0.8, 0.6, -0.6, 0.8);
  for(int i = 0; i < 5; i++){
    v += a * noise(p);
    p = r * p * 2.02;
    a *= 0.5;
  }
  return v;
}
void main(){
  vec2 uv = gl_FragCoord.xy / uRes.xy;
  vec2 q = uv * vec2(uRes.x / uRes.y, 1.0);
  float t = uTime * 0.05 + uSeed;
  float n1 = fbm(q * 1.6 + vec2(t, -t * 0.7));
  float n2 = fbm(q * 2.4 - vec2(t * 0.6, t * 0.4) + n1);
  float n3 = fbm(q * 3.2 + vec2(-t * 0.3, t * 0.5) + n2 * 0.8);

  vec3 cream   = vec3(0.992, 0.980, 0.945);   /* #FDFB warm white */
  vec3 peach   = vec3(1.000, 0.882, 0.706);   /* #FFE1B4 peachy hero overlay */
  vec3 yellow  = vec3(1.000, 0.870, 0.000);   /* #FFDE00 brand yellow */
  vec3 orange  = vec3(1.000, 0.588, 0.106);   /* #FF961B orange accent */
  vec3 deep    = vec3(0.141, 0.122, 0.125);   /* #241F20 warm black */

  vec3 col = cream;
  col = mix(col, peach, smoothstep(0.30, 0.85, n1) * 0.85);
  col = mix(col, yellow, smoothstep(0.45, 0.95, n2) * 0.55);
  col = mix(col, orange, smoothstep(0.65, 1.00, n3) * 0.30);
  col = mix(col, deep, smoothstep(0.85, 1.10, n1 * n3 * 1.6) * 0.18);

  float grain = hash(gl_FragCoord.xy + uTime) * 0.035;
  col += grain - 0.0175;
  float vig = smoothstep(1.25, 0.35, length(uv - 0.5));
  col = mix(col * 0.96, col, vig);
  gl_FragColor = vec4(col, 1.0);
}
`;

export default function Shader({ seed = 0, className = '' }: { seed?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
    if (!gl) return;

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(prog, 'uRes');
    const uTime = gl.getUniformLocation(prog, 'uTime');
    const uSeed = gl.getUniformLocation(prog, 'uSeed');
    gl.uniform1f(uSeed, seed);

    let raf = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    const resize = () => {
      const r = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(r.width * dpr));
      canvas.height = Math.max(1, Math.round(r.height * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, canvas.width, canvas.height);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const start = performance.now();
    const frame = (now: number) => {
      gl.uniform1f(uTime, (now - start) / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const onVis = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) raf = requestAnimationFrame(frame);
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVis);
      ro.disconnect();
      // контекст не теряем принудительно: StrictMode перемонтирует эффект,
      // а getContext вернёт тот же (потерянный) контекст — шейдер погаснет
    };
  }, [seed]);

  return <canvas ref={ref} className={'shader ' + className} aria-hidden="true" />;
}
