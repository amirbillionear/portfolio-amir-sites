import { Moon, Sun, ArrowUpRight, Phone, MessageCircle, UserRoundPlus, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CROSS_VIDEO_URL,
  EXPERIMENTS,

  UI_COPY,
  posters,
  type Lang,
} from './experiments';
import { LinearText } from './LinearText';
import { playBlip } from './sound';
import { VektorGallery, type VektorGalleryHandle } from './VektorGallery';

const BLOCK_COUNT = 35; // 5 cols x 7 rows

export default function App() {
  const [loaded, setLoaded] = useState(0);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const timeout = window.setTimeout(() => { if (active) setFailed(true); }, 30000);
    Promise.all(EXPERIMENTS.map(async (project, index) => {
      const poster = posters[index];
      poster.src = project.cardUrl;
      await poster.decode();
      if (active) setLoaded(count => count + 1);
    })).catch(() => { if (active) setFailed(true); })
      .finally(() => window.clearTimeout(timeout));
    return () => { active = false; window.clearTimeout(timeout); };
  }, [attempt]);

  if (loaded === EXPERIMENTS.length) return <Portfolio />;
  return <main className="loading" role="status">
    <b>AMIR AI</b>
    <progress value={loaded} max={EXPERIMENTS.length} />
    {failed ? <button onClick={() => {
      setLoaded(0);
      setFailed(false);
      setAttempt(n => n + 1);
    }}>بارگذاری دوباره</button> : <span>{Math.round(loaded * 100 / EXPERIMENTS.length)}%</span>}
  </main>;
}

function Portfolio() {
  const [lang, setLang] = useState<Lang>("fa");
  const galleryRef = useRef<VektorGalleryHandle | null>(null);
  const crossVideoRef = useRef<HTMLVideoElement | null>(null);
  const scrambleRef = useRef<HTMLSpanElement | null>(null);
  const staticTitleRef = useRef<HTMLSpanElement | null>(null);
  const bio = useRef<HTMLDialogElement>(null);
  const [panel, setPanel] = useState<'about' | 'contact' | null>(null);
  const [light, setLight] = useState(() => localStorage.getItem('amir.theme') === 'light');
  const fa = lang === 'fa';
  const themeLabel = light ? (fa ? 'حالت تاریک' : 'Dark mode') : (fa ? 'حالت روشن' : 'Light mode');

  useEffect(() => {
    document.documentElement.dataset.theme = light ? 'light' : 'dark';
    localStorage.setItem('amir.theme', light ? 'light' : 'dark');
  }, [light]);

  function switchTheme() {
    setLight(value => !value);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const root = document.getElementById('root');
      root?.classList.add('glitch');
      window.setTimeout(() => root?.classList.remove('glitch'), 280);
      document.getElementById('root')?.animate(
        [0, -4, 3, -1, 0].map(x => ({ transform: `translateX(${x}px)` })),
        { duration: 230, easing: 'steps(2)' }
      );
    }
  }

  const blockTimersRef = useRef<number[]>([]);

  const [gridMode, setGridMode] = useState(false);
  const [centerIndex, setCenterIndex] = useState(0);
  const [sfxOn, setSfxOn] = useState(false);
  const sfxOnRef = useRef(false);

  const [selectedExp, setSelectedExp] = useState<number | null>(null);
  const [goneBlocks, setGoneBlocks] = useState<boolean[]>(() => Array(BLOCK_COUNT).fill(false));

  const paletteRgb = useMemo<[number, number, number]>(
    () => light ? [0.915, 0.91, 0.89] : [0.059, 0.055, 0.078], [light]
  );

  useEffect(() => {
    document.documentElement.lang = lang;
    // Keep document layout direction fixed (LTR) so ONLY text swaps linearly left-to-right
    document.title =
      lang === 'fa'
        ? 'AMIR AI — گالری سایت‌های خلاقانه'
        : 'AMIR AI — Creative Web Showcase';
  }, [lang]);

  const clearBlockTimers = useCallback(() => {
    for (const id of blockTimersRef.current) window.clearTimeout(id);
    blockTimersRef.current = [];
  }, []);

  const closeOverlay = useCallback(() => {
    clearBlockTimers();
    setSelectedExp(null);
  }, [clearBlockTimers]);

  const handleSelectExperiment = useCallback(
    (expIndex: number) => {
      clearBlockTimers();
      setGoneBlocks(Array(BLOCK_COUNT).fill(false));
      setSelectedExp(expIndex);
      if (sfxOnRef.current) playBlip(440);

      for (let i = 0; i < BLOCK_COUNT; i++) {
        const delay = 300 + Math.random() * 700;
        const tid = window.setTimeout(() => {
          setGoneBlocks((prev) => {
            const next = prev.slice();
            next[i] = true;
            return next;
          });
        }, delay);
        blockTimersRef.current.push(tid);
      }
    },
    [clearBlockTimers]
  );

  const handleCenterChange = useCallback((expIndex: number, isInitial: boolean) => {
    setCenterIndex(expIndex);
    if (!isInitial && sfxOnRef.current) {
      playBlip(1400);
    }
  }, []);

  const handleToggleSfx = () => {
    const next = !sfxOn;
    setSfxOn(next);
    sfxOnRef.current = next;
    if (next) {
      playBlip(660);
    }
  };

  const handleSwitchLang = (next: Lang) => {
    if (next === lang) return;
    setLang(next);
    if (sfxOnRef.current) {
      playBlip(next === 'fa' ? 580 : 720, 0.035, 0.028);
    }
  };

  const handleCrossClick = () => {
    if (sfxOnRef.current) playBlip(220);
    const jump = 3 + Math.floor(Math.random() * 4);
    galleryRef.current?.jumpAhead(jump);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selectedExp !== null) {
        closeOverlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedExp, closeOverlay]);

  useEffect(() => {
    return () => {
      clearBlockTimers();
    };
  }, [clearBlockTimers]);

  const currentExp = selectedExp !== null ? EXPERIMENTS[selectedExp] : null;
  return (
    <>
      <VektorGallery
        lang={lang}
        ref={galleryRef}
        gridMode={gridMode}
        overlayOpen={selectedExp !== null || panel !== null}
        paletteRgb={paletteRgb}
        crossVideoRef={crossVideoRef}
        scrambleRef={scrambleRef}
        staticTitleRef={staticTitleRef}
        onCenterChange={handleCenterChange}
        onSelectExperiment={handleSelectExperiment}
      />

      <button type="button" className="theme-toggle" aria-label={themeLabel} title={themeLabel} onClick={switchTheme}>
        {light ? <Moon size={19} /> : <Sun size={20} />}
      </button>
      <button
        type="button"
        className="vl-link vl-nav-mode"
        onClick={() => setGridMode((v) => !v)}
      >
        <LinearText
          text={gridMode ? UI_COPY.gridMode[lang] : UI_COPY.listMode[lang]}
          lang={lang}
        />
      </button>

      {/* Center Wordmark Logo: AMIR AI */}
      <button
        type="button"
        className="vl-nav-logo"
        aria-label="AMIR AI"
        onClick={() => setGridMode(false)}
      >
        <span className="vl-logo-amir">AMIR</span>
        <span className="vl-logo-ai">AI</span>
      </button>

      <button
        type="button"
        className="vl-link vl-nav-about"
        onClick={() => { setPanel('about'); bio.current?.showModal(); }}
      >
        <LinearText text={UI_COPY.about[lang]} lang={lang} />
      </button>

      <button
        type="button"
        className="vl-link vl-nav-talk"
        onClick={() => { setPanel('contact'); bio.current?.showModal(); }}
      >
        <LinearText text={UI_COPY.contact[lang]} lang={lang} />
      </button>

      {/* Bilingual Language Switcher (FA / EN) */}
      <div className="vl-lang-switch" role="group" aria-label="Language switcher">
        <button
          type="button"
          className={`vl-lang-btn ${lang === 'fa' ? 'is-active' : ''}`}
          onClick={() => handleSwitchLang('fa')}
          aria-pressed={lang === 'fa'}
        >
          FA
        </button>
        <span className="vl-lang-sep" aria-hidden="true">
          /
        </span>
        <button
          type="button"
          className={`vl-lang-btn ${lang === 'en' ? 'is-active' : ''}`}
          onClick={() => handleSwitchLang('en')}
          aria-pressed={lang === 'en'}
        >
          EN
        </button>
      </div>

      {/* Spinning Cross Video */}
      <button
        type="button"
        className={`vl-cross-wrap ${gridMode ? 'is-grid-hidden' : ''}`}
        aria-label={lang === 'fa' ? 'پرش به نمونه‌کارهای بعدی' : 'Jump ahead in projects'}
        onClick={handleCrossClick}
      >
        <video
          ref={crossVideoRef}
          className="vl-cross-video"
          src={CROSS_VIDEO_URL}
          autoPlay
          muted
          loop
          playsInline
          crossOrigin="anonymous"
        />
      </button>

      {/* Giant Project Title (Linear wipe on lang change, scramble on scroll) */}
      <h1 className={`vl-title ${gridMode ? 'is-grid-hidden' : ''}`}>
        <span ref={staticTitleRef} className="vl-title-static">
          <LinearText text={EXPERIMENTS[centerIndex].label[lang]} lang={lang} />
        </span>
        <span
          ref={scrambleRef}
          className="vl-title-scramble"
          style={{ opacity: 0 }}
          aria-hidden="true"
        />
      </h1>

      {/* Rule + Sliding Tick */}
      <div className={`vl-rule ${gridMode ? 'is-grid-hidden' : ''}`} aria-hidden="true">
        <div
          className="vl-rule-track"
          style={{ transform: `translateX(${(centerIndex / (EXPERIMENTS.length - 1)) * 100}%)` }}
        >
          <span className="vl-rule-tick" />
        </div>
      </div>

      {/* Footer */}
      <button
        type="button"
        className="vl-link vl-foot-sfx"
        onClick={handleToggleSfx}
        aria-pressed={sfxOn}
      >
        <svg
          width="12"
          height="10"
          viewBox="0 0 14 12"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
          aria-hidden="true"
        >
          <path d="M1 4.2H3.5L6.5 1.6V10.4L3.5 7.8H1V4.2Z" />
          {sfxOn && (
            <>
              <path d="M9 4C9.8 4.8 9.8 7.2 9 8" strokeLinecap="round" />
              <path d="M11.2 2.2C12.9 4 12.9 8 11.2 9.8" strokeLinecap="round" />
            </>
          )}
        </svg>
        <LinearText text={UI_COPY.sfx[lang]} lang={lang} />
      </button>

      <dialog className="bio" ref={bio} dir={fa ? 'rtl' : 'ltr'} aria-labelledby="bio-title"
        onClose={() => setPanel(null)} onClick={event => {
          if (event.target === event.currentTarget) bio.current?.close();
        }}>
        <article>
          <button className="bio-close" aria-label={UI_COPY.close[lang]} onClick={() => bio.current?.close()}><X size={20}/></button>
          <h2 id="bio-title">{fa ? 'امیرحسین شربتی' : 'Amirhossein Sharbati'}</h2>
          {panel === 'about' && <>
            <p>{fa ? 'متولد ۱۳۷۹، متخصص هوش مصنوعی و طراحی ایجنت‌های انعطاف‌پذیر هستم. از سال ۱۴۰۱ طراحی وب و برنامه‌نویسی را شروع کردم و از سال ۱۴۰۳ به‌صورت تخصصی در حوزهٔ هوش مصنوعی فعالیت می‌کنم.' : 'Born in 1379 (Solar Hijri), I specialize in AI and adaptable agents. I started web design and programming in 1401 and began specializing in AI in 1403.'}</p>
            <p className="skills" lang="en" dir="ltr">AI-powered web, chatbot, and workflow automation—plus agent-based video content.</p>
            <p>{fa ? 'به تجربه‌های کاری تازه و کشف حوزه‌های ناشناخته علاقه‌مندم.' : 'I enjoy new work experiences and exploring unfamiliar fields.'}</p>
          </>}
          <a className="phone" dir="ltr" href="tel:+989115139968">0911 513 9968</a>
          <div className="contact-actions">
            <a href="https://wa.me/989115139968" target="_blank" rel="noopener noreferrer"><MessageCircle/>{fa ? 'واتساپ' : 'WhatsApp'}</a>
            <a href="tel:+989115139968"><Phone/>{fa ? 'تماس مستقیم' : 'Call'}</a>
            <a href="./amir.vcf" download="Amirhossein-Sharbati.vcf"><UserRoundPlus/>{fa ? 'ذخیره مخاطب' : 'Save contact'}</a>
          </div>
        </article>
      </dialog>

      {/* Detail Overlay */}
      <div
        className={`vl-overlay ${selectedExp !== null ? 'is-open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-hidden={selectedExp === null}
        onClick={(e) => {
          if (e.target === e.currentTarget) closeOverlay();
        }}
      >
        <button type="button" className="vl-link vl-overlay-close" onClick={closeOverlay}>
          <LinearText text={UI_COPY.close[lang]} lang={lang} />
        </button>

        {currentExp && (
          <>
            <div className="vl-overlay-media" data-preview={currentExp.videoUrl ? "wide" : undefined}>
              {currentExp.videoUrl ? (
                <video
                  className="vl-overlay-img"
                  src={currentExp.videoUrl}
                  poster={currentExp.cardUrl}
                  aria-label={currentExp.label[lang]}
                  muted
                  playsInline
                  autoPlay
                  loop
                  onError={event => {
                    event.currentTarget.poster = currentExp.detailUrl;
                  }}
                />
              ) : (
                <img
                  src={currentExp.detailUrl}
                  alt={currentExp.label[lang]}
                  className="vl-overlay-img"
                  referrerPolicy="no-referrer"
                />
              )}
              <div className="vl-overlay-blocks" aria-hidden="true">
                {goneBlocks.map((gone, idx) => (
                  <div
                    key={`${currentExp.id}-${idx}`}
                    className={`vl-overlay-block ${gone ? 'is-gone' : ''}`}
                  />
                ))}
              </div>
            </div>

            <div className="vl-overlay-info" dir={fa ? "rtl" : "ltr"}>
              <h2 className="vl-overlay-title">
                <LinearText text={currentExp.label[lang]} lang={lang} block />
              </h2>
              <p className="vl-overlay-desc">
                <LinearText text={currentExp.description[lang]} lang={lang} block />
              </p>
              <strong className="vpn">{fa ? 'قبل از مشاهدهٔ پروژه حتماً فیلترشکن‌تان را روشن کنید.' : 'Please turn on your VPN before viewing the project.'}</strong>
              {currentExp.siteUrl && (
                <a className="project-link" href={currentExp.siteUrl} target="_blank" rel="noopener noreferrer">
                  {fa ? 'مشاهدهٔ پروژه' : 'View project'} <ArrowUpRight size={19}/>
                </a>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}
