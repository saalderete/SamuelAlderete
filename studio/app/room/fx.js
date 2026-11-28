// The live parts drawn over the baked room: the city outside the window, dust in the light, the glow
// around the lamp, and the finishing pass (bloom, tone, vignette, grain) that keeps the monitor's
// "hole" transparent so the real page behind the canvas shows through as the screen.
//
// Read the note above ENV_GLSL in room.js before changing a shader here: one "not a number" pixel in
// this picture becomes a black block once the glow pass has spread it. FALL is smoothstep() for the
// case where the value should fall from 1 to 0, which smoothstep() itself leaves undefined.

import * as THREE from "three";

const FALL = /* glsl */ `float fall(float hi, float lo, float x) { return 1.0 - smoothstep(lo, hi, x); }`;

// ------------------------------------------------------------------ the view from the window
// A picture of the Midtown skyline at dusk (tex/skyline.webp, cut by tools/make_view.py; the README
// says where it came from), drawn by view direction, not position, so it sits at infinity: when the
// camera moves, the window frame slides over a view that stays put. VIEW says where the picture
// hangs in the sky, in degrees: bearing 0 is straight at the back wall and negative is to the left,
// height 0 is the horizon. The tallest spire stands at -14.7, the middle of the window's right-hand
// pane, which is the only pane a phone shows before you look around.
// The picture stops a little above that spire and a little below the far shore. Above it the sky
// carries on, each colour falling away with height (skyFall, per picture height: red at the rate
// measured along the picture's top, green and blue a little faster, so it is dark overhead); below
// it the river does, darkening. Sideways the sampler mirrors it, further out than anywhere in the
// room can see. `beacons` are the roofs that get a red light, across and down the picture.
const VIEW = {
  left: -42.01, width: 51.15, top: 9.99, height: 14.21,
  size: [3072, 853],
  skyFall: [11.7, 1.6, 0.8],
  beacons: [[0.5339, 0.0547], [0.5988, 0.4600], [0.6725, 0.3262], [0.7271, 0.3779], [0.7805, 0.3965], [0.4750, 0.4570], [0.3565, 0.4346], [0.2794, 0.4414]],
};

const SKY_FRAG = /* glsl */ `
  precision highp float;
  varying vec3 vWorld;
  uniform sampler2D tView;
  uniform float uTime, uGain, uShape;
  uniform vec4 uView;                  // the picture's left and top edges in radians, then 1/width and 1/height
  uniform vec3 uSkyFall;
  uniform vec2 uCells;                 // shimmer cells across and down the picture
  uniform vec3 uBeacon[BEACONS];       // across, down, and when in its cycle it flashes
  const float TURN = 0.15;             // how much of the picture's foot is open water, as a part of its height
  ${FALL}
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float wave(vec2 i) { float r = hash(i); return sin(uTime * (0.9 + r * 2.3) + r * 60.0); }
  // the finishing pass's film curve run backwards: the light that it will turn into this colour
  vec3 unfilm(vec3 y) {
    y = clamp(y, 0.0, 0.93);
    vec3 a = 2.51 - 2.43 * y, b = 0.03 - 0.59 * y, c = -0.14 * y;
    return (-b + sqrt(max(b * b - 4.0 * a * c, 0.0))) / (2.0 * a);
  }
  void main() {
    vec3 d = normalize(vWorld - cameraPosition);
    float az = atan(d.x, -d.z + 1e-7), el = asin(clamp(d.y, -1.0, 1.0));
    vec2 uv = vec2((az - uView.x) * uView.z, (uView.y - el) * uView.w);    // 0..1 across and down the picture
    // Just under the picture the water is the picture's own last stretch, turned over; below that,
    // and above the picture's top, it is the row where the picture ends, softened.
    float over = max(-uv.y, 0.0), under = max(uv.y - 1.0, 0.0), past = over + max(under - TURN, 0.0);
    vec2 at = vec2(uv.x, uv.y > 1.0 ? 1.0 - min(under, TURN) : max(uv.y, 0.0));
    vec3 c = texture2D(tView, at, min(past * 60.0, 4.5)).rgb;
    vec3 wide = texture2D(tView, at, 3.5).rgb;
    c *= exp(-uSkyFall * over) * exp(-1.3 * under);
    // a small bright thing against its surroundings is a lamp: a lit window, a street light
    float lamp = smoothstep(0.06, 0.26, dot(c - wide, vec3(0.3, 0.6, 0.1))) * step(past, 0.0);
    // the air between here and there makes each one shimmer a little, in its own time
    vec2 g = uv * uCells, gi = floor(g), gf = fract(g); gf = gf * gf * (3.0 - 2.0 * gf);
    float tw = mix(mix(wave(gi), wave(gi + vec2(1.0, 0.0)), gf.x), mix(wave(gi + vec2(0.0, 1.0)), wave(gi + vec2(1.0, 1.0)), gf.x), gf.y);
    vec3 col = unfilm(pow(max(c, 0.0), vec3(2.2))) * uGain;
    col *= 1.0 + lamp * (0.55 + 0.3 * tw);
    // red lights on the roofs, flashing out of step. A light is never drawn smaller than a pixel:
    // it is spread wider and dimmer instead, so it does not sparkle as the camera drifts.
    vec2 m = vec2(1.0 - abs(mod(uv.x, 2.0) - 1.0), uv.y);                  // where the sampler's mirror puts this pixel
    float dot0 = 0.0042, rad = max(dot0, fwidth(uv.y) * 1.6);
    for (int i = 0; i < BEACONS; i++) {
      float dd = length((m - uBeacon[i].xy) * vec2(uShape, 1.0));
      float on = smoothstep(0.1, 0.9, sin(uTime * 2.3 + uBeacon[i].z));
      col += vec3(1.0, 0.07, 0.04) * fall(rad, 0.0, dd) * on * 3.0 * (dot0 * dot0) / (rad * rad);
    }
    gl_FragColor = vec4(clamp(col, 0.0, 64.0), 1.0);
  }`;

// `picture` is the texture (room.js loads it with everything else); `exposure` is the finishing
// pass's, so that the picture comes out of that pass the colours it went in with, times `gain`.
export function makeSky(meta, VERT, U, picture, exposure = 1, gain = 1) {
  const w = meta.anchors.window;
  const z = Math.min(w.min[2], w.max[2]) - 1.2;
  const geo = new THREE.PlaneGeometry(9, 7);
  geo.setAttribute("uv1", geo.getAttribute("uv"));
  const rad = Math.PI / 180;
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: SKY_FRAG, defines: { BEACONS: VIEW.beacons.length },
    uniforms: {
      uTime: U.uTime, tView: { value: picture }, uGain: { value: gain / exposure }, uShape: { value: VIEW.size[0] / VIEW.size[1] },
      uView: { value: new THREE.Vector4(VIEW.left * rad, VIEW.top * rad, 1 / (VIEW.width * rad), 1 / (VIEW.height * rad)) },
      uSkyFall: { value: new THREE.Vector3(...VIEW.skyFall) },
      uCells: { value: new THREE.Vector2(VIEW.size[0] / 7, VIEW.size[1] / 7) },
      uBeacon: { value: VIEW.beacons.map(([x, y], i) => new THREE.Vector3(x, y, i * 2.4)) },
    },
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set((w.min[0] + w.max[0]) / 2, (w.min[1] + w.max[1]) / 2 + 0.3, z);
  mesh.frustumCulled = false;
  return mesh;
}

// ------------------------------------------------------------------ dust in the light
export function makeDust(meta, U, count = 420) {
  const w = meta.anchors.window, lamp = meta.lights.lamp;
  const pos = new Float32Array(count * 3), seed = new Float32Array(count * 4);
  const wx0 = Math.min(w.min[0], w.max[0]), wx1 = Math.max(w.min[0], w.max[0]);
  const rnd = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  for (let i = 0; i < count; i++) {
    const nearLamp = i % 3 === 0;
    if (nearLamp) {
      pos[i * 3] = lamp.at[0] + (rnd() - 0.5) * 0.9; pos[i * 3 + 1] = lamp.aim[1] + rnd() * 0.55; pos[i * 3 + 2] = lamp.at[2] + (rnd() - 0.4) * 0.8;
    } else {
      pos[i * 3] = wx0 - 0.3 + rnd() * (wx1 - wx0 + 1.6); pos[i * 3 + 1] = 0.5 + rnd() * 1.9; pos[i * 3 + 2] = w.min[2] + 0.35 + rnd() * 2.6;
    }
    seed[i * 4] = rnd(); seed[i * 4 + 1] = rnd(); seed[i * 4 + 2] = rnd(); seed[i * 4 + 3] = nearLamp ? 1 : 0;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { uTime: U.uTime, uGust: U.uGust, uLampAt: { value: new THREE.Vector3(...lamp.at) }, uLampAim: { value: new THREE.Vector3(...lamp.aim) }, uLampOn: { value: 1 },
      uWin: { value: new THREE.Vector4((wx0 + wx1) / 2, (w.min[1] + w.max[1]) / 2, w.min[2], (wx1 - wx0) / 2) }, uPx: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute vec4 aSeed; uniform float uTime, uGust, uPx, uLampOn; uniform vec3 uLampAt, uLampAim; uniform vec4 uWin;
      varying vec3 vCol;
      ${FALL}
      void main() {
        vec3 p = position;
        float t = uTime * (0.05 + aSeed.x * 0.06);
        p.x += sin(t * 1.3 + aSeed.y * 40.0) * 0.16 + sin(t * 3.1 + aSeed.z * 9.0) * 0.03 * (1.0 + uGust * 6.0);
        p.y += sin(t * 0.9 + aSeed.z * 30.0) * 0.14 + mod(uTime * 0.006 * (aSeed.x - 0.4), 0.3);
        p.z += cos(t * 1.1 + aSeed.x * 20.0) * 0.14;
        // how much light reaches this mote: inside the lamp's cone, or near the window
        vec3 ax = normalize(uLampAim - uLampAt); vec3 lp = p - uLampAt;
        float along = dot(lp, ax); float off = length(lp - ax * along);
        float cone = fall(0.55, 0.15, off / max(along, 0.02)) * smoothstep(0.0, 0.08, along) * fall(0.75, 0.2, along) * uLampOn;
        float wd = uWin.z - p.z;   // negative: inside the room
        float win = fall(2.8, 0.2, -wd) * fall(uWin.w + 0.9, uWin.w * 0.3, abs(p.x - uWin.x)) * smoothstep(0.4, 1.0, p.y);
        vCol = vec3(1.0, 0.72, 0.42) * cone * 1.25 + vec3(0.42, 0.56, 1.0) * win * 0.34;
        vCol *= 0.55 + 0.45 * sin(uTime * (0.6 + aSeed.y) + aSeed.z * 20.0);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = min(uPx * (1.4 + aSeed.x * 2.4) * (2.2 / max(-mv.z, 0.25)), 40.0);   // a mote at the lens is a speck, not a disc
      }`,
    fragmentShader: /* glsl */ `
      precision highp float; varying vec3 vCol;
      ${FALL}
      void main() { float d = length(gl_PointCoord - 0.5); float a = fall(0.5, 0.05, d); gl_FragColor = vec4(clamp(vCol * a * 0.5, 0.0, 8.0), 0.0); }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 8;
  return pts;
}

// ------------------------------------------------------------------ the lamp's light in the air
// A faint cone under the shade: brightest near the bulb and along the middle, gone at its edges.
export function makeCone(meta, U) {
  const at = new THREE.Vector3(...meta.lights.lamp.at), aim = new THREE.Vector3(...meta.lights.lamp.aim);
  const axis = aim.clone().sub(at); const len = axis.length() * 0.96; axis.normalize();
  const geo = new THREE.CylinderGeometry(0.02, 0.34, len, 28, 1, true);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { uOn: { value: 1 }, uTime: U.uTime },
    vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vN; varying vec3 vW;
      void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `precision highp float; varying vec2 vUv; varying vec3 vN; varying vec3 vW; uniform float uOn, uTime;
      void main() {
        // At the cone's rim the card works vUv.y out a little beyond the edge, under zero, and pow() of
        // that is not a number. Added to the picture it blacked out a block of the room on a phone.
        float y = clamp(vUv.y, 0.0, 1.0);
        float facing = clamp(abs(dot(normalize(vN), normalize(cameraPosition - vW))), 0.0, 1.0);
        float a = pow(facing, 2.2) * pow(y, 1.6) * smoothstep(0.0, 0.12, y) * (0.92 + 0.08 * sin(uTime * 0.7 + vUv.x * 20.0));
        gl_FragColor = vec4(clamp(vec3(1.0, 0.66, 0.36) * a * 0.075 * uOn, 0.0, 8.0), 0.0);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(at).addScaledVector(axis, len / 2);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), axis);
  mesh.renderOrder = 7;
  return mesh;
}

// ------------------------------------------------------------------ the finishing pass
const TRI = new THREE.BufferGeometry();
TRI.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const PASS_VERT = /* glsl */ `varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// A spoiled pixel holds "not a number", infinity, or the largest value the picture can store (which is
// what some cards turn the first two into). Nothing in the room is brighter than about 5, so anything
// over 48 is spoiled. Tested on the number's bits, where all three cases are simply "larger than the
// bits of 48.0", because some shader compilers assume such values never happen and delete an ordinary
// test for them.
const WRONG = /* glsl */ `
  precision highp int;
  bool wrong(vec3 v) { highp uvec3 b = floatBitsToUint(v) & uvec3(0x7fffffffu); return any(greaterThan(b, uvec3(0x42400000u))); }
  bool wrong(vec4 v) { return wrong(v.rgb) || wrong(vec3(v.a)); }`;

function pass(frag, uniforms) {
  const m = new THREE.ShaderMaterial({ vertexShader: PASS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const mesh = new THREE.Mesh(TRI, m);
  mesh.frustumCulled = false;
  return mesh;
}

export class Post {
  constructor(renderer) {
    this.r = renderer;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.scene = new THREE.Scene();
    this.levels = 5;
    this.uni = { uExposure: { value: 1 }, uTime: { value: 0 }, uFade: { value: 1 }, uBloom: { value: 0.36 }, uScreenGlow: { value: new THREE.Vector3() }, uGrain: { value: 1 } };
    this.pre = pass(/* glsl */ `
      precision highp float; varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel; uniform vec3 uScreenGlow;
      ${WRONG}
      // the glow is made from the picture here, so this is where a spoiled pixel has to stop
      vec3 tap(vec2 o) { vec4 c = texture2D(tSrc, vUv + o * uTexel); if (wrong(c)) return vec3(0.0); vec3 v = clamp(c.rgb, 0.0, 32.0) + (1.0 - clamp(c.a, 0.0, 1.0)) * uScreenGlow; float l = max(v.r, max(v.g, v.b)); return v * smoothstep(0.95, 2.8, l); }
      void main() { gl_FragColor = vec4((tap(vec2(-1, -1)) + tap(vec2(1, -1)) + tap(vec2(-1, 1)) + tap(vec2(1, 1))) * 0.25, 1.0); }`,
      { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uScreenGlow: this.uni.uScreenGlow });
    this.down = pass(/* glsl */ `
      precision highp float; varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel;
      void main() { vec3 c = texture2D(tSrc, vUv).rgb * 4.0; c += texture2D(tSrc, vUv + uTexel * vec2(-1, -1)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1, -1)).rgb + texture2D(tSrc, vUv + uTexel * vec2(-1, 1)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1, 1)).rgb; gl_FragColor = vec4(c / 8.0, 1.0); }`,
      { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.up = pass(/* glsl */ `
      precision highp float; varying vec2 vUv; uniform sampler2D tSrc, tAdd; uniform vec2 uTexel;
      void main() { vec3 c = vec3(0.0);
        c += texture2D(tSrc, vUv + uTexel * vec2(-1, 0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1, 0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(0, -1)).rgb + texture2D(tSrc, vUv + uTexel * vec2(0, 1)).rgb;
        c = c * 2.0 + texture2D(tSrc, vUv + uTexel * vec2(-1, -1)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1, -1)).rgb + texture2D(tSrc, vUv + uTexel * vec2(-1, 1)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1, 1)).rgb;
        gl_FragColor = vec4(c / 12.0 + texture2D(tAdd, vUv).rgb, 1.0); }`,
      { tSrc: { value: null }, tAdd: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.final = pass(/* glsl */ `
      precision highp float; varying vec2 vUv; uniform sampler2D tScene, tBloom; uniform float uExposure, uTime, uFade, uBloom, uGrain; uniform vec2 uRes;
      ${WRONG}
      ${FALL}
      float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      vec3 film(vec3 x) {                      // a filmic curve with a soft shoulder; keeps the lamps from clipping hard
        x = max(x, 0.0);
        vec3 a = x * (2.51 * x + 0.03), b = x * (2.43 * x + 0.59) + 0.14;
        return clamp(a / b, 0.0, 1.0);
      }
      void main() {
        vec4 s = texture2D(tScene, vUv);
        if (wrong(s)) {                       // a pixel some shader spoiled: borrow its neighbours rather than leave a hole
          vec4 sum = vec4(0.0);
          for (int i = 0; i < 4; i++) {
            vec2 o = i == 0 ? vec2(1.0, 0.0) : i == 1 ? vec2(-1.0, 0.0) : i == 2 ? vec2(0.0, 1.0) : vec2(0.0, -1.0);
            vec4 n = texture2D(tScene, vUv + o * 1.5 / uRes);
            if (!wrong(n)) sum += vec4(n.rgb, 1.0);
          }
          s = sum.a > 0.0 ? vec4(sum.rgb / sum.a, 1.0) : vec4(0.0, 0.0, 0.0, 1.0);
        }
        s = clamp(s, vec4(0.0), vec4(32.0, 32.0, 32.0, 1.0));
        vec3 glow = texture2D(tBloom, vUv).rgb;
        if (wrong(glow)) glow = vec3(0.0);
        vec3 c = s.rgb + glow * uBloom * mix(0.22, 1.0, s.a);
        c *= uExposure;
        vec2 q = vUv - 0.5; q.x *= uRes.x / uRes.y * 0.72;
        float vig = fall(1.02, 0.25, length(q));
        c *= mix(0.42, 1.0, vig);
        c = film(c);
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(vec3(l), c, 1.07);                                         // a touch more colour
        c = mix(c, c * vec3(0.94, 0.98, 1.08), (1.0 - smoothstep(0.0, 0.35, l)) * 0.5);   // shadows lean cool
        c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
        float g = hash(gl_FragCoord.xy + fract(uTime * 7.0) * 173.0) - 0.5;
        c += g * (0.018 * uGrain + 1.0 / 255.0);
        c *= uFade;
        // the monitor's picture is the page behind the canvas: alpha 0 lets it through, colour adds light over it
        float a = mix(1.0, s.a, uFade);
        gl_FragColor = vec4(c * mix(1.0, 0.94, 1.0 - s.a), a);
      }`,
      { tScene: { value: null }, tBloom: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, ...this.uni });
    this.rt = null; this.chain = [];
  }

  resize(w, h, samples) {
    this.rt?.dispose(); this.chain.forEach((lv) => { lv.down.dispose(); lv.up.dispose(); });
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples, depthBuffer: true, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
    this.chain = [];
    let cw = w, ch = h;
    for (let i = 0; i < this.levels; i++) {
      cw = Math.max(2, cw >> 1); ch = Math.max(2, ch >> 1);
      this.chain.push({ down: new THREE.WebGLRenderTarget(cw, ch, { type: THREE.HalfFloatType, depthBuffer: false }), up: new THREE.WebGLRenderTarget(cw, ch, { type: THREE.HalfFloatType, depthBuffer: false }), w: cw, h: ch });
    }
    this.final.material.uniforms.uRes.value.set(w, h);
    this.w = w; this.h = h;
  }

  _draw(mesh, target) {
    this.scene.children.length = 0; this.scene.add(mesh);
    this.r.setRenderTarget(target);
    this.r.render(this.scene, this.cam);
  }

  render(scene, camera) {
    const r = this.r;
    r.setRenderTarget(this.rt);
    r.setClearColor(0x000000, 1);
    r.clear();
    r.render(scene, camera);
    this.calls = r.info.render.calls; this.tris = r.info.render.triangles;
    let src = this.rt.texture, sw = this.w, sh = this.h;
    this.chain.forEach((lv, i) => {
      const m = i === 0 ? this.pre : this.down;
      m.material.uniforms.tSrc.value = src; m.material.uniforms.uTexel.value.set(1 / sw, 1 / sh);
      this._draw(m, lv.down);
      src = lv.down.texture; sw = lv.w; sh = lv.h;
    });
    let acc = this.chain[this.levels - 1].down.texture;
    for (let i = this.levels - 2; i >= 0; i--) {
      const lv = this.chain[i], below = this.chain[i + 1];
      const u = this.up.material.uniforms;
      u.tSrc.value = acc; u.tAdd.value = lv.down.texture; u.uTexel.value.set(1 / below.w, 1 / below.h);
      this._draw(this.up, lv.up);
      acc = lv.up.texture;
    }
    const f = this.final.material.uniforms;
    f.tScene.value = this.rt.texture; f.tBloom.value = acc;
    this._draw(this.final, null);
  }
}

