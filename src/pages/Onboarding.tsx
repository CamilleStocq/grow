import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { db } from '../db/db';
import { addSampleCollection } from '../db/seed';
import { PlantVisual } from '../components/PlantVisual';
import { cx } from '../lib/format';

const SLIDES: { words: [string, string, string]; text: string; speciesId: string }[] = [
  { words: ['Flourish', 'Prosper', 'Blossom'], text: 'Smart plant care made simple with growth tracking, reminders & tips.', speciesId: 'dracaena-marginata' },
  { words: ['Water', 'Feed', 'Grow'], text: 'Soil checks adapted to the season, the light of each room and your home.', speciesId: 'monstera-deliciosa' },
  { words: ['Collect', 'Discover', 'Thrive'], text: 'Your plants on display, detailed botanical sheets and new species to love.', speciesId: 'ficus-lyrata' },
];

export default function Onboarding() {
  const [i, setI] = useState(0);
  const [step, setStep] = useState<'slides' | 'name'>('slides');
  const [name, setName] = useState('');
  useEffect(() => {
    document.documentElement.dataset.theme = 'lime';
    if (step !== 'slides') return;
    const t = setInterval(() => setI((n) => (n + 1) % SLIDES.length), 4200);
    return () => clearInterval(t);
  }, [step]);
  const finish = async (sample = false) => {
    await db.settings.update('me', { onboarded: true, ...(name.trim() ? { name: name.trim() } : {}) });
    if (sample) await addSampleCollection();
  };
  const s = SLIDES[i];
  return (
    <div className="onb">
      <div className="onb-inner">
        {step === 'slides' ? (
          <>
            <h1 className="onb-words" key={i}>
              <span>{s.words[0]}</span>
              <span>{s.words[1]}</span>
              <span>{s.words[2]}</span>
            </h1>
            <div className="onb-visual" key={'v' + i}>
              <div className="onb-glow" />
              <PlantVisual plant={{ speciesId: s.speciesId }} />
            </div>
            <div className="onb-dots">
              {SLIDES.map((_, n) => <button key={n} className={cx(n === i && 'active')} onClick={() => setI(n)} aria-label={`Slide ${n + 1}`} />)}
            </div>
            <p className="onb-text">{s.text}</p>
            <button className="btn btn-primary onb-cta" onClick={() => setStep('name')}>Get Started</button>
            <button className="onb-skip" onClick={() => finish()}>Skip <ArrowRight size={15} /></button>
          </>
        ) : (
          <>
            <h1 className="onb-words small"><span>Welcome</span><span>to Verdure</span></h1>
            <div className="onb-visual small"><div className="onb-glow" /><PlantVisual plant={{ speciesId: 'pilea-peperomioides' }} /></div>
            <label className="field" style={{ width: '100%', marginTop: 8 }}>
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
