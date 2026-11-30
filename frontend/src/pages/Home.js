import { Link } from 'react-router-dom';
import { Card } from '../components/common';
import { ROUTES } from '../constants/routes';

// Diagram: "There will be 2 types of person using our website → 2 pages from our main page".
const paths = [
  { to: ROUTES.SCAN_FOUND, icon: '🔍', title: 'I found something', text: 'Scan the Reunivo tag on it, or type its code. No account needed.', cta: 'Scan a found tag' },
  { to: ROUTES.LOGIN, icon: '🏷️', title: 'I have Reunivo tags', text: 'Log in to activate new tags and manage the things they protect.', cta: 'Log in' },
];

export default function Home() {
  return (
    <section className="home">
      <p className="eyebrow">Smart lost & found tags</p>
      <h1 className="home-title">Every lost thing<br />has a <em>way home.</em></h1>
      <p className="lede">Anyone who finds a tagged item can reach its owner in seconds. Nobody's number is ever shared.</p>
      <div className="paths">
        {paths.map((p) => (
          <Link key={p.to} to={p.to} className="card path">
            <span className="path-icon" aria-hidden="true">{p.icon}</span>
            <h2>{p.title}</h2>
            <p>{p.text}</p>
            <span className="path-cta">{p.cta} →</span>
          </Link>
        ))}
      </div>
      <Card className="home-how">
        {['Stick a tag on anything', 'A finder scans it', 'You get a private message', 'It comes home'].map((s, i) => (
          <span key={s}><b>{i + 1}</b>{s}</span>
        ))}
      </Card>
    </section>
  );
}
