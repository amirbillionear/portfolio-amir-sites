// Cubic strokes in viewport coordinates, from the outer arc into the loop.
const curves = [
  [-.11,.22, .18,-.10, .99,-.11, 1.01,.36],
  [1.01,.36, 1.04,.98, .28,1.19, .06,.83],
  [.06,.83, -.17,.45, .47,.05, .78,.35],
  [.78,.35, 1.09,.67, .37,1.07, .20,.75],
  [.20,.75, .08,.47, .83,.30, 1.08,1.18],
];

const points = curves.flatMap(([x,y,a,b,c,d,e,f]) =>
  Array.from({length: 100}, (_,i) => {
    const t = i / 100, u = 1-t;
    return [u**3*x + 3*u*u*t*a + 3*u*t*t*c + t**3*e,
            u**3*y + 3*u*u*t*b + 3*u*t*t*d + t**3*f];
  })
);

export function themeWipe(canvas: HTMLCanvasElement, toggle: () => void) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return toggle();
  const scale = Math.min(devicePixelRatio, 1800 / Math.max(innerWidth, innerHeight));
  const w = canvas.width = Math.round(innerWidth * scale);
  const h = canvas.height = Math.round(innerHeight * scale);
  ctx.strokeStyle = ctx.fillStyle = '#0630f8';
  if (innerWidth <= 759 && h > w) return portraitWipe(ctx, toggle);
  ctx.scale(w / 1.6, h);
  ctx.lineCap = ctx.lineJoin = 'round';
  canvas.hidden = false;
  let changed = false;
  const start = performance.now();
  function frame(now: number) {
    const ms = now - start;
    const clamp = (x: number) => Math.min(1, Math.max(0, x));
    const enter = clamp(ms / 840);
    const leave = clamp((ms - 935) / 800);
    const first = Math.floor(leave * leave * points.length);
    const last = Math.ceil(Math.min(1, enter * .87 + leave * .75) * points.length);
    // Expand the brush to a solid cover, then taper it as the tail unwinds.
    const width = Math.min(.09 + .65 * enter ** 2, .30 + .44 * (1-clamp(leave*2.6)) ** 2);
    ctx!.clearRect(0,0,1.6,1);
    if (enter === 1 && leave === 0) {
      ctx!.fillRect(0,0,1.6,1);
    } else {
      ctx!.lineWidth = width;
      ctx!.beginPath();
      for (let i=first; i<last; i++) {
        const [x,y] = points[i];
        ctx!.lineTo(x*1.6,y);
      }
      ctx!.stroke();
    }
    if (!changed && enter === 1) {
      changed = true;
      toggle();
    }
    if (leave < 1) requestAnimationFrame(frame);
    else {
      canvas.hidden = true;
      canvas.width = canvas.height = 1;
    }
  }
  requestAnimationFrame(frame);
}
// Measure the portrait stroke in screen pixels so its tip stays round
// and travels at the same speed through long sweeps and tight turns.
function portraitWipe(ctx: CanvasRenderingContext2D, toggle: () => void) {
  const {canvas} = ctx;
  const {width:w, height:h} = canvas;
  const button = document.querySelector('.theme-toggle')!.getBoundingClientRect();
  const x = (button.left + button.width/2) / innerWidth;
  const y = (button.top + button.height/2) / innerHeight;
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  const controls = [
    [x,y], [.46,1.04], [.04,.91], [.08,.60],
    [.12,.29], [.92,.23], [.91,.52],
    [.90,.81], [.21,.78], [.20,.45],
    [.19,.12], [.68,.04], [1.18,-.08],
  ];
  path.setAttribute('d', controls.map(([a,b],i) =>
    (i === 0 ? 'M' : i % 3 === 1 ? 'C' : ' ') + a*w + ',' + b*h).join(''));
  const length = path.getTotalLength();
  const samples = Array.from({length: 321}, (_, i) => path.getPointAtLength(length*i/320));
  const smooth = (t: number) => {
    t = Math.max(0, Math.min(1,t));
    return t*t*(3-2*t);
  };
  ctx.lineCap = ctx.lineJoin = 'round';
  canvas.hidden = false;
  let switched = false;
  const start = performance.now();
  function draw(now: number) {
    const ms = now - start;
    const head = smooth(ms/690);
    const tail = smooth((ms-650)/570);
    const swell = smooth((ms-340)/270) * (1-smooth((ms-650)/275));
    const thickness = (.105 + .18*head + 1.24*swell) * smooth(ms/95) * (1-smooth((ms-1030)/190));
    ctx.clearRect(0,0,w,h);
    if (ms >= 610 && !switched) {
      ctx.fillRect(0,0,w,h);
      switched = true;
      toggle();
    } else if (ms < 1220) {
      ctx.lineWidth = Math.max(.01, w * thickness);
      ctx.beginPath();
      for (let i=Math.floor(tail*320); i<=Math.ceil(head*320); i++) {
        const p = samples[i];
        ctx.lineTo(p.x,p.y);
      }
      ctx.stroke();
    } else {
      canvas.hidden = true;
      canvas.width = canvas.height = 1;
      return;
    }
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}
