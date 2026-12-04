/**
 * gesture-extension.js
 * Extends the Christmas Tree with 4 new MediaPipe hand gestures.
 * Runs a lightweight secondary Hands instance (10fps) on the existing <video>.
 * Does NOT modify the original bundle — purely additive overlay.
 */
(function () {
  'use strict';

  // ── Cooldown registry ──────────────────────────────────────────────────────
  const cooldowns = {};
  function canFire(key, ms) {
    const now = Date.now();
    if (!cooldowns[key] || now - cooldowns[key] > ms) {
      cooldowns[key] = now;
      return true;
    }
    return false;
  }

  // ── Canvas overlay for fireworks & particle pen ───────────────────────────
  const canvas = document.createElement('canvas');
  canvas.id = 'gesture-overlay';
  Object.assign(canvas.style, {
    position: 'fixed', top: 0, left: 0,
    width: '100%', height: '100%',
    pointerEvents: 'none', zIndex: 9999
  });
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  // Particle pool
  const particles = [];

  function spawnFirework(x, y) {
    const colors = ['#ff4444','#ffcc00','#44ffcc','#ff88ff','#ffffff','#88ff44'];
    for (let i = 0; i < 80; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * 6;
      particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        alpha: 1,
        color: colors[Math.floor(Math.random() * colors.length)],
        size: 2 + Math.random() * 3,
        type: 'firework'
      });
    }
  }

  // Particle pen trail
  let penMode = false;
  let penTrail = []; // {x, y, alpha}

  function animateOverlay() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw pen trail
    for (let i = penTrail.length - 1; i >= 0; i--) {
      const t = penTrail[i];
      ctx.beginPath();
      ctx.arc(t.x, t.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 220, 100, ${t.alpha})`;
      ctx.fill();
      t.alpha -= 0.015;
      if (t.alpha <= 0) penTrail.splice(i, 1);
    }

    // Draw firework particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.12; // gravity
      p.alpha -= 0.018;
      if (p.alpha <= 0) { particles.splice(i, 1); continue; }
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fillStyle = p.color.replace(')', `,${p.alpha})`).replace('rgb', 'rgba').replace('#', 'rgba(').replace('rgba(', 'rgba(');
      // simpler color with alpha:
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    requestAnimationFrame(animateOverlay);
  }
  animateOverlay();

  // Pen mode indicator
  function showToast(msg, duration = 2000) {
    let el = document.getElementById('gesture-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'gesture-toast';
      Object.assign(el.style, {
        position: 'fixed', bottom: '80px', left: '50%',
        transform: 'translateX(-50%)',
        background: 'rgba(0,0,0,0.75)', color: '#fff',
        padding: '8px 20px', borderRadius: '20px',
        fontSize: '15px', zIndex: 10000,
        transition: 'opacity 0.4s', pointerEvents: 'none'
      });
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.opacity = '1';
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.style.opacity = '0'; }, duration);
  }

  // ── Color theme cycling (scissors ✌️) ──────────────────────────────────────
  const themes = [
    { name: '🌿 经典绿', hue: 120, sat: '80%' },
    { name: '✨ 暖金',   hue: 45,  sat: '100%' },
    { name: '🔴 热情红', hue: 0,   sat: '90%' },
    { name: '💙 冰蓝',  hue: 210, sat: '90%' },
    { name: '🌈 彩虹',  hue: -1,  sat: '100%' }
  ];
  let themeIndex = 0;

  function applyTheme(theme) {
    // Inject / update a <style> tag that overrides the tree particle colour via CSS filter
    let styleTag = document.getElementById('gesture-theme-style');
    if (!styleTag) {
      styleTag = document.createElement('style');
      styleTag.id = 'gesture-theme-style';
      document.head.appendChild(styleTag);
    }
    if (theme.hue === -1) {
      // Rainbow: rotate hue continuously
      styleTag.textContent = `
        canvas:not(#gesture-overlay) {
          animation: rainbow-hue 4s linear infinite;
        }
        @keyframes rainbow-hue {
          from { filter: hue-rotate(0deg); }
          to   { filter: hue-rotate(360deg); }
        }
      `;
    } else {
      styleTag.textContent = `
        canvas:not(#gesture-overlay) {
          filter: hue-rotate(${theme.hue - 120}deg) saturate(${theme.sat});
          animation: none;
        }
      `;
    }
    showToast('🎨 主题：' + theme.name);
  }

  function onScissors() {
    if (!canFire('scissors', 1500)) return;
    themeIndex = (themeIndex + 1) % themes.length;
    applyTheme(themes[themeIndex]);
  }

  // ── Fireworks (thumbs up 👍) ───────────────────────────────────────────────
  function onThumbsUp() {
    if (!canFire('thumbsup', 2000)) return;
    showToast('🎆 烟花！');
    let count = 0;
    const interval = setInterval(() => {
      const x = 100 + Math.random() * (canvas.width - 200);
      const y = 100 + Math.random() * (canvas.height * 0.6);
      spawnFirework(x, y);
      count++;
      if (count >= 3) clearInterval(interval);
    }, 300);
  }

  // ── Particle pen (index finger ☝️) ────────────────────────────────────────
  function onIndexFinger(landmarks) {
    if (!canFire('pen_toggle_guard', 800)) return; // only toggle occasionally
    // actual pen drawing happens in onResults continuously
  }
  function togglePen() {
    if (!canFire('pen_toggle', 1200)) return;
    penMode = !penMode;
    penTrail = [];
    showToast(penMode ? '✏️ 粒子笔开启' : '✏️ 粒子笔关闭');
  }

  // ── Blizzard (🤙 thumb + pinky) ───────────────────────────────────────────
  let blizzardTimer = null;
  function onShaka() {
    if (!canFire('shaka', 6000)) return;
    showToast('❄️ 暴风雪 5 秒！');
    // Find the snow CSS animation and speed it up via style override
    let styleTag = document.getElementById('gesture-blizzard-style');
    if (!styleTag) {
      styleTag = document.createElement('style');
      styleTag.id = 'gesture-blizzard-style';
      document.head.appendChild(styleTag);
    }
    styleTag.textContent = `
      .snow, .snowflake, [class*="snow"] {
        animation-duration: 0.4s !important;
      }
    `;
    clearTimeout(blizzardTimer);
    blizzardTimer = setTimeout(() => {
      styleTag.textContent = '';
      showToast('❄️ 暴风雪结束');
    }, 5000);
  }

  // ── Finger helpers ─────────────────────────────────────────────────────────
  // landmark indices: 4=thumb_tip,8=index_tip,12=middle_tip,16=ring_tip,20=pinky_tip
  // base joints:      2=thumb_ip, 6=index_pip,10=middle_pip,14=ring_pip,18=pinky_pip
  function isFingerUp(lm, tip, pip) {
    return lm[tip].y < lm[pip].y;
  }
  function isThumbUp(lm) {
    return lm[4].y < lm[3].y && lm[4].y < lm[2].y;
  }

  function classifyGesture(lm) {
    const thumb  = isThumbUp(lm);
    const index  = isFingerUp(lm, 8, 6);
    const middle = isFingerUp(lm, 12, 10);
    const ring   = isFingerUp(lm, 16, 14);
    const pinky  = isFingerUp(lm, 20, 18);

    if (!thumb && index && middle && !ring && !pinky) return 'scissors';
    if (thumb  && !index && !middle && !ring && !pinky) return 'thumbsup';
    if (!thumb && index && !middle && !ring && !pinky) return 'index';
    if (thumb  && !index && !middle && !ring && pinky)  return 'shaka';
    return null;
  }

  // ── Wait for video element then start secondary Hands ─────────────────────
  function waitForVideo(callback) {
    const existing = document.querySelector('video');
    if (existing) return callback(existing);
    const observer = new MutationObserver(() => {
      const v = document.querySelector('video');
      if (v) { observer.disconnect(); callback(v); }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  function initExtension(videoEl) {
    if (!window.Hands) {
      console.warn('[gesture-ext] MediaPipe Hands not loaded yet, retrying…');
      setTimeout(() => initExtension(videoEl), 1000);
      return;
    }

    const hands = new Hands({
      locateFile: f => `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4/${f}`
    });
    hands.setOptions({
      maxNumHands: 1,
      modelComplexity: 0,
      minDetectionConfidence: 0.7,
      minTrackingConfidence: 0.6
    });

    hands.onResults(results => {
      if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) return;
      const lm = results.multiHandLandmarks[0];
      const gesture = classifyGesture(lm);

      // Particle pen drawing (continuous when pen mode on)
      if (penMode && gesture === 'index') {
        const x = lm[8].x * canvas.width;
        const y = lm[8].y * canvas.height;
        penTrail.push({ x, y, alpha: 0.9 });
        if (penTrail.length > 200) penTrail.shift();
      }

      if (gesture === 'scissors') onScissors();
      if (gesture === 'thumbsup') onThumbsUp();
      if (gesture === 'index')    togglePen();
      if (gesture === 'shaka')    onShaka();
    });

    // Run at ~10fps to save CPU
    let lastRun = 0;
    async function loop(ts) {
      if (ts - lastRun > 100) {
        lastRun = ts;
        if (videoEl.readyState >= 2) {
          await hands.send({ image: videoEl });
        }
      }
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
    console.log('[gesture-ext] Secondary gesture recogniser started ✅');
  }

  waitForVideo(videoEl => {
    // Small delay to let the primary bundle initialise first
    setTimeout(() => initExtension(videoEl), 2000);
  });
})();