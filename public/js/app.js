let DATA = [];
let currentSection = null;
let currentSectionId = null;

const Progress = {
  _key(sid) { return 'shicao_p_' + sid; },
  get(sid) {
    try { return JSON.parse(localStorage.getItem(this._key(sid))) || {}; } catch { return {}; }
  },
  set(sid, d) { localStorage.setItem(this._key(sid), JSON.stringify(d)); },
  getMark(sid, qId) { return (this.get(sid).marks || {})[qId] || ''; },
  setMark(sid, qId, m) {
    const d = this.get(sid);
    if (!d.marks) d.marks = {};
    if (m) d.marks[qId] = m; else delete d.marks[qId];
    this.set(sid, d);
  },
  getAnswer(sid, qId) { return (this.get(sid).answers || {})[qId] || ''; },
  setAnswer(sid, qId, t) {
    const d = this.get(sid);
    if (!d.answers) d.answers = {};
    d.answers[qId] = t;
    this.set(sid, d);
  },
  setLastPos(sid, taskIdx, qId) {
    const d = this.get(sid);
    d.lastTask = taskIdx;
    if (qId) d.lastQ = qId;
    this.set(sid, d);
  },
  getLastPos(sid) {
    const d = this.get(sid);
    return { lastTask: d.lastTask, lastQ: d.lastQ };
  },
  getStats(sid, qIds) {
    const marks = this.get(sid).marks || {};
    let done = 0, flag = 0;
    qIds.forEach(qId => {
      if (marks[qId] === 'done') done++;
      else if (marks[qId] === 'flag') flag++;
    });
    return { done, flag, total: qIds.length };
  }
};

function findFirstUndone(section) {
  for (let ti = 0; ti < section.tasks.length; ti++) {
    for (const q of section.tasks[ti].questions) {
      const mark = Progress.getMark(section.id, q.id);
      if (mark !== 'done') return { taskIdx: ti, qId: q.id };
    }
  }
  return null; // 全部完成
}

function getAllQIds(section) {
  const ids = [];
  section.tasks.forEach(t => t.questions.forEach(q => ids.push(q.id)));
  return ids;
}

async function loadData() {
  try {
    const r = await fetch('/data/sections.json');
    DATA = await r.json();
  } catch { DATA = []; }
  renderHome();
}

function renderHome() {
  const totalQ = DATA.reduce((s, sec) => s + sec.tasks.reduce((ts, t) => ts + t.questions.length, 0), 0);
  document.getElementById('stat-sections').textContent = DATA.length;
  document.getElementById('stat-questions').textContent = totalQ;

  const categories = ['全部', ...new Set(DATA.map(s => s.category))];
  const catBar = document.getElementById('category-bar');
  catBar.textContent = '';
  categories.forEach((cat, i) => {
    const chip = document.createElement('div');
    chip.className = 'cat-chip' + (i === 0 ? ' active' : '');
    chip.textContent = cat;
    chip.onclick = () => {
      catBar.querySelectorAll('.cat-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      renderSectionList(cat === '全部' ? null : cat);
    };
    catBar.appendChild(chip);
  });
  renderSectionList(null);
}

function renderSectionList(filterCat) {
  const list = document.getElementById('section-list');
  list.textContent = '';
  const filtered = filterCat ? DATA.filter(s => s.category === filterCat) : DATA;

  filtered.forEach((section, i) => {
    const qIds = getAllQIds(section);
    const stats = Progress.getStats(section.id, qIds);
    const pct = qIds.length ? Math.round(stats.done / qIds.length * 100) : 0;
    const lastPos = Progress.getLastPos(section.id);

    const card = document.createElement('div');
    card.className = 'section-card animate-in';
    card.style.animationDelay = Math.min(i * 25, 250) + 'ms';

    const top = document.createElement('div');
    top.className = 'sc-top';
    const num = document.createElement('div');
    num.className = 'section-num';
    num.textContent = section.id;
    const info = document.createElement('div');
    info.className = 'section-info';
    const title = document.createElement('div');
    title.className = 'section-title';
    title.textContent = section.title;
    const meta = document.createElement('div');
    meta.className = 'section-meta';
    meta.textContent = section.category + ' · ' + qIds.length + '题';
    info.appendChild(title);
    info.appendChild(meta);
    const arrow = document.createElement('div');
    arrow.className = 'section-arrow';
    arrow.textContent = '›';
    top.appendChild(num);
    top.appendChild(info);
    top.appendChild(arrow);
    card.appendChild(top);

    const prog = document.createElement('div');
    prog.className = 'sc-progress';
    const bar = document.createElement('div');
    bar.className = 'sc-bar';
    const fill = document.createElement('div');
    fill.className = 'sc-bar-fill';
    fill.style.width = pct + '%';
    bar.appendChild(fill);
    const pctEl = document.createElement('div');
    pctEl.className = 'sc-pct';
    pctEl.textContent = pct + '%';
    prog.appendChild(bar);
    prog.appendChild(pctEl);
    card.appendChild(prog);

    if (stats.done > 0 || stats.flag > 0) {
      const badges = document.createElement('div');
      badges.className = 'sc-badges';
      if (stats.done > 0) {
        const b = document.createElement('span');
        b.className = 'sc-badge-item sc-badge-done';
        b.textContent = '✓ ' + stats.done + '题已完成';
        badges.appendChild(b);
      }
      if (stats.flag > 0) {
        const b = document.createElement('span');
        b.className = 'sc-badge-item sc-badge-flag';
        b.textContent = '⚑ ' + stats.flag + '题待复习';
        badges.appendChild(b);
      }
      card.appendChild(badges);
    }

    if (lastPos.lastQ) {
      const resume = document.createElement('div');
      resume.className = 'sc-resume';
      resume.textContent = '► 继续上次 · 题 ' + lastPos.lastQ;
      card.appendChild(resume);
    }

    card.onclick = () => openSection(section);
    list.appendChild(card);
  });
}

function openSection(section) {
  currentSection = section;
  currentSectionId = section.id;
  document.getElementById('app-home').classList.add('page-hidden');
  document.getElementById('app-exam').classList.remove('page-hidden');
  document.getElementById('exam-title').textContent = section.title;

  const tabsEl = document.getElementById('task-tabs');
  tabsEl.textContent = '';
  const bgTab = document.createElement('div');
  bgTab.className = 'task-tab';
  bgTab.textContent = '材料';
  bgTab.dataset.idx = 'bg';
  bgTab.onclick = () => switchTask('bg');
  tabsEl.appendChild(bgTab);

  section.tasks.forEach((t, i) => {
    const tab = document.createElement('div');
    tab.className = 'task-tab';
    tab.dataset.idx = String(i);
    const doneCount = t.questions.filter(q => Progress.getMark(currentSectionId, q.id) === 'done').length;
    tab.textContent = '任务' + (i + 1);
    if (doneCount > 0) {
      const cnt = document.createElement('span');
      cnt.className = 'tab-count';
      cnt.textContent = doneCount + '/' + t.questions.length;
      tab.appendChild(cnt);
    }
    tab.onclick = () => switchTask(String(i));
    tabsEl.appendChild(tab);
  });

  renderExamBody();
  updateProgressDisplay();

  // 智能定位：优先跳到第一道未完成的题
  const firstUndone = findFirstUndone(section);
  if (firstUndone) {
    switchTask(String(firstUndone.taskIdx));
    setTimeout(() => {
      const el = document.getElementById('q-' + firstUndone.qId);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 250);
  } else {
    // 全部完成或全新 → 用上次位置或默认背景
    const lastPos = Progress.getLastPos(currentSectionId);
    if (lastPos.lastTask != null && lastPos.lastTask !== 'bg') {
      switchTask(String(lastPos.lastTask));
      if (lastPos.lastQ) {
        setTimeout(() => {
          const el = document.getElementById('q-' + lastPos.lastQ);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 250);
      }
    } else {
      switchTask('bg');
    }
  }
  window.scrollTo(0, 0);
}

function addFigBlock(parent, fig) {
  const block = document.createElement('div');
  block.className = 'fig-block';
  const label = document.createElement('div');
  label.className = 'fig-label';
  label.textContent = fig.label;
  block.appendChild(label);
  if (fig.src) {
    const img = document.createElement('img');
    img.src = fig.src;
    img.alt = fig.label;
    img.loading = 'lazy';
    block.appendChild(img);
  }
  parent.appendChild(block);
}

function renderExamBody() {
  const body = document.getElementById('exam-body');
  body.textContent = '';
  const s = currentSection;

  const bgPanel = document.createElement('div');
  bgPanel.className = 'task-panel';
  bgPanel.id = 'panel-bg';
  const bgCard = document.createElement('div');
  bgCard.className = 'material-card animate-in';
  const bgLabel = document.createElement('div');
  bgLabel.className = 'material-label';
  bgLabel.textContent = '案例背景';
  const bgText = document.createElement('div');
  bgText.className = 'material-text';
  bgText.textContent = s.background;
  bgCard.appendChild(bgLabel);
  bgCard.appendChild(bgText);
  bgPanel.appendChild(bgCard);

  if (s.figures && s.figures.length) {
    const figCard = document.createElement('div');
    figCard.className = 'material-card animate-in';
    const figLabel = document.createElement('div');
    figLabel.className = 'material-label';
    figLabel.textContent = '参考资料';
    figCard.appendChild(figLabel);
    s.figures.forEach(fig => addFigBlock(figCard, fig));
    bgPanel.appendChild(figCard);
  }
  body.appendChild(bgPanel);

  s.tasks.forEach((task, ti) => {
    const panel = document.createElement('div');
    panel.className = 'task-panel';
    panel.id = 'panel-' + ti;

    if (task.description) {
      const desc = document.createElement('div');
      desc.className = 'material-card animate-in';
      const dl = document.createElement('div');
      dl.className = 'material-label';
      dl.textContent = task.title;
      const dt = document.createElement('div');
      dt.className = 'material-text';
      dt.textContent = task.description;
      desc.appendChild(dl);
      desc.appendChild(dt);
      if (task.figures) task.figures.forEach(f => addFigBlock(desc, f));
      panel.appendChild(desc);
    }

    task.questions.forEach((q, qi) => {
      const mark = Progress.getMark(currentSectionId, q.id);
      const savedAnswer = Progress.getAnswer(currentSectionId, q.id);

      const qCard = document.createElement('div');
      qCard.className = 'q-card animate-in' + (mark ? ' marked-' + mark : '');
      qCard.id = 'q-' + q.id;
      qCard.style.animationDelay = (qi * 40) + 'ms';

      const header = document.createElement('div');
      header.className = 'q-header';
      const badge = document.createElement('div');
      badge.className = 'q-badge';
      badge.textContent = '【' + q.id + '】';
      header.appendChild(badge);

      const markBtns = document.createElement('div');
      markBtns.className = 'mark-btns';

      const doneBtn = document.createElement('button');
      doneBtn.className = 'mark-btn done-btn' + (mark === 'done' ? ' active' : '');
      doneBtn.textContent = '✓';
      doneBtn.title = '标记为已完成';

      const flagBtn = document.createElement('button');
      flagBtn.className = 'mark-btn flag-btn' + (mark === 'flag' ? ' active' : '');
      flagBtn.textContent = '⚑';
      flagBtn.title = '标记为待复习';

      doneBtn.onclick = (e) => { e.stopPropagation(); toggleMark(q.id, 'done', ti, qCard, doneBtn, flagBtn); };
      flagBtn.onclick = (e) => { e.stopPropagation(); toggleMark(q.id, 'flag', ti, qCard, doneBtn, flagBtn); };

      markBtns.appendChild(doneBtn);
      markBtns.appendChild(flagBtn);
      header.appendChild(markBtns);
      qCard.appendChild(header);

      const qText = document.createElement('div');
      qText.className = 'q-text';
      qText.textContent = q.question;
      qCard.appendChild(qText);

      if (q.figures) q.figures.forEach(f => addFigBlock(qCard, f));

      const ta = document.createElement('textarea');
      ta.className = 'q-textarea';
      ta.placeholder = '输入你的答案…';
      ta.value = savedAnswer;
      let saveTimer;
      ta.oninput = () => {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => Progress.setAnswer(currentSectionId, q.id, ta.value), 500);
      };
      ta.onfocus = () => Progress.setLastPos(currentSectionId, ti, q.id);
      qCard.appendChild(ta);

      const refBtn = document.createElement('button');
      refBtn.className = 'ref-btn';
      refBtn.textContent = '📖 查看参考答案';
      const refBody = document.createElement('div');
      refBody.className = 'ref-body';
      refBody.textContent = q.answer || '暂无参考答案';
      refBtn.onclick = () => {
        refBody.classList.toggle('show');
        refBtn.classList.toggle('open');
        refBtn.textContent = refBody.classList.contains('show') ? '📖 收起答案' : '📖 查看参考答案';
      };
      qCard.appendChild(refBtn);
      qCard.appendChild(refBody);
      panel.appendChild(qCard);
    });
    body.appendChild(panel);
  });
}

function toggleMark(qId, markType, taskIdx, card, doneBtn, flagBtn) {
  const current = Progress.getMark(currentSectionId, qId);
  const newMark = current === markType ? '' : markType;
  Progress.setMark(currentSectionId, qId, newMark);
  Progress.setLastPos(currentSectionId, taskIdx, qId);

  card.classList.remove('marked-done', 'marked-flag');
  if (newMark) card.classList.add('marked-' + newMark);
  doneBtn.classList.toggle('active', newMark === 'done');
  flagBtn.classList.toggle('active', newMark === 'flag');

  // 更新对应 tab 的计数
  refreshTabCounts();
  updateProgressDisplay();
}

function refreshTabCounts() {
  document.querySelectorAll('.task-tab').forEach(tab => {
    const idx = tab.dataset.idx;
    if (idx === 'bg') return;
    const task = currentSection.tasks[parseInt(idx)];
    const doneCount = task.questions.filter(q => Progress.getMark(currentSectionId, q.id) === 'done').length;
    // 清除已有计数
    tab.querySelectorAll('.tab-count').forEach(c => c.remove());
    if (doneCount > 0) {
      const cnt = document.createElement('span');
      cnt.className = 'tab-count';
      cnt.textContent = doneCount + '/' + task.questions.length;
      tab.appendChild(cnt);
    }
  });
}

function switchTask(idx) {
  document.querySelectorAll('.task-tab').forEach(t => t.classList.toggle('active', t.dataset.idx === idx));
  document.querySelectorAll('.task-panel').forEach(p => p.classList.toggle('active', p.id === 'panel-' + idx));
  if (idx !== 'bg') Progress.setLastPos(currentSectionId, idx, null);
  // 滚动到顶部
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function updateProgressDisplay() {
  const qIds = getAllQIds(currentSection);
  const stats = Progress.getStats(currentSectionId, qIds);
  document.getElementById('exam-progress-mini').textContent = stats.done + '/' + qIds.length;
  document.getElementById('fb-progress').textContent =
    '已完成 ' + stats.done + '/' + qIds.length + (stats.flag > 0 ? '  ⚑ ' + stats.flag + '待复习' : '');
}

document.getElementById('fb-next-btn').onclick = () => {
  const next = findFirstUndone(currentSection);
  if (next) {
    switchTask(String(next.taskIdx));
    setTimeout(() => {
      const el = document.getElementById('q-' + next.qId);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);
  } else {
    document.getElementById('fb-next-btn').textContent = '全部完成 ✓';
    setTimeout(() => { document.getElementById('fb-next-btn').textContent = '下一题 →'; }, 1500);
  }
};

document.getElementById('fb-nav-btn').onclick = () => {
  const overlay = document.getElementById('q-nav-overlay');
  const grid = document.getElementById('q-nav-grid');
  grid.textContent = '';

  const qIds = getAllQIds(currentSection);
  qIds.forEach(qId => {
    const mark = Progress.getMark(currentSectionId, qId);
    const item = document.createElement('div');
    item.className = 'q-nav-item' + (mark === 'done' ? ' done' : mark === 'flag' ? ' flag' : '');
    item.textContent = qId;
    item.onclick = () => {
      overlay.classList.remove('show');
      let taskIdx = 0;
      currentSection.tasks.forEach((t, i) => {
        if (t.questions.some(q => q.id === qId)) taskIdx = i;
      });
      switchTask(String(taskIdx));
      setTimeout(() => {
        const el = document.getElementById('q-' + qId);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
    };
    grid.appendChild(item);
  });
  overlay.classList.add('show');
};

document.getElementById('q-nav-overlay').onclick = (e) => {
  if (e.target === e.currentTarget) e.currentTarget.classList.remove('show');
};

document.getElementById('btn-back').onclick = () => {
  document.getElementById('app-exam').classList.add('page-hidden');
  document.getElementById('app-home').classList.remove('page-hidden');
  renderSectionList(null);
  window.scrollTo(0, 0);
};

loadData();
