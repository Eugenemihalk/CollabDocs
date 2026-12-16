import { useEffect, useRef } from 'react';

const vertexSource = `attribute vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }`;
const fragmentSource = `precision mediump float;
uniform vec2 resolution;
uniform float time;
vec3 waveAt(vec2 p, float phase) {
  float distortion = 0.18;
  float xScale = 1.85;
  float yScale = 0.48;
  float d = length(p) * distortion;
  float rx = p.x * (1.0 + d);
  float gx = p.x;
  float bx = p.x * (1.0 - d);
  return vec3(
    0.05 / max(abs(p.y + sin((rx + phase) * xScale) * yScale), 0.002),
    0.05 / max(abs(p.y + sin((gx + phase) * xScale) * yScale), 0.002),
    0.05 / max(abs(p.y + sin((bx + phase) * xScale) * yScale), 0.002)
  );
 }
void main() {
  vec2 p = (gl_FragCoord.xy * 2.0 - resolution) / min(resolution.x, resolution.y);
  vec3 wave = waveAt(p, time)
    + waveAt(p + vec2(0.0, 0.38), time + 0.9) * 0.38
    + waveAt(p - vec2(0.0, 0.38), time - 0.9) * 0.38;
  vec3 glow = 1.0 - exp(-wave * 0.65);
  vec3 color = vec3(glow.r * 0.48 + glow.b * 0.18, glow.g * 0.58, glow.b * 0.78 + glow.r * 0.18);
  float alpha = max(max(glow.r, glow.g), glow.b);
  gl_FragColor = vec4(color, alpha * 0.75);
}`;

/** Decorative only: drawing never participates in layout or user interaction. */
export default function HeroWave() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
      depth: false,
      powerPreference: 'low-power',
    });
    if (!gl) return;
    const shaders: WebGLShader[] = [];
    let program: WebGLProgram | null = null;
    let buffer: WebGLBuffer | null = null;
    const dispose = () => {
      if (buffer) gl.deleteBuffer(buffer);
      if (program) gl.deleteProgram(program);
      shaders.forEach((shader) => gl.deleteShader(shader));
    };
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) throw new Error('Shader unavailable');
      shaders.push(shader);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw new Error('Shader compilation failed');
      return shader;
    };
    try {
      const vertex = compile(gl.VERTEX_SHADER, vertexSource);
      const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource);
      program = gl.createProgram();
      if (!program) throw new Error('Program unavailable');
      gl.attachShader(program, vertex);
      gl.attachShader(program, fragment);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        throw new Error('Shader linking failed');
      gl.useProgram(program);
      buffer = gl.createBuffer();
      if (!buffer) throw new Error('Buffer unavailable');
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW,
      );
      const position = gl.getAttribLocation(program, 'position');
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    } catch {
      dispose();
      return;
    }
    const resolution = gl.getUniformLocation(program, 'resolution');
    const time = gl.getUniformLocation(program, 'time');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let visible = true;
    let elapsed = 2.4;
    let previous = 0;
    let lost = false;
    const draw = () => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(resolution, canvas.width, canvas.height);
      gl.uniform1f(time, elapsed);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };
    const stop = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      previous = 0;
    };
    const tick = (now: number) => {
      if (previous) elapsed += Math.min((now - previous) / 1000, 0.05) * 0.18;
      previous = now;
      draw();
      frame = requestAnimationFrame(tick);
    };
    const update = () => {
      stop();
      if (lost || document.hidden || !visible) return;
      draw();
      if (!motion.matches) frame = requestAnimationFrame(tick);
    };
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.round(rect.width * ratio));
      canvas.height = Math.max(1, Math.round(rect.height * ratio));
      update();
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    const intersectionObserver = new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? false;
      update();
    });
    intersectionObserver.observe(canvas);
    const contextLost = (event: Event) => {
      event.preventDefault();
      lost = true;
      stop();
    };
    canvas.addEventListener('webglcontextlost', contextLost);
    document.addEventListener('visibilitychange', update);
    motion.addEventListener('change', update);
    resize();
    return () => {
      stop();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      canvas.removeEventListener('webglcontextlost', contextLost);
      document.removeEventListener('visibilitychange', update);
      motion.removeEventListener('change', update);
      dispose();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, []);
  return (
    <div className="hero-wave" aria-hidden="true">
      <canvas ref={canvasRef} />
    </div>
  );
}
