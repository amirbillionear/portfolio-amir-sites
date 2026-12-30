import { playPreview, EXPERIMENTS, randomScrambleCode, type Lang } from './experiments';

interface FallbackOptions {
  mount: HTMLDivElement;
  labelsLayer: HTMLDivElement;
  getLang: () => Lang;
  getGridMode: () => boolean;
  getOverlayOpen: () => boolean;
  getPaletteRgb: () => [number, number, number];
  crossVideoRef: React.RefObject<HTMLVideoElement | null>;
  scrambleRef: React.RefObject<HTMLSpanElement | null>;
  staticTitleRef: React.RefObject<HTMLSpanElement | null>;
  onCenterChange: (expIndex: number, isInitial: boolean) => void;
  onSelectExperiment: (expIndex: number) => void;
}

export interface FallbackController {
  jumpAhead: (cards: number) => void;
  triggerGridToggle: () => void;
  triggerLangSwap: (nextLang: Lang, prevLang: Lang) => void;
  dispose: () => void;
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

function hash21(cx: number, cy: number, seed: number): number {
  const n = Math.sin((cx + seed) * 127.1 + (cy + seed * 1.73) * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

interface Card2D {
  index: number;
  expIdx: number;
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

export function initCanvas2DFallback(opts: FallbackOptions): FallbackController {
  const {
    mount,
    labelsLayer,
    getLang,
    getGridMode,
    getOverlayOpen,
    getPaletteRgb,
    crossVideoRef,
    scrambleRef,
    staticTitleRef,
    onCenterChange,
    onSelectExperiment,
  } = opts;

  const canvas = document.createElement('canvas');
  canvas.className = 'vl-canvas';
  mount.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  let W = window.innerWidth;
  let H = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  const resizeCanvas = () => {
    W = window.innerWidth;
    H = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(W * dpr));
    canvas.height = Math.max(1, Math.floor(H * dpr));
  };
  resizeCanvas();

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

  // Load poster images with CORS safety
  const previews: Array<ReturnType<typeof playPreview>> = [];
  const videos = new Map<number, HTMLVideoElement>();
  const images: Array<HTMLImageElement | null> = Array(EXP_COUNT).fill(null);
  const imageLoaded: boolean[] = Array(EXP_COUNT).fill(false);

  EXPERIMENTS.forEach((exp, idx) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      images[idx] = img;
      imageLoaded[idx] = true;
    };
    img.src = exp.cardUrl;
    if (exp.videoUrl && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      previews.push(playPreview(idx, exp.videoUrl, video => videos.set(idx, video)));
    }
  });

  const initialLang = getLang();
  const cards: Card2D[] = [];
  for (let i = 0; i < CARD_COUNT; i++) {
    const expIdx = i % EXP_COUNT;
    const exp = EXPERIMENTS[expIdx];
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
      seed: 1.7 + i * 3.13 + expIdx * 0.41,
      gridSlot: i < EXP_COUNT ? i : -1,
      gr: gridRects[expIdx],
    });
  }

  let pos = 0.5 * metrics.pitchFrac - 0.002;
  let target = pos;
  let prevPos = pos;
  let gridProgress = getGridMode() ? 1 : 0;
  let centerExpIdx = 0;
  let frameCount = 0;
  let hasReportedInitial = false;
  let wasScrambling = false;

  const initBase = getPaletteRgb();
  const currentBase: [number, number, number] = [initBase[0], initBase[1], initBase[2]];

  const cardPt = (card: Card2D, u: number, v: number): { x: number; y: number } => {
    const s = 1 + card.hover * 0.015;
    const cardW = W * metrics.cardWFrac;
    const cx = W * 0.5 + card.x * W;
    const pxStrip = cx + (u - 0.5) * cardW * s;
    const dxn = (pxStrip - W * 0.5) / W;

    const topY =
      H * (metrics.topBase - 0.03 * smoothstep(0.3, 0.45, Math.abs(dxn) * metrics.distMul));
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

  const pickCard = (clientX: number, clientY: number): Card2D | null => {
    for (let i = cards.length - 1; i >= 0; i--) {
      const c = cards[i];
      if (gridProgress > 0.4 && c.gridSlot < 0) continue;
      if (gridProgress < 0.4 && Math.abs(c.x) > 0.65) continue;
      const tl = cardPt(c, 0, 0);
      const tr = cardPt(c, 1, 0);
      const bl = cardPt(c, 0, 1);
      const br = cardPt(c, 1, 1);
      if (
        clientX >= Math.min(tl.x, bl.x) &&
        clientX <= Math.max(tr.x, br.x) &&
        clientY >= Math.min(tl.y, tr.y) &&
        clientY <= Math.max(bl.y, br.y)
      ) {
        return c;
      }
    }
    return null;
  };

  const triggerGridToggle = () => {
    const nowMs = performance.now();
    for (const c of cards) {
      c.gridSlot = -1;
      c.rev = 0;
      c.revStartMs = nowMs + Math.random() * 120;
      c.revDurMs = 750;
      c.introDone = true;
      c.seed = 1.7 + Math.random() * 90;
    }
    for (let expIdx = 0; expIdx < EXP_COUNT; expIdx++) {
      let bestCard = cards[expIdx];
      let bestDist = Infinity;
      for (const c of cards) {
        if (c.expIdx === expIdx && Math.abs(c.x) < bestDist) {
          bestDist = Math.abs(c.x);
          bestCard = c;
        }
      }
      bestCard.gridSlot = expIdx;
      bestCard.gr = gridRects[expIdx];
    }
  };

  const triggerLangSwap = (nextLang: Lang, prevLang: Lang) => {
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
      void inSpan.offsetWidth;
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

  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragStartTarget = 0;
  let dragDist = 0;
  let hoveredCardIndex = -1;

  const onWheel = (e: WheelEvent) => {
    if (getOverlayOpen() || getGridMode()) return;
    e.preventDefault();
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const factor = metrics.isMob ? 0.00042 * 2 : 0.00042;
    target += delta * factor;
  };

  const onPointerDown = (e: PointerEvent) => {
    if (getOverlayOpen() || getGridMode()) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    isDragging = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragStartTarget = target;
    dragDist = 0;
    canvas.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: PointerEvent) => {
    if (isDragging && !getOverlayOpen() && !getGridMode()) {
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      dragDist = Math.max(dragDist, Math.hypot(dx, dy));
      target = dragStartTarget - (dx / W) * 1.1;
    }
    if (getOverlayOpen()) {
      hoveredCardIndex = -1;
      canvas.style.cursor = 'default';
      return;
    }
    const hit = pickCard(e.clientX, e.clientY);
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
      if (dragDist < 6 && !getOverlayOpen()) {
        const hit = pickCard(e.clientX, e.clientY);
        if (hit) onSelectExperiment(hit.expIdx);
      }
    } else if (e.target === canvas && !getOverlayOpen() && getGridMode()) {
      const hit = pickCard(e.clientX, e.clientY);
      if (hit) onSelectExperiment(hit.expIdx);
    }
    const hit = getOverlayOpen() ? null : pickCard(e.clientX, e.clientY);
    canvas.style.cursor = hit ? 'pointer' : 'default';
  };

  const onPointerLeave = () => {
    hoveredCardIndex = -1;
    canvas.style.cursor = 'default';
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (getOverlayOpen() || getGridMode()) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      target = (Math.round(target / metrics.pitchFrac) + 1) * metrics.pitchFrac;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      target = (Math.round(target / metrics.pitchFrac) - 1) * metrics.pitchFrac;
    }
  };

  const onResize = () => {
    resizeCanvas();
    metrics = getMetrics();
    gridRects = computeGridRects();
    for (const c of cards) {
      const slot = c.gridSlot >= 0 ? c.gridSlot : c.expIdx;
      c.gr = gridRects[slot];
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

  const drawRimLights = (T: number) => {
    if (!ctx) return;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    // Drifting RGB/pastel corner & border glows approximating the WebGL glass rim
    const glowDefs: Array<{ x: number; y: number; r: number; color: string }> = [
      {
        x: W * (0.5 + 0.44 * Math.sin(0.55 * T + 0.4)),
        y: H * (0.98 - 0.06 * Math.abs(Math.cos(0.41 * T))),
        r: Math.min(W, H) * 0.48,
        color: 'rgba(130, 210, 245, 0.22)',
      },
      {
        x: W * (0.5 + 0.46 * Math.sin(-0.47 * T + 2.3)),
        y: H * (0.04 + 0.08 * Math.abs(Math.sin(0.33 * T))),
        r: Math.min(W, H) * 0.44,
        color: 'rgba(182, 148, 255, 0.20)',
      },
      {
        x: W * (0.02 + 0.06 * Math.abs(Math.sin(0.38 * T + 1.1))),
        y: H * (0.5 + 0.36 * Math.cos(0.52 * T)),
        r: Math.min(W, H) * 0.42,
        color: 'rgba(240, 146, 198, 0.18)',
      },
      {
        x: W * (0.98 - 0.06 * Math.abs(Math.cos(0.44 * T + 0.7))),
        y: H * (0.5 + 0.36 * Math.sin(0.39 * T + 1.9)),
        r: Math.min(W, H) * 0.42,
        color: 'rgba(128, 232, 198, 0.18)',
      },
    ];

    for (const g of glowDefs) {
      const grad = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, g.r);
      grad.addColorStop(0, g.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.restore();
  };

  const renderFrame = (nowMs: number) => {
    if (disposed || !ctx) return;
    const hovered = cards[hoveredCardIndex]?.expIdx;
    for (const preview of previews) {
      const focused = preview.index === (hovered ?? centerExpIdx);
      const nearby = gridProgress < 0.5 && cards.some(card =>
        card.wasVisible && card.expIdx === preview.index && Math.abs(card.x) < metrics.pitchFrac * 0.8
      );
      preview.setSuspended(getOverlayOpen() || (!focused && !nearby));
    }
    if (getOverlayOpen()) {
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
    pos += (target - pos) * (1 - Math.pow(1 - 0.12, dt * 30));

    const targetGrid = getGridMode() ? 1 : 0;
    gridProgress += (targetGrid - gridProgress) * (1 - Math.pow(0.88, dt * 60));
    if (Math.abs(targetGrid - gridProgress) < 0.0005) gridProgress = targetGrid;

    const pTarget = getPaletteRgb();
    currentBase[0] += (pTarget[0] - currentBase[0]) * 0.05;
    currentBase[1] += (pTarget[1] - currentBase[1]) * 0.05;
    currentBase[2] += (pTarget[2] - currentBase[2]) * 0.05;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Background with center lift
    const r0 = Math.round(currentBase[0] * 255);
    const g0 = Math.round(currentBase[1] * 255);
    const b0 = Math.round(currentBase[2] * 255);
    const r1 = Math.min(255, Math.round(currentBase[0] * 1.25 * 255));
    const g1 = Math.min(255, Math.round(currentBase[1] * 1.25 * 255));
    const b1 = Math.min(255, Math.round(currentBase[2] * 1.25 * 255));

    const bgGrad = ctx.createRadialGradient(
      W * 0.5,
      H * 0.5,
      0,
      W * 0.5,
      H * 0.5,
      Math.max(W, H) * 0.72
    );
    bgGrad.addColorStop(0, `rgb(${r1},${g1},${b1})`);
    bgGrad.addColorStop(1, `rgb(${r0},${g0},${b0})`);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    let bestCenterDist = Infinity;
    let nextCenterExp = centerExpIdx;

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
        if (introRev >= 1 || gridProgress > 0.01) c.introDone = true;
      } else {
        if (isVisibleNow && !c.wasVisible && gridProgress < 0.5) {
          c.revStartMs = nowMs + Math.random() * 120;
          c.revDurMs = 750;
          c.rev = 0;
        }
        if (c.revStartMs > 0) {
          c.rev = Math.max(0, Math.min(1, (nowMs - c.revStartMs) / c.revDurMs));
        } else if (c.introDone && c.rev < 1) {
          c.rev = 1;
        }
      }
      c.wasVisible = isVisibleNow;

      const wantHover = hoveredCardIndex === c.index ? 1 : 0;
      c.hover += (wantHover - c.hover) * (1 - Math.pow(0.82, dt * 60));

      const opacity = c.gridSlot >= 0 ? 1 : 1 - gridProgress;
      const shouldDraw = c.gridSlot >= 0 ? distAbs < 0.72 || gridProgress > 0.02 : distAbs < 0.72 && opacity > 0.02;

      if (!shouldDraw) {
        c.labelEl.style.opacity = '0';
        continue;
      }

      const tl = cardPt(c, 0, 0);
      const tr = cardPt(c, 1, 0);
      const bl = cardPt(c, 0, 1);
      const cw = Math.max(1, tr.x - tl.x);
      const ch = Math.max(1, bl.y - tl.y);
      const radius = cw * 0.048;

      ctx.save();
      ctx.globalAlpha = opacity;
      drawRoundedRectPath(ctx, tl.x, tl.y, cw, ch, radius);
      ctx.clip();

      const img = images[c.expIdx];
      if (imageLoaded[c.expIdx] && img && img.naturalWidth > 0) {
        const imgAspect = img.naturalWidth / img.naturalHeight;
        const cardAspect = cw / ch;
        let sx = 0;
        let sy = 0;
        let sw = img.naturalWidth;
        let sh = img.naturalHeight;
        if (cardAspect > imgAspect) {
          sh = img.naturalWidth / cardAspect;
          sy = (img.naturalHeight - sh) * 0.5;
        } else {
          sw = img.naturalHeight * cardAspect;
          sx = (img.naturalWidth - sw) * 0.5;
        }
        ctx.drawImage(videos.get(c.expIdx) ?? img, sx, sy, sw, sh, tl.x, tl.y, cw, ch);
      } else {
        ctx.fillStyle = 'rgb(13,13,15)';
        ctx.fillRect(tl.x, tl.y, cw, ch);
      }

      // 5 x 7 block-reveal overlay
      if (c.rev < 0.999) {
        const cols = 5;
        const rows = 7;
        const cellW = cw / cols;
        const cellH = ch / rows;
        ctx.fillStyle = 'rgb(11, 11, 15)';
        for (let r = 0; r < rows; r++) {
          for (let col = 0; col < cols; col++) {
            const thresh = hash21(col, rows - 1 - r, c.seed) * 0.92 + 0.04;
            if (thresh > c.rev) {
              ctx.fillRect(tl.x + col * cellW - 0.5, tl.y + r * cellH - 0.5, cellW + 1, cellH + 1);
            }
          }
        }
      }

      if (c.hover > 0.01) {
        ctx.fillStyle = `rgba(255,255,255,${(c.hover * 0.08).toFixed(3)})`;
        ctx.fillRect(tl.x, tl.y, cw, ch);
      }

      ctx.restore();

      const ang = Math.atan2(tr.y - tl.y, tr.x - tl.x);
      c.labelEl.style.transform = `translate3d(${(tl.x + 2).toFixed(1)}px, ${(tl.y - 0.008 * H).toFixed(1)}px, 0) translateY(-100%) rotate(${ang.toFixed(4)}rad)`;
      c.labelEl.style.opacity = opacity.toFixed(3);
    }

    drawRimLights(elapsedSec);

    if (!hasReportedInitial || nextCenterExp !== centerExpIdx) {
      const isInitial = !hasReportedInitial;
      hasReportedInitial = true;
      centerExpIdx = nextCenterExp;
      onCenterChange(centerExpIdx, isInitial);
    }

    const scrambleEl = scrambleRef.current;
    const staticEl = staticTitleRef.current;
    if (scrambleEl && staticEl && !getGridMode()) {
      const moving = Math.abs(target - pos) > 0.004;
      const curLang = getLang();
      if (moving) {
        wasScrambling = true;
        staticEl.style.opacity = '0';
        scrambleEl.style.opacity = '1';
        scrambleEl.className = `vl-title-scramble ${curLang === 'fa' ? 'is-fa' : ''}`;
        scrambleEl.dir = curLang === 'fa' ? 'rtl' : 'ltr';
        if (frameCount % 3 === 0) {
          scrambleEl.textContent = randomScrambleCode(curLang);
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

    frameId = requestAnimationFrame(renderFrame);
  };

  const readyPromise =
    document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  readyPromise.then(() => {
    if (!disposed) frameId = requestAnimationFrame(renderFrame);
  });

  return {
    jumpAhead: (cardsAhead: number) => {
      if (getGridMode() || getOverlayOpen()) return;
      target += cardsAhead * metrics.pitchFrac;
    },
    triggerGridToggle,
    triggerLangSwap,
    dispose: () => {
      disposed = true;
      for (const preview of previews) preview.dispose();
      cancelAnimationFrame(frameId);
      window.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
      for (const c of cards) {
        if (c.labelTimer) window.clearTimeout(c.labelTimer);
        c.labelEl.remove();
      }
      canvas.remove();
    },
  };
}
