(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const range = (p, a, b) => clamp((p - a) / (b - a));
  const ease = t => 1 - Math.pow(1 - t, 3);

  /* ---------- ① HERO: word → product turns → product slides right, copy appears ---------- */
  const hero = document.querySelector('.hero');
  const stage = hero.querySelector('.hero-stage');
  const copy = hero.querySelector('.hero-copy');
  const mobile = () => innerWidth <= 900;

  function heroFrame() {
    const r = hero.getBoundingClientRect();
    const p = clamp(-r.top / (hero.offsetHeight - innerHeight));
    const s = stage.style;

    // 0 – .35 : product turns from front to three-quarter, word recedes
    const turn = ease(range(p, .1, .32));
    // .35 – .75 : product moves right & shrinks, copy rises in
    const move = ease(range(p, .38, .74));

    s.setProperty('--ao', turn.toFixed(3));
    s.setProperty('--sq', (1 - Math.sin(Math.PI * turn) * .5).toFixed(3));
    s.setProperty('--ws', (1 + turn * .08).toFixed(3));
    s.setProperty('--bs', (1 + p * .06).toFixed(4));
    s.setProperty('--wo', (1 - move).toFixed(3));

    if (mobile()) {
      s.setProperty('--px', '0px');
      s.setProperty('--py', `${(-move * 14).toFixed(2)}vh`);
      s.setProperty('--ps', (1 - move * .12).toFixed(3));
    } else {
      s.setProperty('--px', `${(move * 20).toFixed(2)}vw`);
      s.setProperty('--py', `${(move * 2).toFixed(2)}vh`);
      s.setProperty('--ps', (1 - move * .2).toFixed(3));
    }
    s.setProperty('--co', move.toFixed(3));
    s.setProperty('--bo', (1 - ease(range(p, .34, .6))).toFixed(3));
    s.setProperty('--cy', `${((1 - move) * 30).toFixed(1)}px`);
    copy.classList.toggle('is-live', move > .6);
  }

  /* ---------- statement: words light up with scroll ---------- */
  const rt = document.querySelector('[data-reveal]');
  const words = rt.textContent.trim().split(/\s+/);
  rt.innerHTML = words.map(w => `<span class="w">${w}</span>`).join(' ');
  const ws = [...rt.querySelectorAll('.w')];
  const statement = rt.closest('.statement');

  function revealFrame() {
    const r = statement.getBoundingClientRect();
    const p = clamp((innerHeight * .75 - r.top) / (r.height - innerHeight * .4));
    const n = Math.round(p * ws.length);
    ws.forEach((w, i) => w.classList.toggle('on', i < n));
  }

  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { heroFrame(); revealFrame(); ticking = false; });
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  /* ---------- fade-up on enter ---------- */
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { threshold: .2 });
  document.querySelectorAll('.fade-up').forEach(el => io.observe(el));

  /* ---------- ② Osmo-style tabs + radial wheel ---------- */
  const wheel = document.querySelector('[data-wheel]');
  const cards = [...wheel.querySelectorAll('.wheel-card')];
  const tabs = [...document.querySelectorAll('[data-tabs] .tab')];
  const tabPill = document.querySelector('.tab-pill');
  const N = cards.length, K = tabs.length, STEP = 25;      // degrees between cards
  let pos = 0, target = 0, active = -1, spinRaf = 0;

  const unit = () => cards[0].offsetWidth * 1.1;            // px of drag per card
  const wrap = d => ((d % N) + N * 1.5) % N - N / 2;        // into [-N/2, N/2)

  function setActive(k) {
    if (k === active) return;
    active = k;
    tabs.forEach((t, i) => { t.classList.toggle('is-on', i === k); t.setAttribute('aria-selected', i === k); });
    const t = tabs[k];
    tabPill.style.width = t.offsetWidth + 'px';
    tabPill.style.transform = `translateX(${t.offsetLeft}px)`;
  }
  function render() {
    cards.forEach((c, i) => {
      const d = wrap(i - pos);
      c.style.transform = `rotate(${d * STEP}deg)`;
      c.style.opacity = Math.max(0, Math.min(1, 1.8 - Math.abs(d)));
      c.style.zIndex = 10 - Math.round(Math.abs(d) * 2);
      c.querySelector('[data-jump]').tabIndex = Math.abs(d) < .5 ? 0 : -1;
    });
    setActive(((Math.round(pos) % K) + K) % K);
  }
  function animate() {
    cancelAnimationFrame(spinRaf);
    const tick = () => {
      pos += (target - pos) * (reduce ? 1 : .1);
      if (Math.abs(target - pos) < .001) pos = target;
      render();
      if (pos !== target) spinRaf = requestAnimationFrame(tick);
    };
    tick();
  }
  const goTo = k => {
    const cur = ((Math.round(target) % K) + K) % K;
    let delta = (k - cur + K) % K; if (delta > K / 2) delta -= K;
    target = Math.round(target) + delta; animate();
  };
  tabs.forEach((t, i) => t.addEventListener('click', () => goTo(i)));
  addEventListener('resize', () => { active = -1; render(); });

  // drag to spin
  let dragging = false, moved = 0, dx0 = 0, p0 = 0, lastX = 0, vel = 0;
  wheel.addEventListener('pointerdown', e => {
    dragging = true; moved = 0; dx0 = lastX = e.clientX; p0 = pos; vel = 0;
    cancelAnimationFrame(spinRaf);
    wheel.classList.add('is-drag'); wheel.setPointerCapture(e.pointerId);
  });
  wheel.addEventListener('pointermove', e => {
    if (!dragging) return;
    moved = Math.max(moved, Math.abs(e.clientX - dx0));
    vel = e.clientX - lastX; lastX = e.clientX;
    pos = target = p0 - (e.clientX - dx0) / unit();
    render();
  });
  const release = e => {
    if (!dragging) return;
    dragging = false; wheel.classList.remove('is-drag');
    if (moved < 6 && e.target.closest('[data-jump]')) {        // the corner arrow jumps down like the official card
      document.querySelector('#closer').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
      target = Math.round(pos); return animate();
    }
    if (moved < 6) {                                         // a tap: bring the tapped side card to the front
      const hit = document.elementsFromPoint(e.clientX, e.clientY).find(el => el.classList && el.classList.contains('wheel-card'));
      target = Math.round(pos) + (hit ? Math.round(wrap(cards.indexOf(hit) - pos)) : 0);
    } else target = Math.round(pos - vel / unit() * 4);
    animate();
  };
  wheel.addEventListener('pointerup', release);
  wheel.addEventListener('pointercancel', release);
  render();

  /* ---------- ③ closer look ---------- */
  const panel = document.querySelector('[data-closer]');
  const chips = [...panel.querySelectorAll('.chip')];
  const items = [...panel.querySelectorAll('.item')];
  const views = [...panel.querySelectorAll('.view')];
  let current = 0;

  // open one item: its category chip expands, the item row expands, the stage swaps media
  function show(i) {
    current = (i + items.length) % items.length;
    const item = items[current];
    const chip = item.closest('.chip');
    const key = item.dataset.item;
    chips.forEach(c => {
      const on = c === chip;
      c.classList.toggle('is-open', on);
      c.querySelector('.chip-btn').setAttribute('aria-expanded', on);
    });
    items.forEach(it => {
      it.classList.toggle('is-on', it === item);
      it.querySelector('.item-btn').setAttribute('aria-expanded', it === item);
    });
    views.forEach(v => {
      const on = v.dataset.view === key;
      v.classList.toggle('is-on', on);
      const vid = v.querySelector('video');
      if (!vid) return;
      if (on) {
        if (!vid.src) vid.src = vid.dataset.src;
        vid.currentTime = 0;
        if (!reduce) vid.play().catch(() => {});
      } else vid.pause();
    });
  }

  // category chip → its first item
  chips.forEach(c => c.querySelector('.chip-btn').addEventListener('click', () => {
    if (c.classList.contains('is-open')) return;
    show(items.indexOf(c.querySelector('.item')));
  }));
  items.forEach((it, i) => it.querySelector('.item-btn').addEventListener('click', () => show(i)));
  panel.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => show(current + +b.dataset.step)));

  // start playing only when the section is on screen
  let started = false;
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !started) { started = true; show(0); }
  }, { threshold: .25 }).observe(panel);
  show(0);
  views.forEach(v => v.querySelector('video')?.pause());

})();
