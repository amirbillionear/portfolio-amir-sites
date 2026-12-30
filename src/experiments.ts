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

const PNG_BASE =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261119_';

function proxiedImage(id: string, width: number): string {
  const pngUrl = `${PNG_BASE}${id}.png`;
  return `https://images.higgs.ai/?default=1&output=webp&url=${encodeURIComponent(pngUrl)}&w=${width}&q=85`;
}

const RAW_EXPERIMENTS: Array<{
  id: string;
  label: Record<Lang, string>;
  cardLabel: Record<Lang, string>;
  description: Record<Lang, string>;
}> = [
  {
    id: '115844_481db69e-e141-4bb7-869c-4d56cd1a609a',
    label: { fa: 'آرشیو تایپوگرافی', en: 'TYPE ARCHIVE' },
    cardLabel: { fa: 'تایپ ۰۶', en: 'TYP ARC' },
    description: {
      fa: 'مجله آنلاین و آرشیو طراحی گرافیک با تمرکز بر تیترهای بزرگ، کنتراست تند و حس چاپ پوستر.',
      en: 'An online editorial magazine reprinting bold condensed typography through a tactile xerox layout.',
    },
  },
  {
    id: '115845_d2d9b7b9-4f9b-417d-92f4-3cac1fc68881',
    label: { fa: 'فضای وکسل', en: 'VOXEL SPACE' },
    cardLabel: { fa: 'وکسل ۰۷', en: 'MSC CUBE' },
    description: {
      fa: 'پلتفرم معرفی پروژه‌های معماری و طراحی دیجیتال با شبکه‌بندی سه‌بعدی و ناوبری روان.',
      en: 'A digital architecture website built around a glowing low-res voxel cube in a tiled field.',
    },
  },
  {
    id: '115844_68bb6bd9-4c0b-4fa9-b6ae-e521d48fabeb',
    label: { fa: 'تجربه وب‌جی‌ال', en: 'WIREFRAME WEB' },
    cardLabel: { fa: 'وایر ۰۸', en: 'MLT SPHR' },
    description: {
      fa: 'وب‌سایت تمام‌صفحه آزمایشگاهی بر پایه شیدر و هندسه مشبک نئونی با تعامل کامل ماوس و لمس.',
      en: 'A full-screen WebGL web experience featuring a neon wireframe sphere reacting to user input.',
    },
  },
  {
    id: '115844_e3917370-94ca-4fde-b231-938c6630c739',
    label: { fa: 'فروشگاه فشن', en: 'HOLO COMMERCE' },
    cardLabel: { fa: 'سیلک ۰۹', en: 'HLO SILK' },
    description: {
      fa: 'لوک‌بوک و فروشگاه دیجیتال مدرن با بافت ابریشمی هولوگرافیک و جزئیات رابط کاربری پریمیوم.',
      en: 'A futuristic digital fashion lookbook and storefront draped in wind-reactive iridescent silk.',
    },
  },
  {
    id: '115845_bc9dcc9e-09cd-4e45-9072-8d19420c45ac',
    label: { fa: 'آژانس خلاقیت', en: 'HEX AGENCY' },
    cardLabel: { fa: 'هگز ۱۰', en: 'HEX 7F' },
    description: {
      fa: 'سایت معرفی آژانس کدنویسی خلاق با هویت بصری هگزادسیمال، رنگ زرد اسیدی و گرید هافتون.',
      en: 'A creative engineering agency site pairing halftone poster art with bold acid-yellow typography.',
    },
  },
];

const remainingProjects: Experiment[] = RAW_EXPERIMENTS.map((item) => ({
  id: item.id,
  label: item.label,
  cardLabel: item.cardLabel,
  description: item.description,
  cardUrl: proxiedImage(item.id, 800),
  detailUrl: proxiedImage(item.id, 1100),
}));

const lumen: Experiment = {
  id: 'promawin',
  label: { fa: 'لومن فریم', en: 'LUMEN FRAME' },
  cardLabel: { fa: 'لومن فریم ۰۱', en: 'LUMEN 01' },
  description: {
    fa: 'مدل در و نوع شیشه را روی نمای خانه انتخاب کنید و نتیجه را در نور روز و شب ببینید.',
    en: 'Choose a door and glazing for the house, then see the facade in daylight and at night.',
  },
  cardUrl: './previews/promawin.jpg',
  detailUrl: './previews/promawin.gif',
  videoUrl: './previews/promawin-smooth.mp4',
  siteUrl: 'https://sharbati411-cyber.github.io/promawin/',
};

function walkthrough(id: string, route: string, label: Record<Lang, string>, description: Record<Lang, string>): Experiment {
  const poster = `./previews/${id}.jpg`;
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
  ...remainingProjects,
];

export const CROSS_VIDEO_URL =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261119_115952_fb332608-6f05-451c-9416-bbba87baffce.mp4';

export interface PaletteOption {
  name: string;
  label: Record<Lang, string>;
  rgb: [number, number, number];
}

export const PALETTES: PaletteOption[] = [
  { name: 'BLACK', label: { fa: 'مشکی', en: 'BLACK' }, rgb: [0.055, 0.055, 0.065] },
  { name: 'RED', label: { fa: 'زرشکی', en: 'RED' }, rgb: [0.085, 0.05, 0.06] },
  { name: 'GREEN', label: { fa: 'تیره اصلی', en: 'GREEN' }, rgb: [0.059, 0.055, 0.078] },
  { name: 'YELLOW', label: { fa: 'کهربایی', en: 'YELLOW' }, rgb: [0.08, 0.075, 0.05] },
  { name: 'BLUE', label: { fa: 'سرمه‌ای', en: 'BLUE' }, rgb: [0.05, 0.06, 0.09] },
];

export const UI_COPY = {
  projects: { fa: 'نمونه‌کارها', en: 'PROJECTS' },
  listMode: { fa: 'لیست / شبکه', en: 'LIST/GRID' },
  gridMode: { fa: 'شبکه / لیست', en: 'GRID/LIST' },
  about: { fa: 'درباره من', en: 'ABOUT' },
  contact: { fa: 'شروع پروژه', en: "LET'S TALK" },
  sfx: { fa: 'صدا', en: 'SFX' },
  hub: { fa: 'گالری سایت‌های خلاقانه', en: 'CREATIVE WEB SHOWCASE' },
  brand: { fa: 'AMIR AI', en: 'AMIR AI' },
  copy: { fa: '©۱۴۰۵', en: '©2026' },
  close: { fa: 'بستن', en: 'CLOSE' },
  projectPrefix: { fa: 'نمونه‌کار', en: 'PROJECT' },
  toastProjects: {
    fa: 'AMIR AI — ۱۰ نمونه وب‌سایت خلاقانه',
    en: 'AMIR AI — 10 CREATIVE WEBSITES',
  },
  toastAbout: {
    fa: 'AMIR AI · طراحی و توسعه وب‌سایت‌های خلاقانه',
    en: 'AMIR AI · CREATIVE WEB STUDIO',
  },
  toastContact: {
    fa: 'HELLO@AMIR.AI',
    en: 'HELLO@AMIR.AI',
  },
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

export function playPreview(index: number, url: string, onReady: (video: HTMLVideoElement) => void) {
  const video = document.createElement('video');
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.preload = 'none';
  video.src = url;
  video.addEventListener('playing', () => onReady(video), { once: true });
  let suspended = true;
  return {
    index,
    setSuspended(next: boolean) {
      if (next === suspended) return;
      suspended = next;
      if (next) video.pause();
      else video.play().catch(() => {});
    },
    dispose() {
      video.pause();
      video.removeAttribute('src');
      video.load();
    },
  };
}
