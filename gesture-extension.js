/**
 * gesture-extension.js
 * 手势词汇扩展模块 —— 新增 4 个手势：
 *   ✌️ 剪刀手    → 切换树颜色主题（金/红/蓝/彩虹/默认）
 *   👍 大拇指朝上 → 触发烟花爆炸
 *   ☝️ 单指向上  → 开关粒子笔（食指指尖绘制金色粒子轨迹）
 *   🤙 拇指+小指 → 雪花加速模式（5 秒）
 *
 * 实现方式：独立的 MediaPipe Hands 实例 + Canvas 2D overlay
 * 不修改任何原有 bundle 文件，不影响原有 3 个手势
 */
(function () {
  'use strict';

  /* ─── 颜色主题 ─── */
  const COLOR_THEMES = [
    { label: '🌿 自然绿',  filter: 'none' },
    { label: '✨ 金色辉煌', filter: 'sepia(0.7) saturate(2.2) hue-rotate(-15deg) brightness(1.1)' },
    { label: '🔴 圣诞红',  filter: 'hue-rotate(130deg) saturate(1.8) brightness(0.95)' },
    { label: '💙 冰雪蓝',  filter: 'hue-rotate(220deg) saturate(1.6) brightness(1.05)' },
    { label: '🌈 彩虹',    filter: 'saturate(2.5) contrast(1.15) brightness(1.05)' },
  ];
  let colorIdx = 0;

  /* ─── 状态 ─── */
  let penMode = false;
  let snowActive = false;
  let snowTimer = null;

  /* ─── 手势冷却（防抖） ─── */
  const CD = {};
  const CD_MS = { victory: 1400, thumbsup: 1600, onefinger: 1400, iloveyou: 1500 };
  function canFire(key) {
    const now = Date.now();
    if (!CD[key] || now - CD[key] > CD_MS[key]) { CD[key] = now; return true; }
    return false;
  }

  /* ─── Overlay Canvas ─── */
  let oc = null, ctx = null;
  const FW = []; // firework particles
  const PP = []; // pen particles

  function initOverlay() {
    oc = document.createElement('canvas');
    oc.style.cssText =
      'position:fixed;top:0;left:0;width:100%;height:100%;' +
      'pointer-events:none;z-index:9998;';
    document.body.appendChild(oc);
    ctx = oc.getContext('2d');
    resizeOC();
    window.addEventListener('resize', resizeOC);
    requestAnimationFrame(renderLoop);
  }

  function resizeOC() {
    if (oc) { oc.width = window.innerWidth; oc.height = window.innerHeight; }
  }

  function renderLoop() {
    if (!ctx) { requestAnimationFrame(renderLoop); return; }
    ctx.clearRect(0, 0, oc.width, oc.height);

    /* 烟花粒子 */
    for (let i = FW.length - 1; i >= 0; i--) {
      const p = FW[i];
      p.x += p.vx; p.y += p.vy;
      p.vy += 0.09; p.vx *= 0.985;
      p.a -= p.decay;
      if (p.a <= 0) { FW.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = p.a;
      ctx.fillStyle = `hsl(${p.h},90%,65%)`;
      ctx.shadowColor = `hsl(${p.h},100%,75%)`; ctx.shadowBlur = 7;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    /* 粒子笔轨迹 */
    for (let i = PP.length - 1; i >= 0; i--) {
      const p = PP[i];
      p.a -= 0.025; p.r *= 0.96;
      if (p.a <= 0) { PP.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = p.a;
      ctx.fillStyle = `hsl(${p.h},88%,68%)`;
      ctx.shadowColor = `hsl(${p.h},100%,80%)`; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    requestAnimationFrame(renderLoop);
  }

  /* ─── Toast 提示 ─── */
  let toastEl = null, toastTimer = null;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.style.cssText =
        'position:fixed;bottom:88px;left:50%;transform:translateX(-50%);' +
        'background:rgba(10,14,32,0.82);color:#ffd98a;' +
        'font-family:"Noto Serif SC",serif;font-size:17px;' +
        'padding:10px 26px;border-radius:28px;z-index:10000;' +
        'pointer-events:none;transition:opacity 0.4s;opacity:0;' +
        'backdrop-filter:blur(10px);' +
        'border:1px solid rgba(255,217,138,0.28);white-space:nowrap;';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.style.opacity = '1';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.style.opacity = '0'; }, 2200);
  }

  /* ─── 颜色主题切换 ─── */
  function switchColorTheme() {
    colorIdx = (colorIdx + 1) % COLOR_THEMES.length;
    const theme = COLOR_THEMES[colorIdx];
    document.querySelectorAll('canvas').forEach(c => {
      if (c === oc) return;
      c.style.transition = 'filter 0.7s ease';
      c.style.filter = theme.filter;
    });
    toast('🎨 ' + theme.label);
  }

  /* ─── 烟花 ─── */
  function firework() {
    const W = window.innerWidth, H = window.innerHeight;
    const cx = W * (0.15 + Math.random() * 0.7);
    const cy = H * (0.08 + Math.random() * 0.45);
    const hBase = Math.floor(Math.random() * 360);
    const n = 65 + Math.floor(Math.random() * 45);
    for (let i = 0; i < n; i++) {
      const angle = (Math.PI * 2 * i) / n;
      const spd = 2.5 + Math.random() * 5.5;
      FW.push({
        x: cx, y: cy,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        a: 1, h: hBase + Math.random() * 50 - 25,
        r: 2 + Math.random() * 3,
        decay: 0.013 + Math.random() * 0.009,
      });
    }
    toast('🎆 烟花绽放！');
  }

  /* ─── 粒子笔 ─── */
  function addPenParticle(nx, ny) {
    const x = (1 - nx) * window.innerWidth;
    const y = ny * window.innerHeight;
    const h = (Date.now() / 18) % 360;
    for (let i = 0; i < 4; i++) {
      PP.push({
        x: x + (Math.random() - 0.5) * 18,
        y: y + (Math.random() - 0.5) * 18,
        a: 0.75 + Math.random() * 0.25,
        h: h + Math.random() * 35,
        r: 3.5 + Math.random() * 4,
      });
    }
  }

  /* ─── 雪花加速 ─── */
  const SNOW_STYLE_ID = 'gest-ext-snow-boost';
  function boostSnow() {
    if (snowActive) return;
    snowActive = true;
    let styleEl = document.getElementById(SNOW_STYLE_ID);
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = SNOW_STYLE_ID;
      document.head.appendChild(styleEl);
    }
    /* 对所有含 animation 的元素尝试加速；通配符覆盖 Tailwind 类 */
    styleEl.textContent = `
      * { --snow-speed-mult: 0.33; }
    `;
    /* 也直接修改 DOM 中动画时长 */
    document.querySelectorAll('[style*="animation"]').forEach(el => {
      const st = el.style.animationDuration;
      if (st && !el.dataset.origDur) {
        el.dataset.origDur = st;
        const v = parseFloat(st);
        if (!isNaN(v) && v > 0) el.style.animationDuration = (v / 3).toFixed(2) + 's';
      }
    });
    toast('❄️ 暴风雪！持续 5 秒');
    clearTimeout(snowTimer);
    snowTimer = setTimeout(() => {
      snowActive = false;
      if (styleEl) styleEl.textContent = '';
      document.querySelectorAll('[style*="animation"]').forEach(el => {
        if (el.dataset.origDur) {
          el.style.animationDuration = el.dataset.origDur;
          delete el.dataset.origDur;
        }
      });
      toast('❄️ 雪势恢复');
    }, 5000);
  }

  /* ─── 手势检测 ─── */
  function fingerUp(lm, tip, pip) { return lm[tip].y < lm[pip].y; }
  function thumbUp(lm) { return lm[4].y < lm[3].y && lm[4].y < lm[2].y; }

  function onLandmarks(lm) {
    if (!lm || lm.length < 21) return;
    const iU = fingerUp(lm, 8, 6);
    const mU = fingerUp(lm, 12, 10);
    const rU = fingerUp(lm, 16, 14);
    const pU = fingerUp(lm, 20, 18);
    const tU = thumbUp(lm);

    /* ✌️ 剪刀手 → 切换主题 */
    if (iU && mU && !rU && !pU && canFire('victory')) {
      switchColorTheme();
    }

    /* 👍 大拇指 → 烟花 */
    if (tU && !iU && !mU && !rU && !pU && canFire('thumbsup')) {
      firework();
      setTimeout(firework, 350);
      setTimeout(firework, 700);
    }

    /* ☝️ 单指 → 切换粒子笔 */
    if (iU && !mU && !rU && !pU && canFire('onefinger')) {
      penMode = !penMode;
      toast(penMode ? '☝️ 粒子笔开启' : '☝️ 粒子笔关闭');
    }
    /* 粒子笔绘制（持续，无冷却） */
    if (penMode && iU) addPenParticle(lm[8].x, lm[8].y);

    /* 🤙 拇指+小指 → 雪花加速 */
    if (tU && !iU && !mU && !rU && pU && canFire('iloveyou')) {
      boostSnow();
    }
  }

  /* ─── 启动：等待 video 元素出现后创建第二个 Hands 实例 ─── */
  let setupDone = false;
  function trySetup() {
    if (setupDone) return;
    const video = document.querySelector('video');
    if (!video) return;
    setupDone = true;

    initOverlay();

    /* 确保 MediaPipe Hands 已加载 */
    function runHands() {
      if (typeof Hands === 'undefined') {
        setTimeout(runHands, 300);
        return;
      }
      try {
        const hands = new Hands({ locateFile: f => `./mediapipe/hands/${f}` });
        hands.setOptions({
          maxNumHands: 1,
          modelComplexity: 0,         // lite model，减轻 CPU
          minDetectionConfidence: 0.62,
          minTrackingConfidence: 0.5,
        });
        hands.onResults(r => {
          if (r.multiHandLandmarks && r.multiHandLandmarks.length > 0) {
            onLandmarks(r.multiHandLandmarks[0]);
          }
        });

        let busy = false;
        function loop() {
          if (!busy && video.readyState >= 2) {
            busy = true;
            hands.send({ image: video })
              .then(() => { busy = false; })
              .catch(() => { busy = false; });
          }
          setTimeout(loop, 100); // ~10 fps，降低 CPU 占用
        }
        loop();
      } catch (e) {
        console.warn('[gesture-ext] init failed:', e);
      }
    }
    runHands();
  }

  const poll = setInterval(() => {
    trySetup();
    if (setupDone) clearInterval(poll);
  }, 600);

})();