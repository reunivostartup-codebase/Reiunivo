import { useEffect } from 'react';

// Keeps the finder page exactly as tall as the visible screen, so the composer stays above the phone keyboard.
// Android Chrome already shrinks the page (interactive-widget=resizes-content in index.html); iOS Safari doesn't,
// so this sets --scan-h from the visual viewport while the page is open. Without the API, CSS falls back to 100dvh.
export default function useViewportHeight() {
  useEffect(() => {
    const vv = globalThis.visualViewport;
    if (!vv) return undefined;
    const root = document.documentElement;
    const update = () => {
      root.style.setProperty('--scan-h', `${Math.round(vv.height)}px`);
      if (vv.offsetTop > 0) globalThis.scrollTo?.(0, 0); // iOS pans the whole page up when the keyboard opens
    };
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      root.style.removeProperty('--scan-h');
    };
  }, []);
}
