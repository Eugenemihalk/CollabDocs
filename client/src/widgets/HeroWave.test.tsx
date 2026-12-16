// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import HeroWave from './HeroWave';
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
function environment(reduced = false) {
  const gl = {
    createShader: vi.fn(() => ({})),
    shaderSource: vi.fn(),
    compileShader: vi.fn(),
    getShaderParameter: vi.fn(() => true),
    createProgram: vi.fn(() => ({})),
    attachShader: vi.fn(),
    linkProgram: vi.fn(),
    getProgramParameter: vi.fn(() => true),
    useProgram: vi.fn(),
    createBuffer: vi.fn(() => ({})),
    bindBuffer: vi.fn(),
    bufferData: vi.fn(),
    getAttribLocation: vi.fn(() => 0),
    enableVertexAttribArray: vi.fn(),
    vertexAttribPointer: vi.fn(),
    getUniformLocation: vi.fn(() => ({})),
    viewport: vi.fn(),
    uniform2f: vi.fn(),
    uniform1f: vi.fn(),
    drawArrays: vi.fn(),
    deleteBuffer: vi.fn(),
    deleteProgram: vi.fn(),
    deleteShader: vi.fn(),
    getExtension: vi.fn(() => ({ loseContext: vi.fn() })),
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    gl as unknown as WebGLRenderingContext,
  );
  vi.spyOn(
    HTMLCanvasElement.prototype,
    'getBoundingClientRect',
  ).mockReturnValue({ width: 400, height: 200 } as DOMRect);
  const resizeDisconnect = vi.fn(),
    intersectionDisconnect = vi.fn();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = vi.fn();
      disconnect = resizeDisconnect;
    },
  );
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe = vi.fn();
      disconnect = intersectionDisconnect;
    },
  );
  vi.stubGlobal('matchMedia', () => ({
    matches: reduced,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  const raf = vi.fn(() => 23),
    cancel = vi.fn();
  vi.stubGlobal('requestAnimationFrame', raf);
  vi.stubGlobal('cancelAnimationFrame', cancel);
  return { gl, raf, cancel, resizeDisconnect, intersectionDisconnect };
}
describe('decorative WebGL wave', () => {
  it('draws a static frame for reduced motion and disposes graphics resources', () => {
    const { gl, raf, resizeDisconnect, intersectionDisconnect } =
      environment(true);
    const { unmount } = render(<HeroWave />);
    expect(gl.drawArrays).toHaveBeenCalledOnce();
    expect(raf).not.toHaveBeenCalled();
    unmount();
    expect(gl.deleteBuffer).toHaveBeenCalledOnce();
    expect(gl.deleteProgram).toHaveBeenCalledOnce();
    expect(gl.deleteShader).toHaveBeenCalledTimes(2);
    expect(resizeDisconnect).toHaveBeenCalledOnce();
    expect(intersectionDisconnect).toHaveBeenCalledOnce();
  });
  it('cancels the animation on unmount and caps render resolution', () => {
    const { raf, cancel } = environment();
    vi.stubGlobal('devicePixelRatio', 3);
    const { container, unmount } = render(<HeroWave />);
    expect(raf).toHaveBeenCalledOnce();
    expect(container.querySelector('canvas')?.width).toBe(600);
    unmount();
    expect(cancel).toHaveBeenCalledWith(23);
  });
  it('keeps content usable when WebGL is unavailable', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const { container } = render(<HeroWave />);
    expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe(
      'true',
    );
  });
});
