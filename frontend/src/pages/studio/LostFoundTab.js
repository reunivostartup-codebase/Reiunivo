import { useEffect, useState } from 'react';
import { Button, Field, NumberSlider, useError, useToast } from '../../components/common';
import { LogoMark } from '../../components/common/Logo';
import StudioHeader from '../../components/studio/StudioHeader';
import TagArt from '../../components/studio/TagArt';
import useSettings from '../../hooks/useSettings';
import { CARD } from '../../constants/products';
import { SAMPLE_TAG, fillTemplate } from '../../constants/studioDefaults';
import { checkFace, toSaved, wrapText } from '../../utils/artwork';
import { shortLink } from '../../utils/qr';

const GRAPHICS = ['💛', '🙏', '🏡', '🌟', '🎉', '🤝'];
const MAX_IMAGE_BYTES = 200 * 1024;
const ITEM_KEY = 'bagtag-card';

// The QR, alert message and graphic stacked on the bag tag back, using the spacing set on this tab.
export function lostFoundElements(lf) {
  const w = CARD.w;
  const slotBottom = CARD.slot.top + CARD.slot.h;
  const top = slotBottom + 10;
  const urlSize = 3.2;
  const qr = { x: w / 2, y: top + lf.qrSize / 2, s: lf.qrSize, on: true };
  const urlY = top + lf.qrSize + urlSize * 0.9;
  const lines = wrapText(lf.alertMessage, lf.messageSize, w * 0.84).length || 1;
  const alertH = lines * lf.messageSize * 1.25;
  const alertY = urlY + urlSize * 0.6 + lf.gapQrMessage + alertH / 2;
  const graphicY = alertY + alertH / 2 + lf.gapMessageGraphic + lf.graphicSize / 2;
  return {
    deco: { x: w / 2, y: CARD.h / 2, s: 0, on: true },
    brand: { x: w / 2, y: slotBottom + 5, s: 3.6, on: true },
    qr,
    url: { x: w / 2, y: urlY, s: urlSize, on: true },
    alert: { x: w / 2, y: alertY, s: lf.messageSize, on: !!lf.alertMessage.trim() },
    graphic: { x: w / 2, y: graphicY, s: lf.graphicSize, on: true },
  };
}

// What a finder sees after scanning, and the alert block printed with the QR.
export default function LostFoundTab({ go }) {
  const toast = useToast();
  const showError = useError();
  const { value: saved, save } = useSettings('lostfound');
  const { value: design, save: saveDesign } = useSettings('design');
  const [lf, setLf] = useState(saved);
  const [imageError, setImageError] = useState('');
  useEffect(() => setLf(saved), [saved]);

  const set = (key) => (e) => setLf({ ...lf, [key]: e.target.value });
  const setNum = (key) => (n) => setLf({ ...lf, [key]: n });
  const setStarter = (i) => (e) => setLf({ ...lf, starters: lf.starters.map((s, j) => (j === i ? e.target.value : s)) });

  const elements = lostFoundElements(lf);
  const warnings = checkFace(ITEM_KEY, 'back', elements, lf.alertMessage);

  const upload = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) return setImageError('Use a PNG, JPG, WebP or SVG image.');
    if (file.size > MAX_IMAGE_BYTES) return setImageError('Use an image under 200 KB.');
    const reader = new FileReader();
    reader.onload = () => { setImageError(''); setLf((cur) => ({ ...cur, graphicImage: String(reader.result) })); };
    reader.readAsDataURL(file);
  };

  const persist = async () => {
    try {
      await save(lf);
      toast('Lost & Found saved. Finders see it on their next scan.');
    } catch (err) {
      showError(err, { onRetry: persist });
    }
  };
  const useOnTag = async () => {
    try {
      await saveDesign({ ...design, bagtag: { ...design.bagtag, back: toSaved(ITEM_KEY, elements) } });
      toast('This layout is now the bag tag back in Design Studio.');
    } catch (err) {
      showError(err);
    }
  };

  return (
    <div className="stack">
      <StudioHeader icon="lostfound" tone="coral" title="Lost & Found Configuration" step="lostfound" go={go}
        sub="Customise the scan experience, messages and notifications for your Reunivo tags.">
        <Button variant="gold" onClick={persist}>Save Lost &amp; Found</Button>
      </StudioHeader>

      <div className="detail detail--preview">
        <div className="stack">
          <div className="lf-pair">
            <section className="card stack lf-card" aria-labelledby="lf-1">
              <h2 className="h3 lf-head" id="lf-1"><span className="num">1</span> Alert Message (First Screen)</h2>
              <p className="muted small">Shown right after the QR is scanned, and printed with the QR where the design shows it.</p>
              <Field as="textarea" rows={3} maxLength={160} label="Alert message" value={lf.alertMessage} onChange={set('alertMessage')}
                hint={`${lf.alertMessage.length} / 160`} />
            </section>
            <section className="card stack lf-card" aria-labelledby="lf-g">
              <h2 className="h3 lf-head" id="lf-g"><span className="num num--plain">🖼</span> Graphic / Illustration</h2>
              <div className="chips" role="group" aria-label="Choose a graphic">
                {GRAPHICS.map((emoji) => (
                  <button key={emoji} type="button" className={`chip ${!lf.graphicImage && lf.graphic === emoji ? 'on' : ''}`}
                    aria-pressed={!lf.graphicImage && lf.graphic === emoji} onClick={() => setLf({ ...lf, graphic: emoji, graphicImage: '' })}>{emoji}</button>
                ))}
              </div>
              <Field label="Or upload an image" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={upload} error={imageError} hint="PNG, JPG, WebP or SVG, under 200 KB." />
              {lf.graphicImage && <Button variant="ghost" onClick={() => setLf({ ...lf, graphicImage: '' })}>Remove uploaded image</Button>}
            </section>
          </div>

          <section className="card stack lf-card" aria-labelledby="lf-2">
            <h2 className="h3 lf-head" id="lf-2"><span className="num">2</span> Thank-You Screen</h2>
            <p className="muted small">A warm message to appreciate the finder's help.</p>
            <Field label="Thank-you heading" maxLength={80} value={lf.thankTitle} onChange={set('thankTitle')} />
            <Field as="textarea" rows={3} maxLength={300} label="Thank-you message" value={lf.thankText} onChange={set('thankText')} hint={`${lf.thankText.length} / 300`} />
          </section>

          <section className="card stack lf-card" aria-labelledby="lf-3">
            <h2 className="h3 lf-head" id="lf-3"><span className="num">3</span> Finder Conversation Setup</h2>
            <p className="muted small">Every QR holds its own short link (for example <span className="mono">{shortLink(SAMPLE_TAG.shortCode)}</span>) that opens the anonymous chat for that tag.</p>
            <div className="lf-pair">
              <div className="stack">
                <Field as="textarea" rows={5} maxLength={400} label="Finder's ready-made message" value={lf.finderTemplate} onChange={set('finderTemplate')}
                  hint="Sent with one tap, or edited first. {item} becomes the item's name." />
              </div>
              <div className="stack">
                <p className="field-label">Owner's first 4 scripted messages</p>
                <p className="muted small">Shown one after another until the finder writes or leaves. Owners also add their own note to each tag.</p>
                {lf.starters.map((text, i) => (
                  <Field key={i} as="textarea" rows={3} maxLength={240} label={`Starter message ${i + 1}`} value={text} onChange={setStarter(i)} />
                ))}
                <NumberSlider label="Delay between messages" unit="s" min={0} max={10} step={0.5} value={lf.starterDelaySec} onChange={setNum('starterDelaySec')} />
              </div>
            </div>
          </section>

          <section className="card stack lf-card" aria-labelledby="lf-4">
            <h2 className="h3 lf-head" id="lf-4"><span className="num">4</span> Printed Item Spacing</h2>
            <p className="muted small">How the QR, alert message and graphic sit together on the bag tag back.</p>
            <NumberSlider label="QR size" min={15} max={45} step={0.5} value={lf.qrSize} onChange={setNum('qrSize')} />
            <NumberSlider label="Space between QR and message" min={0} max={15} step={0.5} value={lf.gapQrMessage} onChange={setNum('gapQrMessage')} />
            <NumberSlider label="Message text size" min={1.6} max={5} step={0.1} value={lf.messageSize} onChange={setNum('messageSize')} />
            <NumberSlider label="Space between message and graphic" min={0} max={15} step={0.5} value={lf.gapMessageGraphic} onChange={setNum('gapMessageGraphic')} />
            <NumberSlider label="Graphic size" min={4} max={25} step={0.5} value={lf.graphicSize} onChange={setNum('graphicSize')} />
          </section>
        </div>

        <div className="stack sticky-col">
          <section className="card stack" aria-label="Finder preview">
            <h2 className="h3">Live Preview · Finder</h2>
            <div className="phone">
              <span className="phone-blob phone-blob--a" aria-hidden="true" />
              <span className="phone-blob phone-blob--b" aria-hidden="true" />
              <span className="phone-logo"><LogoMark className="phone-logo-mark" /> reunivo</span>
              <span className="phone-graphic" aria-hidden="true">{lf.graphicImage ? <img src={lf.graphicImage} alt="" /> : lf.graphic}</span>
              <b className="phone-title">{lf.thankTitle}</b>
              <p className="small">{lf.thankText}</p>
              <p className="small alert-msg">{lf.alertMessage}</p>
              <span className="btn btn--gold btn--block" aria-hidden="true">Report Found Item →</span>
              <span className="btn btn--ghost btn--block" aria-hidden="true">Contact Owner</span>
              <ul className="chat-log">
                {lf.starters.filter((x) => x.trim()).map((x, i) => (
                  <li key={i} className="chat-msg chat-msg--them"><span className="chat-who">Owner · auto</span><p>{x}</p></li>
                ))}
                <li className="chat-msg chat-msg--me"><span className="chat-who">Ready to send</span><p>{fillTemplate(lf.finderTemplate, 'House keys')}</p></li>
              </ul>
            </div>
          </section>
          <section className="card stack center" aria-label="Item preview">
            <h2 className="h3">Item Preview</h2>
            <TagArt tag={SAMPLE_TAG} sizeKey={ITEM_KEY} face="back" elements={elements} lostFound={lf} width={170} />
            <div role="status" aria-live="polite">
              {warnings.length === 0 ? <p className="ok">✓ Everything fits.</p> : warnings.map((w) => <p key={w} className="warn">⚠️ {w}</p>)}
            </div>
            <Button variant="ghost" onClick={useOnTag}>Use this layout on the bag tag back</Button>
          </section>
        </div>
      </div>
    </div>
  );
}
