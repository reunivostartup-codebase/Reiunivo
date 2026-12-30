import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Field, NumberSlider, useError, useToast } from '../../components/common';
import { LogoMark } from '../../components/common/Logo';
import StudioHeader from '../../components/studio/StudioHeader';
import TagArt from '../../components/studio/TagArt';
import useSettings from '../../hooks/useSettings';
import { CARD } from '../../constants/products';
import { SAMPLE_TAG, fillTemplate } from '../../constants/studioDefaults';
import { arrangeAroundQr, checkFace, resolveElements, toSaved, wrapText } from '../../utils/artwork';
import { shortLink } from '../../utils/qr';

const GRAPHICS = ['💛', '🙏', '🏡', '🌟', '🎉', '🤝'];
const MAX_IMAGE_BYTES = 200 * 1024;
const IMAGE_TYPES = /^image\/(png|jpeg|webp|svg\+xml)$/;
const ITEM_KEY = 'bagtag-card'; // the spacing controls lay out the bag tag back, the only face with room for all three
const URL_SIZE = 3.2; // mm, the short code under the QR
const LIMITS = { alertMessage: 160, thankTitle: 80, thankText: 300, finderTemplate: 400, starter: 240 };

/**
 * The QR, short code, alert message and graphic stacked down the bag tag back, centred, using this tab's spacing
 * (all in mm). The brand sits between the tag opening and the QR; the decorative shapes are fitted clear of the QR.
 */
export function lostFoundElements(lf, savedBack) {
  const w = CARD.w;
  const slotBottom = CARD.slot.top + CARD.slot.h;
  const top = slotBottom + 10;
  const base = resolveElements(ITEM_KEY, 'back', savedBack);
  const urlY = top + lf.qrSize + URL_SIZE * 0.9;
  const lines = wrapText(lf.alertMessage, lf.messageSize, w * 0.84).length || 1;
  const alertH = lines * lf.messageSize * 1.25;
  const alertY = urlY + URL_SIZE * 0.6 + lf.gapQrMessage + alertH / 2;
  const graphicY = alertY + alertH / 2 + lf.gapMessageGraphic + lf.graphicSize / 2;
  return arrangeAroundQr(ITEM_KEY, 'back', {
    deco: base.deco,
    brand: { x: w / 2, y: slotBottom + 5, s: 3.6, on: true },
    scan: { ...base.scan, on: false },
    qr: { x: w / 2, y: top + lf.qrSize / 2, s: lf.qrSize, on: true },
    url: { x: w / 2, y: urlY, s: URL_SIZE, on: true },
    alert: { x: w / 2, y: alertY, s: lf.messageSize, on: !!lf.alertMessage.trim() },
    graphic: { x: w / 2, y: graphicY, s: lf.graphicSize, on: true },
  });
}

// Lost & Found: what a finder sees after scanning (thank-you, alert, graphic, scripted owner messages, the ready-made
// finder message) and how the QR, message and graphic are spaced on the printed tag. Both previews update live.
export default function LostFoundTab({ go }) {
  const { t } = useTranslation();
  const toast = useToast();
  const showError = useError();
  const { value: saved, save } = useSettings('lostfound');
  const { value: design, save: saveDesign } = useSettings('design');
  const [lf, setLf] = useState(saved);
  const [imageError, setImageError] = useState('');
  const [imageName, setImageName] = useState(''); // shown instead of the native input's own text, which we clear below
  useEffect(() => setLf(saved), [saved]);

  const set = (key) => (e) => setLf((cur) => ({ ...cur, [key]: e.target.value }));
  const setNum = (key) => (n) => setLf((cur) => ({ ...cur, [key]: n }));
  const setStarter = (i) => (e) => setLf((cur) => ({ ...cur, starters: cur.starters.map((s, j) => (j === i ? e.target.value : s)) }));
  const count = (key, max = LIMITS[key]) => t('studio.lostfound.count', { n: lf[key].length, max });

  const elements = lostFoundElements(lf, design.bagtag?.back);
  const warnings = checkFace(ITEM_KEY, 'back', elements, lf.alertMessage);

  const upload = (e) => {
    const file = e.target.files?.[0];
    // Cleared so choosing the same file again still fires onChange; the chosen name is shown via imageName instead.
    e.target.value = '';
    if (!file) return;
    if (!IMAGE_TYPES.test(file.type)) { setImageName(''); return setImageError(t('studio.lostfound.badType')); }
    if (file.size > MAX_IMAGE_BYTES) { setImageName(''); return setImageError(t('studio.lostfound.tooBig')); }
    setImageName(file.name);
    const reader = new FileReader();
    reader.onload = () => { setImageError(''); setLf((cur) => ({ ...cur, graphicImage: String(reader.result) })); };
    reader.readAsDataURL(file);
  };

  const persist = async () => {
    try {
      await save(lf);
      toast(t('studio.lostfound.saved'));
    } catch (err) {
      showError(err, { onRetry: persist });
    }
  };
  // Saves this stack as the bag tag back in Design Studio (it can be fine-tuned there).
  const useOnTag = async () => {
    try {
      await saveDesign({ ...design, bagtag: { ...design.bagtag, back: toSaved(ITEM_KEY, elements) } });
      toast(t('studio.lostfound.usedOnTag'));
    } catch (err) {
      showError(err);
    }
  };

  return (
    <div className="stack">
      <StudioHeader icon="lostfound" tone="coral" title={t('studio.lostfound.title')} accent={t('studio.lostfound.accent')}
        sub={t('studio.lostfound.sub')} step="lostfound" go={go}>
        <Button variant="gold" onClick={persist}>{t('studio.lostfound.save')}</Button>
      </StudioHeader>

      <div className="lf-layout">
        <div className="stack">
          <div className="lf-pair">
            <section className="card stack lf-card" aria-labelledby="lf-1">
              <h2 className="h3 lf-head" id="lf-1"><span className="num">1</span> {t('studio.lostfound.alertTitle')}</h2>
              <p className="muted small">{t('studio.lostfound.alertHint')}</p>
              <Field as="textarea" rows={3} maxLength={LIMITS.alertMessage} label={t('studio.lostfound.alertLabel')} value={lf.alertMessage}
                onChange={set('alertMessage')} hint={count('alertMessage')} />
            </section>
            <section className="card stack lf-card" aria-labelledby="lf-g">
              <h2 className="h3 lf-head" id="lf-g"><span className="num num--plain" aria-hidden="true">🖼</span> {t('studio.lostfound.graphicTitle')}</h2>
              <p className="muted small">{t('studio.lostfound.graphicHint')}</p>
              <div className="chips" role="group" aria-label={t('studio.lostfound.chooseGraphic')}>
                {GRAPHICS.map((emoji) => {
                  const on = !lf.graphicImage && lf.graphic === emoji;
                  return (
                    <button key={emoji} type="button" className={`chip ${on ? 'on' : ''}`} aria-pressed={on}
                      onClick={() => setLf((cur) => ({ ...cur, graphic: emoji, graphicImage: '' }))}>{emoji}</button>
                  );
                })}
              </div>
              <Field label={t('studio.lostfound.upload')} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={upload}
                error={imageError} hint={t('studio.lostfound.uploadHint')} />
              {(imageName || lf.graphicImage) && <p className="muted small" role="status">{t('studio.lostfound.fileChosen', { name: imageName || t('studio.lostfound.uploadedImage') })}</p>}
              {lf.graphicImage && <Button variant="ghost" onClick={() => { setLf((cur) => ({ ...cur, graphicImage: '' })); setImageName(''); }}>{t('studio.lostfound.removeImage')}</Button>}
            </section>
          </div>

          <section className="card stack lf-card" aria-labelledby="lf-2">
            <h2 className="h3 lf-head" id="lf-2"><span className="num">2</span> {t('studio.lostfound.thanksTitle')}</h2>
            <p className="muted small">{t('studio.lostfound.thanksHint')}</p>
            <Field label={t('studio.lostfound.thankTitle')} maxLength={LIMITS.thankTitle} value={lf.thankTitle} onChange={set('thankTitle')} />
            <Field as="textarea" rows={3} maxLength={LIMITS.thankText} label={t('studio.lostfound.thankText')} value={lf.thankText}
              onChange={set('thankText')} hint={count('thankText')} />
          </section>

          <section className="card stack lf-card" aria-labelledby="lf-3">
            <h2 className="h3 lf-head" id="lf-3"><span className="num">3</span> {t('studio.lostfound.chatTitle')}</h2>
            <p className="muted small">{t('studio.lostfound.chatHint', { link: shortLink(SAMPLE_TAG.shortCode) })}</p>
            <div className="lf-pair">
              <Field as="textarea" rows={5} maxLength={LIMITS.finderTemplate} label={t('studio.lostfound.finderTemplate')} value={lf.finderTemplate}
                onChange={set('finderTemplate')} hint={t('studio.lostfound.finderTemplateHint')} />
              <div className="stack">
                <p className="field-label">{t('studio.lostfound.startersTitle')}</p>
                <p className="muted small">{t('studio.lostfound.startersHint')}</p>
                {lf.starters.map((text, i) => (
                  <Field key={i} as="textarea" rows={3} maxLength={LIMITS.starter} label={t('studio.lostfound.starter', { n: i + 1 })} value={text} onChange={setStarter(i)} />
                ))}
                <NumberSlider label={t('studio.lostfound.delay')} unit="s" min={0} max={10} step={0.5} value={lf.starterDelaySec} onChange={setNum('starterDelaySec')} />
              </div>
            </div>
          </section>

          <section className="card stack lf-card" aria-labelledby="lf-4">
            <h2 className="h3 lf-head" id="lf-4"><span className="num">4</span> {t('studio.lostfound.spacingTitle')}</h2>
            <p className="muted small">{t('studio.lostfound.spacingHint')}</p>
            <NumberSlider label={t('studio.lostfound.qrSize')} min={15} max={45} step={0.5} value={lf.qrSize} onChange={setNum('qrSize')} />
            <NumberSlider label={t('studio.lostfound.gapQrMessage')} min={0} max={15} step={0.5} value={lf.gapQrMessage} onChange={setNum('gapQrMessage')} />
            <NumberSlider label={t('studio.lostfound.messageSize')} min={1.6} max={5} step={0.1} value={lf.messageSize} onChange={setNum('messageSize')} />
            <NumberSlider label={t('studio.lostfound.gapMessageGraphic')} min={0} max={15} step={0.5} value={lf.gapMessageGraphic} onChange={setNum('gapMessageGraphic')} />
            <NumberSlider label={t('studio.lostfound.graphicSize')} min={4} max={25} step={0.5} value={lf.graphicSize} onChange={setNum('graphicSize')} />
          </section>
        </div>

        <div className="stack lf-previews">
          <section className="card stack" aria-label={t('studio.lostfound.finderPreview')}>
            <h2 className="h3">{t('studio.lostfound.finderPreview')}</h2>
            <div className="phone">
              <span className="phone-blob phone-blob--a" aria-hidden="true" />
              <span className="phone-blob phone-blob--b" aria-hidden="true" />
              <span className="phone-logo"><LogoMark className="phone-logo-mark" /> {t('studio.brand')}</span>
              <span className="phone-graphic" aria-hidden="true">{lf.graphicImage ? <img src={lf.graphicImage} alt="" /> : lf.graphic}</span>
              <b className="phone-title">{lf.thankTitle}</b>
              <p className="small">{lf.thankText}</p>
              <p className="small alert-msg">{lf.alertMessage}</p>
              <span className="btn btn--gold btn--block" aria-hidden="true">{t('studio.lostfound.reportBtn')}</span>
              <span className="btn btn--ghost btn--block" aria-hidden="true">{t('studio.lostfound.contactBtn')}</span>
              <ul className="chat-log">
                {lf.starters.filter((x) => x.trim()).map((x, i) => (
                  <li key={i} className="chat-msg chat-msg--them"><span className="chat-who">{t('studio.lostfound.ownerAuto')}</span><p>{x}</p></li>
                ))}
                <li className="chat-msg chat-msg--me"><span className="chat-who">{t('studio.lostfound.readyToSend')}</span><p>{fillTemplate(lf.finderTemplate, t('studio.lostfound.sampleItem'))}</p></li>
              </ul>
            </div>
          </section>
          <section className="card stack center" aria-label={t('studio.lostfound.itemPreview')}>
            <h2 className="h3">{t('studio.lostfound.itemPreview')}</h2>
            <div className="canvas-stage">
              <TagArt tag={SAMPLE_TAG} sizeKey={ITEM_KEY} face="back" elements={elements} lostFound={lf} width={190} />
            </div>
            <div role="status" aria-live="polite" className="stack">
              {warnings.length === 0 ? <p className="ok">{t('studio.lostfound.fits')}</p> : warnings.map((w) => <p key={w} className="warn">⚠️ {w}</p>)}
            </div>
            <Button variant="ghost" onClick={useOnTag}>{t('studio.lostfound.useOnTag')}</Button>
          </section>
        </div>
      </div>
    </div>
  );
}
