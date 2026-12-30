/** What every piece draws on, and the little WebGL two of them share. */
export type Surface = CanvasRenderingContext2D;

/** Where a place on the surface is in its own pixels. A surface may be moved and scaled, but not turned. */
export function placed(surface: Surface, x: number, y: number, size: number): { x: number; y: number; size: number } {
  const { a, d, e, f } = surface.getTransform();
  return { x: a * x + e, y: d * y + f, size: a * size };
}

/** Copies the lower left of a WebGL canvas, where it draws, onto the surface, pixel for pixel. */
export function blit(surface: Surface, from: HTMLCanvasElement | OffscreenCanvas, width: number, height: number, x: number, y: number, wide = width, high = height): void {
  surface.save();
  surface.resetTransform();
  surface.drawImage(from, 0, from.height - height, width, height, x, y, wide, high);
  surface.restore();
}

/**
 * One renderer for everybody, because a browser only allows a few. When the browser has taken the last one away it makes
 * a new one. Answers with nothing when there is no WebGL2 to be had.
 */
export function sharing<R extends { gl: WebGL2RenderingContext }, A extends unknown[]>(make: (gl: WebGL2RenderingContext, ...from: A) => R): (...from: A) => R | undefined {
  let shared: R | undefined, none = false;
  return (...from) => {
    if (none || shared && !shared.gl.isContextLost()) return shared;
    const gl = document.createElement('canvas').getContext('webgl2', { antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
    none = !gl;
    return shared = gl ? make(gl, ...from) : undefined;
  };
}

export const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];

export function link(gl: WebGL2RenderingContext, vertex: string, fragment: string): WebGLProgram {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(shader) ?? 'A shader is wrong');
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(program) ?? 'A shader is wrong');
  return program;
}

export const uniforms = <N extends string>(gl: WebGL2RenderingContext, program: WebGLProgram, names: readonly N[]) =>
  Object.fromEntries(names.map(name => [name, gl.getUniformLocation(program, name)])) as Record<N, WebGLUniformLocation | null>;
