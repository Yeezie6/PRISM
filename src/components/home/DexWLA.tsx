'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, Pause, Play } from 'lucide-react';
import styles from './DexWLA.module.css';

const methor = 'https://yeezie6.github.io/methor/';
const report = 'https://arxiv.org/pdf/2612.35449';

function MotionDemo() {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const clip = video.current;
    if (!clip || !('IntersectionObserver' in window)) return;
    // Start once, only when visible. Never override a pause or reduced motion.
    let firstView = true;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) clip.pause();
      else if (firstView && entry.intersectionRatio >= 0.65) {
        firstView = false;
        if (motion.matches) clip.preload = 'metadata';
        else clip.play().catch(() => {});
      }
    }, { threshold: [0, 0.65] });
    observer.observe(clip);
    return () => observer.disconnect();
  }, []);

  function toggle() {
    const clip = video.current;
    if (!clip) return;
    if (clip.paused) clip.play().catch(() => { if (clip.error) setUnavailable(true); });
    else clip.pause();
  }

  return <figure className={styles.demo}>
    <figcaption className={styles.stages}>
      <span>EgoDex video <ArrowRight size={16} /></span>
      <span>MetHoR <ArrowRight size={16} /></span>
      <span>Sharpa W01</span>
    </figcaption>
    <video ref={video} width={2160} height={540} muted loop playsInline preload="none"
      poster="/methor/assets/dexwla-ice.webp" src="/methor/assets/stream/dexwla-ice.mp4"
      aria-label="A person picks up an ice cube. The same motion appears on reconstructed hands and then on the Sharpa W01 robot hands."
      onLoadedMetadata={({ currentTarget }) => setDuration(currentTarget.duration)}
      onPlay={() => setPlaying(true)}
      onPause={({ currentTarget: clip }) => {
        setPlaying(false);
        setProgress(clip.currentTime);
      }}
      onError={() => setUnavailable(true)}
      onTimeUpdate={({ currentTarget: clip }) => {
        setProgress(clip.currentTime);
      }} />
    <div className={styles.controls}>
      {unavailable ? <span role="status">Video unavailable</span> :
        <button type="button" onClick={toggle}>
          {playing ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
          {playing ? 'Pause' : 'Play'} demo
        </button>}
      <input type="range" className={styles.track} aria-label="Seek through the hand motion demo"
        min="0" max={duration || 1} step="0.01" value={progress} disabled={!duration || unavailable}
        aria-valuetext={`${progress.toFixed(1)} seconds`}
        style={{ backgroundSize: `${100 * progress / (duration || 1)}% 3px, 100% 3px` }}
        onChange={event => {
          const clip = video.current;
          if (!clip) return;
          clip.pause();
          clip.currentTime = event.currentTarget.valueAsNumber;
          setProgress(clip.currentTime);
        }} />
      <a href={methor + '#dexwla'}>More examples <ArrowRight size={15} /></a>
    </div>
  </figure>;
}

export default function DexWLA() {
  return <article id="dexwla" className={styles.feature} aria-labelledby="dexwla-title" data-reveal="card">
    <div className={styles.intro}>
      <div>
        <p className={styles.kicker}>Technical report · December 2026</p>
        <h3 id="dexwla-title">DexWLA</h3>
        <p>Sharpa Robotics’ flagship embodied foundation model for dexterous manipulation, developed with SJTU.</p>
        <a className={styles.report} href={report} target="_blank" rel="noopener noreferrer">
          Read the report <ArrowUpRight size={16} />
        </a>
      </div>
      <div className={styles.role}>
        <p className={styles.kicker}>My contribution</p>
        <p>I was <strong>one of two core data contributors</strong>. I also worked on pretraining and benchmarking.</p>
        <p>My coauthors and I developed <a href={methor}>MetHoR</a> to recover 3D hand motion from video. We used it on Web Ego footage to generate training targets for the Sharpa W01 hand.</p>
        <a className={styles.credits} href={report + '#page=36'} target="_blank" rel="noopener noreferrer">
          Contributors · p. 36 <ArrowUpRight size={15} />
        </a>
      </div>
    </div>
    <MotionDemo />
    <p className={styles.result}>
      On RoboCasa-GR1 Tabletop, success rose from <strong>58.2% to 70.2%</strong> as the team scaled pretraining from zero to <strong>32,000 hours</strong> of first-person video.{' '}
      <a href={report + '#page=16'} target="_blank" rel="noopener noreferrer">Scaling study <ArrowUpRight size={14} /></a>
    </p>
  </article>;
}
