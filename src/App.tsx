import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CROSS_VIDEO_URL,
  EXPERIMENTS,
  PALETTES,
  UI_COPY,
  toPersianDigits,
  type Lang,
} from './experiments';
import { LinearText } from './LinearText';
import { playBlip } from './sound';
import { VektorGallery, type VektorGalleryHandle } from './VektorGallery';

const BLOCK_COUNT = 35; // 5 cols x 7 rows

export default function App() {
  const galleryRef = useRef<VektorGalleryHandle | null>(null);
  const crossVideoRef = useRef<HTMLVideoElement | null>(null);
  const scrambleRef = useRef<HTMLSpanElement | null>(null);
  const staticTitleRef = useRef<HTMLSpanElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const blockTimersRef = useRef<number[]>([]);

  const [lang, setLang] = useState<Lang>('fa');
  const [gridMode, setGridMode] = useState(false);
  const [centerIndex, setCenterIndex] = useState(0);
  const [activePalette, setActivePalette] = useState('GREEN');
  const [sfxOn, setSfxOn] = useState(false);
  const sfxOnRef = useRef(false);

  const [toastKey, setToastKey] = useState<'toastProjects' | 'toastAbout' | 'toastContact' | null>(
    null
  );
  const [toastVisible, setToastVisible] = useState(false);

  const [selectedExp, setSelectedExp] = useState<number | null>(null);
  const [goneBlocks, setGoneBlocks] = useState<boolean[]>(() => Array(BLOCK_COUNT).fill(false));

  const paletteRgb = useMemo<[number, number, number]>(() => {
    const found = PALETTES.find((p) => p.name === activePalette);
    return found ? found.rgb : PALETTES[2].rgb;
  }, [activePalette]);

  useEffect(() => {
    document.documentElement.lang = lang;
    // Keep document layout direction fixed (LTR) so ONLY text swaps linearly left-to-right
    document.title =
      lang === 'fa'
        ? 'AMIR AI — گالری سایت‌های خلاقانه'
        : 'AMIR AI — Creative Web Showcase';
  }, [lang]);

  const showToast = useCallback((key: 'toastProjects' | 'toastAbout' | 'toastContact') => {
    setToastKey(key);
    setToastVisible(true);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastVisible(false);
    }, 1800);
  }, []);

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
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      clearBlockTimers();
    };
  }, [clearBlockTimers]);

  const currentExp = selectedExp !== null ? EXPERIMENTS[selectedExp] : null;
  const formattedIndexNum =
    selectedExp !== null ? String(selectedExp + 1).padStart(2, '0') : '01';
  const overlayIndexText =
    lang === 'fa'
      ? `${UI_COPY.projectPrefix.fa} ${toPersianDigits(formattedIndexNum)}`
      : `${UI_COPY.projectPrefix.en} ${formattedIndexNum}`;

  return (
    <>
      <VektorGallery
        lang={lang}
        ref={galleryRef}
        gridMode={gridMode}
        overlayOpen={selectedExp !== null}
        paletteRgb={paletteRgb}
        crossVideoRef={crossVideoRef}
        scrambleRef={scrambleRef}
        staticTitleRef={staticTitleRef}
        onCenterChange={handleCenterChange}
        onSelectExperiment={handleSelectExperiment}
      />

      {/* Top Navigation */}
      <button
        type="button"
        className="vl-link vl-nav-lab"
        onClick={() => showToast('toastProjects')}
      >
        <LinearText text={UI_COPY.projects[lang]} lang={lang} />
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
        onClick={() => showToast('toastAbout')}
      >
        <LinearText text={UI_COPY.about[lang]} lang={lang} />
      </button>

      <button
        type="button"
        className="vl-link vl-nav-talk"
        onClick={() => showToast('toastContact')}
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
          style={{ transform: `translateX(${(centerIndex / 9) * 100}%)` }}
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

      <span className="vl-ui-text vl-foot-hub">
        <LinearText text={UI_COPY.hub[lang]} lang={lang} />
      </span>

      <span className="vl-ui-text vl-foot-brand">AMIR AI</span>

      <span className="vl-ui-text vl-foot-copy">
        <LinearText text={UI_COPY.copy[lang]} lang={lang} />
      </span>

      <div className="vl-palette" role="group" aria-label="Background palette">
        {PALETTES.map((p) => {
          const isActive = p.name === activePalette;
          return (
            <button
              key={p.name}
              type="button"
              className={`vl-palette-btn ${isActive ? 'is-active' : ''}`}
              onClick={() => setActivePalette(p.name)}
              aria-pressed={isActive}
            >
              {isActive && (
                <span className="vl-palette-dot" aria-hidden="true">
                  ▪
                </span>
              )}
              <LinearText text={p.label[lang]} lang={lang} />
            </button>
          );
        })}
      </div>

      {/* Toast */}
      <div className={`vl-toast ${toastVisible ? 'is-open' : ''}`} role="status" aria-live="polite">
        {toastKey ? <LinearText text={UI_COPY[toastKey][lang]} lang={lang} /> : null}
      </div>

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

            <div className="vl-overlay-info">
              <div className="vl-overlay-index">
                <LinearText text={overlayIndexText} lang={lang} />
              </div>
              <h2 className="vl-overlay-title">
                <LinearText text={currentExp.label[lang]} lang={lang} block />
              </h2>
              <p className="vl-overlay-desc">
                <LinearText text={currentExp.description[lang]} lang={lang} block />
              </p>
              {currentExp.siteUrl && (
                <a className="project-link" href={currentExp.siteUrl} target="_blank" rel="noopener noreferrer">
                  {lang === 'fa' ? 'مشاهدهٔ سایت' : 'Visit website'} ↗
                </a>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}
