// The warm welcome right after a scan, from the Lost & Found settings (lf). The graphic is decoration only.
export default function ThankYou({ lf }) {
  return (
    <div className="thanks" role="status">
      <span className="thanks-graphic" aria-hidden="true">{lf.graphicImage ? <img src={lf.graphicImage} alt="" /> : lf.graphic}</span>
      <h2>{lf.thankTitle}</h2>
      <p>{lf.thankText}</p>
      {lf.alertMessage && <p className="alert-msg">{lf.alertMessage}</p>}
    </div>
  );
}
