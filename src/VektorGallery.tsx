import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import * as THREE from 'three';
import { initCanvas2DFallback } from './canvasFallback';
import { playPreview, EXPERIMENTS, randomScrambleCode, type Lang } from './experiments';

export interface VektorGalleryHandle {
  jumpAhead: (cards: number) => void;
}

interface VektorGalleryProps {
  lang: Lang;
  gridMode: boolean;
  overlayOpen: boolean;
  paletteRgb: [number, number, number];
  crossVideoRef: React.RefObject<HTMLVideoElement | null>;
  scrambleRef: React.RefObject<HTMLSpanElement | null>;
  staticTitleRef: React.RefObject<HTMLSpanElement | null>;
  onCenterChange: (expIndex: number, isInitial: boolean) => void;
  onSelectExperiment: (expIndex: number) => void;
}

const CARD_COUNT = 30;
const EXP_COUNT = EXPERIMENTS.length;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function wrap(v: number, span: number): number {
  const r = (((v + span * 0.5) % span) + span) % span;
  return r - span * 0.5;
}

function createSafeWebGLContext(canvas: HTMLCanvasElement): {
  gl: WebGLRenderingContext | WebGL2RenderingContext;
  isSoftwareGl: boolean;
} | null {
  const attrs: WebGLContextAttributes = {
    alpha: false,
    depth: false,
    stencil: false,
    antialias: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  };
  let gl: WebGL2RenderingContext | WebGLRenderingContext | null = null;
  try {
    gl = (canvas.getContext('webgl2', attrs) ||
      canvas.getContext('webgl', attrs) ||
      canvas.getContext('experimental-webgl', attrs)) as
      | WebGL2RenderingContext
      | WebGLRenderingContext
      | null;
  } catch {
    return null;
  }
  if (!gl || (typeof gl.isContextLost === 'function' && gl.isContextLost())) return null;
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render|Disabled/i.test(gpu);
    return { gl, isSoftwareGl };
  } catch {
    return { gl, isSoftwareGl: true };
  }
}

const BG_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const BG_FRAG = `
  precision highp float;
  uniform vec3 uBase;
  uniform vec2 uRes;
  uniform float uTime;
  varying vec2 vUv;

  float hash12(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  }

  void main() {
    vec2 centered = (vUv - 0.5) * vec2(uRes.x / max(uRes.y, 1.0), 1.0);
    float dist = clamp(length(centered) * 1.15, 0.0, 1.0);
    vec3 col = uBase * (1.0 + 0.25 * (1.0 - dist));
    float grain = (hash12(gl_FragCoord.xy + fract(uTime) * 13.7) - 0.5) * 0.012;
    gl_FragColor = vec4(col + grain, 1.0);
  }
`;

const CARD_VERT = `
  precision highp float;
  uniform vec2 uRes;
  uniform float uX;
  uniform float uCardW;
  uniform float uTopBase;
  uniform float uBotBase;
  uniform float uDistMul;
  uniform float uS;
  uniform float uGrid;
  uniform vec4 uGR;

  varying vec2 vUv;

  void main() {
    vUv = uv;
    float u = position.x + 0.5;
    float v = 0.5 - position.y;

    float W = uRes.x;
    float H = uRes.y;

    float cx = W * 0.5 + uX * W;
    float pxStrip = cx + (u - 0.5) * uCardW * uS;
    float dxn = (pxStrip - W * 0.5) / W;

    float topY = H * (uTopBase - 0.03 * smoothstep(0.30, 0.45, abs(dxn) * uDistMul));
    float botY = H * (uBotBase - 0.135 * smoothstep(0.12, 0.39, abs(uX) * uDistMul));
    float midY = 0.5 * (topY + botY);
    float halfH = 0.5 * (botY - topY) * uS;
    float pyStrip = mix(midY - halfH, midY + halfH, v);

    float pxGrid = uGR.x + uGR.z * 0.5 + (u - 0.5) * uGR.z * uS;
    float pyGrid = uGR.y + uGR.w * 0.5 + (v - 0.5) * uGR.w * uS;

    float px = mix(pxStrip, pxGrid, uGrid);
    float py = mix(pyStrip, pyGrid, uGrid);

    vec2 ndc = vec2((px / W) * 2.0 - 1.0, 1.0 - (py / H) * 2.0);
    gl_Position = vec4(ndc, 0.0, 1.0);
  }
`;

const CARD_FRAG = `
  precision highp float;
  uniform sampler2D uTex;
  uniform float uLoaded;
  uniform float uTexAspect;
  uniform vec2 uSize;
  uniform float uRev;
  uniform float uSeed;
  uniform float uHover;
  uniform float uOpacity;

  varying vec2 vUv;

  float hash21(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  vec2 coverUv(vec2 uv, float texAspect, float cardAspect) {
    vec2 outUv = uv;
    if (cardAspect > texAspect) {
      float scale = texAspect / max(cardAspect, 0.001);
      outUv.y = (outUv.y - 0.5) * scale + 0.5;
    } else {
      float scale = cardAspect / max(texAspect, 0.001);
      outUv.x = (outUv.x - 0.5) * scale + 0.5;
    }
    return clamp(outUv, 0.0, 1.0);
  }

  float sdRoundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    if (uOpacity < 0.005) discard;

    vec2 safeSize = max(uSize, vec2(1.0));
    float radius = safeSize.x * 0.048;
    vec2 p = (vUv - 0.5) * safeSize;
    float d = sdRoundBox(p, safeSize * 0.5 - vec2(radius), radius);
    float alpha = (1.0 - smoothstep(-0.8, 0.8, d)) * uOpacity;
    if (alpha < 0.003) discard;

    float cardAspect = safeSize.x / safeSize.y;
    vec3 col;
    if (uLoaded > 0.5) {
      col = texture2D(uTex, coverUv(vUv, uTexAspect, cardAspect)).rgb;
    } else {
      col = vec3(0.05);
    }

    vec2 grid = vec2(5.0, 7.0);
    vec2 cell = floor(clamp(vUv, 0.0, 0.9999) * grid);
    vec2 cellCenter = (cell + 0.5) / grid;
    float thresh = hash21(cell + vec2(uSeed, uSeed * 1.73)) * 0.92 + 0.04;

    if (thresh > uRev) {
      col = vec3(0.043, 0.043, 0.058);
    } else if (uRev - thresh < 0.12) {
      vec3 pix = uLoaded > 0.5
        ? texture2D(uTex, coverUv(cellCenter, uTexAspect, cardAspect)).rgb * 0.8
        : vec3(0.04);
      col = mix(col, pix, 0.85);
    }

    col *= 1.0 + uHover * 0.08;
    gl_FragColor = vec4(col, alpha);
  }
`;

const POST_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const POST_FRAG = `
  precision highp float;
  uniform sampler2D tScene;
  uniform vec2 uRes;
  uniform float uTime;

  varying vec2 vUv;

  float sdRoundViewport(vec2 p, vec2 hs, float r) {
    vec2 q = abs(p - hs) - (hs - vec2(r));
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    vec2 px = vUv * uRes;
    vec2 hs = uRes * 0.5;
    float m = min(uRes.x, uRes.y);

    float rad = 0.22 * m;
    float sd = sdRoundViewport(px, hs, rad);
    float d = max(0.0, -sd);
    float rim = 0.17 * m * (1.0 + 0.30 * smoothstep(0.25, 0.0, vUv.y));
    float t = clamp(1.0 - d / max(rim, 1.0), 0.0, 1.0);

    float eps = 2.0;
    float sx = sdRoundViewport(px + vec2(eps, 0.0), hs, rad) - sdRoundViewport(px - vec2(eps, 0.0), hs, rad);
    float sy = sdRoundViewport(px + vec2(0.0, eps), hs, rad) - sdRoundViewport(px - vec2(0.0, eps), hs, rad);
    vec2 n = normalize(vec2(sx, sy) + vec2(1e-6, 0.0));
    vec2 tang = vec2(-n.y, n.x);

    float offMag = t * t * rim * 0.46;
    float spread = t * t * t * 0.003 * m;

    vec3 col = vec3(0.0);
    for (int i = -2; i <= 2; i++) {
      vec2 tOff = tang * (float(i) * spread * 0.5);
      vec2 uvR = clamp((px - n * (offMag * 1.06) + tOff) / uRes, 0.001, 0.999);
      vec2 uvG = clamp((px - n * (offMag * 1.00) + tOff) / uRes, 0.001, 0.999);
      vec2 uvB = clamp((px - n * (offMag * 0.94) + tOff) / uRes, 0.001, 0.999);
      col.r += texture2D(tScene, uvR).r;
      col.g += texture2D(tScene, uvG).g;
      col.b += texture2D(tScene, uvB).b;
    }
    col *= 0.2;

    float ang = atan((px.y - uRes.y * 0.5) / max(uRes.y, 1.0), (px.x - uRes.x * 0.5) / max(uRes.x, 1.0));
    float T = uTime;

    float lr = 0.5 + 0.5 * (0.62 * sin(2.0 * ang + 0.55 * T) + 0.38 * sin(3.0 * ang - 0.41 * T + 1.7));
    float lg = 0.5 + 0.5 * (0.62 * sin(2.0 * ang - 0.47 * T + 2.3) + 0.38 * sin(ang - 0.33 * T + 4.1));
    float lb = 0.5 + 0.5 * (0.62 * sin(ang + 0.38 * T + 4.6) + 0.38 * sin(3.0 * ang + 0.52 * T + 0.9));

    lr = smoothstep(0.32, 0.9, lr);
    lg = smoothstep(0.32, 0.9, lg);
    lb = smoothstep(0.32, 0.9, lb);
    lg *= (1.0 - 0.65 * lr);

    float xEdge = min(vUv.x, 1.0 - vUv.x);
    float bottom = vUv.y;
    float top = 1.0 - vUv.y;
    float k = clamp(min(xEdge / 0.12, min(bottom / 0.19, top / 0.09)), 0.0, 1.0);
    float mask = pow(1.0 - k, 1.7);

    vec3 light = vec3(lr, lg, lb) + vec3(0.16, 0.15, 0.34);
    float luma = dot(light, vec3(0.299, 0.587, 0.114));
    light = mix(light, vec3(luma), 0.12);

    col += light * mask * 0.34;
    gl_FragColor = vec4(col, 1.0);
  }
`;

interface CardState {
  index: number;
  expIdx: number;
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  labelEl: HTMLDivElement;
  labelTextEl: HTMLSpanElement;
  labelOutEl: HTMLSpanElement | null;
  labelTimer: number | null;
  x: number;
  hover: number;
  rev: number;
  revStartMs: number;
  revDurMs: number;
  introDone: boolean;
  wasVisible: boolean;
  seed: number;
  gridSlot: number;
  gr: [number, number, number, number];
}

export const VektorGallery = forwardRef<VektorGalleryHandle, VektorGalleryProps>(
  function VektorGallery(
    {
      lang,
      gridMode,
      overlayOpen,
      paletteRgb,
      crossVideoRef,
      scrambleRef,
      staticTitleRef,
      onCenterChange,
      onSelectExperiment,
    },
    ref
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const labelsLayerRef = useRef<HTMLDivElement | null>(null);

    const langRef = useRef<Lang>(lang);
    const gridModeRef = useRef(gridMode);
    const overlayOpenRef = useRef(overlayOpen);
    const paletteTargetRef = useRef<[number, number, number]>(paletteRgb);
    const onCenterChangeRef = useRef(onCenterChange);
    const onSelectExperimentRef = useRef(onSelectExperiment);
    const jumpFnRef = useRef<((cards: number) => void) | null>(null);
    const gridToggleTriggerRef = useRef<((nextGrid: boolean) => void) | null>(null);
    const langSwapTriggerRef = useRef<((nextLang: Lang, prevLang: Lang) => void) | null>(null);

    useEffect(() => {
      onCenterChangeRef.current = onCenterChange;
    }, [onCenterChange]);

    useEffect(() => {
      onSelectExperimentRef.current = onSelectExperiment;
    }, [onSelectExperiment]);

    useEffect(() => {
      paletteTargetRef.current = paletteRgb;
    }, [paletteRgb]);

    useEffect(() => {
      overlayOpenRef.current = overlayOpen;
    }, [overlayOpen]);

    useEffect(() => {
      const prevLang = langRef.current;
      if (prevLang !== lang) {
        langRef.current = lang;
        if (langSwapTriggerRef.current) {
          langSwapTriggerRef.current(lang, prevLang);
        }
      }
    }, [lang]);

    useEffect(() => {
      const changed = gridModeRef.current !== gridMode;
      gridModeRef.current = gridMode;
      if (changed && gridToggleTriggerRef.current) {
        gridToggleTriggerRef.current(gridMode);
      }
    }, [gridMode]);

    useImperativeHandle(ref, () => ({
      jumpAhead: (cards: number) => {
        if (jumpFnRef.current) jumpFnRef.current(cards);
      },
    }));

    useEffect(() => {
      const mount = mountRef.current;
      const labelsLayer = labelsLayerRef.current;
      if (!mount || !labelsLayer) return;

      const canvas = document.createElement('canvas');
      canvas.className = 'vl-canvas';

      const glResult = createSafeWebGLContext(canvas);
      let renderer: THREE.WebGLRenderer | null = null;
      let isSoftwareGl = false;

      if (glResult) {
        isSoftwareGl = glResult.isSoftwareGl;
        try {
          renderer = new THREE.WebGLRenderer({
            canvas,
            context: glResult.gl,
            antialias: !isSoftwareGl,
            alpha: false,
            powerPreference: 'high-performance',
            stencil: false,
            depth: false,
          });
        } catch {
          renderer = null;
        }
      }

      if (!renderer) {
        const fallback = initCanvas2DFallback({
          mount,
          labelsLayer,
          getLang: () => langRef.current,
          getGridMode: () => gridModeRef.current,
          getOverlayOpen: () => overlayOpenRef.current,
          getPaletteRgb: () => paletteTargetRef.current,
          crossVideoRef,
          scrambleRef,
          staticTitleRef,
          onCenterChange: (idx, isInit) => onCenterChangeRef.current(idx, isInit),
          onSelectExperiment: (idx) => onSelectExperimentRef.current(idx),
        });
        jumpFnRef.current = fallback.jumpAhead;
        gridToggleTriggerRef.current = () => fallback.triggerGridToggle();
        langSwapTriggerRef.current = fallback.triggerLangSwap;
        return () => {
          jumpFnRef.current = null;
          gridToggleTriggerRef.current = null;
          langSwapTriggerRef.current = null;
          fallback.dispose();
        };
      }

      mount.appendChild(canvas);
      renderer.autoClear = false;
      renderer.toneMapping = THREE.NoToneMapping;

      let W = window.innerWidth;
      let H = window.innerHeight;
      let dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(dpr);
      renderer.setSize(W, H, false);

      let renderTarget = new THREE.WebGLRenderTarget(
        Math.max(1, Math.floor(W * dpr)),
        Math.max(1, Math.floor(H * dpr)),
        {
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
          format: THREE.RGBAFormat,
          depthBuffer: false,
          stencilBuffer: false,
        }
      );

      const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

      const bgScene = new THREE.Scene();
      const currentBase = new THREE.Vector3(
        paletteTargetRef.current[0],
        paletteTargetRef.current[1],
        paletteTargetRef.current[2]
      );
      const bgGeo = new THREE.PlaneGeometry(2, 2);
      const bgMat = new THREE.ShaderMaterial({
        uniforms: {
          uBase: { value: currentBase },
          uRes: { value: new THREE.Vector2(W * dpr, H * dpr) },
          uTime: { value: 0 },
        },
        vertexShader: BG_VERT,
        fragmentShader: BG_FRAG,
        depthTest: false,
        depthWrite: false,
      });
      bgScene.add(new THREE.Mesh(bgGeo, bgMat));

      const cardsScene = new THREE.Scene();
      const cardGeo = new THREE.PlaneGeometry(1, 1, 48, 1);

      const getMetrics = () => {
        const isMob = W < 760;
        const cardWFrac = isMob ? 0.42 : 0.174;
        const gapFrac = isMob ? 0.015 : 0.0046;
        const pitchFrac = cardWFrac + gapFrac;
        const topBase = isMob ? 0.26 : 0.217;
        const botBase = isMob ? 0.60 : 0.659;
        const distMul = isMob ? 1.6 : 1.0;
        return {
          isMob,
          cardWFrac,
          gapFrac,
          pitchFrac,
          topBase,
          botBase,
          distMul,
          span: CARD_COUNT * pitchFrac,
        };
      };

      const computeGridRects = (): Array<[number, number, number, number]> => {
        const isMob = W < 760;
        const cols = isMob ? 2 : 5;
        const rows = isMob ? 5 : 2;
        const gapX = isMob ? W * 0.05 : W * 0.016;
        const gapY = isMob ? H * 0.02 : H * 0.036;
        let gw = isMob ? W * 0.34 : W * 0.13;
        let gh = gw / 0.68;

        const maxGridH = isMob ? H * 0.78 : H * 0.68;
        const totalH = rows * gh + (rows - 1) * gapY;
        if (totalH > maxGridH) {
          gh = (maxGridH - (rows - 1) * gapY) / rows;
          gw = gh * 0.68;
        }
        const totalW = cols * gw + (cols - 1) * gapX;
        const clampedTotalH = rows * gh + (rows - 1) * gapY;
        const startX = (W - totalW) * 0.5;
        const startY = (H - clampedTotalH) * 0.5 + (isMob ? H * 0.01 : H * 0.015);

        const rects: Array<[number, number, number, number]> = [];
        for (let idx = 0; idx < EXP_COUNT; idx++) {
          const r = Math.floor(idx / cols);
          const c = idx % cols;
          rects.push([startX + c * (gw + gapX), startY + r * (gh + gapY), gw, gh]);
        }
        return rects;
      };

      let metrics = getMetrics();
      let gridRects = computeGridRects();

      const dummyData = new Uint8Array([13, 13, 16, 255]);
      const dummyTex = new THREE.DataTexture(dummyData, 1, 1, THREE.RGBAFormat);
      dummyTex.needsUpdate = true;

      const cards: CardState[] = [];
      const initialLang = langRef.current;

      for (let i = 0; i < CARD_COUNT; i++) {
        const expIdx = i % EXP_COUNT;
        const exp = EXPERIMENTS[expIdx];
        const seed = 1.7 + i * 3.13 + expIdx * 0.41;

        const material = new THREE.ShaderMaterial({
          uniforms: {
            uTex: { value: dummyTex },
            uLoaded: { value: 0 },
            uTexAspect: { value: 0.68 },
            uRes: { value: new THREE.Vector2(W, H) },
            uX: { value: 0 },
            uCardW: { value: W * metrics.cardWFrac },
            uTopBase: { value: metrics.topBase },
            uBotBase: { value: metrics.botBase },
            uDistMul: { value: metrics.distMul },
            uS: { value: 1 },
            uSize: { value: new THREE.Vector2(W * metrics.cardWFrac, H * 0.4) },
            uGrid: { value: 0 },
            uGR: { value: new THREE.Vector4(...gridRects[expIdx]) },
            uRev: { value: 0 },
            uSeed: { value: seed },
            uHover: { value: 0 },
            uOpacity: { value: 1 },
          },
          vertexShader: CARD_VERT,
          fragmentShader: CARD_FRAG,
          transparent: true,
          depthTest: false,
          depthWrite: false,
          side: THREE.DoubleSide,
        });

        const mesh = new THREE.Mesh(cardGeo, material);
        mesh.frustumCulled = false;
        cardsScene.add(mesh);

        const labelEl = document.createElement('div');
        labelEl.className = 'vl-card-label';
        labelEl.style.opacity = '0';

        const labelTextEl = document.createElement('span');
        labelTextEl.className = `vl-card-label-text ${initialLang === 'fa' ? 'is-fa' : 'is-en'}`;
        labelTextEl.dir = initialLang === 'fa' ? 'rtl' : 'ltr';
        labelTextEl.textContent = exp.cardLabel[initialLang];
        labelEl.appendChild(labelTextEl);

        labelsLayer.appendChild(labelEl);

        cards.push({
          index: i,
          expIdx,
          mesh,
          material,
          labelEl,
          labelTextEl,
          labelOutEl: null,
          labelTimer: null,
          x: 0,
          hover: 0,
          rev: 0,
          revStartMs: 0,
          revDurMs: 750,
          introDone: false,
          wasVisible: false,
          seed,
          gridSlot: i < EXP_COUNT ? i : -1,
          gr: gridRects[expIdx],
        });
      }

      // Linear left-to-right text sweep for every tilted floating card label
      langSwapTriggerRef.current = (nextLang, prevLang) => {
        for (const c of cards) {
          if (c.labelTimer) {
            window.clearTimeout(c.labelTimer);
            c.labelTimer = null;
          }
          if (c.labelOutEl) {
            c.labelOutEl.remove();
            c.labelOutEl = null;
          }
          const exp = EXPERIMENTS[c.expIdx];

          const outSpan = document.createElement('span');
          outSpan.className = `vl-card-label-text lt-out ${prevLang === 'fa' ? 'is-fa' : 'is-en'}`;
          outSpan.dir = prevLang === 'fa' ? 'rtl' : 'ltr';
          outSpan.textContent = exp.cardLabel[prevLang];
          c.labelEl.appendChild(outSpan);
          c.labelOutEl = outSpan;

          const inSpan = c.labelTextEl;
          inSpan.className = `vl-card-label-text ${nextLang === 'fa' ? 'is-fa' : 'is-en'}`;
          inSpan.dir = nextLang === 'fa' ? 'rtl' : 'ltr';
          inSpan.textContent = exp.cardLabel[nextLang];
          void inSpan.offsetWidth; // restart keyframe cleanly
          inSpan.classList.add('lt-in');

          c.labelTimer = window.setTimeout(() => {
            if (c.labelOutEl) {
              c.labelOutEl.remove();
              c.labelOutEl = null;
            }
            inSpan.classList.remove('lt-in');
            c.labelTimer = null;
          }, 560);
        }
      };

      const postScene = new THREE.Scene();
      const postGeo = new THREE.PlaneGeometry(2, 2);
      const postMat = new THREE.ShaderMaterial({
        uniforms: {
          tScene: { value: renderTarget.texture },
          uRes: { value: new THREE.Vector2(W * dpr, H * dpr) },
          uTime: { value: 0 },
        },
        vertexShader: POST_VERT,
        fragmentShader: POST_FRAG,
        depthTest: false,
        depthWrite: false,
      });
      postScene.add(new THREE.Mesh(postGeo, postMat));

      const loader = new THREE.TextureLoader();
      loader.setCrossOrigin('anonymous');
      const previews: Array<ReturnType<typeof playPreview>> = [];
      const loadedTextures: THREE.Texture[] = [];

      EXPERIMENTS.forEach((exp, expIdx) => {
        loader.load(
          exp.cardUrl,
          (tex) => {
            tex.minFilter = THREE.LinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.generateMipmaps = false;
            tex.needsUpdate = true;
            loadedTextures.push(tex);
            const img = tex.image as HTMLImageElement | undefined;
            const aspect = img && img.width > 0 && img.height > 0 ? img.width / img.height : 0.68;
            if (exp.videoUrl && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
              previews.push(playPreview(expIdx, exp.videoUrl, video => {
                const texture = new THREE.VideoTexture(video);
                loadedTextures.push(texture);
                for (const card of cards) {
                  if (card.expIdx === expIdx) card.material.uniforms.uTex.value = texture;
                }
              }));
            }
            for (const c of cards) {
              if (c.expIdx === expIdx) {
                c.material.uniforms.uTex.value = tex;
                c.material.uniforms.uLoaded.value = 1;
                c.material.uniforms.uTexAspect.value = aspect;
              }
            }
          },
          undefined,
          () => {
            // Keep flat fallback color on load error
          }
        );
      });

      let pos = 0.5 * metrics.pitchFrac - 0.002;
      let target = pos;
      let prevPos = pos;
      let gridProgress = gridModeRef.current ? 1 : 0;
      let centerExpIdx = 0;
      let frameCount = 0;
      let hasReportedInitial = false;
      let wasScrambling = false;

      const cardPt = (card: CardState, u: number, v: number): { x: number; y: number } => {
        const s = 1 + card.hover * 0.015;
        const cardW = W * metrics.cardWFrac;
        const cx = W * 0.5 + card.x * W;
        const pxStrip = cx + (u - 0.5) * cardW * s;
        const dxn = (pxStrip - W * 0.5) / W;

        const topY =
          H * (metrics.topBase - 0.03 * smoothstep(0.30, 0.45, Math.abs(dxn) * metrics.distMul));
        const botY =
          H * (metrics.botBase - 0.135 * smoothstep(0.12, 0.39, Math.abs(card.x) * metrics.distMul));
        const midY = 0.5 * (topY + botY);
        const halfH = 0.5 * (botY - topY) * s;
        const pyStrip = midY - halfH + v * (halfH * 2);

        const [gx, gy, gw, gh] = card.gr;
        const pxGrid = gx + gw * 0.5 + (u - 0.5) * gw * s;
        const pyGrid = gy + gh * 0.5 + (v - 0.5) * gh * s;

        return {
          x: pxStrip + (pxGrid - pxStrip) * gridProgress,
          y: pyStrip + (pyGrid - pyStrip) * gridProgress,
        };
      };

      const pickCard = (clientX: number, clientY: number): CardState | null => {
        for (let i = cards.length - 1; i >= 0; i--) {
          const c = cards[i];
          if (gridProgress > 0.4 && c.gridSlot < 0) continue;
          if (gridProgress < 0.4 && Math.abs(c.x) > 0.65) continue;

          const tl = cardPt(c, 0, 0);
          const br = cardPt(c, 1, 1);
          const tr = cardPt(c, 1, 0);
          const bl = cardPt(c, 0, 1);

          const minX = Math.min(tl.x, bl.x);
          const maxX = Math.max(tr.x, br.x);
          const minY = Math.min(tl.y, tr.y);
          const maxY = Math.max(bl.y, br.y);

          if (clientX >= minX && clientX <= maxX && clientY >= minY && clientY <= maxY) {
            return c;
          }
        }
        return null;
      };

      const assignGridSlots = (nowMs: number) => {
        for (const c of cards) {
          c.gridSlot = -1;
          c.rev = 0;
          c.revStartMs = nowMs + Math.random() * 120;
          c.revDurMs = 750;
          c.introDone = true;
          c.seed = 1.7 + Math.random() * 90;
          c.material.uniforms.uSeed.value = c.seed;
        }
        for (let expIdx = 0; expIdx < EXP_COUNT; expIdx++) {
          let bestCard = cards[expIdx];
          let bestDist = Infinity;
          for (const c of cards) {
            if (c.expIdx === expIdx) {
              const d = Math.abs(c.x);
              if (d < bestDist) {
                bestDist = d;
                bestCard = c;
              }
            }
          }
          bestCard.gridSlot = expIdx;
          bestCard.gr = gridRects[expIdx];
          bestCard.material.uniforms.uGR.value.set(...bestCard.gr);
        }
      };

      gridToggleTriggerRef.current = () => {
        assignGridSlots(performance.now());
      };

      jumpFnRef.current = (cardsAhead: number) => {
        if (gridModeRef.current || overlayOpenRef.current) return;
        target += cardsAhead * metrics.pitchFrac;
      };

      let isDragging = false;
      let dragStartX = 0;
      let dragStartY = 0;
      let dragStartTarget = 0;
      let dragDist = 0;
      let pointerX = -1000;
      let pointerY = -1000;
      let hoveredCardIndex = -1;

      const onWheel = (e: WheelEvent) => {
        if (overlayOpenRef.current || gridModeRef.current) return;
        e.preventDefault();
        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        const factor = metrics.isMob ? 0.00042 * 2 : 0.00042;
        target += delta * factor;
      };

      const onPointerDown = (e: PointerEvent) => {
        if (overlayOpenRef.current || gridModeRef.current) return;
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        isDragging = true;
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        dragStartTarget = target;
        dragDist = 0;
        canvas.setPointerCapture(e.pointerId);
      };

      const onPointerMove = (e: PointerEvent) => {
        pointerX = e.clientX;
        pointerY = e.clientY;

        if (isDragging && !overlayOpenRef.current && !gridModeRef.current) {
          const dx = e.clientX - dragStartX;
          const dy = e.clientY - dragStartY;
          dragDist = Math.max(dragDist, Math.hypot(dx, dy));
          target = dragStartTarget - (dx / W) * 1.1;
        }

        if (overlayOpenRef.current) {
          hoveredCardIndex = -1;
          canvas.style.cursor = 'default';
          return;
        }

        const hit = pickCard(pointerX, pointerY);
        hoveredCardIndex = hit ? hit.index : -1;
        canvas.style.cursor = hit ? 'pointer' : isDragging ? 'grabbing' : 'default';
      };

      const onPointerUp = (e: PointerEvent) => {
        if (isDragging) {
          isDragging = false;
          try {
            canvas.releasePointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          if (dragDist < 6 && !overlayOpenRef.current) {
            const hit = pickCard(e.clientX, e.clientY);
            if (hit) {
              onSelectExperimentRef.current(hit.expIdx);
            }
          }
        } else if (e.target === canvas && !overlayOpenRef.current && gridModeRef.current) {
          const hit = pickCard(e.clientX, e.clientY);
          if (hit) {
            onSelectExperimentRef.current(hit.expIdx);
          }
        }
        const hit = overlayOpenRef.current ? null : pickCard(e.clientX, e.clientY);
        canvas.style.cursor = hit ? 'pointer' : 'default';
      };

      const onPointerLeave = () => {
        hoveredCardIndex = -1;
        canvas.style.cursor = 'default';
      };

      const onKeyDown = (e: KeyboardEvent) => {
        if (overlayOpenRef.current || gridModeRef.current) return;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          const snapped = Math.round(target / metrics.pitchFrac);
          target = (snapped + 1) * metrics.pitchFrac;
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          const snapped = Math.round(target / metrics.pitchFrac);
          target = (snapped - 1) * metrics.pitchFrac;
        }
      };

      const onResize = () => {
        W = window.innerWidth;
        H = window.innerHeight;
        dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
        renderer.setPixelRatio(dpr);
        renderer.setSize(W, H, false);

        renderTarget.dispose();
        renderTarget = new THREE.WebGLRenderTarget(
          Math.max(1, Math.floor(W * dpr)),
          Math.max(1, Math.floor(H * dpr)),
          {
            minFilter: THREE.LinearFilter,
            magFilter: THREE.LinearFilter,
            format: THREE.RGBAFormat,
            depthBuffer: false,
            stencilBuffer: false,
          }
        );

        postMat.uniforms.tScene.value = renderTarget.texture;
        postMat.uniforms.uRes.value.set(W * dpr, H * dpr);
        bgMat.uniforms.uRes.value.set(W * dpr, H * dpr);

        metrics = getMetrics();
        gridRects = computeGridRects();

        for (const c of cards) {
          c.material.uniforms.uRes.value.set(W, H);
          c.material.uniforms.uCardW.value = W * metrics.cardWFrac;
          c.material.uniforms.uTopBase.value = metrics.topBase;
          c.material.uniforms.uBotBase.value = metrics.botBase;
          c.material.uniforms.uDistMul.value = metrics.distMul;
          const slot = c.gridSlot >= 0 ? c.gridSlot : c.expIdx;
          c.gr = gridRects[slot];
          c.material.uniforms.uGR.value.set(...c.gr);
        }
      };

      window.addEventListener('wheel', onWheel, { passive: false });
      canvas.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      canvas.addEventListener('pointerleave', onPointerLeave);
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('resize', onResize);

      let frameId = 0;
      let disposed = false;
      let startTimeMs = 0;
      let lastTimeMs = 0;

      const afterDraw = (cb: () => void) => {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      };

      const renderFrame = (nowMs: number) => {
        if (disposed) return;
        const hovered = cards[hoveredCardIndex]?.expIdx;
        for (const preview of previews) {
          const focused = preview.index === (hovered ?? centerExpIdx);
          const nearby = gridProgress < 0.5 && cards.some(card =>
            card.wasVisible && card.expIdx === preview.index && Math.abs(card.x) < metrics.pitchFrac * 0.8
          );
          preview.setSuspended(overlayOpenRef.current || (!focused && !nearby));
        }
        if (overlayOpenRef.current) {
          frameId = requestAnimationFrame(renderFrame);
          return;
        }
        if (startTimeMs === 0) {
          startTimeMs = nowMs;
          lastTimeMs = nowMs;
        }

        const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastTimeMs) / 1000));
        lastTimeMs = nowMs;
        const elapsedSec = (nowMs - startTimeMs) / 1000;
        frameCount++;

        prevPos = pos;
        const ease = 1 - Math.pow(1 - 0.12, dt * 30);
        pos += (target - pos) * ease;

        const targetGrid = gridModeRef.current ? 1 : 0;
        gridProgress += (targetGrid - gridProgress) * (1 - Math.pow(0.88, dt * 60));
        if (Math.abs(targetGrid - gridProgress) < 0.0005) gridProgress = targetGrid;

        const pTarget = paletteTargetRef.current;
        currentBase.x += (pTarget[0] - currentBase.x) * 0.05;
        currentBase.y += (pTarget[1] - currentBase.y) * 0.05;
        currentBase.z += (pTarget[2] - currentBase.z) * 0.05;

        bgMat.uniforms.uTime.value = elapsedSec;
        postMat.uniforms.uTime.value = elapsedSec;

        let bestCenterDist = Infinity;
        let nextCenterExp = centerExpIdx;
        const cardW = W * metrics.cardWFrac;

        for (const c of cards) {
          const x = wrap(c.index * metrics.pitchFrac - pos, metrics.span);
          c.x = x;

          const distAbs = Math.abs(x);
          if (distAbs < bestCenterDist) {
            bestCenterDist = distAbs;
            nextCenterExp = c.expIdx;
          }

          const isVisibleNow = distAbs < 0.62;
          if (!c.introDone) {
            const introRev = Math.max(0, Math.min(1, (elapsedSec - 0.2 - distAbs * 0.8) / 0.9));
            c.rev = introRev;
            if (introRev >= 1 || gridProgress > 0.01) {
              c.introDone = true;
            }
          } else {
            if (isVisibleNow && !c.wasVisible && gridProgress < 0.5) {
              c.revStartMs = nowMs + Math.random() * 120;
              c.revDurMs = 750;
              c.rev = 0;
            }
            if (c.revStartMs > 0) {
              const p = (nowMs - c.revStartMs) / c.revDurMs;
              c.rev = Math.max(0, Math.min(1, p));
            } else if (c.introDone && c.rev < 1) {
              c.rev = 1;
            }
          }
          c.wasVisible = isVisibleNow;

          const wantHover = hoveredCardIndex === c.index ? 1 : 0;
          c.hover += (wantHover - c.hover) * (1 - Math.pow(0.82, dt * 60));

          const s = 1 + c.hover * 0.015;
          const topAtCenter =
            H * (metrics.topBase - 0.03 * smoothstep(0.30, 0.45, distAbs * metrics.distMul));
          const botAtCenter =
            H * (metrics.botBase - 0.135 * smoothstep(0.12, 0.39, distAbs * metrics.distMul));
          const stripH = (botAtCenter - topAtCenter) * s;
          const stripW = cardW * s;

          const sizeW = stripW + (c.gr[2] * s - stripW) * gridProgress;
          const sizeH = stripH + (c.gr[3] * s - stripH) * gridProgress;

          const opacity = c.gridSlot >= 0 ? 1 : 1 - gridProgress;

          c.material.uniforms.uX.value = x;
          c.material.uniforms.uS.value = s;
          c.material.uniforms.uSize.value.set(sizeW, sizeH);
          c.material.uniforms.uGrid.value = gridProgress;
          c.material.uniforms.uRev.value = c.rev;
          c.material.uniforms.uHover.value = c.hover;
          c.material.uniforms.uOpacity.value = opacity;

          const labelVisible =
            c.gridSlot >= 0
              ? distAbs < 0.72 || gridProgress > 0.2
              : distAbs < 0.72 && gridProgress < 0.92;
          if (!labelVisible || opacity < 0.04) {
            c.labelEl.style.opacity = '0';
          } else {
            const p0 = cardPt(c, 0, 0);
            const p1 = cardPt(c, 1, 0);
            const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
            const lx = p0.x + 2;
            const ly = p0.y - 0.008 * H;
            c.labelEl.style.transform = `translate3d(${lx.toFixed(1)}px, ${ly.toFixed(1)}px, 0) translateY(-100%) rotate(${ang.toFixed(4)}rad)`;
            c.labelEl.style.opacity = opacity.toFixed(3);
          }
        }

        if (!hasReportedInitial || nextCenterExp !== centerExpIdx) {
          const isInitial = !hasReportedInitial;
          hasReportedInitial = true;
          centerExpIdx = nextCenterExp;
          onCenterChangeRef.current(centerExpIdx, isInitial);
        }

        // Scramble overlay while scrolling; reveal LinearText cleanly when stopped
        const scrambleEl = scrambleRef.current;
        const staticEl = staticTitleRef.current;
        if (scrambleEl && staticEl && !gridModeRef.current) {
          const moving = Math.abs(target - pos) > 0.004;
          if (moving) {
            wasScrambling = true;
            staticEl.style.opacity = '0';
            scrambleEl.style.opacity = '1';
            scrambleEl.className = `vl-title-scramble ${langRef.current === 'fa' ? 'is-fa' : ''}`;
            scrambleEl.dir = langRef.current === 'fa' ? 'rtl' : 'ltr';
            if (frameCount % 3 === 0) {
              scrambleEl.textContent = randomScrambleCode(langRef.current);
            }
          } else if (wasScrambling) {
            wasScrambling = false;
            scrambleEl.style.opacity = '0';
            staticEl.style.opacity = '1';
          }
        }

        const video = crossVideoRef.current;
        if (video) {
          const scrollVel = Math.abs(pos - prevPos) / dt;
          const nextRate = Math.max(1.0, Math.min(5.0, 1.0 + scrollVel * 4.5));
          if (Math.abs(video.playbackRate - nextRate) > 0.05) {
            try {
              video.playbackRate = nextRate;
            } catch {
              // ignore
            }
          }
        }

        renderer.setRenderTarget(renderTarget);
        renderer.clear(true, false, false);
        renderer.render(bgScene, orthoCam);
        renderer.render(cardsScene, orthoCam);

        renderer.setRenderTarget(null);
        renderer.clear(true, false, false);
        renderer.render(postScene, orthoCam);

        if (isSoftwareGl) {
          afterDraw(() => {
            frameId = requestAnimationFrame(renderFrame);
          });
        } else {
          frameId = requestAnimationFrame(renderFrame);
        }
      };

      const readyPromise =
        document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
      readyPromise.then(() => {
        if (!disposed) {
          frameId = requestAnimationFrame(renderFrame);
        }
      });

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);

        window.removeEventListener('wheel', onWheel);
        canvas.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointerleave', onPointerLeave);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('resize', onResize);

        jumpFnRef.current = null;
        gridToggleTriggerRef.current = null;
        langSwapTriggerRef.current = null;

        for (const c of cards) {
          if (c.labelTimer) window.clearTimeout(c.labelTimer);
          c.material.dispose();
          c.labelEl.remove();
        }
        cardGeo.dispose();
        bgGeo.dispose();
        bgMat.dispose();
        postGeo.dispose();
        postMat.dispose();
        dummyTex.dispose();
        for (const preview of previews) preview.dispose();
        for (const tex of loadedTextures) tex.dispose();
        renderTarget.dispose();
        renderer.dispose();
        canvas.remove();
      };
    }, [crossVideoRef, scrambleRef, staticTitleRef]);

    return (
      <>
        <div ref={mountRef} className="fixed inset-0 w-full h-full" />
        <div ref={labelsLayerRef} className="vl-labels-layer" aria-hidden="true" />
      </>
    );
  }
);
