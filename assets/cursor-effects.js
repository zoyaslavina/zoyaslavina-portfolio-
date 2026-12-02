/**
 * Blue Ghost cursor trail and click bursts.
 * Adapted from Tim Holman's ghostCursor (cursor-effects, MIT):
 * https://github.com/tholman/cursor-effects/blob/182a33839ad3ef63b14ad296e18bc1bb24a45bd6/src/ghostCursor.js
 * The stationary, fading cursor stamps follow the original Ghost effect.
 * See vendor/cursor-effects.LICENSE.txt for the upstream licence.
 */
(function () {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(any-hover: hover) and (any-pointer: fine)');
  const colours = ['#7CC4F5', '#A8DAFF', '#5BA3D0'];
  const maxParticles = 100;
  let canvas = null;
  let context = null;
  let width = 0;
  let height = 0;
  let frame = null;
  let particles = [];
  let lastTrail = null;
  let press = null;

  function resize() {
    if (!canvas) return;
    width = window.innerWidth;
    height = window.innerHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function prepareCanvas() {
    if (canvas) return true;
    canvas = document.createElement('canvas');
    canvas.id = 'cursor-effects';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:1100;';
    context = canvas.getContext('2d');
    if (!context) {
      canvas = null;
      return false;
    }
    document.body.appendChild(canvas);
    resize();
    return true;
  }

  function clear() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    particles = [];
    lastTrail = null;
    press = null;
    if (canvas) canvas.remove();
    canvas = null;
    context = null;
  }

  function isEditable(target) {
    return target instanceof Element &&
      (target.isContentEditable || target.closest('input, textarea, select'));
  }

  function addParticle(particle) {
    if (!prepareCanvas()) return;
    particles.push(particle);
    if (particles.length > maxParticles) particles.shift();
    if (frame === null) frame = requestAnimationFrame(draw);
  }

  function cursorShape(x, y, size, angle, colour, opacity, glow) {
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    context.scale(size / 18, size / 18);
    context.globalAlpha = opacity;
    context.fillStyle = colour;
    context.strokeStyle = '#172D3B';
    context.lineWidth = 1.1;
    context.lineJoin = 'round';
    context.shadowColor = colour;
    context.shadowBlur = glow;
    context.beginPath();
    context.moveTo(1, 1);
    context.lineTo(1, 20);
    context.lineTo(5.8, 15.7);
    context.lineTo(10.1, 24.7);
    context.lineTo(14.2, 22.8);
    context.lineTo(10, 14);
    context.lineTo(16.8, 14);
    context.closePath();
    context.fill();
    context.stroke();
    context.restore();
  }

  function draw(now) {
    frame = null;
    context.clearRect(0, 0, width, height);
    particles = particles.filter(function (particle) {
      return now - particle.born < particle.life;
    });
    particles.forEach(function (particle) {
      const age = Math.max(0, now - particle.born);
      const progress = age / particle.life;
      if (particle.trail) {
        cursorShape(particle.x, particle.y, particle.size, 0, colours[0],
          particle.opacity * Math.pow(1 - progress, 1.5), 0);
      } else {
        const seconds = age / 1000;
        const travel = (1 - Math.exp(-4 * seconds)) / 4;
        cursorShape(particle.x + particle.vx * travel,
          particle.y + particle.vy * travel + 12 * seconds * seconds,
          particle.size * (1 - 0.35 * progress),
          particle.angle + particle.spin * seconds, particle.colour,
          0.9 * Math.pow(1 - progress, 1.2), 3);
      }
    });
    if (particles.length) frame = requestAnimationFrame(draw);
  }

  function addTrailPoint(x, y, touch) {
    if (reducedMotion.matches || document.hidden) return;
    const now = performance.now();
    if (lastTrail && (now - lastTrail.time < 16 ||
        Math.hypot(x - lastTrail.x, y - lastTrail.y) < 3)) return;
    lastTrail = { x: x, y: y, time: now };
    addParticle({ x: x, y: y, born: now, life: touch ? 680 : 520, trail: true,
      size: touch ? 17 : 14, opacity: touch ? 0.62 : 0.48 });
  }

  document.addEventListener('pointermove', function (event) {
    if (press && press.id === event.pointerId &&
        Math.hypot(event.clientX - press.x, event.clientY - press.y) > 8) {
      press.moved = true;
    }
    const touch = event.pointerType === 'touch';
    if (event.isPrimary === false || isEditable(event.target)) return;
    if (!touch && (!finePointer.matches || event.pointerType !== 'mouse' || event.buttons)) return;
    addTrailPoint(event.clientX, event.clientY, touch);
  }, { passive: true });

  // Pointer events can be cancelled when native scrolling begins. Passive touch
  // events keep the playful trail following the finger during that same scroll,
  // without preventing scrolling or pinch zoom. Shared sampling avoids duplicates.
  function onTouch(event) {
    if (event.touches.length !== 1 || isEditable(event.target)) return;
    addTrailPoint(event.touches[0].clientX, event.touches[0].clientY, true);
  }
  document.addEventListener('touchstart', onTouch, { passive: true });
  document.addEventListener('touchmove', onTouch, { passive: true });

  document.addEventListener('pointerdown', function (event) {
    press = null;
    if (reducedMotion.matches || document.hidden || event.button !== 0 ||
        event.isPrimary === false || isEditable(event.target)) return;
    press = { id: event.pointerId, x: event.clientX, y: event.clientY,
      time: performance.now(), moved: false };
  }, { passive: true, capture: true });

  document.addEventListener('pointerup', function (event) {
    const start = press;
    press = null;
    if (!start || start.id !== event.pointerId || start.moved ||
        event.button !== 0 || reducedMotion.matches || document.hidden ||
        isEditable(event.target) || performance.now() - start.time > 700 ||
        Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) return;
    const selection = window.getSelection();
    if (selection && !selection.isCollapsed) return;
    const now = performance.now();
    const count = event.pointerType === 'touch' ? 7 : 11;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const speed = 100 + Math.random() * 100;
      addParticle({ x: event.clientX, y: event.clientY, born: now,
        life: 500 + Math.random() * 220, size: 7 + Math.random() * 4,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        angle: angle + Math.PI / 4, spin: (Math.random() - 0.5) * 1.8,
        colour: colours[i % colours.length] });
    }
  }, { passive: true, capture: true });

  document.addEventListener('pointercancel', function () { press = null; }, { passive: true });
  document.addEventListener('scroll', function () {
    press = null;
  }, { passive: true, capture: true });
  document.addEventListener('pointerout', function (event) {
    // Touch pointers exit after every tap; their burst must finish fading.
    if (event.pointerType === 'mouse' && !event.relatedTarget) clear();
  }, { passive: true });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) clear();
  });
  reducedMotion.addEventListener('change', clear);
  finePointer.addEventListener('change', clear);
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('blur', clear);
  window.addEventListener('pagehide', clear);
})();
