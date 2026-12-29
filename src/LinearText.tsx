import { useEffect, useRef, useState } from 'react';
import type { Lang } from './experiments';

interface LinearTextProps {
  text: string;
  lang: Lang;
  className?: string;
  block?: boolean;
}

/**
 * Transitions strictly the text content linearly from left to right (clip-path wipe)
 * without moving, mirroring, or changing the surrounding layout container.
 */
export function LinearText({ text, lang, className = '', block = false }: LinearTextProps) {
  const [prev, setPrev] = useState<{ text: string; lang: Lang } | null>(null);
  const [curr, setCurr] = useState<{ text: string; lang: Lang }>({ text, lang });
  const [animKey, setAnimKey] = useState(0);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (text === curr.text && lang === curr.lang) return;
    if (timerRef.current) window.clearTimeout(timerRef.current);

    setPrev(curr);
    setCurr({ text, lang });
    setAnimKey((k) => k + 1);

    timerRef.current = window.setTimeout(() => {
      setPrev(null);
      timerRef.current = null;
    }, 560);
  }, [text, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const isSwapping = prev !== null;

  return (
    <span className={`lt-wrap ${block ? 'lt-block' : ''} ${className}`}>
      {prev && (
        <span
          key={`out-${animKey}`}
          className={`lt-layer lt-out ${prev.lang === 'fa' ? 'is-fa' : 'is-en'}`}
          dir={prev.lang === 'fa' ? 'rtl' : 'ltr'}
          aria-hidden="true"
        >
          {prev.text}
        </span>
      )}
      <span
        key={`in-${animKey}`}
        className={`lt-layer ${isSwapping ? 'lt-in' : ''} ${curr.lang === 'fa' ? 'is-fa' : 'is-en'}`}
        dir={curr.lang === 'fa' ? 'rtl' : 'ltr'}
      >
        {curr.text}
      </span>
    </span>
  );
}
