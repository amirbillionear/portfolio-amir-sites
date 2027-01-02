export type Lang = 'fa' | 'en';

export interface Experiment {
  id: string;
  label: Record<Lang, string>;
  cardLabel: Record<Lang, string>;
  description: Record<Lang, string>;
  cardUrl: string;
  detailUrl: string;
  videoUrl?: string;
  siteUrl?: string;
}

const lumen: Experiment = {
  id: 'promawin',
  label: { fa: 'لومن فریم', en: 'LUMEN FRAME' },
  cardLabel: { fa: 'لومن فریم ۰۱', en: 'LUMEN 01' },
  description: {
    fa: 'مدل در و نوع شیشه را روی نمای خانه انتخاب کنید و نتیجه را در نور روز و شب ببینید.',
    en: 'Choose a door and glazing for the house, then see the facade in daylight and at night.',
  },
  cardUrl: './previews/promawin.webp',
  detailUrl: './previews/promawin.gif',
  videoUrl: './previews/promawin-smooth.mp4',
  siteUrl: 'https://sharbati411-cyber.github.io/promawin/',
};

function walkthrough(id: string, route: string, label: Record<Lang, string>, description: Record<Lang, string>): Experiment {
  const poster = `./previews/${id}.webp`;
  return {
    id,
    label,
    cardLabel: label,
    description,
    cardUrl: poster,
    detailUrl: poster,
    videoUrl: `./previews/${id}.mp4`,
    siteUrl: `https://amirbillionear.github.io/${route}`,
  };
}

export const EXPERIMENTS: Experiment[] = [
  lumen,
  walkthrough('nocturne', 'cafe1/', { fa: 'نوکتورن', en: 'NOCTURNE' }, {
    fa: 'بین طعم‌های قهوهٔ سرددم جابه‌جا شوید. با انتخاب هر نوشیدنی، رنگ و تصویر صفحه هم عوض می‌شود.',
    en: 'Explore the cold brew menu as the imagery and colors shift with each drink.',
  }),
  walkthrough('dyson', 'Kitchenware/', { fa: 'دایسون آنلاین', en: 'DYSON ONLINE' }, {
    fa: 'در نمایشگاه چرخان دایسون، محصولات را از نزدیک ببینید و رنگ دلخواهتان را انتخاب کنید.',
    en: 'Browse the rotating Dyson showroom, inspect a product and compare its color options.',
  }),
  walkthrough('virtualfit', 'virtualfit/', { fa: 'ویرچوال فیت', en: 'VIRTUALFIT' }, {
    fa: 'لباس‌ها را در اتاق پروی مجازی ورق بزنید و اندازه و قیمت هر مدل را ببینید.',
    en: 'Browse the virtual fitting room, compare prices and select your size.',
  }),
  walkthrough('avandad', 'avandad-portfolio/?v=5c1839a', { fa: 'آونداد', en: 'AVANDAD' }, {
    fa: 'با اسکرول در پروژه‌های معماری آونداد، مراحل ساخت ویلای صخره‌ای را از اسکلت تا نمای نهایی دنبال کنید.',
    en: 'Scroll through Avandad’s architecture portfolio and follow the cliffside villa from its structure to the finished facade.',
  }),
  walkthrough('berrybell', 'cofe2/', { fa: 'بری‌بل', en: 'BERRY BELL' }, {
    fa: 'پارْفهٔ توت‌فرنگی را در هفت مرحله بسازید و ببینید چطور هر لایه از گرانولا تا توت‌های تازه به شیشه اضافه می‌شود.',
    en: 'Build a strawberry parfait in seven steps, layering granola, yogurt and fresh berries in a glass.',
  }),
  walkthrough('vestra', 'dress-shop-3/', { fa: 'وسترا', en: 'VESTRA' }, {
    fa: 'مدل‌های پوشاک مردانه را ورق بزنید، جزئیات هر لباس را ببینید و سایز دلخواهتان را انتخاب کنید.',
    en: 'Browse the men’s outerwear collection, inspect each jacket and select a size.',
  }),
  walkthrough('vanta', 'motors/', { fa: 'وانتا آر', en: 'VANTA R' }, {
    fa: 'رنگ بدنه، رینگ‌ها و طراحی کابین وانتا آر را انتخاب کنید و ترکیب نهایی را ببینید.',
    en: 'Choose a paint finish, wheels and cabin trim for the Vanta R, then review your configuration.',
  }),
  walkthrough('halden', 'tower/', { fa: 'هالدن پیکز', en: 'HALDEN PEAKS' }, {
    fa: 'از نمای برج در میان کاج‌ها به شاله‌ها و امکانات اقامتگاه کوهستانی هالدن پیکز سر بزنید.',
    en: 'Explore the mountain tower, its chalets and the amenities at Halden Peaks.',
  }),
  walkthrough('sillage', 'perfiom2/?v=b490889', { fa: 'شیاژ', en: 'SILLAGE' }, {
    fa: 'از میان پنج شیشهٔ عطر یکی را انتخاب کنید و با رایحه‌های مجموعهٔ شیاژ آشنا شوید.',
    en: 'Select one of five bottles to discover the fragrances in the Sillage collection.',
  }),
  walkthrough('kvfreight', 'exports/', { fa: 'کی‌وی فریت', en: 'KV FREIGHT' }, {
    fa: 'شبکهٔ حمل‌ونقل کی‌وی را روی کرهٔ زمین ببینید و خدمات هوایی، دریایی و زمینی را مرور کنید.',
    en: 'Explore the KV network on a globe and browse air, sea and road freight services.',
  }),
  walkthrough('safira', 'jewelry/', { fa: 'سافیرا', en: 'SAFIRA' }, {
    fa: 'انگشتر یاقوت کبود سافیرا را از زاویه‌های مختلف ببینید و تراش سنگ و جزئیات رکاب را بررسی کنید.',
    en: 'View the sapphire ring from different angles and inspect the cut of the stone and its setting.',
  }),
];

export const posters = EXPERIMENTS.map(() => new Image());

export const UI_COPY = {
  projects: { fa: 'نمونه‌کارها', en: 'PROJECTS' },
  listMode: { fa: 'نمای شبکه‌ای', en: 'GRID' },
  gridMode: { fa: 'نمای نواری', en: 'CAROUSEL' },
  about: { fa: 'درباره من و تماس', en: 'ABOUT & CONTACT' },
  hub: { fa: 'گالری سایت‌های خلاقانه', en: 'CREATIVE WEB SHOWCASE' },
  brand: { fa: 'AMIR AI', en: 'AMIR AI' },
  copy: { fa: '©۱۴۰۵', en: '©2026' },
  close: { fa: 'بستن', en: 'CLOSE' },
  projectPrefix: { fa: 'نمونه‌کار', en: 'PROJECT' },
};

export function toPersianDigits(n: string): string {
  const map = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return n.replace(/\d/g, (d) => map[Number(d)]);
}

const SCRAMBLE_EN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const SCRAMBLE_FA = 'ابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی۰۱۲۳۴۵۶۷۸۹';

export function randomScrambleCode(lang: Lang): string {
  if (lang === 'fa') {
    const firstLen = Math.random() < 0.5 ? 2 : 3;
    const secondLen = Math.random() < 0.5 ? 3 : 4;
    let a = '';
    let b = '';
    for (let i = 0; i < firstLen; i++) {
      a += SCRAMBLE_FA[Math.floor(Math.random() * SCRAMBLE_FA.length)];
    }
    for (let i = 0; i < secondLen; i++) {
      b += SCRAMBLE_FA[Math.floor(Math.random() * SCRAMBLE_FA.length)];
    }
    return `${a} ${b}`;
  }
  const firstLen = Math.random() < 0.5 ? 2 : 3;
  const secondLen = Math.random() < 0.5 ? 3 : 4;
  let a = '';
  let b = '';
  for (let i = 0; i < firstLen; i++) {
    a += SCRAMBLE_EN[Math.floor(Math.random() * SCRAMBLE_EN.length)];
  }
  for (let i = 0; i < secondLen; i++) {
    b += SCRAMBLE_EN[Math.floor(Math.random() * SCRAMBLE_EN.length)];
  }
  return `${a} ${b}`;
}

export const playbackRate = 1.15;

function createClip(url: string) {
  const video = document.createElement('video');
  video.muted = video.loop = video.playsInline = true;
  video.defaultPlaybackRate = playbackRate;
  video.preload = 'auto';
  video.src = url.replace('./previews/', './clips/');
  return video;
}

// Warm only the initial card while its poster and the other images decode.
let initialClip: HTMLVideoElement | undefined;
export function warmFirstClip() {
  const url = EXPERIMENTS[0]?.videoUrl;
  if (url && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    initialClip ??= createClip(url);
  }
}

export function playPreview(index: number, url: string, onReady: (video: HTMLVideoElement) => void) {
  let video = index === 0 ? initialClip : undefined;
  if (index === 0) initialClip = undefined;
  let timer: number | undefined;
  let suspended = true;
  let ready = false;
  function start() {
    if (suspended) return;
    video ??= createClip(url);
    const clip = video;
    if (!ready) {
      ready = true;
      clip.addEventListener('playing', () => onReady(clip), { once: true });
    }
    clip.playbackRate = playbackRate;
    clip.play().catch(() => {});
  }
  return {
    index,
    setSuspended(next: boolean) {
      if (next === suspended) return;
      suspended = next;
      clearTimeout(timer);
      if (next) video?.pause();
      else if (video) start();
      else timer = window.setTimeout(start, 45);
    },
    dispose() {
      clearTimeout(timer);
      if (!video) return;
      video.pause();
      video.removeAttribute('src');
      video.load();
    },
  };
}
