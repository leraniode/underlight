import type { Cut, Duet } from '../brand/types.ts';
import { FRAGMENT, VERTEX } from './canvas-shader.ts';
import { limit } from './numbers.ts';
import { blit, link, placed, rgb, sharing, type Surface, uniforms } from './surface.ts';

export interface CanvasAt extends Cut {
  /** 0 is nothing, 1 is all of it. Between them it stops at a fold. */
  at: number;
  /** The part of the surface it fills. */
  x?: number;
  y?: number;
  width: number;
  height: number;
  /** 1 is full. 0.3 is quiet enough to read on. */
  light?: number;
}

export interface Canvas { draw(surface: Surface, to: CanvasAt): void }

/** The film as a whole surface. Not clear: what is behind it doesn't show. */
export function canvas({ colours: [a, b] }: Duet): Canvas {
  return {
    draw(surface, { at, x = 0, y = 0, width, height, light = 1, drift, turn, scale, reach }) {
      if (at <= 0) return;
      const start = placed(surface, x, y, 1), w = Math.round(width * start.size), h = Math.round(height * start.size), renderer = shared();
      if (w < 1 || h < 1) return;
      if (!renderer) {
        const ink = surface.createLinearGradient(x, y, x + width, y + height);
        ink.addColorStop(0, a.hex);
        ink.addColorStop(1, b.hex);
        surface.save();
        surface.globalAlpha *= light;
        surface.fillStyle = ink;
        surface.fillRect(x, y, width, height);
        surface.restore();
        return;
      }
      const { gl, at: to } = renderer;
      gl.canvas.width = Math.max(gl.canvas.width, w);
      gl.canvas.height = Math.max(gl.canvas.height, h);
      gl.viewport(0, 0, w, h);
      gl.uniform2f(to.uRes, w, h);
      gl.uniform1f(to.uT, drift);
      gl.uniform1f(to.uLight, light);
      gl.uniform1f(to.uScale, scale);
      gl.uniform1f(to.uTurn, turn);
      gl.uniform1f(to.uEnd, limit(at) * reach);
      gl.uniform3f(to.uA, ...rgb(a.hex));
      gl.uniform3f(to.uB, ...rgb(b.hex));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      blit(surface, gl.canvas, w, h, Math.round(start.x), Math.round(start.y));
    },
  };
}

// a page that has no canvas leaves all of this out
const shared = /* @__PURE__ */ sharing(gl => {
  const program = link(gl, VERTEX, FRAGMENT), corner = gl.getAttribLocation(program, 'a');
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  return { gl, at: uniforms(gl, program, ['uRes', 'uT', 'uLight', 'uScale', 'uTurn', 'uEnd', 'uA', 'uB'] as const) };
});
