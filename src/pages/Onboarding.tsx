import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { db } from '../db/db';
import { addSampleCollection } from '../db/seed';
import { asset } from '../lib/asset';
import { cx } from '../lib/format';

/* Intro: full-bleed foliage photo with rounded bottom edge (same treatment
   as the Care header), the three words over the photo, actions below. */

const SLIDES: { words: [string, string, string]; text: string; photo: string }[] = [
  { words: ['Flourish', 'Prosper', 'Blossom'], text: 'Smart plant care made simple with growth tracking, reminders & tips.', photo: 'images/intro-1.jpg' },
  { words: ['Water', 'Feed', 'Grow'], text: 'Soil checks adapted to the season, the light of each room and your home.', photo: 'images/intro-2.jpg' },
  { words: ['Collect', 'Discover', 'Thrive'], text: 'Your plants on display, detailed botanical sheets and new species to love.', photo: 'images/intro-3.jpg' },
];

export default function Onboarding() {
  const [i, setI] = useState(0);
  const [step, setStep] = useState<'slides' | 'name'>('slides');
  const [name, setName] = useState('');
  useEffect(() => {
    document.documentElement.dataset.theme = 'lime';
    if (step !== 'slides') return;
    const t = setInterval(() => setI((n) => (n + 1) % SLIDES.length), 4500);
    return () => clearInterval(t);
  }, [step]);
  const finish = async (sample = false) => {
    await db.settings.update('me', { onboarded: true, ...(name.trim() ? { name: name.trim() } : {}) });
    if (sample) await addSampleCollection();
  };
  const s = SLIDES[i];
  return (
    <div className="onb">
      <div className={cx('onb-hero', step === 'name' && 'small')}>
        {SLIDES.map((sl, n) => (
          <div key={sl.photo} className={cx('onb-photo', (step === 'name' ? n === 0 : n === i) && 'on')} style={{ backgroundImage: `url(${asset(sl.photo)})` }} />
        ))}
        <div className="onb-shade" />
        {step === 'slides' ? (
          <h1 className="onb-words" key={i}>
            <span>{s.words[0]}</span>
            <span>{s.words[1]}</span>
            <span>{s.words[2]}</span>
          </h1>
        ) : (
          <h1 className="onb-words"><span>Welcome</span><span>to Verdure</span></h1>
        )}
      </div>

      <div className="onb-inner">
        {step === 'slides' ? (
          <>
            <div className="onb-dots">
              {SLIDES.map((_, n) => <button key={n} className={cx(n === i && 'active')} onClick={() => setI(n)} aria-label={`Slide ${n + 1}`} />)}
            </div>
            <p className="onb-text">{s.text}</p>
            <button className="btn btn-primary onb-cta" onClick={() => setStep('name')}>Get Started</button>
            <button className="onb-skip" onClick={() => finish()}>Skip <ArrowRight size={15} /></button>
          </>
        ) : (
          <>
            <label className="field" style={{ width: '100%' }}>
              <span>What should we call you?</span>
              <input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Your first name" onKeyDown={(e) => e.key === 'Enter' && finish()} />
            </label>
            <button className="btn btn-primary onb-cta" onClick={() => finish()}>Start my collection</button>
            <button className="onb-skip" onClick={() => finish(true)}>Explore with sample plants <ArrowRight size={15} /></button>
          </>
        )}
      </div>
    </div>
  );
}
