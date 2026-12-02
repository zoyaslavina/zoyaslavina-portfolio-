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
  const maxParticles = 180;
  const effectsButton = document.getElementById('cursor-effects-toggle');
  let explicitChoice = null;
  try {
    const stored = window.localStorage.getItem('zoya-cursor-effects');
    if (stored === 'on' || stored === 'off') explicitChoice = stored === 'on';
  } catch (error) { /* In-app browsers may disable storage. The switch still works. */ }
  let canvas = null;
  let context = null;
  let width = 0;
  let height = 0;
  let frame = null;
  let particles = [];
  let lastTrail = null;
  let press = null;
  let touchPress = null;
  let lastClick = -Infinity;
  let clickChain = 0;
  let lastFullBurst = -Infinity;

  function enabled() {
    return explicitChoice === null ? !reducedMotion.matches : explicitChoice;
  }

  function resetChain() {
    lastClick = -Infinity;
    clickChain = 0;
  }

  function updateControl() {
    if (!effectsButton) return;
    const on = enabled();
    effectsButton.hidden = false;
    effectsButton.setAttribute('aria-pressed', String(on));
    effectsButton.setAttribute('aria-label', 'Turn cursor effects ' + (on ? 'off' : 'on'));
    effectsButton.querySelector('.cursor-effects-label').textContent = 'Effects ' + (on ? 'on' : 'off');
  }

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
    touchPress = null;
    resetChain();
    lastFullBurst = -Infinity;
    if (canvas) canvas.remove();
    canvas = null;
    context = null;
  }

  function isEditable(target) {
    return target instanceof Element &&
      (target.isContentEditable || target.closest('input, textarea, select, #cursor-effects-toggle'));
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
      } else if (particle.fullScreen) {
        const seconds = age / 1000;
        const travel = (1 - Math.exp(-particle.drag * seconds)) / particle.drag;
        const falling = Math.max(0, seconds - 0.45);
        const flutter = Math.sin(seconds * 2.7 + particle.phase) * 5 * Math.min(seconds, 1);
        cursorShape(particle.x + particle.vx * travel + flutter,
          particle.y + particle.vy * travel + 0.5 * particle.gravity * falling * falling,
          particle.size * (1 - 0.28 * progress), particle.angle + particle.spin * seconds,
          particle.colour, 0.88 * Math.min(age / 70, 1) * (1 - Math.pow(progress, 2.2)), 2);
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
    if (!enabled() || document.hidden) return;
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
    if (touchPress && Math.hypot(event.touches[0].clientX - touchPress.x,
        event.touches[0].clientY - touchPress.y) > 14) touchPress.moved = true;
    addTrailPoint(event.touches[0].clientX, event.touches[0].clientY, true);
  }
  document.addEventListener('touchstart', function (event) {
    touchPress = null;
    if (!enabled() || event.touches.length !== 1 || isEditable(event.target)) return;
    const touch = event.touches[0];
    touchPress = { id: touch.identifier, x: touch.clientX, y: touch.clientY,
      time: performance.now(), moved: false };
    onTouch(event);
  }, { passive: true, capture: true });
  document.addEventListener('touchmove', onTouch, { passive: true, capture: true });

  function smallBurst(x, y, touch, growing) {
    const now = performance.now();
    const count = Math.round((touch ? 7 : 11) * (growing ? 1.75 : 1));
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const speed = (100 + Math.random() * 100) * (growing ? 1.8 : 1);
      addParticle({ x: x, y: y, born: now,
        life: 500 + Math.random() * 220, size: 7 + Math.random() * 4,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        angle: angle + Math.PI / 4, spin: (Math.random() - 0.5) * 1.8,
        colour: colours[i % colours.length] });
    }
  }

  function fullBurst(x, y, touch) {
    if (!prepareCanvas()) return;
    const now = performance.now();
    const count = touch ? 80 : 120;
    const radiusX = Math.max(150, width * 0.46);
    const radiusY = Math.max(180, height * 0.42);
    for (let i = 0; i < count; i++) {
      // Radial velocities form an irregular oval, rather than a viewport-shaped
      // grid. Air resistance slows the expansion before gravity takes over.
      const direction = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.12;
      const reach = 0.35 + Math.sqrt(Math.random()) * 0.65;
      const drag = 1.7 + Math.random() * 0.5;
      addParticle({ x: x, y: y, born: now, fullScreen: true,
        vx: Math.cos(direction) * radiusX * reach * drag,
        vy: Math.sin(direction) * radiusY * reach * drag - 60,
        drag: drag, gravity: 65 + Math.random() * 35, phase: Math.random() * Math.PI * 2,
        life: 2600 + Math.random() * 800, size: 10 + Math.random() * 8,
        angle: direction + Math.PI / 4, spin: (Math.random() - 0.5) * 1.8,
        colour: colours[i % colours.length] });
    }
  }

  function activateBurst(x, y, touch) {
    if (!enabled() || document.hidden) return;
    const now = performance.now();
    clickChain = now - lastClick <= 420 ? clickChain + 1 : 1;
    lastClick = now;
    const fullScreen = clickChain >= 3 && now - lastFullBurst >= 1200;
    const selection = window.getSelection();
    if (selection && !selection.isCollapsed && !fullScreen) return;
    if (fullScreen) {
      lastFullBurst = now;
      clickChain = 0;
      fullBurst(x, y, touch);
    } else {
      smallBurst(x, y, touch, clickChain >= 2);
    }
  }

  document.addEventListener('pointerdown', function (event) {
    press = null;
    if (!enabled() || document.hidden || event.button !== 0 ||
        event.isPrimary === false || isEditable(event.target)) return;
    press = { id: event.pointerId, x: event.clientX, y: event.clientY,
      time: performance.now(), moved: false };
  }, { passive: true, capture: true });

  document.addEventListener('pointerup', function (event) {
    const start = press;
    press = null;
    // Touch Events cover in-app browsers without a complete Pointer Events API.
    // Let touchend handle this gesture once, whichever event arrives first.
    if (event.pointerType === 'touch' && touchPress) return;
    if (!start || start.id !== event.pointerId || start.moved ||
        event.button !== 0 || !enabled() || document.hidden ||
        isEditable(event.target) || performance.now() - start.time > 700 ||
        Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) return;
    activateBurst(event.clientX, event.clientY, event.pointerType === 'touch');
  }, { passive: true, capture: true });

  document.addEventListener('touchend', function (event) {
    const start = touchPress;
    touchPress = null;
    press = null;
    if (!start || start.moved || event.touches.length || isEditable(event.target) ||
        performance.now() - start.time > 700) return;
    const touch = Array.from(event.changedTouches).find(function (point) { return point.identifier === start.id; });
    if (!touch || Math.hypot(touch.clientX - start.x, touch.clientY - start.y) > 14) return;
    activateBurst(touch.clientX, touch.clientY, true);
  }, { passive: true, capture: true });

  document.addEventListener('touchcancel', function () { touchPress = null; press = null; resetChain(); }, { passive: true });

  document.addEventListener('pointercancel', function () { press = null; }, { passive: true });
  document.addEventListener('scroll', function () {
    press = null;
    if (touchPress) touchPress.moved = true;
    resetChain();
  }, { passive: true, capture: true });
  document.addEventListener('pointerout', function (event) {
    // Touch pointers exit after every tap; their burst must finish fading.
    if (event.pointerType === 'mouse' && !event.relatedTarget) clear();
  }, { passive: true });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) clear();
  });
  function preferenceChanged() { clear(); updateControl(); }
  [reducedMotion, finePointer].forEach(function (query) {
    if (query.addEventListener) query.addEventListener('change', preferenceChanged);
    else if (query.addListener) query.addListener(preferenceChanged);
  });
  if (effectsButton) {
    effectsButton.addEventListener('click', function () {
      explicitChoice = !enabled();
      try { window.localStorage.setItem('zoya-cursor-effects', explicitChoice ? 'on' : 'off'); } catch (error) {}
      clear();
      updateControl();
      if (enabled()) {
        const rect = effectsButton.getBoundingClientRect();
        smallBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, !finePointer.matches, false);
      }
    });
    updateControl();
  }
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('blur', clear);
  window.addEventListener('pagehide', clear);
})();
