'use strict';

(function () {
  const cfg = window.RAIOX_CONFIG || {};
  const accessCode = String(cfg.accessCode || '').trim().toLowerCase();
  const sessionKey = 'multiplix-raiox-' + (cfg.slug || 'default') + '-v2';
  const themeKey = 'multiplix-lumen-theme';
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const entry = document.querySelector('#entry');
  const app = document.querySelector('#app');
  const code = document.querySelector('#code');
  const codeField = document.querySelector('#code-field');
  const entryError = document.querySelector('#entry-error');
  const revealBtn = document.querySelector('#reveal');
  const submitBtn = document.querySelector('#submit');

  /* ---------- Tema (Porcelana ↔ Obsidiana) ---------- */
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem(themeKey, theme); } catch {}
  }
  const savedTheme = (() => { try { return localStorage.getItem(themeKey); } catch { return null; } })();
  if (savedTheme === 'dark' || savedTheme === 'light') applyTheme(savedTheme);
  document.querySelector('#theme-toggle')?.addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    applyTheme(cur === 'dark' ? 'light' : 'dark');
  });

  /* ---------- Sessão ---------- */
  function sessionGranted() {
    try { return sessionStorage.getItem(sessionKey) === 'yes'; } catch { return false; }
  }
  function setSession(granted) {
    try {
      if (granted) sessionStorage.setItem(sessionKey, 'yes');
      else sessionStorage.removeItem(sessionKey);
    } catch {}
  }

  /* ---------- Contadores ---------- */
  function countUp(el, to, duration = 650) {
    if (reduceMotion) { el.textContent = to; return; }
    const from = Number(el.dataset.from || 0);
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - t, 3)));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  document.querySelectorAll('[data-count]').forEach((el, i) => {
    el.textContent = '0';
    setTimeout(() => countUp(el, Number(el.dataset.count), 550), 400 + i * 140);
  });

  /* ---------- Desbloqueio ---------- */
  function unlock(fromForm) {
    entry.hidden = true;
    entry.classList.remove('leaving');
    app.hidden = false;
    const section = document.getElementById(location.hash.slice(1));
    if (section?.classList.contains('chapter')) section.scrollIntoView();
    if (fromForm) document.querySelector('#hero-title')?.focus({ preventScroll: true });
    updateReadingPosition();
  }

  document.querySelector('#access-form')?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (code.value.trim().toLowerCase() !== accessCode) {
      entryError.textContent = cfg.wrongCodeMessage || 'Código incorreto. Confira a mensagem recebida e tente novamente.';
      codeField.dataset.state = 'error';
      code.setAttribute('aria-invalid', 'true');
      code.focus();
      return;
    }
    entryError.textContent = '';
    codeField.dataset.state = 'success';
    code.removeAttribute('aria-invalid');
    code.value = '';
    setSession(true);
    submitBtn.setAttribute('aria-busy', 'true');
    const finish = () => {
      submitBtn.removeAttribute('aria-busy');
      unlock(true);
    };
    if (reduceMotion) { finish(); return; }
    setTimeout(() => entry.classList.add('leaving'), 320);
    setTimeout(finish, 820);
  });

  code?.addEventListener('input', () => {
    codeField.removeAttribute('data-state');
    code.removeAttribute('aria-invalid');
    entryError.textContent = '';
  });

  revealBtn?.addEventListener('click', () => {
    const visible = code.type === 'password';
    code.type = visible ? 'text' : 'password';
    revealBtn.textContent = visible ? 'Ocultar' : 'Mostrar';
    revealBtn.setAttribute('aria-pressed', String(visible));
  });

  document.querySelector('#exit')?.addEventListener('click', () => {
    setSession(false);
    app.hidden = true;
    entry.hidden = false;
    if (code.type === 'text') revealBtn.click();
    history.replaceState(null, '', location.pathname + location.search);
    window.scrollTo(0, 0);
    code.focus();
  });

  /* ---------- Tabs acessíveis ---------- */
  function makeTabs(tabs, onChange) {
    if (!tabs.length) return () => {};
    const select = (tab, focus) => {
      tabs.forEach((item) => {
        const active = item === tab;
        item.setAttribute('aria-selected', String(active));
        item.tabIndex = active ? 0 : -1;
        const panel = document.getElementById(item.getAttribute('aria-controls'));
        if (panel) panel.hidden = !active;
      });
      if (focus) tab.focus();
      onChange?.(tabs.indexOf(tab));
    };
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => select(tab, false));
      tab.addEventListener('keydown', (event) => {
        const map = { ArrowLeft: index - 1, ArrowUp: index - 1, ArrowRight: index + 1, ArrowDown: index + 1, Home: 0, End: tabs.length - 1 };
        if (!(event.key in map)) return;
        event.preventDefault();
        select(tabs[(map[event.key] + tabs.length) % tabs.length], true);
      });
    });
    select(tabs.find((t) => t.getAttribute('aria-selected') === 'true') || tabs[0], false);
    return select;
  }

  /* Gargalos */
  const gapTabs = [...document.querySelectorAll('.gtabs [role=tab]')];
  const nextGap = document.querySelector('#next-gap');
  let gapIndex = 0;
  const selectGap = makeTabs(gapTabs, (i) => {
    gapIndex = i;
    if (nextGap) {
      nextGap.querySelector('span').textContent = i === gapTabs.length - 1 ? 'Ver os 3 níveis' : 'Próximo gargalo';
    }
  });
  nextGap?.addEventListener('click', () => {
    if (gapIndex === gapTabs.length - 1) { document.querySelector('#niveis')?.scrollIntoView(); return; }
    selectGap(gapTabs[gapIndex + 1], false);
    document.querySelector('.gtabs')?.scrollIntoView({ block: 'start' });
  });

  makeTabs([...document.querySelectorAll('.mx-levels [role=tab]')]);
  makeTabs([...document.querySelectorAll('.mx-pillars [role=tab]')]);
  makeTabs([...document.querySelectorAll('.triad-tabs [role=tab]')]);

  /* ---------- Controle segmentado com thumb deslizante ---------- */
  function bindSegmented(container, onSelect) {
    if (!container) return;
    const buttons = [...container.querySelectorAll('button')];
    const thumb = container.querySelector('.mx-seg__thumb');
    container.style.setProperty('--n', buttons.length);
    buttons.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        if (thumb) thumb.style.setProperty('--i', idx);
        onSelect(btn.dataset.val, idx);
      });
    });
  }

  /* ---------- Equipe dinâmica (current -> goal) ---------- */
  const teamCfg = cfg.team || { current: 10, goal: 20 };
  const seats = document.querySelector('#seats');
  if (seats) {
    const totalSeats = Math.max(teamCfg.current, teamCfg.goal);
    const cols = totalSeats <= 5 ? totalSeats : (totalSeats <= 12 ? 6 : 10);
    seats.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
    for (let i = 0; i < totalSeats; i++) {
      const li = document.createElement('li');
      li.className = 'mx-seat' + (i < teamCfg.current ? ' mx-seat--filled' : '');
      li.style.setProperty('--i', i);
      seats.append(li);
    }
    const teamNum = document.querySelector('#team-num');
    const teamLabel = document.querySelector('#team-label');
    const teamNote = document.querySelector('#team-note');
    bindSegmented(document.querySelector('#team-seg'), (val) => {
      const isGoal = val === 'goal';
      [...seats.children].forEach((li, i) => {
        if (i >= teamCfg.current) li.classList.toggle('mx-seat--goal', isGoal);
      });
      teamNum.dataset.from = teamNum.textContent;
      countUp(teamNum, isGoal ? teamCfg.goal : teamCfg.current, 550);
      teamLabel.textContent = isGoal ? (teamCfg.goalLabel || 'na meta') : (teamCfg.currentLabel || 'hoje');
      teamNote.innerHTML = isGoal ? (teamCfg.goalNoteHtml || '') : (teamCfg.currentNoteHtml || '');
    });
  }

  /* ---------- Funil Escassez × Abundância ---------- */
  const dots = document.querySelector('#dots');
  const funnelCap = document.querySelector('#funnel-cap');
  if (dots) {
    for (let i = 0; i < 100; i++) {
      const d = document.createElement('i');
      dots.append(d);
    }
    const setFunnel = (mode) => {
      [...dots.children].forEach((d, i) => {
        d.className = '';
        if (mode === 'scarce') { if (i < 5) d.className = i === 0 ? 'pick' : 'in'; }
        else d.className = (i === 37 || i === 81) ? 'best' : 'in';
      });
      if (funnelCap) {
        funnelCap.innerHTML = mode === 'scarce'
          ? (cfg.funnel?.scarceCaptionHtml || '<b>Poucos candidatos:</b> você contrata quem apareceu.')
          : (cfg.funnel?.plentyCaptionHtml || '<b>Muitos candidatos:</b> cerca de 2 a cada 100 têm o perfil empreendedor. Você escolhe os melhores.');
      }
    };
    bindSegmented(document.querySelector('#funnel-seg'), setFunnel);
    setFunnel('scarce');
  }

  /* ---------- Caminho de Liderança ---------- */
  const pathList = document.querySelector('#path-list');
  if (pathList && cfg.leadershipPaths) {
    const renderPath = (mode) => {
      const items = cfg.leadershipPaths[mode] || [];
      pathList.innerHTML = items.map(([kind, text]) =>
        `<li class="${kind}"><span>${kind === 'good' ? '+' : '−'}</span>${text}</li>`
      ).join('');
    };
    bindSegmented(document.querySelector('#path-seg'), renderPath);
    renderPath('promote');
  }

  /* ---------- Revelar ao rolar ---------- */
  const revealTargets = document.querySelectorAll('.mx-reveal');
  if ('IntersectionObserver' in window && !reduceMotion) {
    const observer = new IntersectionObserver((entries) => {
      for (const item of entries) {
        if (!item.isIntersecting) continue;
        item.target.classList.add('is-in');
        observer.unobserve(item.target);
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
    revealTargets.forEach((el) => observer.observe(el));
  } else {
    revealTargets.forEach((el) => el.classList.add('is-in'));
  }

  /* ---------- Progresso e navegação ativa ---------- */
  const chapters = [...document.querySelectorAll('.chapter')];
  const navLinks = [...document.querySelectorAll('.mx-nav a, .mx-dock a')];
  const progressBar = document.querySelector('.mx-progress span');
  let framePending = false;
  function updateReadingPosition() {
    framePending = false;
    if (app.hidden) return;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (progressBar) progressBar.style.setProperty('--p', max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 1);
    const current = [...chapters].reverse().find((c) => c.getBoundingClientRect().top <= 180) || chapters[0];
    if (!current) return;
    for (const link of navLinks) {
      if (link.hash === '#' + current.id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  function requestReadingUpdate() {
    if (framePending) return;
    framePending = true;
    requestAnimationFrame(updateReadingPosition);
  }
  window.addEventListener('scroll', requestReadingUpdate, { passive: true });
  window.addEventListener('resize', requestReadingUpdate);
  if (sessionGranted()) unlock(false);
})();
