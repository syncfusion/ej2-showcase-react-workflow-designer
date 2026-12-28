import { useEffect, useRef } from 'react';
import workflowSvg from '../../assets/workflow-hero.svg';

const FADE_DISTANCE = 160;

/** Sticky hero: heading plus the animated workflow, blended into the page. Fades as the page scrolls over it. */
const HeroWorkflow = () => {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) { return undefined; }
    let frame = 0;
    const update = (): void => {
      frame = 0;
      const p = Math.min(1, Math.max(0, window.scrollY / FADE_DISTANCE));
      el.style.setProperty('--hero-fade', String(1 - p));
    };
    const onScroll = (): void => { if (!frame) { frame = requestAnimationFrame(update); } };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); if (frame) { cancelAnimationFrame(frame); } };
  }, []);
  return (
    <section className="hero" ref={ref} aria-labelledby="hero-title">
      <div className="hero-ambient" aria-hidden="true" />
      <div className="hero-inner">
        <h1 id="hero-title" className="hero-title">From ideas to intelligent workflows</h1>
        <p className="hero-sub">Connect steps, add intelligence, and let your workflow do the rest.</p>
        <div className="hero-scroll">
          <img className="hero-art" src={workflowSvg} width={1490} height={344} alt="Animated workflow: Trigger, AI Analyze and Decision lead to Auto action or Manual review, then Complete." />
        </div>
      </div>
    </section>
  );
};

export default HeroWorkflow;
