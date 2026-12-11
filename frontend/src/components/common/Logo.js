import { ROUTES } from '../../constants/routes';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

// Brand mark artwork (viewBox 52 112 420 495). Exported so print artwork can draw it with fixed colours.
export const LOGO_VIEWBOX = { x: 52, y: 112, w: 420, h: 495 };
// The mark's SVG paths, without a wrapping <svg>.
export function LogoMarkPaths() {
  return (
    <>
      <path fill="#FF6F61" d="M62 194A72.5 72.5 0 0 1 207 194V378C150 395 90 420 62 452Z" />
      <path fill="#40C4C4" d="M207 378V525A70.5 70.5 0 0 1 66 525V490C66 440 130 395 207 378Z" />
      <path fill="#B8A1D9" d="M207 190C235 140 285 121 335 121C405 121 462 178 462 250C462 325 410 382 340 382C322 382 312 360 318 342C322 330 342 322 342 290C342 250 310 222 272 222C240 222 220 240 207 262Z" />
      <circle cx="304" cy="495" r="45" fill="#D72638" />
    </>
  );
}

/** Reunivo brand mark: coral + turquoise stem, lavender hook, red dot. */
export function LogoMark({ className }) {
  return (
    <svg className={className} viewBox="52 112 420 495" aria-hidden="true" focusable="false">
      <LogoMarkPaths />
    </svg>
  );
}

// The header logo (mark + name), linking to `to`.
export default function Logo({ to = ROUTES.HOME }) {
  const { t } = useTranslation();
  return (
    <Link to={to} className="logo" aria-label={t('app.logo.home')}>
      <LogoMark />
      {t('app.logo.wordmark')}
    </Link>
  );
}
