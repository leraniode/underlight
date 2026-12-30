export const VERTEX = `#version 300 es
in vec2 aP; in vec3 aM; uniform vec2 uRes, uAt; out vec3 m;
void main(){ m = aM; vec2 q = (aP + uAt)/uRes*2. - 1.; gl_Position = vec4(q.x, -q.y, 0., 1.); }`;

/** m is how far along the strip in folds, how far across from -1 to 1, and how far along the duet. */
export const FRAGMENT = `#version 300 es
precision highp float; in vec3 m; out vec4 o;
uniform vec3 uA, uB; uniform float uT, uLean, uWave, uShade, uLight, uIn, uWire; uniform vec2 uOver;
void main(){
  float s = m.x, v = m.y, px = fwidth(v)*1.1; vec3 tn = mix(uA, uB, clamp(m.z, 0., 1.));
  // the folds: a bright edge, then the film turns away from the light until the next one
  float f = s + uWave*sin(s*.65 + v*.5) + .10*sin(s*1.54 - v*.9 + 1.) + v*uLean - uT, w = max(fwidth(f), 1e-5), u = fract(f), n = floor(f), deep = uShade*(.7 + fract(sin(n*12.9)*43758.5));
  float L = mix(1.06, deep, pow(smoothstep(0., 1., u), .72)), edge = smoothstep(1. - 1.6*w, 1., u); L = mix(L, 1.06, edge);
  float tip = uOver.x > .7 ? 1. - smoothstep(.04, min(.36, uOver.x*.2), min(s + .04, uOver.x - s)) : 0.; L = mix(L, .74, tip*.85);   // a fold never breaks right at a tip
  float hi = (exp(-u*u*420.)*uLight*(1. - edge) + edge*uLight)*(1. - tip); vec3 c = mix(tn*min(L, 1.), vec3(1.), hi*.62); c *= mix(.80, 1., smoothstep(1., .55, abs(v)));
  float a = smoothstep(1. + px*.5, 1. - px*.5, abs(v));
  if (uOver.y > 0.) a *= 1. - smoothstep(uOver.x - uOver.y, uOver.x, s);   // a line that closes on itself: its end melts into its start
  // seen inside: the same strip as the lines it is drawn with
  if (uIn > 0.) {
    float g1 = abs(fract(s*uWire + .5) - .5)/max(fwidth(s*uWire), 1e-5), g2 = abs(fract((v + 1.)*2. + .5) - .5)/max(fwidth(v*2.), 1e-5);
    float ln = max(1. - smoothstep(.4, 1.3, g1), (1. - smoothstep(.4, 1.3, g2))*step(px*.5, 1.)), rim = smoothstep(1. - px*2.2, 1. - px*.8, abs(v)), mid = 1. - smoothstep(.6, 1.6, abs(v)/max(fwidth(v), 1e-5));
    float la = clamp(ln*.42 + rim + mid*.9, 0., 1.); vec4 wire = vec4(mix(tn, vec3(1.), .18)*la + tn*.05, la + .05)*a;
    o = mix(vec4(c*a, a), wire, uIn); return;
  }
  o = vec4(c*a, a);
}`;
