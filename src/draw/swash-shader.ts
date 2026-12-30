/** What both shaders are told. Lengths are in parts of the shorter side of the surface. */
const HEAD = `precision highp float;
out vec4 o;
uniform vec2 uRes, uHalf;
uniform float uT;              // how far the sheets have drifted
uniform float uBand;           // 0 the corners, 1 along the top and the bottom
uniform float uSide;           // how far the quiet, one-sided version reaches in. 0 is off
uniform float uReach;          // 1 fills the corners, less keeps clear of what is between them
uniform vec3 uA, uB;
uniform float uIn;             // 0 the film, 1 the lines it's made of
// lines one pixel wide at every whole number
float lines(float x){ return 1. - smoothstep(.5, 1.3, abs(fract(x + .5) - .5)/max(fwidth(x), 1e-5)); }
float hash(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056, .00583715)))); }`;

const sheets = (soft: string, edge: string) => `
// one corner: thin sheets of clear film, each lit along its fold and clear behind it
vec4 sheets(vec2 p, vec3 tone, vec3 tone2, float seed, float px){
  vec2 q = p - vec2(-uHalf.x, uHalf.y);
  float wide = clamp((uHalf.x/uHalf.y - .6), 0., 1.);
  float an = mix(mix(.78, .56, wide), 0., uBand);
  bool quiet = uSide > 0.;
  if (quiet) an = 1.02;
  vec2 along = vec2(cos(an), sin(an)), into = vec2(sin(an), -cos(an));
  float u = dot(q, along), v = dot(q, into);
  float k = mix(mix(5.6, 4.7, wide), 6.2831*mix(.9, 1.25, wide)/(2.*uHalf.x), uBand);
  if (quiet) k = 6.2831*.52/(2.*uHalf.y);
  vec3 col = vec3(0.); float al = 0.;
  const int N = 4;
  // the body of water bends slowly, so no two edges run parallel for long
  if (!quiet) u += .05*sin(v*5. + uT*.11 + seed);
  for (int i = 0; i < N; i++) {
    float f = float(i)/float(N - 1);                    // 0 the outer sheet, 1 the one nearest the corner
    float ph = seed + .55*sin(uT*.21 + seed) + uT*mix(.015, .09, uBand) - f*1.15;   // sways, so the ~ holds its shape
    float amp = mix(.118, .048, uBand)*(1. + .15*f);
    float base = mix(mix(.50, .20, f), mix(.165, .06, f), uBand);
    if (quiet) { amp = uSide*mix(.10, .13, f); base = uSide*mix(.90, .34, f); }
    if (!quiet) { base *= uReach; amp *= mix(1., uReach, .6); }
    vec3 tn = mix(tone, tone2, quiet ? f : 0.);
    float x = k*u + ph;
    float w = sin(x) + .20*sin(1.9*x + 2.*f + seed);
    float dw = (cos(x) + .38*cos(1.9*x + 2.*f + seed))*k*amp;
    float d = (base + amp*w - v)/sqrt(1. + dw*dw);
    // each fold turns from edge-on (thin, bright) to face-on (wide, clear) along its length
    float turn = .5 + .5*sin(x*.9 + 1.9*f + seed*1.3 + uT*.17);
    turn = turn*turn*(3. - 2.*turn);
    if (quiet) turn = mix(.45, .85, turn);
    float soft = ${soft};
    float edge = ${edge};
    float t = max(d, 0.);
    float wd = mix(.040, .155, turn)*(quiet ? 1.7*uSide : 1. - .5*uBand);
    float g = t/wd;
    float lit = exp(-g*g*.9 - g*.35);                                    // light held at the fold, clear behind
    float core = exp(-t/mix(.0045, .03, turn))*(1. - turn*.86);   // the slick line itself
    float back = exp(-pow((g - 1.5)/.55, 2.))*.13;               // light that went through and came back
    float L = min(lit*mix(1., .86, f)*mix(1., .80, turn) + back*.8, 1.)*edge;
    vec3 c = tn*L;
    c = max(mix(vec3(dot(c, vec3(.30, .59, .11))), c, 1. + .26*(1. - L)), 0.);   // dimmed tones keep their saturation
    c = mix(c, mix(tn, vec3(1.), .42), core*edge*mix(.85, .5, f));
    if (uIn > 0.) {                                      // a line along every fold, and thin ones across it to the next
      float ln = 1. - smoothstep(.6, 1.6, abs(d)/max(fwidth(d), 1e-5));
      c = mix(c, tn*max(ln, lines(u*16.)*step(0., d)*exp(-t*9.)*.5), uIn);
      L = mix(L, max(c.r, max(c.g, c.b)), uIn); core *= 1. - uIn;
    }
    float a = clamp(max(L, core*edge), 0., 1.);          // a full fold covers what is under it, so tones never add up past themselves
    col = c + col*(1. - a);
    al = a + al*(1. - a);
  }
  return vec4(col, al);
}`;

export const PLAIN_VERTEX = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

/** The corners, or the whole mark while it appears. */
export const PLAIN = `#version 300 es
${HEAD}
uniform float uGrow;           // 0 there are no sheets, 1 there are
uniform vec3 uMark;            // x, y and size
uniform float uForm;           // how much of the mark is there
uniform sampler2D uEdge;       // how far every place is from the mark's edge
${sheets('mix(px*1.2, .02, turn*turn*.8*f)', 'smoothstep(-soft, soft, d)')}
vec4 mark(vec2 p, float px){
  if (uForm <= 0.) return vec4(0.);
  vec2 m = (p - uMark.xy)/uMark.z, c = clamp(m, -.74, .74);
  float d = (texture(uEdge, vec2(c.x, -c.y)/1.5 + .5).r + length(m - c))*uMark.z, blur = px*.75 + (1. - uForm)*.03;
  float g = clamp(((m.x + .30)*.64 + (.30 - m.y)*.52)/.68, 0., 1.);
  return vec4(mix(uA, uB, g), 1.)*smoothstep(blur, -blur, d + (1. - uForm)*.05)*uForm;
}
void main(){
  float s = min(uRes.x, uRes.y), px = 1./s; vec2 p = (gl_FragCoord.xy - .5*uRes)/s;
  vec4 a = uGrow > 0. ? sheets(p, uA, uB, 2.4, px) : vec4(0.), b = uGrow <= 0. || uSide > 0. ? vec4(0.) : sheets(-p, uB, uA, 3.3, px);
  vec3 c = min(a.rgb + b.rgb, 1.); float al = max(a.a, b.a);
  c += (hash(gl_FragCoord.xy) - .5)/255.*1.5*step(.001, al);   // no banding
  vec4 mk = mark(p, px); c = mk.rgb + c*(1. - mk.a); al = mk.a + al*(1. - mk.a);
  o = vec4(max(c, 0.), clamp(max(al, max(c.r, max(c.g, c.b))), 0., 1.));
}`;

/**
 * The mark and the corners are one film. The mark is two whole sheets lying on each other, and one goes to each corner.
 * Every point knows its place in both, and travels from one to the other. Nothing is cut or swapped, so nothing tears.
 */
export const OPENING_VERTEX = `#version 300 es
in vec2 aP, aQ, aM; in vec2 aK; uniform vec2 uHalf; out vec2 q, m; out float k, rim; void main(){ q = aQ; m = aM; k = aK.x; rim = aK.y; gl_Position = vec4(aP/uHalf, 0., 1.); }`;

export const OPENING = `#version 300 es
${HEAD}
in vec2 q, m; in float k, rim; uniform float uSg;
${sheets('max(px*1.2, .02*turn*turn*.8*f)', 'i == 0 ? 1. : smoothstep(-soft, soft, d)')}   // the sheet itself ends where its outer fold does
void main(){
  float px = max(1./min(uRes.x, uRes.y), .7*length(vec2(length(dFdx(q)), length(dFdy(q)))));
  vec4 c = uSg < 0. ? sheets(q, uA, uB, 2.4, px) : sheets(q, uB, uA, 3.3, px);
  vec3 whole = mix(mix(uA, uB, clamp(((m.x + .30)*.64 + (m.y + .30)*.52)/.68, 0., 1.)), uSg < 0. ? uA : uB, smoothstep(.0, .5, k));
  float f = 1. - smoothstep(.08, .62, k), cov = rim > .9999 ? 1. : clamp(rim/max(fwidth(rim), 1e-4), 0., 1.);
  float al = mix(clamp(max(c.a, max(c.r, max(c.g, c.b))), 0., 1.), 1., f), net = max(max(lines(q.x*16.), lines(q.y*16.))*.45, 1. - smoothstep(1., 2., rim/max(fwidth(rim), 1e-4)));
  whole *= mix(1., net, uIn); al = mix(al, mix(al, net, f), uIn);
  vec3 rgb = mix(c.rgb, whole, f) + (hash(gl_FragCoord.xy) - .5)/255.*1.5*step(.001, al);
  o = vec4(max(rgb, 0.), al)*cov;
}`;
