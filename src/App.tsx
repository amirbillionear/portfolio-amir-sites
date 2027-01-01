import { Moon, Sun, ArrowUpRight, Phone, MessageCircle, UserRoundPlus, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  EXPERIMENTS,

  UI_COPY,
  posters,
  type Lang,
} from './experiments';
import { LinearText } from './LinearText';
import { VektorGallery, type VektorGalleryHandle } from './VektorGallery';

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
  const scrambleRef = useRef<HTMLSpanElement | null>(null);
  const staticTitleRef = useRef<HTMLSpanElement | null>(null);
  const bio = useRef<HTMLDialogElement>(null);
  const [bioOpen, setBioOpen] = useState(false);
  const [light, setLight] = useState(() => localStorage.getItem('amir.theme') === 'light');
  const fa = lang === 'fa';
  const themeLabel = light ? (fa ? 'حالت تاریک' : 'Dark mode') : (fa ? 'حالت روشن' : 'Light mode');

  useEffect(() => {
    document.documentElement.dataset.theme = light ? 'light' : 'dark';
    localStorage.setItem('amir.theme', light ? 'light' : 'dark');
  }, [light]);

  const wipe = useRef<SVGSVGElement>(null);
  async function switchTheme() {
    const svg = wipe.current;
    const toggle = () => setLight(value => !value);
    if (!svg || matchMedia('(prefers-reduced-motion: reduce)').matches) return toggle();
    if (svg.classList.contains('drawing')) return;
    svg.classList.add('drawing');
    try {
      const strokes = [...svg.querySelectorAll('path')];
      const draw = (start: number, end: number) => Promise.all(strokes.map((line, i) =>
        line.animate([{strokeDashoffset: String(start)}, {strokeDashoffset: String(end)}],
          {duration: 430, delay: i * 18, easing: 'ease-in-out', fill: 'both'}).finished));
      await draw(1, 0);
      toggle();
      await new Promise(resolve => setTimeout(resolve, 85));
      await draw(0, -1);
    } finally {
      svg.getAnimations({subtree:true}).forEach(animation => animation.cancel());
      svg.classList.remove('drawing');
    }
  }

  const closeOverlay = useCallback(() => setSelectedExp(null), []);
  const handleSelectExperiment = useCallback((index: number) => setSelectedExp(index), []);
  const handleCenterChange = useCallback((index: number) => setCenterIndex(index), []);

  const [gridMode, setGridMode] = useState(false);
  const [centerIndex, setCenterIndex] = useState(0);

  const [selectedExp, setSelectedExp] = useState<number | null>(null);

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


  const handleSwitchLang = (next: Lang) => {
    if (next === lang) return;
    setLang(next);
  };

  const handleCrossClick = () => {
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


  const currentExp = selectedExp !== null ? EXPERIMENTS[selectedExp] : null;
  return (
    <>
      <VektorGallery
        lang={lang}
        ref={galleryRef}
        gridMode={gridMode}
        overlayOpen={selectedExp !== null || bioOpen}
        paletteRgb={paletteRgb}
        scrambleRef={scrambleRef}
        staticTitleRef={staticTitleRef}
        onCenterChange={handleCenterChange}
        onSelectExperiment={handleSelectExperiment}
      />

      <svg ref={wipe} className="scribble" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
        {[[-112,7],[106,13],[-91,19],[0,205]].map(([dy,width]) => (
          <path key={width} transform={`translate(0 ${dy})`} strokeWidth={width} pathLength="1"
            d="M-90 60 Q510 -55 1080 -62 L-80 194 Q500 55 1080 86 L-70 318 Q440 230 1090 195 L-75 448 Q580 327 1080 351 L-90 600 Q420 481 1080 462 L-70 720 Q530 610 1080 602 L-80 862 Q540 765 1080 753 L-90 999 Q430 877 1080 864 L-65 1140 Q510 1030 1090 992"/>
        ))}
      </svg>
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
        onClick={() => { setBioOpen(true); bio.current?.showModal(); }}
      >
        <LinearText text={UI_COPY.about[lang]} lang={lang} />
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

      {/* Jump ahead */}
      <button
        type="button"
        className={`vl-cross-wrap ${gridMode ? 'is-grid-hidden' : ''}`}
        aria-label={lang === 'fa' ? 'پرش به نمونه‌کارهای بعدی' : 'Jump ahead in projects'}
        onClick={handleCrossClick}
      >
        <svg viewBox="0 0 60 60" aria-hidden="true" className="orbit">
          <path d="M25 3h10v22h22v10H35v22H25V35H3V25h22Z" fill="currentColor"/>
        </svg>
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

      <dialog className="bio" ref={bio} dir={fa ? 'rtl' : 'ltr'} aria-labelledby="bio-title"
        onClose={() => setBioOpen(false)} onClick={event => {
          if (event.target === event.currentTarget) bio.current?.close();
        }}>
        <article>
          <button className="bio-close" aria-label={UI_COPY.close[lang]} onClick={() => bio.current?.close()}><X size={20}/></button>
          <h2 id="bio-title">{fa ? 'امیرحسین شربتی' : 'Amirhossein Sharbati'}</h2>
            <p>{fa ? 'متولد ۱۳۷۹، متخصص هوش مصنوعی و طراحی ایجنت‌های انعطاف‌پذیر هستم. از سال ۱۴۰۱ طراحی وب و برنامه‌نویسی را شروع کردم و از سال ۱۴۰۳ به‌صورت تخصصی در حوزهٔ هوش مصنوعی فعالیت می‌کنم.' : 'Born in 1379 (Solar Hijri), I specialize in AI and adaptable agents. I started web design and programming in 1401 and began specializing in AI in 1403.'}</p>
            <p className="skills" lang="en" dir="ltr">AI-powered web, chatbot, and workflow automation—plus agent-based video content.</p>
            <p>{fa ? 'به تجربه‌های کاری تازه و کشف حوزه‌های ناشناخته علاقه‌مندم.' : 'I enjoy new work experiences and exploring unfamiliar fields.'}</p>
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
