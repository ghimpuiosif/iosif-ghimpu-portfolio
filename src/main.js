import '@fontsource/anton';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/archivo/400.css';
import '@fontsource/archivo/500.css';
import '@fontsource/archivo/600.css';
import './styles.css';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { Experience } from './gl/experience.js';

gsap.registerPlugin(ScrollTrigger);

history.scrollRestoration = 'manual';
scrollTo(0, 0);

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  || new URLSearchParams(location.search).has('flat');
const finePointer = matchMedia('(pointer: fine)').matches;
if (!finePointer) document.body.classList.add('no-fine-pointer');

/* ══════════════ SMOOTH SCROLL ══════════════ */

let lenis = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1.0 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

/* ══════════════ WEBGL ══════════════ */

let gl = null;
const glReady = new Promise((resolve) => {
  const img = new Image();
  img.src = '/poza.png';
  img.decode().then(() => {
    try {
      gl = new Experience(document.getElementById('gl'), img, { reduced });
      gsap.ticker.add(() => gl.tick());
      const fig = document.querySelector('.hero__annot--fig .dim');
      if (fig) fig.textContent = `SUBJECT, ${gl.portrait.count.toLocaleString('en-US')} PTS`;
    } catch (err) {
      console.error('WebGL unavailable — running flat.', err);
      document.getElementById('gl').style.display = 'none';
    }
    resolve();
  }).catch(resolve);
});

/* ══════════════ LOADER ══════════════ */

const loader = document.getElementById('loader');
const loaderBar = document.getElementById('loaderBar');
const loaderPct = document.getElementById('loaderPct');

const pct = { v: 0 };
const pctTween = gsap.to(pct, {
  v: 92, duration: 2.4, ease: 'power2.out',
  onUpdate: () => {
    loaderBar.style.width = pct.v + '%';
    loaderPct.textContent = String(Math.round(pct.v)).padStart(3, '0');
  },
});

const minWait = new Promise((r) => setTimeout(r, reduced ? 0 : 950));

Promise.all([glReady, document.fonts.ready, minWait]).then(() => {
  pctTween.kill();
  if (reduced) {
    loader.style.display = 'none';
    if (gl) gl.portrait.reveal();
    return;
  }
  gsap.timeline()
    .to(pct, {
      v: 100, duration: 0.3, ease: 'power1.in',
      onUpdate: () => {
        loaderBar.style.width = pct.v + '%';
        loaderPct.textContent = String(Math.round(pct.v)).padStart(3, '0');
      },
    })
    .to(loader, {
      yPercent: -100, duration: 0.85, ease: 'power4.inOut',
      onStart: () => { gl && gl.portrait.reveal(); },
      onComplete: () => { loader.style.display = 'none'; },
    }, '+=0.12')
    .add(heroEntrance, '-=0.45');
});

/* ══════════════ HERO ENTRANCE ══════════════ */

function heroEntrance() {
  if (reduced) return;
  gsap.timeline()
    .from('.hero__kicker span', { yPercent: 120, duration: 0.7, ease: 'power3.out' })
    .from('.hero__word', {
      yPercent: 105, duration: 1.0, ease: 'power4.out', stagger: 0.09,
    }, '-=0.5')
    .from('.hero__sub', { y: 26, autoAlpha: 0, duration: 0.7, ease: 'power2.out' }, '-=0.45')
    .from('#heroStamp', {
      scale: 2.6, autoAlpha: 0, rotate: 8, duration: 0.45, ease: 'power3.in',
      onComplete: () => shake(2),
    }, '-=0.25')
    .from('.hero__annot, .hero__scroll', { autoAlpha: 0, duration: 0.8, stagger: 0.12 }, '+=0.05');
}

function shake(px) {
  gsap.fromTo('main', { x: -px }, { x: 0, duration: 0.35, ease: 'elastic.out(1, 0.28)' });
}

/* ══════════════ SHEET INDICATOR ══════════════ */

const sheetEl = document.getElementById('sheetIndicator');
document.querySelectorAll('[data-sheet]').forEach((sec) => {
  ScrollTrigger.create({
    trigger: sec,
    start: 'top 50%',
    end: 'bottom 50%',
    onToggle: (self) => { if (self.isActive) sheetEl.textContent = sec.dataset.sheet; },
  });
});

/* ══════════════ HERO SCATTER (scroll out) ══════════════ */

ScrollTrigger.create({
  trigger: '#hero',
  start: 'top top',
  end: 'bottom 25%',
  scrub: true,
  onUpdate: (self) => { if (gl) gl.portrait.scatter = self.progress; },
});

if (!reduced) {
  gsap.to('.hero__inner', {
    yPercent: -14, autoAlpha: 0.25, ease: 'none',
    scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom 30%', scrub: true },
  });
}

/* ══════════════ LEDGER ══════════════ */

if (!reduced) {
  gsap.utils.toArray('.clipline').forEach((el, i) => {
    gsap.from(el, {
      clipPath: 'inset(0 100% 0 0)', yPercent: 20, duration: 1.0, ease: 'power4.out', delay: i * 0.12,
      scrollTrigger: { trigger: '#ledger', start: 'top 72%' },
    });
  });
  gsap.from('.ledger .sheet__lede', {
    y: 30, autoAlpha: 0, duration: 0.8, ease: 'power2.out',
    scrollTrigger: { trigger: '#ledger', start: 'top 65%' },
  });
  gsap.from('.row', {
    y: 44, autoAlpha: 0, duration: 0.75, stagger: 0.09, ease: 'power3.out',
    scrollTrigger: { trigger: '.ledger__rows', start: 'top 82%' },
  });
  gsap.from('.stat', {
    y: 36, autoAlpha: 0, duration: 0.7, stagger: 0.1, ease: 'power3.out',
    scrollTrigger: { trigger: '.stats', start: 'top 80%' },
  });
}

// count-ups — numbers never appear statically
document.querySelectorAll('.count').forEach((el) => {
  const target = Number(el.dataset.count);
  const obj = { v: 0 };
  ScrollTrigger.create({
    trigger: el,
    start: 'top 85%',
    once: true,
    onEnter: () => {
      gsap.to(obj, {
        v: target, duration: reduced ? 0 : 1.8, ease: 'power3.out',
        onUpdate: () => { el.textContent = Math.round(obj.v); },
      });
    },
  });
});

/* ══════════════ NIGHT ZONE ══════════════ */

ScrollTrigger.create({
  trigger: '#night',
  start: 'top 62%',
  end: 'bottom 18%',
  onToggle: (self) => document.body.classList.toggle('is-night', self.isActive),
});

// the structure plots itself while the case study is read
ScrollTrigger.create({
  trigger: '#night',
  start: 'top 80%',
  end: 'bottom 60%',
  scrub: reduced ? false : 0.6,
  onUpdate: (self) => {
    if (!gl) return;
    const p = self.progress;
    const vis = Math.min(1, p * 6) * Math.min(1, (1 - p) * 8);
    gl.structure.set(reduced ? 1 : Math.min(1, p * 1.35), vis);
  },
});

if (!reduced) {
  gsap.from('.night__title', {
    yPercent: 30, autoAlpha: 0, duration: 1, ease: 'power4.out',
    scrollTrigger: { trigger: '#night', start: 'top 66%' },
  });
  gsap.from('.night__body p', {
    y: 30, autoAlpha: 0, duration: 0.8, stagger: 0.16, ease: 'power2.out',
    scrollTrigger: { trigger: '.night__body', start: 'top 78%' },
  });
  gsap.from('.night__annot', {
    autoAlpha: 0, duration: 1, stagger: 0.2,
    scrollTrigger: { trigger: '.night__scene', start: 'top 70%' },
  });
  gsap.from('.night__pivot-line', {
    scale: 0.82, yPercent: 18, autoAlpha: 0, duration: 1.1, ease: 'power4.out',
    scrollTrigger: { trigger: '.night__pivot', start: 'top 74%' },
  });
}

/* ══════════════ MARQUEE ══════════════ */

if (!reduced) {
  gsap.to('#marqueeTrack', {
    xPercent: -32, ease: 'none',
    scrollTrigger: { trigger: '.marquee', start: 'top bottom', end: 'bottom top', scrub: 0.5 },
  });
}

/* ══════════════ METHOD ══════════════ */

if (!reduced) {
  gsap.from('.method__title', {
    xPercent: 8, autoAlpha: 0, duration: 1, ease: 'power3.out',
    scrollTrigger: { trigger: '#method', start: 'top 70%' },
  });
  gsap.utils.toArray('.step').forEach((step, i) => {
    const fromX = i === 1 ? 60 : -60;
    gsap.from(step.querySelector('.step__body'), {
      x: fromX, autoAlpha: 0, duration: 0.9, ease: 'power3.out',
      scrollTrigger: { trigger: step, start: 'top 76%' },
    });
    gsap.from(step.querySelector('.step__num'), {
      yPercent: 40, autoAlpha: 0, duration: 0.9, ease: 'power3.out',
      scrollTrigger: { trigger: step, start: 'top 76%' },
    });
  });
}

/* ══════════════ SPEC ══════════════ */

if (!reduced) {
  gsap.from('.spec__title', {
    yPercent: 40, autoAlpha: 0, duration: 0.9, ease: 'power4.out',
    scrollTrigger: { trigger: '#spec', start: 'top 72%' },
  });
  gsap.utils.toArray('.spec__row').forEach((row, i) => {
    gsap.from(row, {
      scaleX: 0.96, autoAlpha: 0, transformOrigin: 'left center',
      duration: 0.6, delay: (i % 6) * 0.06, ease: 'power2.out',
      scrollTrigger: { trigger: row, start: 'top 88%' },
    });
  });
}

/* ══════════════ CONTACT ══════════════ */

if (!reduced) {
  gsap.from('.contact__word', {
    yPercent: 60, autoAlpha: 0, skewY: 4, duration: 1.1, stagger: 0.1, ease: 'power4.out',
    scrollTrigger: { trigger: '#contact', start: 'top 60%' },
  });
  gsap.from('.contact__btn, .contact__list li', {
    y: 26, autoAlpha: 0, duration: 0.7, stagger: 0.07, ease: 'power2.out',
    scrollTrigger: { trigger: '#contact', start: 'top 52%' },
  });
  gsap.from('.contact__plate', {
    y: 60, rotate: 8, autoAlpha: 0, duration: 1, ease: 'power3.out',
    scrollTrigger: { trigger: '#contact', start: 'top 55%' },
  });
  gsap.to('#plateStamp', {
    opacity: 1, scale: 1, duration: 0.4, ease: 'power4.in', delay: 0.65,
    scrollTrigger: { trigger: '.contact__plate', start: 'top 62%' },
    onComplete: () => shake(1.5),
  });
  gsap.from('.titleblock .tb__cell', {
    autoAlpha: 0, duration: 0.5, stagger: 0.05,
    scrollTrigger: { trigger: '.titleblock', start: 'top 92%' },
  });
} else {
  gsap.set('#plateStamp', { opacity: 1, scale: 1 });
}

/* ══════════════ MAGNETIC BUTTON ══════════════ */

const magnet = document.getElementById('magnetBtn');
if (magnet && finePointer && !reduced) {
  const strength = 0.38;
  magnet.addEventListener('pointermove', (e) => {
    const r = magnet.getBoundingClientRect();
    const x = e.clientX - (r.left + r.width / 2);
    const y = e.clientY - (r.top + r.height / 2);
    gsap.to(magnet, { x: x * strength, y: y * strength, duration: 0.4, ease: 'power3.out' });
    gsap.to(magnet.querySelector('.contact__btn-face'), {
      x: x * strength * 0.4, y: y * strength * 0.4, duration: 0.4, ease: 'power3.out',
    });
  });
  magnet.addEventListener('pointerleave', () => {
    gsap.to([magnet, magnet.querySelector('.contact__btn-face')], {
      x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1, 0.35)',
    });
  });
}

/* ══════════════ CURSOR ══════════════ */

if (finePointer) {
  const cursor = document.getElementById('cursor');
  const coords = document.getElementById('cursorCoords');
  const cx = gsap.quickTo(cursor, 'x', { duration: 0.14, ease: 'power2.out' });
  const cy = gsap.quickTo(cursor, 'y', { duration: 0.14, ease: 'power2.out' });
  let shown = false;

  addEventListener('pointermove', (e) => {
    if (!shown) { gsap.to(cursor, { opacity: 1, duration: 0.3 }); shown = true; }
    cx(e.clientX);
    cy(e.clientY);
    coords.textContent =
      'X ' + String(Math.round(e.clientX)).padStart(4, '0') +
      ' · Y ' + String(Math.round(e.clientY)).padStart(4, '0');
  }, { passive: true });

  document.querySelectorAll('[data-hover], a, button').forEach((el) => {
    el.addEventListener('pointerenter', () => cursor.classList.add('is-hover'));
    el.addEventListener('pointerleave', () => cursor.classList.remove('is-hover'));
  });
}

/* ══════════════ SCROLL CUE FADE ══════════════ */

ScrollTrigger.create({
  trigger: '#hero',
  start: '2% top',
  onEnter: () => gsap.to('#scrollCue', { autoAlpha: 0, duration: 0.3 }),
  onLeaveBack: () => gsap.to('#scrollCue', { autoAlpha: 1, duration: 0.3 }),
});
