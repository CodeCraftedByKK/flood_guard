/* =========================================================
   FloodGuard — script.js
   1. Portal slider   2. Sticky stacking depth   3. Page demos
   4. Live dashboard: simulator + Chart.js + Web Serial (USB)
   ========================================================= */
(() => {
  'use strict';

  /* ---------- helpers ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const pad = (n) => String(n).padStart(2, '0');
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
  const median = (sorted) => {
    const n = sorted.length;
    if (!n) return NaN;
    return n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  };
  const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const TIERS = [
    { label: 'Normal',   buzzer: 'OFF' },
    { label: 'Caution',  buzzer: 'OFF' },
    { label: 'High',     buzzer: 'INTERMITTENT' },
    { label: 'Critical', buzzer: 'CONTINUOUS' },
  ];
  const TH = [30, 60, 80];   // tier thresholds (%)
  const HYST = 2;            // hysteresis margin (%)
  const tierOf = (p) => (p >= TH[2] ? 3 : p >= TH[1] ? 2 : p >= TH[0] ? 1 : 0);

  /* =========================================================
     1. PORTAL HERO SLIDER
     ========================================================= */
  const deck = $('#deck');
  const slides = $$('.slide');
  const TOTAL = slides.length;
  const DURATION = 720;
  const EASE = 'cubic-bezier(.76,0,.24,1)';
  const ring = $('#portalRing');
  const dotsEl = $('#dots');
  const prevBtn = $('#prevBtn');
  const nextBtn = $('#nextBtn');
  let current = 0;
  let busy = false;
  let queued = null;

  $('#totNum').textContent = pad(TOTAL);

  // stagger index for reveal animations
  slides.forEach((s) => $$('.reveal', s).forEach((el, i) => el.style.setProperty('--d', Math.min(i, 8))));

  // indicator dots
  slides.forEach((s, i) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'dot-btn';
    b.setAttribute('aria-label', `Go to page ${i + 1}: ${s.dataset.title}`);
    b.title = `${i + 1}. ${s.dataset.title}`;
    b.addEventListener('click', () => goTo(i, originOf(b)));
    li.appendChild(b);
    dotsEl.appendChild(li);
  });

  function originOf(el) {
    const r = el.getBoundingClientRect();
    const d = deck.getBoundingClientRect();
    return {
      x: clamp(((r.left + r.width / 2 - d.left) / d.width) * 100, 0, 100),
      y: clamp(((r.top + r.height / 2 - d.top) / d.height) * 100, 0, 100),
    };
  }

  function syncUI() {
    $('#curNum').textContent = pad(current + 1);
    $('#slideTitle').innerHTML = slides[current].dataset.title;
    $('#progressBar').style.width = ((current + 1) / TOTAL) * 100 + '%';
    $$('.dot-btn', dotsEl).forEach((b, i) => b.setAttribute('aria-current', String(i === current)));
    prevBtn.disabled = current === 0;
    nextBtn.disabled = current === TOTAL - 1;
    try { history.replaceState(null, '', '#' + (current + 1)); } catch (e) { /* file:// or sandbox */ }
  }

  function finishTransition(from, to) {
    [from, to].forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
    from.classList.remove('is-active');
    to.classList.remove('is-entering');
    slides.forEach((s, i) => s.setAttribute('aria-hidden', String(i !== current)));
    busy = false;
    onSlideShown(to);
    if (queued !== null) {
      const q = queued;
      queued = null;
      goTo(q, null);
    }
  }

  function goTo(index, origin) {
    index = clamp(index, 0, TOTAL - 1);
    if (busy) { queued = index; return; }
    if (index === current) return;

    const from = slides[current];
    const to = slides[index];
    const dir = index > current ? 1 : -1;
    const o = origin || { x: 50, y: 50 };

    current = index;
    syncUI();
    $('.slide-inner', to).scrollTop = 0;
    to.classList.add('is-active', 'is-entering');

    if (reduceMotion()) { finishTransition(from, to); return; }
    busy = true;

    // Portal: the incoming slide is revealed through an expanding circular mask
    to.animate(
      [{ clipPath: `circle(0% at ${o.x}% ${o.y}%)` }, { clipPath: `circle(150% at ${o.x}% ${o.y}%)` }],
      { duration: DURATION, easing: EASE, fill: 'both' }
    );
    // Depth: the outgoing slide recedes and softly blurs
    from.animate(
      [
        { transform: 'scale(1)', opacity: 1, filter: 'blur(0px)' },
        { transform: `scale(${dir > 0 ? 0.9 : 1.08})`, opacity: 0.3, filter: 'blur(4px)' },
      ],
      { duration: DURATION, easing: EASE, fill: 'both' }
    );
    // Glowing ring tracking the leading edge of the portal
    const dr = deck.getBoundingClientRect();
    const maxR = 1.5 * Math.sqrt((dr.width * dr.width + dr.height * dr.height) / 2);
    ring.style.left = dr.left + (o.x / 100) * dr.width + 'px';
    ring.style.top = dr.top + (o.y / 100) * dr.height + 'px';
    ring.animate(
      [
        { transform: 'translate(-50%,-50%) scale(0)', opacity: 1 },
        { transform: `translate(-50%,-50%) scale(${(maxR / 50) * 0.9})`, opacity: 0.9, offset: 0.8 },
        { transform: `translate(-50%,-50%) scale(${maxR / 50})`, opacity: 0 },
      ],
      { duration: DURATION, easing: EASE }
    );
    setTimeout(() => finishTransition(from, to), DURATION + 30);
  }

  const next = (o) => goTo(current + 1, o || null);
  const prev = (o) => goTo(current - 1, o || null);
  prevBtn.addEventListener('click', () => prev(originOf(prevBtn)));
  nextBtn.addEventListener('click', () => next(originOf(nextBtn)));
  $$('[data-goto]').forEach((b) => b.addEventListener('click', () => goTo(Number(b.dataset.goto) - 1, originOf(b))));

  // keyboard
  document.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target;
    if (t.closest && t.closest('input, select, textarea, [contenteditable="true"]')) return;
    const onButton = t.tagName === 'BUTTON';
    switch (e.key) {
      case 'ArrowRight': case 'PageDown': next(); break;
      case 'ArrowLeft': case 'PageUp': prev(); break;
      case ' ': if (onButton) return; e.preventDefault(); next(); break;
      case 'Home': goTo(0); break;
      case 'End': goTo(TOTAL - 1); break;
      case 'f': case 'F': toggleFullscreen(); break;
      default:
        if (/^[0-9]$/.test(e.key)) goTo(e.key === '0' ? 9 : Number(e.key) - 1);
    }
  });

  // wheel: scroll inside the slide first; navigate when the edge is reached
  let lastInnerScroll = 0;
  let wheelLock = 0;
  slides.forEach((s) => $('.slide-inner', s).addEventListener('scroll', () => { lastInnerScroll = Date.now(); }, { passive: true }));
  deck.addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.target.closest('.no-wheel-nav, textarea, select, input')) return;
    if (Math.abs(e.deltaY) < 12 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const sc = $('.slide-inner', slides[current]);
    const down = e.deltaY > 0;
    const atTop = sc.scrollTop <= 1;
    const atBottom = sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 2;
    if ((down && !atBottom) || (!down && !atTop)) return;           // let the slide scroll
    const now = Date.now();
    if (now - lastInnerScroll < 320 || now < wheelLock) return;     // ignore momentum
    wheelLock = now + DURATION + 350;
    e.preventDefault();
    goTo(current + (down ? 1 : -1), null);
  }, { passive: false });

  // touch swipe
  let tx = 0, ty = 0, tt = 0;
  deck.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; tx = t.clientX; ty = t.clientY; tt = Date.now(); }, { passive: true });
  deck.addEventListener('touchend', (e) => {
    if (e.target.closest('.no-wheel-nav, input[type="range"]')) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - tx, dy = t.clientY - ty;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6 && Date.now() - tt < 700) goTo(current + (dx < 0 ? 1 : -1), null);
  }, { passive: true });

  function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen();
      else document.exitFullscreen();
    } catch (e) { /* ignore */ }
  }
  $('#fsBtn').addEventListener('click', toggleFullscreen);

  window.addEventListener('hashchange', () => {
    const n = parseInt(location.hash.slice(1), 10);
    if (n >= 1 && n <= TOTAL && n - 1 !== current) goTo(n - 1, null);
  });

  /* =========================================================
     2. STICKY STACKING CARDS — depth behaviour
     ========================================================= */
  const stackSlides = slides.filter((s) => $('.stack', s));
  function updateStacks(slide) {
    if (!slide) return;
    const scroller = $('.slide-inner', slide);
    const base = scroller.getBoundingClientRect().top;
    $$('.stack', slide).forEach((stack) => {
      const cards = $$('.stack-card', stack);
      const tops = cards.map((c) => parseFloat(getComputedStyle(c).top) || 0);
      cards.forEach((card, i) => {
        let depth = 0;
        const stuckTop = base + tops[i];
        const bottom = stuckTop + card.offsetHeight;
        for (let j = i + 1; j < cards.length; j++) {
          const nt = cards[j].getBoundingClientRect().top;
          const span = bottom - (base + tops[j]);
          if (span > 0) depth += clamp((bottom - nt) / span, 0, 1);
        }
        card.style.setProperty('--depth', depth.toFixed(3));
      });
    });
  }
  stackSlides.forEach((s) => {
    let ticking = false;
    $('.slide-inner', s).addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => { ticking = false; updateStacks(s); });
    }, { passive: true });
  });
  window.addEventListener('resize', () => { updateStacks(slides[current]); if (dash) dash.resize(); });

  function onSlideShown(slide) {
    updateStacks(slide);
    if (slide.id === 's8' && dash) dash.resize();
  }

  /* =========================================================
     3. PAGE DEMOS (pages 3, 4, 7, 10)
     ========================================================= */
  // ---- Page 3: flow nodes ----
  const flowNodes = $$('.flow-node');
  function selectNode(n) {
    flowNodes.forEach((x) => { x.classList.toggle('active', x === n); x.setAttribute('aria-pressed', String(x === n)); });
    $('#flowDetailTitle').innerHTML = n.dataset.title;
    $('#flowDetailText').textContent = n.dataset.detail;
  }
  flowNodes.forEach((n) => n.addEventListener('click', () => selectNode(n)));

  // ---- Page 4: level calculator ----
  const calcRef = $('#calcRef'), calcMeas = $('#calcMeas');
  function updateCalc() {
    const ref = Number(calcRef.value);
    calcMeas.max = ref;
    if (Number(calcMeas.value) > ref) calcMeas.value = ref;
    const meas = Number(calcMeas.value);
    const lvl = Math.max(0, ref - meas);
    const pct = clamp((lvl / ref) * 100, 0, 100);
    const t = tierOf(pct);
    $('#calcRefOut').textContent = ref + ' cm';
    $('#calcMeasOut').textContent = meas + ' cm';
    $('#calcLevel').textContent = lvl.toFixed(1).replace(/\.0$/, '') + ' cm';
    $('#calcPct').textContent = Math.round(pct) + '%';
    $('#calcTier').textContent = TIERS[t].label;
    $('#calcResult').dataset.tier = t;
  }
  calcRef.addEventListener('input', updateCalc);
  calcMeas.addEventListener('input', updateCalc);
  updateCalc();

  // ---- Page 4: burst filtering demo ----
  function runBurst(withSplash) {
    const ref = Number(calcRef.value);
    const d = Math.max(3, Number(calcMeas.value) || ref / 2);
    const s = [];
    for (let i = 0; i < 7; i++) s.push(+(d + (Math.random() - 0.5) * 0.8).toFixed(1));
    if (withSplash) {
      s[1] = 2.4;                                   // droplet very close to the sensor
      s[3] = 0;                                     // echo lost (timeout)
      s[5] = +Math.min(390, d * 2 + 9).toFixed(1);  // ripple/multipath too long
    }
    const valid = s.filter((x) => x >= 2 && x <= 400);
    const med = median([...valid].sort((a, b) => a - b));
    const kept = valid.filter((x) => Math.abs(x - med) <= 3);
    const naive = avg(valid);
    const filt = avg(kept);
    const toPct = (x) => clamp(((ref - x) / ref) * 100, 0, 100);
    const chips = s.map((x) => {
      const ok = x >= 2 && x <= 400 && kept.includes(x);
      return `<span class="sample${ok ? '' : ' bad'}">${x === 0 ? 'timeout' : x + ' cm'}</span>`;
    }).join('');
    const nP = toPct(naive), fP = toPct(filt);
    $('#burstOut').innerHTML = `
      <div class="sample-row">${chips}</div>
      <p class="muted tiny">Median ${med.toFixed(1)} cm · kept ${kept.length} of ${s.length} samples</p>
      <div class="result-pair">
        <div><span class="k">Naive average</span><span class="v">${nP.toFixed(0)}%</span><span class="muted tiny"> ${TIERS[tierOf(nP)].label}</span></div>
        <div class="good"><span class="k">Median + rejection</span><span class="v">${fP.toFixed(0)}%</span><span class="muted tiny"> ${TIERS[tierOf(fP)].label}</span></div>
      </div>`;
  }
  $('#burstClean').addEventListener('click', () => runBurst(false));
  $('#burstSplash').addEventListener('click', () => runBurst(true));

  // ---- Page 7: hysteresis demo ----
  $('#hystRun').addEventListener('click', () => {
    const seq = Array.from({ length: 40 }, () => 60 + (Math.random() - 0.5) * 6);
    let plain = 0, hyst = 0, pPrev = null, h = null;
    seq.forEach((x) => {
      const p = x >= 60 ? 1 : 0;
      if (pPrev !== null && p !== pPrev) plain++;
      pPrev = p;
      if (h === null) h = p;
      else if (h === 0 && x >= 60) { h = 1; hyst++; }
      else if (h === 1 && x < 60 - HYST) { h = 0; hyst++; }
    });
    const W = 360, H = 80, y = (v) => H - ((v - 55) / 10) * H;
    const pts = seq.map((v, i) => `${((i / (seq.length - 1)) * W).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
    $('#hystOut').innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Noisy level around 60 percent">
        <line x1="0" x2="${W}" y1="${y(60)}" y2="${y(60)}" stroke="#f59e0b" stroke-dasharray="4 3"/>
        <line x1="0" x2="${W}" y1="${y(58)}" y2="${y(58)}" stroke="#22c55e" stroke-dasharray="2 3"/>
        <polyline points="${pts}" fill="none" stroke="#22d3ee" stroke-width="2"/>
      </svg>
      <div><p>Without hysteresis: <b style="color:#fca5a5">${plain}</b> tier flips</p>
      <p>With ${HYST}% margin: <b style="color:#86efac">${hyst}</b> tier flips</p></div>`;
  });

  // ---- Page 7: alert cooldown demo ----
  (() => {
    const CD = 10000;
    let until = 0, sent = 0, supp = 0;
    const badge = $('#cdBadge');
    $('#cdTrigger').addEventListener('click', () => {
      const now = Date.now();
      if (now < until) supp++; else { sent++; until = now + CD; }
      $('#cdSent').textContent = sent;
      $('#cdSupp').textContent = supp;
    });
    setInterval(() => {
      const left = Math.max(0, until - Date.now());
      badge.textContent = left ? `Cooldown ${Math.ceil(left / 1000)}s` : 'Ready';
      badge.classList.toggle('wait', left > 0);
    }, 250);
  })();

  // ---- Page 7: validation table (saved locally) ----
  (() => {
    const KEY = 'floodguard-validation-v1';
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { saved = {}; }
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* ignore */ } };
    const label = ['Pending', 'Pass', 'Fail'];
    $$('#valTable tbody tr').forEach((tr, i) => {
      const badge = $('.status-badge', tr), obs = $('.obs', tr);
      const st = saved[i] || { s: 0, n: '' };
      const paint = () => { badge.dataset.s = st.s; badge.textContent = label[st.s]; };
      obs.textContent = st.n;
      paint();
      badge.addEventListener('click', () => { st.s = (st.s + 1) % 3; saved[i] = st; paint(); save(); });
      obs.addEventListener('input', () => { st.n = obs.textContent; saved[i] = st; save(); });
    });
  })();

  /* =========================================================
     4. LIVE DASHBOARD (page 8)
     ========================================================= */
  const demo = $('#demo');
  const el = {
    connect: $('#connectBtn'), disconnect: $('#disconnectBtn'), baud: $('#baudSel'), plain: $('#plainMode'), ref: $('#refDist'),
    dot: $('#linkDot'), linkText: $('#linkText'), support: $('#serialSupport'),
    modeManual: $('#modeManual'), modeLive: $('#modeLive'), slider: $('#levelSlider'), levelOut: $('#levelOut'),
    sweep: $('#sweepBtn'), sound: $('#soundBtn'),
    water: $('#tankWater'), pct: $('#tankPct'), ledG: $('#ledG'), ledA: $('#ledA'), ledR: $('#ledR'), buzzer: $('#buzzerState'),
    roSrc: $('#roSrc'), roLevel: $('#roLevel'), roDist: $('#roDist'), roState: $('#roState'), roInvalid: $('#roInvalid'), roBytes: $('#roBytes'), roAngle: $('#roAngle'),
    lvlAngle: $('#lvlAngle'), lvlTol: $('#lvlTol'), roUpdated: $('#roUpdated'),
    log: $('#serialLog'), autoscroll: $('#autoscroll'),
  };

  const D = {
    mode: 'manual', level: 20, dist: null, tier: 0, ref: 30,
    connected: false, closing: false, invalid: 0, sweeping: false, sound: false,
    bytes: 0, openedAt: 0, lastLineAt: 0, lastHint: 0, lastByteAt: 0,
  };
  const distFromLevel = (lvl) => D.ref * (1 - lvl / 100);
  const levelFromDist = (d) => clamp(((D.ref - d) / D.ref) * 100, 0, 100);

  /* ---- Serial monitor console ---- */
  function log(type, text) {
    const row = document.createElement('div');
    row.className = 'ln ' + type;
    const ts = document.createElement('span'); ts.className = 'ts';
    ts.textContent = new Date().toLocaleTimeString([], { hour12: false });
    const tag = document.createElement('span'); tag.className = 'tag';
    tag.textContent = { rx: 'RX', sim: 'SIM', sys: 'SYS', err: 'ERR', ok: 'OK' }[type] || type;
    const msg = document.createElement('span'); msg.className = 'msg';
    msg.textContent = text;                        // textContent: serial data is untrusted
    row.append(ts, tag, msg);
    el.log.appendChild(row);
    while (el.log.childElementCount > 250) el.log.firstElementChild.remove();
    if (el.autoscroll.checked) el.log.scrollTop = el.log.scrollHeight;
    return row;
  }
  $('#clearLogBtn').addEventListener('click', () => { el.log.textContent = ''; });

  /* ---- Tier logic with hysteresis ---- */
  function nextTier(level, tier) {
    while (tier < 3 && level >= TH[tier]) tier++;
    while (tier > 0 && level < TH[tier - 1] - HYST) tier--;
    return tier;
  }

  /* ---- Chart (Chart.js, with a tiny canvas fallback) ---- */
  const MAXPTS = 60;
  const labels = [], series = [], l30 = [], l60 = [], l80 = [];
  let chart = null, lastPlot = 0;
  const dash = {
    resize() { if (chart) chart.resize(); else drawFallback(); },
  };
  function initChart() {
    const canvas = $('#trendChart');
    if (window.Chart) {
      const line = (label, data, color) => ({ label, data, borderColor: color, borderDash: [5, 4], borderWidth: 1, pointRadius: 0, fill: false });
      chart = new Chart(canvas, {
        type: 'line',
        data: {
          labels,
          datasets: [
            { label: 'Water level %', data: series, borderColor: '#22d3ee', backgroundColor: 'rgba(34,211,238,.15)', fill: true, tension: 0.3, pointRadius: 0, borderWidth: 2 },
            line('Caution 30%', l30, '#f59e0b'),
            line('High 60%', l60, '#fb923c'),
            line('Critical 80%', l80, '#ef4444'),
          ],
        },
        options: {
          responsive: true, maintainAspectRatio: false, animation: false,
          scales: {
            y: { min: 0, max: 100, ticks: { color: '#9db2d3' }, grid: { color: 'rgba(255,255,255,.06)' } },
            x: { ticks: { color: '#9db2d3', maxTicksLimit: 6 }, grid: { display: false } },
          },
          plugins: { legend: { labels: { color: '#cfe0ff', boxWidth: 12 } } },
        },
      });
    } else {
      $('#chartNote').hidden = false;
      drawFallback();
    }
  }
  function drawFallback() {
    const c = $('#trendChart');
    const w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = w * dpr; c.height = h * dpr;
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const L = 34, R = 8, T = 8, B = 8, pw = w - L - R, ph = h - T - B;
    const y = (v) => T + ph * (1 - v / 100);
    g.font = '11px sans-serif'; g.fillStyle = '#9db2d3'; g.lineWidth = 1;
    [0, 30, 60, 80, 100].forEach((v) => {
      g.strokeStyle = v === 30 || v === 60 || v === 80 ? 'rgba(245,158,11,.45)' : 'rgba(255,255,255,.08)';
      g.beginPath(); g.moveTo(L, y(v)); g.lineTo(w - R, y(v)); g.stroke();
      g.fillText(String(v), 6, y(v) + 4);
    });
    if (series.length < 2) return;
    g.beginPath();
    series.forEach((v, i) => { const x = L + (pw * i) / (MAXPTS - 1); if (i) g.lineTo(x, y(v)); else g.moveTo(x, y(v)); });
    g.strokeStyle = '#22d3ee'; g.lineWidth = 2; g.stroke();
  }
  function plot() {
    const t = new Date();
    labels.push(`${pad(t.getHours())}:${pad(t.getMinutes())}:${pad(t.getSeconds())}`);
    series.push(+D.level.toFixed(1)); l30.push(30); l60.push(60); l80.push(80);
    while (labels.length > MAXPTS) { labels.shift(); series.shift(); l30.shift(); l60.shift(); l80.shift(); }
    if (chart) chart.update('none'); else drawFallback();
  }
  $('#clearChartBtn').addEventListener('click', () => {
    labels.length = series.length = l30.length = l60.length = l80.length = 0;
    if (chart) chart.update('none'); else drawFallback();
  });

  /* ---- Optional alarm sound (Web Audio) ---- */
  let ac = null, osc = null, beepTimer = null;
  function stopAudio() {
    clearInterval(beepTimer); beepTimer = null;
    if (osc) { try { osc.stop(); } catch (e) { /* ignore */ } osc = null; }
  }
  function makeOsc() {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'square'; o.frequency.value = D.tier === 3 ? 1000 : 760; g.gain.value = 0.03;
    o.connect(g); g.connect(ac.destination);
    return o;
  }
  function updateAudio() {
    stopAudio();
    if (!D.sound || D.tier < 2) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      if (D.tier === 3) { osc = makeOsc(); osc.start(); }
      else {
        const beep = () => { const o = makeOsc(); o.start(); o.stop(ac.currentTime + 0.18); };
        beep(); beepTimer = setInterval(beep, 900);
      }
    } catch (e) { /* audio not available */ }
  }
  el.sound.addEventListener('click', () => {
    D.sound = !D.sound;
    el.sound.setAttribute('aria-pressed', String(D.sound));
    el.sound.textContent = D.sound ? '🔊 Sound on' : '🔇 Sound off';
    updateAudio();
  });

  /* ---- Render & commit a reading ---- */
  function render() {
    const t = D.tier;
    demo.dataset.tier = t;
    el.water.style.height = D.level + '%';
    el.pct.textContent = Math.round(D.level) + '%';
    el.ledG.classList.toggle('on', t === 0);
    el.ledA.classList.toggle('on', t === 1 || t === 2);
    el.ledR.classList.toggle('on', t === 3);
    el.buzzer.textContent = TIERS[t].buzzer;
    el.roLevel.textContent = D.level.toFixed(1) + ' %';
    el.roDist.textContent = D.dist == null ? '—' : D.dist.toFixed(1) + ' cm';
    el.roState.textContent = TIERS[t].label;
    el.roUpdated.textContent = new Date().toLocaleTimeString([], { hour12: false });
    el.levelOut.textContent = Math.round(D.level) + '%';
    el.slider.value = Math.round(D.level);
  }
  let lastSimLog = 0;
  function commit(level, dist, src) {
    D.level = clamp(level, 0, 100);
    D.dist = dist;
    const prevTier = D.tier;
    D.tier = nextTier(D.level, D.tier);
    render();
    const now = performance.now();
    if (now - lastPlot > 250) { plot(); lastPlot = now; }
    if (src === 'sim' && now - lastSimLog > 200) {
      log('sim', `LEVEL:${D.level.toFixed(1)} DIST:${D.dist.toFixed(1)} STATE:${TIERS[D.tier].label.toUpperCase()}`);
      lastSimLog = now;
    }
    if (prevTier !== D.tier) {
      const led = ['GREEN', 'AMBER', 'AMBER', 'RED'][D.tier];
      log('sys', `State → ${TIERS[D.tier].label.toUpperCase()} | LED: ${led} ON | BUZZER: ${TIERS[D.tier].buzzer}`);
      updateAudio();
    }
  }

  /* ---- Manual / preset simulation ---- */
  function stopSweep() {
    if (!D.sweeping) return;
    D.sweeping = false;
    clearInterval(sweepTimer);
    el.sweep.textContent = '▶ Auto-sweep';
  }
  let sweepTimer = null;
  function setMode(mode, quiet) {
    if (mode === 'live' && !D.connected) { log('sys', 'Connect an Arduino first to use Live USB data.'); return; }
    D.mode = mode;
    if (mode === 'live') stopSweep();
    el.modeManual.classList.toggle('active', mode === 'manual');
    el.modeLive.classList.toggle('active', mode === 'live');
    el.modeManual.setAttribute('aria-pressed', String(mode === 'manual'));
    el.modeLive.setAttribute('aria-pressed', String(mode === 'live'));
    el.roSrc.textContent = mode === 'live' ? 'LIVE · USB' : 'SIMULATION';
    demo.dataset.source = mode;
    updateLinkText();
    if (!quiet) log('sys', mode === 'live' ? 'Source → Live USB data' : 'Source → Manual / preset simulation');
  }
  function manualSet(level) {
    if (D.mode === 'live') setMode('manual');
    stopSweep();
    commit(level, distFromLevel(level), 'sim');
  }
  el.slider.addEventListener('input', () => manualSet(Number(el.slider.value)));
  $$('[data-level]').forEach((b) => b.addEventListener('click', () => manualSet(Number(b.dataset.level))));
  el.modeManual.addEventListener('click', () => setMode('manual'));
  el.modeLive.addEventListener('click', () => setMode('live'));
  el.sweep.addEventListener('click', () => {
    if (D.sweeping) { stopSweep(); return; }
    if (D.mode === 'live') setMode('manual');
    D.sweeping = true;
    el.sweep.textContent = '⏸ Stop sweep';
    let dir = D.level >= 95 ? -1 : 1;
    sweepTimer = setInterval(() => {
      let l = D.level + dir * 2.5;
      if (l >= 100) { l = 100; dir = -1; } else if (l <= 0) { l = 0; dir = 1; }
      commit(l, distFromLevel(l), 'sim');
    }, 350);
  });
  el.ref.addEventListener('change', () => {
    D.ref = clamp(Number(el.ref.value) || 30, 5, 400);
    el.ref.value = D.ref;
    if (D.mode === 'manual') commit(D.level, distFromLevel(D.level), 'sim');
    log('sys', `Reference distance set to ${D.ref} cm`);
  });
  // heartbeat: while simulating, mimic an Arduino printing once per second
  setInterval(() => {
    if (D.mode === 'manual' && !D.sweeping) commit(D.level, distFromLevel(D.level), 'sim');
  }, 1000);

  /* ---- Parsing serial lines (never throws) ---- */
  function parseReading(line) {
    try {
      const keyRe = /\b(level|water|wl|dist|distance)\s*[:=]\s*(-?\d+(?:\.\d+)?)/gi;
      let level = null, dist = null, m;
      while ((m = keyRe.exec(line))) {
        const k = m[1].toLowerCase(), v = parseFloat(m[2]);
        if (k === 'level' || k === 'water' || k === 'wl') level = v; else dist = v;
      }
      if (level === null && dist === null) {
        if (/^-?\d+(?:\.\d+)?$/.test(line)) {
          const v = parseFloat(line);
          if (el.plain.value === 'dist') dist = v; else level = v;
        } else if (/\b(err|error|invalid|nan|timeout|fail)/i.test(line)) {
          return { kind: 'error', reason: 'sensor error' };
        } else {
          return { kind: 'text' };                    // boot messages, comments, etc.
        }
      }
      if (dist !== null && (!(dist >= 2 && dist <= 400))) return { kind: 'error', reason: `distance ${dist} out of range` };
      if (level !== null && (!(level >= -1 && level <= 101))) return { kind: 'error', reason: `level ${level} out of range` };
      if (level === null) level = levelFromDist(dist);
      if (dist === null) dist = distFromLevel(clamp(level, 0, 100));
      return { kind: 'ok', level: clamp(level, 0, 100), dist };
    } catch (e) {
      return { kind: 'error', reason: 'parse failure' };
    }
  }
  /* ---- Radar format from the servo sketch: "angle,distance."  (no newline) ---- */
  const radarWin = [];
  let lastRadarLog = 0;
  function handleRadar(a, d) {
    D.lastLineAt = Date.now();
    el.roAngle.textContent = a + '°';
    const center = Number(el.lvlAngle.value), tol = Number(el.lvlTol.value);
    const inWin = Math.abs(a - center) <= tol;
    const valid = d >= 2 && d <= 400;
    const live = D.mode === 'live';
    if (inWin && !valid) { D.invalid++; el.roInvalid.textContent = D.invalid; }
    if (inWin && valid) { radarWin.push(d); if (radarWin.length > 5) radarWin.shift(); }
    const now = performance.now();
    if (now - lastRadarLog > 200) {                       // throttle: a sweep sends many readings per second
      lastRadarLog = now;
      const row = log('rx', `ANGLE:${a} DIST:${d}  ${inWin ? '[level window]' : '[sweep]'}`);
      if (!live || !inWin) row.classList.add('dim');
    }
    if (!live) { hint('Valid data is arriving, but Manual / Preset mode is selected. Click "Live USB" to use it.'); return; }
    if (inWin && valid) {                                 // median of the last few in-window pings
      const med = median([...radarWin].sort((x, y) => x - y));
      commit(levelFromDist(med), med, 'live');
    }
  }
  function drainRadar(buf) {
    const re = /(\d{1,3}),(\d+(?:\.\d+)?)\./g;
    let last = 0, m;
    while ((m = re.exec(buf))) {
      handleRadar(parseInt(m[1], 10), parseFloat(m[2]));
      last = re.lastIndex;
    }
    return buf.slice(last);
  }

  function handleLine(raw) {
    D.lastLineAt = Date.now();
    const line = String(raw).trim();
    if (!line) return;
    if (/^\d{1,3},\d/.test(line)) {                      // radar record(s) on one line
      const rest = drainRadar(line);
      if (rest.length < line.length) return;
    }
    const res = parseReading(line);
    const row = log('rx', line);
    if (/\uFFFD/.test(line)) hint('Garbled characters received: the baud rate does not match Serial.begin() in your sketch. Disconnect, pick the same baud, and reconnect.');
    if (res.kind === 'text') { row.classList.add('dim'); return; }
    if (res.kind === 'error') {
      D.invalid++;
      el.roInvalid.textContent = D.invalid;
      row.classList.add('bad');
      log('err', `Invalid reading (${res.reason}). Holding last safe state: ${D.level.toFixed(1)}%`);
      return;
    }
    if (D.mode !== 'live') {                               // shown, not applied
      row.classList.add('dim');
      hint('Valid data is arriving, but Manual / Preset mode is selected. Click "Live USB" to use it.');
      return;
    }
    commit(res.level, res.dist, 'live');
  }

  /* ---- Web Serial (USB) ---- */
  let port = null, reader = null, readableClosed = null;
  const serialOK = 'serial' in navigator;
  if (!serialOK) {
    el.support.hidden = false;
    el.connect.title = 'Web Serial is not supported in this browser';
  }
  function updateLinkText() {
    if (D.connected) {
      el.linkText.textContent = D.mode === 'live'
        ? `Connected · live data @ ${el.baud.value} baud`
        : `Connected · live data paused (manual mode)`;
    } else {
      el.linkText.textContent = 'Not connected · simulation mode';
    }
    el.dot.className = 'dot ' + (D.connected && D.mode === 'live' ? 'live' : D.connected ? 'sim' : '');
  }
  function setLink(connected) {
    D.connected = connected;
    el.connect.disabled = connected;
    el.disconnect.disabled = !connected;
    el.baud.disabled = connected;
    el.modeLive.disabled = !connected;
    el.modeLive.title = connected ? '' : 'Connect an Arduino to enable';
    updateLinkText();
  }

  // Diagnostics: explain silence instead of failing quietly
  function hint(msg) {
    const now = Date.now();
    if (now - D.lastHint < 8000) return;
    D.lastHint = now;
    log('err', msg);
  }
  setInterval(() => {
    if (!D.connected) return;
    const now = Date.now();
    if (now - D.openedAt < 4000) return;
    if (D.bytes === 0) {
      hint('No bytes received from the Arduino yet. Check that the sketch is uploaded and prints with Serial.println(), the USB cable carries data, and the Arduino IDE Serial Monitor/Plotter is closed.');
    } else if (now - D.lastLineAt > 4000) {
      hint('Bytes are arriving but no complete lines. Most likely the baud rate does not match Serial.begin(), or the sketch uses Serial.print without a newline (use Serial.println).');
    }
  }, 1000);

  async function connectSerial() {
    if (!serialOK) {
      log('err', 'Web Serial is not supported. Use Chrome/Edge on desktop and open the page via http://localhost.');
      return;
    }
    try {
      port = await navigator.serial.requestPort();
    } catch (e) {
      log('sys', e && e.name === 'NotFoundError' ? 'No port selected.' : 'Port request failed: ' + (e && e.message));
      return;
    }
    try {
      await port.open({ baudRate: parseInt(el.baud.value, 10) });
    } catch (e) {
      log('err', `Could not open the port (${e && e.message}). Close the Arduino IDE Serial Monitor/Plotter and try again.`);
      port = null;
      return;
    }
    try {
      const decoder = new TextDecoderStream();
      readableClosed = port.readable.pipeTo(decoder.writable).catch(() => {});
      reader = decoder.readable.getReader();
      D.bytes = 0; D.openedAt = Date.now(); D.lastLineAt = D.openedAt; D.lastHint = 0;
      el.roBytes.textContent = '0';
      setLink(true);
      setMode('live', true);
      log('ok', `USB connected @ ${el.baud.value} baud. Waiting for data…`);
      readLoop();
    } catch (e) {
      log('err', 'Failed to start reading: ' + (e && e.message));
      await closePort('Connection aborted');
    }
  }

  async function readLoop() {
    let buf = '';
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value) { buf += value; D.bytes += value.length; D.lastByteAt = Date.now(); el.roBytes.textContent = D.bytes; }
        if (buf.length > 4000) buf = buf.slice(-1000);   // guard against endless lines
        let m;
        while ((m = /\r?\n/.exec(buf))) {
          const line = buf.slice(0, m.index);
          buf = buf.slice(m.index + m[0].length);
          handleLine(line);
        }
        buf = drainRadar(buf);                       // records ending in '.' without a newline
      }
    } catch (e) {
      if (D.connected && !D.closing) log('err', 'Read error: ' + (e && e.message));
    } finally {
      if (D.connected && !D.closing) closePort('Serial stream ended');
    }
  }

  async function closePort(reason) {
    if (D.closing) return;
    D.closing = true;
    try { if (reader) await reader.cancel(); } catch (e) { /* ignore */ }
    try { if (readableClosed) await readableClosed; } catch (e) { /* ignore */ }
    try { if (port) await port.close(); } catch (e) { /* ignore */ }
    reader = null; port = null; readableClosed = null;
    setLink(false);
    if (D.mode === 'live') setMode('manual', true);
    D.closing = false;
    log('sys', reason + '. Back to simulation mode.');
  }

  el.connect.addEventListener('click', connectSerial);
  el.disconnect.addEventListener('click', () => closePort('Disconnected'));
  if (serialOK) {
    navigator.serial.addEventListener('disconnect', () => { if (D.connected) closePort('USB device unplugged'); });
  }

  /* ---- Copy sample sketch ---- */
  (() => {
    const btn = $('#copySketchBtn');
    btn.addEventListener('click', async () => {
      const code = $('#sketchCode');
      try {
        await navigator.clipboard.writeText(code.textContent);
        btn.textContent = 'Copied ✓';
      } catch (e) {
        const r = document.createRange();
        r.selectNodeContents(code);
        const sel = window.getSelection();
        sel.removeAllRanges(); sel.addRange(r);
        btn.textContent = 'Selected: press Ctrl+C';
      }
      setTimeout(() => { btn.textContent = 'Copy sketch'; }, 2200);
    });
  })();

  /* =========================================================
     BOOT
     ========================================================= */
  initChart();
  D.ref = clamp(Number(el.ref.value) || 30, 5, 400);
  log('sys', 'FloodGuard console ready. Simulation mode active. Press "Connect Arduino (USB)" for live data.');
  commit(D.level, distFromLevel(D.level), 'sim');
  plot();
  setLink(false);
  setMode('manual', true);

  const startHash = parseInt(location.hash.slice(1), 10);
  if (startHash >= 1 && startHash <= TOTAL) current = startHash - 1;
  syncUI();
  slides.forEach((s, i) => s.setAttribute('aria-hidden', String(i !== current)));
  requestAnimationFrame(() => requestAnimationFrame(() => {
    slides[current].classList.add('is-active');
    onSlideShown(slides[current]);
  }));
})();