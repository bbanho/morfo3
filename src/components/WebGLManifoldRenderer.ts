import { AestheticPalette } from '../math/storyboard';
import {
  AestheticDirectorConfig,
  CanoeKinematics,
  ManifoldPairId,
  ManifoldParams,
  Vec3,
} from '../math/types';

export interface WebGLCapability {
  supported: boolean;
  isSoftwareGl: boolean;
  rendererName: string;
}

export function detectWebGLCapability(): WebGLCapability {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { powerPreference: 'high-performance' });
    if (!gl) {
      return { supported: false, isSoftwareGl: true, rendererName: 'Canvas 2D Fallback' };
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || 'WebGL2');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return { supported: true, isSoftwareGl, rendererName: gpu };
  } catch {
    return { supported: false, isSoftwareGl: true, rendererName: 'Canvas 2D Fallback' };
  }
}

function parseColor(hexOrRgba: string): [number, number, number, number] {
  if (hexOrRgba.startsWith('#')) {
    const hex = hexOrRgba.slice(1);
    const full =
      hex.length === 3
        ? hex
            .split('')
            .map((c) => c + c)
            .join('')
        : hex;
    const num = parseInt(full, 16);
    return [((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255, 1];
  }
  const m = hexOrRgba.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const parts = m[1].split(',').map((s) => parseFloat(s.trim()));
    return [
      (parts[0] ?? 255) / 255,
      (parts[1] ?? 255) / 255,
      (parts[2] ?? 255) / 255,
      parts[3] ?? 1,
    ];
  }
  return [1, 1, 1, 1];
}

const SURFACE_VS = `#version 300 es
precision highp float;

in vec2 a_uv;

uniform int u_surfaceMode; // 0 = M0, 1 = M1, 2 = Homotopy H(t)
uniform int u_pairId;      // 0 = gaussian_hyperbolic, 1 = torus_paraboloid, 2 = wave_saddle, 3 = transverse_wave_canoe
uniform float u_t;
uniform float u_nonlinearity;
uniform float u_curv0;
uniform float u_curv1;
uniform vec2 u_originUV;
uniform float u_revealFrac;

uniform float u_waveAmp;
uniform float u_waveKx;
uniform float u_waveKy;
uniform float u_wavePhase;

uniform float u_yaw;
uniform float u_pitch;
uniform float u_zoom;
uniform vec2 u_pan;
uniform vec2 u_viewport;

out vec2 v_uv;
out vec3 v_normal;
out vec3 v_worldPos;
out float v_clipped;

vec3 evalM0(float u, float v) {
  if (u_pairId == 0) {
    float r2 = u * u + v * v;
    return vec3(u, v, u_curv0 * (1.05 * exp(-0.55 * r2) - 0.35));
  } else if (u_pairId == 1) {
    return vec3(u, v, u_curv0 * (0.78 * cos(0.75 * u) * cos(0.75 * v) - 0.15));
  } else if (u_pairId == 2) {
    return vec3(u, v, u_curv0 * (0.72 * sin(0.9 * u) * cos(0.7 * v) + 0.12 * u));
  } else if (u_pairId == 4) {
    return vec3(u, v, u_curv0 * (0.58 * cos(0.95 * u) * cos(0.95 * v) - 0.14));
  } else if (u_pairId == 5) {
    float r2 = u * u + v * v;
    return vec3(u, v, u_curv0 * (0.24 * r2 - 0.36));
  } else {
    return vec3(u, v, 0.0);
  }
}

vec3 evalM1(float u, float v) {
  if (u_pairId == 0) {
    return vec3(u, v, u_curv1 * (0.28 * (u * u - v * v) + 0.18 * sin(0.6 * u)));
  } else if (u_pairId == 1) {
    float r2 = u * u + v * v;
    return vec3(u, v, u_curv1 * (0.65 * log(1.0 + 0.45 * r2) - 0.35));
  } else if (u_pairId == 2) {
    float r2 = u * u + v * v;
    return vec3(u, v, u_curv1 * (0.26 * r2 - 0.42));
  } else if (u_pairId == 4) {
    float b1 = 0.38 * exp(-1.15 * ((u - 0.45) * (u - 0.45) + (v - 0.35) * (v - 0.35)));
    float b2 = -0.34 * exp(-1.15 * ((u + 0.45) * (u + 0.45) + (v + 0.35) * (v + 0.35)));
    float ridge = 0.32 * sin(1.35 * u + 0.45 * v);
    return vec3(u, v, u_curv1 * (ridge + b1 + b2));
  } else if (u_pairId == 5) {
    float w1 = -0.42 * exp(-2.2 * ((u - 0.55) * (u - 0.55) + (v - 0.25) * (v - 0.25)));
    float w2 = -0.38 * exp(-2.2 * ((u + 0.55) * (u + 0.55) + (v + 0.2) * (v + 0.2)));
    float w3 = -0.36 * exp(-2.2 * (u * u + (v - 0.55) * (v - 0.55)));
    return vec3(u, v, u_curv1 * (w1 + w2 + w3 + 0.16));
  } else {
    float z = u_curv1 * u_waveAmp * sin(u_waveKx * u - u_wavePhase) * cos(u_waveKy * v * 0.65);
    return vec3(u, v, z);
  }
}

vec3 evalSurface(float u, float v) {
  if (u_surfaceMode == 0) return evalM0(u, v);
  if (u_surfaceMode == 1) return evalM1(u, v);

  float t = clamp(u_t, 0.0, 1.0);
  float alpha = t * t * (3.0 - 2.0 * t);
  float beta = 4.0 * t * (1.0 - t) * u_nonlinearity;

  if (u_pairId == 3) {
    vec3 p0 = evalM0(u, v);
    vec3 p1 = evalM1(u, v);
    float stokes = beta * 0.14 * u_waveAmp * cos(2.0 * (u_waveKx * u - u_wavePhase));
    return vec3(u, v, (1.0 - alpha) * p0.z + alpha * p1.z + stokes);
  }

  vec3 p0 = evalM0(u, v);
  vec3 p1 = evalM1(u, v);

  vec3 m0Origin = evalM0(u_originUV.x, u_originUV.y);
  vec3 m1Origin = evalM1(u_originUV.x, u_originUV.y);
  float commonZ = 0.5 * (m0Origin.z + m1Origin.z);

  float touchWeight = pow(max(0.0, 4.0 * t * (1.0 - t)), 1.5);
  float z0Adj = p0.z + touchWeight * (commonZ - m0Origin.z) * (1.0 - alpha);
  float z1Adj = p1.z + touchWeight * (commonZ - m1Origin.z) * alpha;

  float du = u - u_originUV.x;
  float dv = v - u_originUV.y;
  float bridgeZ = beta * 0.42 * (sin(1.2 * du) * cos(1.1 * dv) + 0.25 * (du * du + dv * dv));
  float bridgeX = beta * 0.08 * sin(dv);
  float bridgeY = -beta * 0.08 * sin(du);

  return vec3(
    (1.0 - alpha) * p0.x + alpha * p1.x + bridgeX,
    (1.0 - alpha) * p0.y + alpha * p1.y + bridgeY,
    (1.0 - alpha) * z0Adj + alpha * z1Adj + bridgeZ
  );
}

void main() {
  float span = 1.45;
  float u = mix(-span, span, a_uv.x);
  float v = mix(-span, span, a_uv.y);

  v_clipped = a_uv.x > u_revealFrac ? 1.0 : 0.0;

  vec3 pos = evalSurface(u, v);
  float eps = 0.015;
  vec3 pu = evalSurface(u + eps, v) - evalSurface(u - eps, v);
  vec3 pv = evalSurface(u, v + eps) - evalSurface(u, v - eps);
  v_normal = normalize(cross(pu, pv));
  v_worldPos = pos;
  v_uv = a_uv;

  float cosY = cos(u_yaw);
  float sinY = sin(u_yaw);
  float cosP = cos(u_pitch);
  float sinP = sin(u_pitch);

  float x1 = pos.x * cosY - pos.y * sinY;
  float y1 = pos.x * sinY + pos.y * cosY;
  float z1 = pos.z;

  float y2 = y1 * cosP - z1 * sinP;
  float z2 = y1 * sinP + z1 * cosP;

  float fov = 5.4;
  float dist = max(1.2, fov + y2);
  float minDim = min(u_viewport.x, u_viewport.y);
  float k = minDim * 0.34 * u_zoom * fov;

  gl_Position = vec4(
    ((x1 * k + u_pan.x * dist) * 2.0 / u_viewport.x),
    (-0.04 * dist + (z2 * k - u_pan.y * dist) * 2.0 / u_viewport.y),
    (y2 * 0.14) * dist,
    dist
  );
}
`;

const SURFACE_FS = `#version 300 es
precision highp float;

in vec2 v_uv;
in vec3 v_normal;
in vec3 v_worldPos;
in float v_clipped;

uniform vec4 u_strokeColor;
uniform vec4 u_fillColor;
uniform float u_realism;
uniform float u_meshDensity;
uniform float u_strokeWidth;
uniform float u_wireAlpha;
uniform int u_isDashed;
uniform int u_waveColorMode;
uniform float u_waveAmp;
uniform sampler2D u_paperMapTex;
uniform int u_showPaperMap;

out vec4 outColor;

void main() {
  if (v_clipped > 0.5) discard;

  vec2 grid = v_uv * u_meshDensity;
  vec2 fw = max(fwidth(grid), vec2(0.0001));
  vec2 cell = abs(fract(grid - 0.5) - 0.5) / fw;
  float lineDist = min(cell.x, cell.y);
  float gridLine = 1.0 - smoothstep(0.0, 0.9 * u_strokeWidth, lineDist);

  if (u_isDashed == 1) {
    float dash = step(0.45, fract((grid.x + grid.y) * 2.0));
    gridLine *= mix(0.45, 1.0, dash);
  }

  vec3 n = normalize(v_normal);
  vec3 lightDir = normalize(vec3(0.45, -0.55, 0.72));
  vec3 viewDir = normalize(vec3(0.0, -3.5, 2.2) - v_worldPos);
  float ndotl = abs(dot(n, lightDir));
  vec3 halfVec = normalize(lightDir + viewDir);
  float spec = pow(max(0.0, abs(dot(n, halfVec))), 28.0) * 0.38;

  vec3 baseFill = u_fillColor.rgb;
  vec3 strokeRgb = u_strokeColor.rgb;
  float fillBoost = 1.45;

  if (u_waveColorMode == 1) {
    float hNorm = clamp((v_worldPos.z / max(0.18, u_waveAmp)) * 0.5 + 0.5, 0.0, 1.0);
    vec3 deepTrough = vec3(0.07, 0.25, 0.45);
    vec3 midWater   = vec3(0.10, 0.54, 0.68);
    vec3 crestFoam  = vec3(0.60, 0.91, 0.96);
    baseFill = hNorm < 0.5
      ? mix(deepTrough, midWater, hNorm * 2.0)
      : mix(midWater, crestFoam, (hNorm - 0.5) * 2.0);
    strokeRgb = mix(u_strokeColor.rgb, vec3(0.86, 0.97, 1.0), hNorm * 0.45);
    fillBoost = 2.4;
  }

  float shade = 0.36 + 0.64 * ndotl;
  vec3 shadedFill = baseFill * shade + vec3(spec) * max(u_realism, u_waveColorMode == 1 ? 0.65 : 0.0);

  float fillAlpha = u_waveColorMode == 1
    ? clamp(0.42 + u_realism * 0.44, 0.35, 0.88)
    : u_realism * u_fillColor.a * fillBoost;

  if (u_showPaperMap == 1) {
    vec4 mapSample = texture(u_paperMapTex, vec2(v_uv.x, 1.0 - v_uv.y));
    shadedFill = mix(shadedFill, mapSample.rgb * (0.55 + 0.45 * ndotl), mapSample.a * 0.88);
    fillAlpha = max(fillAlpha, mapSample.a * 0.72);
  }

  float lineAlpha = gridLine * u_wireAlpha * (1.0 - 0.28 * u_realism);

  float outA = clamp(max(fillAlpha, lineAlpha), 0.0, 0.96);
  if (outA < 0.015) discard;

  vec3 outRgb = mix(shadedFill, strokeRgb, clamp(lineAlpha / max(0.001, outA), 0.0, 1.0));
  outColor = vec4(outRgb, outA);
}
`;

const CANOE_VS = `#version 300 es
precision highp float;

in vec3 a_localPos;   // x in [-0.5..0.5] along keel, y/z unit circle cross-section
in vec3 a_localNorm;

uniform vec3 u_canoeCenter;
uniform vec3 u_axisForward;
uniform vec3 u_axisRight;
uniform vec3 u_axisUp;
uniform float u_canoeLength;
uniform float u_canoeRadius;

uniform float u_yaw;
uniform float u_pitch;
uniform float u_zoom;
uniform vec2 u_pan;
uniform vec2 u_viewport;

out vec3 v_worldNorm;
out vec3 v_worldPos;
out float v_keelParam;

void main() {
  float s = a_localPos.x + 0.5; // 0..1 stern -> bow
  float taper = sin(3.14159265 * (s * 0.78 + 0.11));
  float rx = a_localPos.x * u_canoeLength;
  float ry = a_localPos.y * u_canoeRadius * taper;
  float rz = a_localPos.z * u_canoeRadius * taper * 0.78;
  // Slightly scoop the top deck and flatten keel subtly
  if (a_localPos.z > 0.35) {
    rz *= 0.68;
  }

  vec3 worldPos =
    u_canoeCenter +
    u_axisForward * rx +
    u_axisRight * ry +
    u_axisUp * rz;

  vec3 worldNorm = normalize(
    u_axisForward * a_localNorm.x +
    u_axisRight * a_localNorm.y +
    u_axisUp * a_localNorm.z
  );

  v_worldPos = worldPos;
  v_worldNorm = worldNorm;
  v_keelParam = s;

  float cosY = cos(u_yaw);
  float sinY = sin(u_yaw);
  float cosP = cos(u_pitch);
  float sinP = sin(u_pitch);

  float x1 = worldPos.x * cosY - worldPos.y * sinY;
  float y1 = worldPos.x * sinY + worldPos.y * cosY;
  float z1 = worldPos.z;

  float y2 = y1 * cosP - z1 * sinP;
  float z2 = y1 * sinP + z1 * cosP;

  float fov = 5.4;
  float dist = max(1.2, fov + y2);
  float minDim = min(u_viewport.x, u_viewport.y);
  float k = minDim * 0.34 * u_zoom * fov;

  gl_Position = vec4(
    ((x1 * k + u_pan.x * dist) * 2.0 / u_viewport.x),
    (-0.04 * dist + (z2 * k - u_pan.y * dist) * 2.0 / u_viewport.y),
    (y2 * 0.14) * dist,
    dist
  );
}
`;

const CANOE_FS = `#version 300 es
precision highp float;

in vec3 v_worldNorm;
in vec3 v_worldPos;
in float v_keelParam;

out vec4 outColor;

void main() {
  vec3 n = normalize(v_worldNorm);
  vec3 lightDir = normalize(vec3(0.45, -0.55, 0.78));
  float ndotl = max(0.22, dot(n, lightDir));
  vec3 viewDir = normalize(vec3(0.0, -3.5, 2.2) - v_worldPos);
  vec3 halfVec = normalize(lightDir + viewDir);
  float spec = pow(max(0.0, dot(n, halfVec)), 22.0) * 0.25;

  // Warm wooden cedar grain streaks along keel
  float grain = 0.5 + 0.5 * sin(v_keelParam * 38.0 + sin(v_worldPos.y * 24.0) * 2.0);
  vec3 darkCedar = vec3(0.46, 0.23, 0.10);
  vec3 warmCedar = vec3(0.76, 0.48, 0.26);
  vec3 wood = mix(darkCedar, warmCedar, grain * 0.75 + 0.15);

  // Darker gunwale / keel trim
  vec3 lit = wood * (0.45 + 0.72 * ndotl) + vec3(spec);
  outColor = vec4(lit, 1.0);
}
`;

const PLANE_VS = `#version 300 es
precision highp float;

in vec3 a_pos;
uniform float u_yaw;
uniform float u_pitch;
uniform float u_zoom;
uniform vec2 u_pan;
uniform vec2 u_viewport;

void main() {
  float cosY = cos(u_yaw);
  float sinY = sin(u_yaw);
  float cosP = cos(u_pitch);
  float sinP = sin(u_pitch);

  float x1 = a_pos.x * cosY - a_pos.y * sinY;
  float y1 = a_pos.x * sinY + a_pos.y * cosY;
  float z1 = a_pos.z;

  float y2 = y1 * cosP - z1 * sinP;
  float z2 = y1 * sinP + z1 * cosP;

  float fov = 5.4;
  float dist = max(1.2, fov + y2);
  float minDim = min(u_viewport.x, u_viewport.y);
  float k = minDim * 0.34 * u_zoom * fov;

  gl_Position = vec4(
    ((x1 * k + u_pan.x * dist) * 2.0 / u_viewport.x),
    (-0.04 * dist + (z2 * k - u_pan.y * dist) * 2.0 / u_viewport.y),
    (y2 * 0.14) * dist,
    dist
  );
}
`;

const PLANE_FS = `#version 300 es
precision highp float;
uniform vec4 u_planeColor;
out vec4 outColor;
void main() {
  outColor = u_planeColor;
}
`;

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const sh = gl.createShader(type)!;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error(`Shader error: ${info}`);
  }
  return sh;
}

function linkProgram(gl: WebGL2RenderingContext, vsSrc: string, fsSrc: string): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram()!;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error(`Program link error: ${info}`);
  }
  return prog;
}

function pairToInt(pairId: ManifoldPairId): number {
  switch (pairId) {
    case 'gaussian_hyperbolic':
      return 0;
    case 'torus_paraboloid':
      return 1;
    case 'wave_saddle':
      return 2;
    case 'transverse_wave_canoe':
      return 3;
    case 'nexus_state_field':
      return 4;
    case 'three_body_chaotic':
      return 5;
  }
}

function buildPaperMapCanvas(isDark: boolean): HTMLCanvasElement {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  // Subtle translucent paper sheet backing so text and map lines stay legible when curved
  ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.32)' : 'rgba(252, 249, 242, 0.52)';
  ctx.fillRect(0, 0, size, size);

  const minorStroke = isDark ? 'rgba(125, 211, 252, 0.18)' : 'rgba(29, 78, 216, 0.16)';
  const majorStroke = isDark ? 'rgba(125, 211, 252, 0.42)' : 'rgba(29, 78, 216, 0.36)';
  const inkPrimary = isDark ? 'rgba(226, 232, 240, 0.90)' : 'rgba(24, 24, 27, 0.88)';
  const inkAccent = isDark ? 'rgba(250, 204, 21, 0.92)' : 'rgba(180, 83, 9, 0.92)';
  const inkCoord = isDark ? 'rgba(56, 189, 248, 0.85)' : 'rgba(29, 78, 216, 0.85)';

  // Millimeter subdivisions
  ctx.lineWidth = 1;
  ctx.strokeStyle = minorStroke;
  const minorSteps = 32;
  for (let i = 0; i <= minorSteps; i++) {
    const p = (i / minorSteps) * size;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Major coordinate grid lines
  ctx.lineWidth = 2;
  ctx.strokeStyle = majorStroke;
  const majorSteps = 8;
  for (let i = 0; i <= majorSteps; i++) {
    const p = (i / majorSteps) * size;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Concentric geodesic rings centered at (0, 0)
  ctx.save();
  ctx.strokeStyle = inkCoord;
  ctx.setLineDash([10, 8]);
  ctx.lineWidth = 2;
  for (const r of [140, 270, 400]) {
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.5, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Origin axes across the sheet
  ctx.strokeStyle = inkAccent;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.5);
  ctx.lineTo(size, size * 0.5);
  ctx.moveTo(size * 0.5, 0);
  ctx.lineTo(size * 0.5, size);
  ctx.stroke();

  // Cartographic border frame
  ctx.strokeStyle = inkPrimary;
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, size - 36, size - 36);

  // Embedded typographic annotations that warp with the manifold like paper
  ctx.font = '700 28px "IBM Plex Mono", monospace';
  ctx.fillStyle = inkPrimary;
  ctx.fillText('CARTA DE PAPEL DEFORMÁVEL · T_p₀', 44, 68);

  ctx.font = '600 22px "IBM Plex Mono", monospace';
  ctx.fillStyle = inkAccent;
  ctx.fillText('H(u,v; t) · CURVATURA & TENSOR', 44, 102);

  ctx.font = '600 24px "IBM Plex Mono", monospace';
  ctx.fillStyle = inkCoord;
  ctx.fillText('Q₁ (+u, +v)', size - 245, 76);
  ctx.fillText('Q₂ (−u, +v)', 44, size - 54);
  ctx.fillText('Q₃ (−u, −v)', 44, 152);
  ctx.fillText('Q₄ (+u, −v)', size - 245, size - 54);

  // Coordinate ticks along central axes
  ctx.font = '600 20px "IBM Plex Mono", monospace';
  ctx.fillStyle = inkPrimary;
  const ticks = [-1.0, -0.5, 0.5, 1.0];
  for (const tv of ticks) {
    const px = ((tv / 1.45) * 0.5 + 0.5) * size;
    const py = ((1 - (tv / 1.45)) * 0.5) * size;
    ctx.fillText(`u=${tv.toFixed(1)}`, px - 34, size * 0.5 - 12);
    ctx.fillText(`v=${tv.toFixed(1)}`, size * 0.5 + 12, py + 7);
  }

  // Watermark compass & metric equation along lower-right sector
  ctx.font = '700 22px "IBM Plex Mono", monospace';
  ctx.fillStyle = inkAccent;
  ctx.fillText('T⁻¹(p₀) = J⁻¹  |  log(∏) → ∑ S_N', size * 0.5 + 34, size * 0.5 + 48);

  return c;
}

export class WebGLManifoldRenderer {
  public readonly gl: WebGL2RenderingContext;
  public readonly isSoftwareGl: boolean;
  private surfaceProg: WebGLProgram;
  private planeProg: WebGLProgram;
  private canoeProg: WebGLProgram;
  private surfaceVao: WebGLVertexArrayObject;
  private indexCount: number;
  private canoeVao: WebGLVertexArrayObject;
  private canoeIndexCount: number;
  private planeVao: WebGLVertexArrayObject;
  private planePosBuf: WebGLBuffer;
  private planeData = new Float32Array(18);
  private paperMapTexLight: WebGLTexture;
  private paperMapTexDark: WebGLTexture;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement, isSoftwareGl: boolean) {
    this.isSoftwareGl = isSoftwareGl;
    const gl = canvas.getContext('webgl2', {
      antialias: !isSoftwareGl,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    if (!gl) {
      throw new Error('WebGL2 unavailable');
    }
    this.gl = gl;

    this.surfaceProg = linkProgram(gl, SURFACE_VS, SURFACE_FS);
    this.planeProg = linkProgram(gl, PLANE_VS, PLANE_FS);
    this.canoeProg = linkProgram(gl, CANOE_VS, CANOE_FS);

    // 1. High-resolution GPU manifold mesh (48x48 quads)
    const segs = 48;
    const verts = new Float32Array((segs + 1) * (segs + 1) * 2);
    let ptr = 0;
    for (let i = 0; i <= segs; i++) {
      for (let j = 0; j <= segs; j++) {
        verts[ptr++] = i / segs;
        verts[ptr++] = j / segs;
      }
    }
    const indices = new Uint16Array(segs * segs * 6);
    let ip = 0;
    for (let i = 0; i < segs; i++) {
      for (let j = 0; j < segs; j++) {
        const a = i * (segs + 1) + j;
        const b = (i + 1) * (segs + 1) + j;
        const c = (i + 1) * (segs + 1) + (j + 1);
        const d = i * (segs + 1) + (j + 1);
        indices[ip++] = a;
        indices[ip++] = b;
        indices[ip++] = c;
        indices[ip++] = a;
        indices[ip++] = c;
        indices[ip++] = d;
      }
    }
    this.indexCount = indices.length;

    this.surfaceVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.surfaceVao);
    const vbo = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    const uvLoc = gl.getAttribLocation(this.surfaceProg, 'a_uv');
    gl.enableVertexAttribArray(uvLoc);
    gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, 0, 0);

    const ibo = gl.createBuffer()!;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

    // 2. 3D Wooden Cylinder Canoe VAO (12 longitudinal rings x 20 radial segments)
    const rings = 12;
    const radSegs = 20;
    const canoeVerts: number[] = [];
    const canoeIdx: number[] = [];
    for (let i = 0; i <= rings; i++) {
      const lx = i / rings - 0.5;
      for (let j = 0; j <= radSegs; j++) {
        const theta = (j / radSegs) * Math.PI * 2;
        const ly = Math.cos(theta);
        const lz = Math.sin(theta);
        // Position (lx, ly, lz) + local radial normal
        canoeVerts.push(lx, ly, lz, (lx * 0.25), ly, lz);
      }
    }
    for (let i = 0; i < rings; i++) {
      for (let j = 0; j < radSegs; j++) {
        const a = i * (radSegs + 1) + j;
        const b = (i + 1) * (radSegs + 1) + j;
        const c = (i + 1) * (radSegs + 1) + (j + 1);
        const d = i * (radSegs + 1) + (j + 1);
        canoeIdx.push(a, b, c, a, c, d);
      }
    }
    this.canoeIndexCount = canoeIdx.length;
    this.canoeVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.canoeVao);
    const canoeVbo = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, canoeVbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(canoeVerts), gl.STATIC_DRAW);
    const cPosLoc = gl.getAttribLocation(this.canoeProg, 'a_localPos');
    const cNormLoc = gl.getAttribLocation(this.canoeProg, 'a_localNorm');
    gl.enableVertexAttribArray(cPosLoc);
    gl.vertexAttribPointer(cPosLoc, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(cNormLoc);
    gl.vertexAttribPointer(cNormLoc, 3, gl.FLOAT, false, 24, 12);
    const canoeIbo = gl.createBuffer()!;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, canoeIbo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(canoeIdx), gl.STATIC_DRAW);

    // 3. Hyperplane dynamic quad VAO
    this.planeVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.planeVao);
    this.planePosBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.planePosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.planeData.byteLength, gl.DYNAMIC_DRAW);
    const pLoc = gl.getAttribLocation(this.planeProg, 'a_pos');
    gl.enableVertexAttribArray(pLoc);
    gl.vertexAttribPointer(pLoc, 3, gl.FLOAT, false, 0, 0);

    gl.bindVertexArray(null);

    const createPaperTex = (darkTex: boolean): WebGLTexture => {
      const tex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      const canvas2d = buildPaperMapCanvas(darkTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas2d);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return tex;
    };

    this.paperMapTexLight = createPaperTex(false);
    this.paperMapTexDark = createPaperTex(true);
    gl.bindTexture(gl.TEXTURE_2D, null);

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  }

  public render(
    widthPx: number,
    heightPx: number,
    cssWidth: number,
    cssHeight: number,
    params: ManifoldParams,
    aesthetic: AestheticDirectorConfig,
    palette: AestheticPalette,
    cam: { yaw: number; pitch: number; zoom: number; panX: number; panY: number },
    revealFrac: number,
    wavePhase: number,
    canoe?: CanoeKinematics,
    hyperplaneQuad?: [Vec3, Vec3, Vec3, Vec3],
  ) {
    if (this.disposed) return;
    const gl = this.gl;

    gl.viewport(0, 0, widthPx, heightPx);
    const bg = parseColor(palette.canvasBg);
    gl.clearColor(bg[0], bg[1], bg[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.useProgram(this.surfaceProg);
    gl.bindVertexArray(this.surfaceVao);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(
      gl.TEXTURE_2D,
      palette.isDark ? this.paperMapTexDark : this.paperMapTexLight,
    );
    gl.uniform1i(gl.getUniformLocation(this.surfaceProg, 'u_paperMapTex'), 0);

    gl.uniform1i(gl.getUniformLocation(this.surfaceProg, 'u_pairId'), pairToInt(params.pairId));
    gl.uniform1f(gl.getUniformLocation(this.surfaceProg, 'u_t'), params.homotopyT);
    gl.uniform1f(gl.getUniformLocation(this.surfaceProg, 'u_nonlinearity'), params.nonlinearity);
    gl.uniform1f(gl.getUniformLocation(this.surfaceProg, 'u_curv0'), params.curvatureM0);
    gl.uniform1f(gl.getUniformLocation(this.surfaceProg, 'u_curv1'), params.curvatureM1);
    gl.uniform2f(gl.getUniformLocation(this.surfaceProg, 'u_originUV'), params.originU, params.originV);

    gl.uniform1f(gl.getUniformLocation(this.surfaceProg, 'u_waveAmp'), params.waveAmplitude);
    gl.uniform1f(gl.getUniformLocation(this.surfaceProg, 'u_waveKx'), params.waveFrequencyX);
    gl.uniform1f(gl.getUniformLocation(this.surfaceProg, 'u_waveKy'), params.waveFrequencyY);
    gl.uniform1f(gl.getUniformLocation(this.surfaceProg, 'u_wavePhase'), wavePhase);

    gl.uniform1f(gl.getUniformLocation(this.surfaceProg, 'u_yaw'), cam.yaw);
    gl.uniform1f(gl.getUniformLocation(this.surfaceProg, 'u_pitch'), cam.pitch);
    gl.uniform1f(gl.getUniformLocation(this.surfaceProg, 'u_zoom'), cam.zoom);
    gl.uniform2f(gl.getUniformLocation(this.surfaceProg, 'u_pan'), cam.panX, cam.panY);
    gl.uniform2f(gl.getUniformLocation(this.surfaceProg, 'u_viewport'), cssWidth, cssHeight);
    gl.uniform1f(gl.getUniformLocation(this.surfaceProg, 'u_meshDensity'), aesthetic.meshDensity);
    gl.uniform1f(gl.getUniformLocation(this.surfaceProg, 'u_strokeWidth'), aesthetic.strokeWidth);

    const isWaveMode = params.pairId === 'transverse_wave_canoe';
    const wantPaperMap = aesthetic.layers.showPaperMap;

    const drawManifold = (
      mode: number,
      strokeHex: string,
      fillHex: string,
      realism: number,
      wireAlpha: number,
      dashed: boolean,
      rev: number,
      waveColorMode: boolean,
      showPaperMapOnThis: boolean,
    ) => {
      const sc = parseColor(strokeHex);
      const fc = parseColor(fillHex);
      gl.uniform1i(gl.getUniformLocation(this.surfaceProg, 'u_surfaceMode'), mode);
      gl.uniform1f(gl.getUniformLocation(this.surfaceProg, 'u_revealFrac'), rev);
      gl.uniform4f(gl.getUniformLocation(this.surfaceProg, 'u_strokeColor'), sc[0], sc[1], sc[2], sc[3]);
      gl.uniform4f(gl.getUniformLocation(this.surfaceProg, 'u_fillColor'), fc[0], fc[1], fc[2], fc[3]);
      gl.uniform1f(gl.getUniformLocation(this.surfaceProg, 'u_realism'), realism);
      gl.uniform1f(gl.getUniformLocation(this.surfaceProg, 'u_wireAlpha'), wireAlpha);
      gl.uniform1i(gl.getUniformLocation(this.surfaceProg, 'u_isDashed'), dashed ? 1 : 0);
      gl.uniform1i(gl.getUniformLocation(this.surfaceProg, 'u_waveColorMode'), waveColorMode ? 1 : 0);
      gl.uniform1i(gl.getUniformLocation(this.surfaceProg, 'u_showPaperMap'), showPaperMapOnThis ? 1 : 0);
      gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0);
    };

    if (aesthetic.layers.showM0) {
      drawManifold(
        0,
        palette.m0Stroke,
        palette.m0Fill,
        aesthetic.realism * 0.45,
        0.52,
        true,
        1.0,
        false,
        wantPaperMap && !aesthetic.layers.showHomotopy,
      );
    }
    if (aesthetic.layers.showM1) {
      drawManifold(1, palette.m1Stroke, palette.m1Fill, aesthetic.realism * 0.45, 0.52, true, 1.0, false, false);
    }
    if (aesthetic.layers.showHomotopy) {
      drawManifold(
        2,
        palette.homotopyStroke,
        palette.homotopyFill,
        aesthetic.realism,
        0.9,
        false,
        revealFrac,
        isWaveMode,
        wantPaperMap,
      );
    }

    // Draw 3D wooden cylinder canoe hull riding the wave in Z-buffer
    if (isWaveMode && aesthetic.layers.showCanoe && canoe) {
      const fx = canoe.bow.x - canoe.stern.x;
      const fy = canoe.bow.y - canoe.stern.y;
      const fz = canoe.bow.z - canoe.stern.z;
      const fLen = Math.max(1e-6, Math.hypot(fx, fy, fz));
      const fwd: Vec3 = { x: fx / fLen, y: fy / fLen, z: fz / fLen };

      const upRef: Vec3 = { x: 0, y: 0, z: 1 };
      let rx = fwd.y * upRef.z - fwd.z * upRef.y;
      let ry = fwd.z * upRef.x - fwd.x * upRef.z;
      let rz = fwd.x * upRef.y - fwd.y * upRef.x;
      const rLen = Math.max(1e-6, Math.hypot(rx, ry, rz));
      rx /= rLen;
      ry /= rLen;
      rz /= rLen;

      const ux = ry * fwd.z - rz * fwd.y;
      const uy = rz * fwd.x - rx * fwd.z;
      const uz = rx * fwd.y - ry * fwd.x;

      gl.useProgram(this.canoeProg);
      gl.bindVertexArray(this.canoeVao);
      gl.uniform3f(gl.getUniformLocation(this.canoeProg, 'u_canoeCenter'), canoe.center.x, canoe.center.y, canoe.center.z);
      gl.uniform3f(gl.getUniformLocation(this.canoeProg, 'u_axisForward'), fwd.x, fwd.y, fwd.z);
      gl.uniform3f(gl.getUniformLocation(this.canoeProg, 'u_axisRight'), rx, ry, rz);
      gl.uniform3f(gl.getUniformLocation(this.canoeProg, 'u_axisUp'), ux, uy, uz);
      gl.uniform1f(gl.getUniformLocation(this.canoeProg, 'u_canoeLength'), params.canoeLength);
      gl.uniform1f(gl.getUniformLocation(this.canoeProg, 'u_canoeRadius'), params.canoeRadius);
      gl.uniform1f(gl.getUniformLocation(this.canoeProg, 'u_yaw'), cam.yaw);
      gl.uniform1f(gl.getUniformLocation(this.canoeProg, 'u_pitch'), cam.pitch);
      gl.uniform1f(gl.getUniformLocation(this.canoeProg, 'u_zoom'), cam.zoom);
      gl.uniform2f(gl.getUniformLocation(this.canoeProg, 'u_pan'), cam.panX, cam.panY);
      gl.uniform2f(gl.getUniformLocation(this.canoeProg, 'u_viewport'), cssWidth, cssHeight);
      gl.drawElements(gl.TRIANGLES, this.canoeIndexCount, gl.UNSIGNED_SHORT, 0);
    }

    // Draw translucent hyperplane cutting quad in Z-buffer
    if (aesthetic.layers.showHyperplane && hyperplaneQuad) {
      const [c0, c1, c2, c3] = hyperplaneQuad;
      const d = this.planeData;
      d[0] = c0.x; d[1] = c0.y; d[2] = c0.z;
      d[3] = c1.x; d[4] = c1.y; d[5] = c1.z;
      d[6] = c2.x; d[7] = c2.y; d[8] = c2.z;
      d[9] = c0.x; d[10] = c0.y; d[11] = c0.z;
      d[12] = c2.x; d[13] = c2.y; d[14] = c2.z;
      d[15] = c3.x; d[16] = c3.y; d[17] = c3.z;

      gl.depthMask(false);
      gl.useProgram(this.planeProg);
      gl.bindVertexArray(this.planeVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.planePosBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, d);

      gl.uniform1f(gl.getUniformLocation(this.planeProg, 'u_yaw'), cam.yaw);
      gl.uniform1f(gl.getUniformLocation(this.planeProg, 'u_pitch'), cam.pitch);
      gl.uniform1f(gl.getUniformLocation(this.planeProg, 'u_zoom'), cam.zoom);
      gl.uniform2f(gl.getUniformLocation(this.planeProg, 'u_pan'), cam.panX, cam.panY);
      gl.uniform2f(gl.getUniformLocation(this.planeProg, 'u_viewport'), cssWidth, cssHeight);
      const hpCol = parseColor(palette.hyperplaneFill);
      gl.uniform4f(gl.getUniformLocation(this.planeProg, 'u_planeColor'), hpCol[0], hpCol[1], hpCol[2], hpCol[3] * 1.4);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.depthMask(true);
    }

    gl.bindVertexArray(null);
  }

  public afterDraw(cb: () => void): number {
    const gl = this.gl;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    let timerId = 0;
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        timerId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        timerId = window.setTimeout(cb, 45);
      }
    };
    timerId = window.setTimeout(poll, 5);
    return timerId;
  }

  public dispose() {
    this.disposed = true;
    this.gl.deleteProgram(this.surfaceProg);
    this.gl.deleteProgram(this.planeProg);
    this.gl.deleteProgram(this.canoeProg);
    this.gl.deleteVertexArray(this.surfaceVao);
    this.gl.deleteVertexArray(this.canoeVao);
    this.gl.deleteVertexArray(this.planeVao);
    this.gl.deleteBuffer(this.planePosBuf);
    this.gl.deleteTexture(this.paperMapTexLight);
    this.gl.deleteTexture(this.paperMapTexDark);
  }
}
