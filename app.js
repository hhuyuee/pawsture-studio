/* ==========================================================================
   喵态馆 · Interactive Body Training Management System
   ========================================================================== */

let state = loadState();
let photosCache = [];
let activeTab = 'today';

// Today view selected day (0=Sun..6=Sat) & corresponding date key
const todayDateObj = new Date();
const realTodayDow = todayDateObj.getDay();
let selectedTodayDow = realTodayDow;

// Plan tab state
let planViewMode = 'day'; // 'day' | 'matrix'
let selectedPlanDow = realTodayDow;

// Market tab state
let marketFilter = {
  category: 'all',
  beginnerOnly: false,
  noJumpOnly: false,
  favOnly: false,
  search: ''
};

// Archive tab state
let archiveSubTab = 'overview'; // 'overview' | 'compare' | 'gallery'
let compareAngle = 'side'; // 'front' | 'side' | 'back'
let compareLeftId = '';
let compareRightId = '';

// Audio Engine (Web Audio API - zero external audio dependency)
let audioCtx = null;
let soundEnabled = true;

function playTone(freq = 660, duration = 0.14, type = 'sine', volume = 0.12) {
  if (!soundEnabled) return;
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(volume, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (_) {}
}

function playSuccessChord() {
  playTone(523.25, 0.15, 'triangle', 0.12);
  setTimeout(() => playTone(659.25, 0.18, 'triangle', 0.12), 110);
  setTimeout(() => playTone(783.99, 0.28, 'triangle', 0.13), 220);
}

function playPurrChime() {
  playTone(720, 0.08, 'sine', 0.08);
  setTimeout(() => playTone(940, 0.12, 'sine', 0.09), 75);
}

let heroTempMood = null; // { cat: 'langlang'|'bobo'|'both', text: string, until: number }
let cornerBubbleTimer = null;

function renderBrandCats() {
  const html = `
    <span class="cartoon-avatar-badge lang">${renderLanglangSVG('happy', 38)}</span>
    <span class="cartoon-avatar-badge bobo">${renderBoboSVG('cheer', 38)}</span>
  `;
  const d = document.getElementById('desktop-brand-cats');
  const m = document.getElementById('mobile-brand-cats');
  if (d) d.innerHTML = html;
  if (m) m.innerHTML = html;
}

function renderCornerCat() {
  const btn = document.getElementById('corner-cat-btn');
  if (!btn) return;
  const isNight = state.theme === 'night';
  btn.innerHTML = isNight ? renderLanglangSVG('sleepy', 56) : renderBoboSVG('cheer', 56);
  btn.style.borderColor = isNight ? 'var(--lang-blue)' : 'var(--bobo-amber)';
}

function showCornerBubble(text, ms = 3600) {
  const bubble = document.getElementById('corner-cat-bubble');
  if (!bubble) return;
  bubble.textContent = text;
  bubble.classList.remove('hidden');
  if (cornerBubbleTimer) clearTimeout(cornerBubbleTimer);
  cornerBubbleTimer = setTimeout(() => {
    bubble.classList.add('hidden');
  }, ms);
}

function petCatInteractive(catKey, eventOrEl, customSpeech) {
  state.petCount = (state.petCount || 0) + 1;
  saveState(state);
  playPurrChime();

  let x = window.innerWidth / 2;
  let y = window.innerHeight / 3;
  if (eventOrEl && typeof eventOrEl.clientX === 'number' && eventOrEl.clientX > 0) {
    x = eventOrEl.clientX;
    y = eventOrEl.clientY;
  } else if (eventOrEl && eventOrEl.getBoundingClientRect) {
    const r = eventOrEl.getBoundingClientRect();
    x = r.left + r.width / 2;
    y = r.top + r.height / 2;
  }
  spawnCatParticles(x, y, catKey === 'langlang' ? ['💙', '🐾', '✨'] : ['💛', '🐾', '💕'], 7);

  const pool = CAT_PET_QUOTES[catKey] || CAT_PET_QUOTES.bobo;
  const quote = customSpeech || pool[state.petCount % pool.length];
  return quote;
}

// Wake Lock for mobile screens during timer
let wakeLockSentinel = null;
async function requestWakeLock() {
  try {
    if ('wakeLock' in navigator && !wakeLockSentinel) {
      wakeLockSentinel = await navigator.wakeLock.request('screen');
      wakeLockSentinel.addEventListener('release', () => { wakeLockSentinel = null; });
    }
  } catch (_) {}
}
function releaseWakeLock() {
  try {
    if (wakeLockSentinel) {
      wakeLockSentinel.release();
      wakeLockSentinel = null;
    }
  } catch (_) {}
}

/* ==========================================================================
   Utilities
   ========================================================================== */

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(msg) {
  const wrap = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(-6px)';
    el.style.transition = 'all 0.22s ease';
    setTimeout(() => el.remove(), 240);
  }, 2400);
}

function getDateForDowInCurrentWeek(targetDow) {
  const now = new Date();
  const curDow = now.getDay();
  // Monday-based week offset
  const curMonOffset = curDow === 0 ? 6 : curDow - 1;
  const targetMonOffset = targetDow === 0 ? 6 : targetDow - 1;
  const diff = targetMonOffset - curMonOffset;
  const d = new Date(now);
  d.setDate(now.getDate() + diff);
  return d;
}

function getCurrentSlotId() {
  const h = new Date().getHours();
  if (h >= 6 && h < 11) return 'morning';
  if (h >= 11 && h < 16) return 'noon';
  if (h >= 20 || h < 2) return 'night';
  return '';
}

function getDayProgress(dow, dateKey) {
  const dayPlan = state.weeklyPlan[dow] || { isRest: false, tasks: [] };
  const tasks = dayPlan.tasks || [];
  const dayChecks = state.checkins[dateKey] || {};
  const doneCount = tasks.filter((t) => Boolean(dayChecks[t.id])).length;
  return {
    total: tasks.length,
    done: doneCount,
    isRest: Boolean(dayPlan.isRest),
    pct: tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0
  };
}

function calcStreak() {
  let streak = 0;
  const d = new Date();
  for (let i = 0; i < 365; i++) {
    const key = formatDateKey(d);
    const checks = state.checkins[key];
    const hasDone = checks && Object.keys(checks).length > 0;
    if (hasDone) {
      streak++;
    } else if (i === 0) {
      // Today not done yet doesn't break yesterday's streak
    } else {
      break;
    }
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

function calcWeekCompletion() {
  let total = 0;
  let done = 0;
  ORDERED_DAYS.forEach((dow) => {
    const d = getDateForDowInCurrentWeek(dow);
    const key = formatDateKey(d);
    const prog = getDayProgress(dow, key);
    total += prog.total;
    done += prog.done;
  });
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
}

function calcTotalStats() {
  let totalCheckins = 0;
  let totalMinutes = 0;
  Object.values(state.checkins).forEach((dayMap) => {
    Object.values(dayMap || {}).forEach((item) => {
      totalCheckins++;
      totalMinutes += Number(item.duration || 15);
    });
  });
  return { totalCheckins, totalMinutes };
}

function getAllMarketItems() {
  return [...(state.customMarketItems || []), ...DEFAULT_MARKET_ITEMS];
}

/* ==========================================================================
   Modal Helpers
   ========================================================================== */

function openModal(title, htmlContent, onBind) {
  const backdrop = document.getElementById('modal-backdrop');
  document.getElementById('modal-title').textContent = title;
  const body = document.getElementById('modal-body');
  body.innerHTML = htmlContent;
  backdrop.classList.remove('hidden');
  if (typeof onBind === 'function') onBind(body);
}

function closeModal() {
  document.getElementById('modal-backdrop').classList.add('hidden');
}

/* ==========================================================================
   Theme Toggle
   ========================================================================== */

function applyTheme() {
  const isNight = state.theme === 'night';
  document.body.classList.toggle('night-mode', isNight);
  const meta = document.getElementById('meta-theme-color');
  if (meta) meta.setAttribute('content', isNight ? '#16191E' : '#FAF7F2');

  const dIcon = document.getElementById('desktop-theme-icon');
  const dLabel = document.getElementById('desktop-theme-label');
  const mBtn = document.getElementById('mobile-theme-btn');
  if (dIcon) dIcon.textContent = isNight ? '☀️' : '🌙';
  if (dLabel) dLabel.textContent = isNight ? '奶油日间' : '睡前护眼';
  if (mBtn) mBtn.textContent = isNight ? '☀️' : '🌙';
}

function toggleTheme() {
  state.theme = state.theme === 'night' ? 'light' : 'night';
  saveState(state);
  applyTheme();
  renderCornerCat();
  if (activeTab === 'today') renderTodayTab();
  showToast(state.theme === 'night' ? '已切换睡前护眼模式，浪浪陪你温柔放松 🌙' : '已切换奶油日间模式 ☀️');
}

/* ==========================================================================
   Desk Posture Pomodoro Reminder (程序员久坐防驼背微提醒)
   ========================================================================== */

let deskIntervalId = null;
let deskRemainingSec = (state.deskReminder?.intervalMin || 45) * 60;

function formatMinSec(totalSec) {
  const s = Math.max(0, Math.floor(totalSec));
  const m = String(Math.floor(s / 60)).padStart(2, '0');
  const sec = String(s % 60).padStart(2, '0');
  return `${m}:${sec}`;
}

function updateDeskBadgeUI() {
  const mBtn = document.getElementById('mobile-desk-btn');
  const mStatus = document.getElementById('mobile-desk-status');
  if (mBtn && mStatus) {
    mBtn.classList.toggle('active', state.deskReminder.enabled);
    mStatus.textContent = state.deskReminder.enabled ? formatMinSec(deskRemainingSec) : '提醒';
  }
  const liveEl = document.getElementById('desk-live-countdown');
  if (liveEl) {
    liveEl.textContent = state.deskReminder.enabled
      ? `距下次起身拉伸还有 ${formatMinSec(deskRemainingSec)}`
      : `每 ${state.deskReminder.intervalMin} 分钟提醒起身收下巴 + 开胸 2 分钟`;
  }
}

function startDeskReminderTimer() {
  stopDeskReminderTimer();
  deskRemainingSec = (state.deskReminder.intervalMin || 45) * 60;
  deskIntervalId = setInterval(() => {
    deskRemainingSec--;
    updateDeskBadgeUI();
    if (deskRemainingSec <= 0) {
      triggerDeskAlert();
      deskRemainingSec = (state.deskReminder.intervalMin || 45) * 60;
    }
  }, 1000);
  updateDeskBadgeUI();
}

function stopDeskReminderTimer() {
  if (deskIntervalId) {
    clearInterval(deskIntervalId);
    deskIntervalId = null;
  }
  updateDeskBadgeUI();
}

function triggerDeskAlert() {
  playSuccessChord();
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification('波波提醒：写代码辛苦啦！', {
        body: '起身花 2 分钟做靠墙收下巴 + 门框开胸，拯救颈椎和驼背～',
        icon: './assets/bobo.jpg'
      });
    } catch (_) {}
  }
  openModal('波波工位巡检提醒 🔔', `
    <div class="stack-md" style="text-align:center;">
      <div style="display:flex;justify-content:center;">${renderBoboSVG('wall_angel', 132)}</div>
      <div>
        <h4 style="margin:0 0 6px;font-size:17px;">久坐时间到！跟着波波把脊柱拉直啦～</h4>
        <p style="margin:0;font-size:13.5px;color:var(--ink-secondary);">离开屏幕 2 分钟：跟着波波做一组靠墙收下巴 + 门框开胸，肩颈立刻松一半！</p>
      </div>
      <div class="row-wrap" style="justify-content:center;">
        <button class="btn btn-amber" id="modal-start-desk-break">立刻做 2 分钟急救拉伸</button>
        <button class="btn btn-soft" id="modal-dismiss-desk">稍后再说</button>
      </div>
    </div>
  `, (body) => {
    body.querySelector('#modal-start-desk-break').addEventListener('click', () => {
      closeModal();
      launchTimerPreset('routine-desk', null);
    });
    body.querySelector('#modal-dismiss-desk').addEventListener('click', closeModal);
  });
}

function toggleDeskReminder(forceIntervalMin) {
  if (forceIntervalMin) {
    state.deskReminder.intervalMin = forceIntervalMin;
    state.deskReminder.enabled = true;
  } else {
    state.deskReminder.enabled = !state.deskReminder.enabled;
  }
  saveState(state);
  if (state.deskReminder.enabled) {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
    startDeskReminderTimer();
    showToast(`波波工位防驼背提醒已开启（每 ${state.deskReminder.intervalMin} 分钟）🔔`);
  } else {
    stopDeskReminderTimer();
    showToast('已暂停工位久坐提醒');
  }
  if (activeTab === 'today') renderTodayTab();
}

/* ==========================================================================
   Tab Switching
   ========================================================================== */

function switchTab(tabName) {
  activeTab = tabName;
  document.querySelectorAll('.tab-panel').forEach((sec) => {
    sec.classList.toggle('active', sec.id === `tab-${tabName}`);
  });
  document.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
  renderActiveTab();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  const tabHints = {
    today: '浪浪 & 波波已就位，点小猫可以摸摸头哦～',
    plan: '随时微调课表，循序渐进最容易坚持！',
    timer: '按下开始键，波波和浪浪陪你同步做动作～',
    market: '挑一节高赞课，点「+ 加入周计划」一键排课！',
    archive: '浪浪举起相机，记录越来越挺拔的你 📸'
  };
  if (tabHints[tabName]) showCornerBubble(tabHints[tabName], 3000);
}

function renderActiveTab() {
  if (activeTab === 'today') renderTodayTab();
  else if (activeTab === 'plan') renderPlanTab();
  else if (activeTab === 'timer') renderTimerTab();
  else if (activeTab === 'market') renderMarketTab();
  else if (activeTab === 'archive') renderArchiveTab();
}

/* ==========================================================================
   TAB 1: TODAY DASHBOARD
   ========================================================================== */

function renderTodayTab() {
  const el = document.getElementById('tab-today');
  const viewDate = getDateForDowInCurrentWeek(selectedTodayDow);
  const dateKey = formatDateKey(viewDate);
  const prog = getDayProgress(selectedTodayDow, dateKey);
  const streak = calcStreak();
  const weekStats = calcWeekCompletion();
  const currentSlot = selectedTodayDow === realTodayDow ? getCurrentSlotId() : '';

  // Dynamic Cartoon Cat Supervisor state
  const isNight = state.theme === 'night';
  const tempActive = heroTempMood && Date.now() < heroTempMood.until;
  let langAction = isNight ? 'sleepy' : 'supervise';
  let boboAction = isNight ? 'sleepy' : 'cheer';
  let speech = CAT_MESSAGES.zero[selectedTodayDow % CAT_MESSAGES.zero.length];

  if (tempActive) {
    speech = heroTempMood.text;
    if (heroTempMood.cat === 'both') {
      langAction = 'celebrate';
      boboAction = 'celebrate';
    } else if (heroTempMood.cat === 'langlang') {
      langAction = 'happy';
    } else if (heroTempMood.cat === 'bobo') {
      boboAction = 'happy';
    }
  } else if (prog.total > 0 && prog.done === prog.total) {
    langAction = 'celebrate';
    boboAction = 'celebrate';
    speech = CAT_MESSAGES.allDone[selectedTodayDow % CAT_MESSAGES.allDone.length];
  } else if (prog.isRest) {
    langAction = 'breathe';
    boboAction = 'happy';
    speech = CAT_MESSAGES.rest[0];
  } else if (prog.done > 0) {
    langAction = 'happy';
    boboAction = 'cheer';
    speech = CAT_MESSAGES.partial[selectedTodayDow % CAT_MESSAGES.partial.length];
  }

  const ringCircumference = 2 * Math.PI * 26;
  const ringOffset = ringCircumference * (1 - prog.pct / 100);

  const dayPlan = state.weeklyPlan[selectedTodayDow] || { isRest: false, tasks: [] };
  const dayChecks = state.checkins[dateKey] || {};

  // Day switcher pills
  const dayPillsHtml = ORDERED_DAYS.map((dow) => {
    const d = getDateForDowInCurrentWeek(dow);
    const dk = formatDateKey(d);
    const p = getDayProgress(dow, dk);
    const statusCls = p.total > 0 && p.done === p.total ? 'done' : p.done > 0 ? 'partial' : '';
    const activeCls = dow === selectedTodayDow ? 'active' : '';
    const todayCls = dow === realTodayDow ? 'is-today' : '';
    return `
      <button class="day-pill ${statusCls} ${activeCls} ${todayCls}" data-select-dow="${dow}">
        <span class="day-pill-name">${DAY_NAMES[dow].replace('周', '')}</span>
        <span style="font-size:10px;opacity:0.78;" class="tabular">${d.getDate()}</span>
        <span class="day-pill-dot"></span>
      </button>
    `;
  }).join('');

  // Render Morning / Noon / Night slots
  const slotsHtml = TIME_SLOTS.map((slot) => {
    const slotTasks = (dayPlan.tasks || []).filter((t) => t.slot === slot.id);
    if (!slotTasks.length && dayPlan.isRest) return '';
    const isNow = currentSlot === slot.id;
    const tasksHtml = slotTasks.length
      ? slotTasks.map((task) => {
          const isDone = Boolean(dayChecks[task.id]);
          const catInfo = CATEGORIES[task.category] || CATEGORIES.posture;
          return `
            <div class="task-item ${isDone ? 'completed' : ''}">
              <button class="check-btn" data-toggle-task="${escapeHtml(task.id)}" data-date-key="${dateKey}" aria-label="打卡">
                ${isDone ? '🐾' : ''}
              </button>
              <div class="task-body">
                <div class="task-top">
                  <span class="badge ${catInfo.badge}">${catInfo.label}</span>
                  <span class="badge badge-neutral tabular">${escapeHtml(task.time || slot.range)} · ${task.duration}分钟</span>
                </div>
                <p class="task-title">${escapeHtml(task.title)}</p>
                ${task.tip ? `<div class="task-tip">🐾 ${escapeHtml(task.tip)}</div>` : ''}
                <div class="task-actions">
                  <button class="btn btn-xs btn-primary" data-launch-timer="${escapeHtml(task.timerPreset || `countdown-${task.duration}`)}" data-task-id="${escapeHtml(task.id)}" data-task-title="${escapeHtml(task.title)}">⏱️ 去计时</button>
                  ${task.videoUrl ? `<a class="btn btn-xs btn-soft" href="${escapeHtml(task.videoUrl)}" target="_blank" rel="noopener noreferrer">🎬 跟练视频 ↗</a>` : ''}
                  <button class="btn btn-xs btn-soft" data-quick-photo="${escapeHtml(task.title)}">📸 拍打卡</button>
                </div>
              </div>
            </div>
          `;
        }).join('')
      : `<div class="empty-state" style="padding:14px;">该时段暂无安排，去「周计划管理」或「运动市场」可以随时加一项～</div>`;

    return `
      <div class="slot-card ${isNow ? 'current-slot' : ''}">
        <div class="slot-head">
          <div class="slot-title-wrap">
            <span style="font-size:18px;">${slot.icon}</span>
            <span class="slot-name">${slot.label}</span>
            <span class="slot-time tabular">${slot.range}</span>
          </div>
          ${isNow ? '<span class="badge badge-blue">当前时段</span>' : ''}
        </div>
        <div class="stack-sm">${tasksHtml}</div>
      </div>
    `;
  }).join('');

  el.innerHTML = `
    <div class="stack-md">
      <!-- Dual Cartoon Cat Interactive Stage Hero -->
      <div class="hero-cat-card">
        <div class="hero-left">
          <div class="dual-cat-stage">
            <button class="cat-actor" id="pet-langlang-btn" title="点我摸摸浪浪">
              ${renderLanglangSVG(langAction, 92)}
              <span class="cat-actor-tag lang">浪浪 · 监工</span>
            </button>
            <button class="cat-actor" id="pet-bobo-btn" title="点我摸摸波波">
              ${renderBoboSVG(boboAction, 92)}
              <span class="cat-actor-tag bobo">波波 · 陪练</span>
            </button>
          </div>
          <div>
            <p class="hero-speech" id="hero-cat-speech">${speech}</p>
            <p class="hero-meta tabular">${dateKey} · ${DAY_NAMES[selectedTodayDow]}${selectedTodayDow === realTodayDow ? '（今天）' : ''} · 168cm / 12° S弯护脊</p>
            <span class="pet-counter-pill tabular">🐾 点小猫可撸猫互动 · 已撸 ${state.petCount || 0} 次</span>
          </div>
        </div>
        <div class="hero-stats">
          <div class="ring-wrap">
            <svg class="ring-svg" width="64" height="64" viewBox="0 0 64 64">
              <circle class="ring-bg" cx="32" cy="32" r="26"></circle>
              <circle class="ring-fg" cx="32" cy="32" r="26"
                stroke-dasharray="${ringCircumference.toFixed(1)}"
                stroke-dashoffset="${ringOffset.toFixed(1)}"></circle>
            </svg>
            <div class="ring-text tabular">${prog.done}/${prog.total}</div>
          </div>
          <div class="stat-kpis">
            <div class="kpi-item">
              <span class="kpi-val tabular">${streak}<span style="font-size:12px;font-weight:600;">天</span></span>
              <span class="kpi-lbl">连续打卡</span>
            </div>
            <div class="kpi-item">
              <span class="kpi-val tabular">${weekStats.pct}<span style="font-size:12px;font-weight:600;">%</span></span>
              <span class="kpi-lbl">本周完成</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Week Day Strip -->
      <div class="day-strip">${dayPillsHtml}</div>

      <!-- Programmer Desk Posture Micro-Reminder Bar -->
      <div class="desk-bar">
        <div class="desk-left">
          <div style="flex-shrink:0;">${renderBoboSVG('wall_angel', 48)}</div>
          <div>
            <div class="desk-title">程序员久坐防驼背提醒</div>
            <div class="desk-sub tabular" id="desk-live-countdown"></div>
          </div>
        </div>
        <div class="row-wrap">
          <select class="select" id="desk-interval-select" style="width:auto;padding:6px 10px;font-size:12px;">
            <option value="30" ${state.deskReminder.intervalMin === 30 ? 'selected' : ''}>30 分钟</option>
            <option value="45" ${state.deskReminder.intervalMin === 45 ? 'selected' : ''}>45 分钟</option>
            <option value="50" ${state.deskReminder.intervalMin === 50 ? 'selected' : ''}>50 分钟</option>
          </select>
          <button class="btn btn-xs ${state.deskReminder.enabled ? 'btn-amber' : 'btn-primary'}" id="desk-toggle-btn">
            ${state.deskReminder.enabled ? '暂停提醒' : '开启提醒'}
          </button>
          <button class="btn btn-xs btn-outline" id="desk-quick-2min">2分钟急救</button>
        </div>
      </div>

      <!-- Time Slots -->
      <div class="stack-md">${slotsHtml}</div>

      <!-- Pilates Homework Memo Card -->
      <div class="card">
        <div class="section-header" style="margin-bottom:8px;">
          <div>
            <h3 class="section-title" style="font-size:15.5px;">📝 普拉提私教作业 &amp; 脊柱侧弯备忘</h3>
            <p class="section-sub">记录周二私教老师布置的专属 12° S 弯（胸右腰左）凹侧呼吸与动作要点</p>
          </div>
          <span class="badge badge-blue">自动保存</span>
        </div>
        <textarea class="textarea" id="pilates-memo-input" placeholder="记下老师强调的呼吸方向、骨盆中立位提示或家庭作业...">${escapeHtml(state.pilatesMemo || '')}</textarea>
      </div>
    </div>
  `;

  updateDeskBadgeUI();

  // Bind interactive petting on Langlang & Bobo
  const petLangBtn = el.querySelector('#pet-langlang-btn');
  if (petLangBtn) {
    petLangBtn.addEventListener('click', (e) => {
      petLangBtn.classList.remove('cat-pet-bounce');
      void petLangBtn.offsetWidth;
      petLangBtn.classList.add('cat-pet-bounce');
      const quote = petCatInteractive('langlang', e);
      heroTempMood = { cat: 'langlang', text: quote, until: Date.now() + 3600 };
      renderTodayTab();
    });
  }
  const petBoboBtn = el.querySelector('#pet-bobo-btn');
  if (petBoboBtn) {
    petBoboBtn.addEventListener('click', (e) => {
      petBoboBtn.classList.remove('cat-pet-bounce');
      void petBoboBtn.offsetWidth;
      petBoboBtn.classList.add('cat-pet-bounce');
      const quote = petCatInteractive('bobo', e);
      heroTempMood = { cat: 'bobo', text: quote, until: Date.now() + 3600 };
      renderTodayTab();
    });
  }

  // Bind events
  el.querySelectorAll('[data-select-dow]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedTodayDow = Number(btn.dataset.selectDow);
      renderTodayTab();
    });
  });

  el.querySelectorAll('[data-toggle-task]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const taskId = btn.dataset.toggleTask;
      const dk = btn.dataset.dateKey;
      toggleTaskCheckin(selectedTodayDow, dk, taskId, e);
    });
  });

  el.querySelectorAll('[data-launch-timer]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = btn.dataset.launchTimer;
      const taskId = btn.dataset.taskId;
      const title = btn.dataset.taskTitle;
      launchTimerPreset(preset, { dow: selectedTodayDow, dateKey, taskId, title });
    });
  });

  el.querySelectorAll('[data-quick-photo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openPhotoUploadModal('workout', btn.dataset.quickPhoto);
    });
  });

  el.querySelector('#desk-toggle-btn').addEventListener('click', () => toggleDeskReminder());
  el.querySelector('#desk-interval-select').addEventListener('change', (e) => {
    toggleDeskReminder(Number(e.target.value));
  });
  el.querySelector('#desk-quick-2min').addEventListener('click', () => {
    launchTimerPreset('routine-desk', null);
  });

  const memoInput = el.querySelector('#pilates-memo-input');
  memoInput.addEventListener('input', (e) => {
    state.pilatesMemo = e.target.value;
    saveState(state);
  });
}

function toggleTaskCheckin(dow, dateKey, taskId, clickEvent) {
  const dayPlan = state.weeklyPlan[dow] || { tasks: [] };
  const task = dayPlan.tasks.find((t) => t.id === taskId);
  if (!task) return;
  if (!state.checkins[dateKey]) state.checkins[dateKey] = {};
  if (state.checkins[dateKey][taskId]) {
    delete state.checkins[dateKey][taskId];
    if (Object.keys(state.checkins[dateKey]).length === 0) delete state.checkins[dateKey];
    showToast('已取消打卡记录');
  } else {
    state.checkins[dateKey][taskId] = {
      doneAt: new Date().toISOString(),
      duration: task.duration || 15,
      title: task.title
    };
    playSuccessChord();
    if (clickEvent && typeof clickEvent.clientX === 'number') {
      spawnCatParticles(clickEvent.clientX, clickEvent.clientY, ['🐾', '✨', '💚', '⭐'], 9);
    }
    const prog = getDayProgress(dow, dateKey);
    if (prog.total > 0 && prog.done === prog.total) {
      heroTempMood = { cat: 'both', text: '🎉 今日全部打卡达成！浪浪和波波原地蹦迪为你欢呼！', until: Date.now() + 4500 };
      showToast('🎉 今日全部完成！浪浪和波波为你疯狂打 Call！');
    } else {
      heroTempMood = { cat: 'both', text: `🐾 盖上猫爪印！「${task.title.slice(0, 14)}」完成，继续保持节奏！`, until: Date.now() + 3200 };
      showToast(`🐾 打卡成功！波波记录下「${task.title.slice(0, 12)}」啦`);
    }
  }
  saveState(state);
  renderTodayTab();
}

/* ==========================================================================
   TAB 2: WEEKLY PLAN MANAGER (Fixed Schedule + Manual Tweaking)
   ========================================================================== */

function renderPlanTab() {
  const el = document.getElementById('tab-plan');

  let bodyHtml = '';
  if (planViewMode === 'matrix') {
    bodyHtml = `
      <div class="week-matrix">
        ${ORDERED_DAYS.map((dow) => {
          const dp = state.weeklyPlan[dow] || { isRest: false, tasks: [] };
          const totalMin = (dp.tasks || []).reduce((s, t) => s + Number(t.duration || 0), 0);
          return `
            <div class="plan-day-card">
              <div class="row-between">
                <div class="row-wrap">
                  <strong style="font-size:15px;">${DAY_NAMES[dow]}</strong>
                  ${dp.isRest ? '<span class="badge badge-sage">恢复日</span>' : `<span class="badge badge-neutral tabular">${totalMin} 分钟</span>`}
                </div>
                <button class="btn btn-xs btn-soft" data-jump-edit-day="${dow}">微调</button>
              </div>
              <div class="stack-sm">
                ${(dp.tasks || []).length ? dp.tasks.map((t) => {
                  const slotObj = TIME_SLOTS.find((s) => s.id === t.slot) || TIME_SLOTS[0];
                  const cat = CATEGORIES[t.category] || CATEGORIES.posture;
                  return `
                    <div class="plan-task-row">
                      <div class="plan-task-info">
                        <div class="row-wrap" style="margin-bottom:3px;">
                          <span style="font-size:11px;color:var(--ink-secondary);">${slotObj.icon} ${escapeHtml(t.time || slotObj.range)}</span>
                          <span class="badge ${cat.badge}">${cat.label}</span>
                        </div>
                        <div style="font-size:13.5px;font-weight:700;">${escapeHtml(t.title)}</div>
                      </div>
                      <span class="badge badge-neutral tabular">${t.duration}m</span>
                    </div>
                  `;
                }).join('') : '<div class="empty-state" style="padding:12px;">暂无任务</div>'}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  } else {
    const dp = state.weeklyPlan[selectedPlanDow] || { isRest: false, tasks: [] };
    const dayTabs = ORDERED_DAYS.map((dow) => `
      <button class="day-pill ${dow === selectedPlanDow ? 'active' : ''}" data-plan-dow="${dow}">
        <span class="day-pill-name">${DAY_NAMES[dow]}</span>
        <span style="font-size:10px;opacity:0.75;" class="tabular">${(state.weeklyPlan[dow]?.tasks || []).length}项</span>
      </button>
    `).join('');

    const slotsEditHtml = TIME_SLOTS.map((slot) => {
      const slotTasks = (dp.tasks || []).filter((t) => t.slot === slot.id);
      return `
        <div class="card card-sm">
          <div class="row-between" style="margin-bottom:10px;">
            <div class="row-wrap">
              <span>${slot.icon}</span>
              <strong style="font-size:14px;">${slot.label}</strong>
              <span class="slot-time tabular">${slot.range}</span>
            </div>
            <button class="btn btn-xs btn-soft" data-add-task-slot="${slot.id}">+ 添加</button>
          </div>
          <div class="stack-sm">
            ${slotTasks.length ? slotTasks.map((t) => {
              const cat = CATEGORIES[t.category] || CATEGORIES.posture;
              return `
                <div class="plan-task-row">
                  <div class="plan-task-info">
                    <div class="row-wrap" style="margin-bottom:4px;">
                      <span class="badge ${cat.badge}">${cat.label}</span>
                      <span class="badge badge-neutral tabular">${escapeHtml(t.time || '')} · ${t.duration}分钟</span>
                    </div>
                    <div style="font-size:14px;font-weight:700;">${escapeHtml(t.title)}</div>
                    ${t.tip ? `<div style="font-size:12px;color:var(--ink-secondary);margin-top:4px;">${escapeHtml(t.tip)}</div>` : ''}
                  </div>
                  <div class="plan-task-btns">
                    <button class="tiny-icon-btn" title="上移" data-move-task="${escapeHtml(t.id)}" data-dir="-1">↑</button>
                    <button class="tiny-icon-btn" title="下移" data-move-task="${escapeHtml(t.id)}" data-dir="1">↓</button>
                    <button class="tiny-icon-btn" title="编辑" data-edit-task="${escapeHtml(t.id)}">✏️</button>
                    <button class="tiny-icon-btn" title="删除" data-del-task="${escapeHtml(t.id)}">🗑️</button>
                  </div>
                </div>
              `;
            }).join('') : '<div class="empty-state" style="padding:12px;">此时段为空，点击右上角「+ 添加」</div>'}
          </div>
        </div>
      `;
    }).join('');

    bodyHtml = `
      <div class="stack-md">
        <div class="day-strip">${dayTabs}</div>
        <div class="card card-sm row-between">
          <div>
            <strong style="font-size:15px;">${DAY_NAMES[selectedPlanDow]}训练安排</strong>
            <div style="font-size:12px;color:var(--ink-secondary);">你可以自由调整时长、时段、视频链接与体态避坑提醒</div>
          </div>
          <div class="row-wrap">
            <button class="btn btn-xs ${dp.isRest ? 'btn-sage' : 'btn-outline'}" id="toggle-rest-day-btn">
              ${dp.isRest ? '✓ 已设为恢复日' : '设为恢复日'}
            </button>
            <button class="btn btn-xs btn-primary" id="plan-add-new-btn">+ 新增训练</button>
          </div>
        </div>
        ${slotsEditHtml}
      </div>
    `;
  }

  el.innerHTML = `
    <div class="stack-md">
      <div class="section-header" style="margin-bottom:0;">
        <div>
          <h2 class="section-title">📅 每周训练计划管理</h2>
          <p class="section-sub">已固定你的普拉提、芭蕾、早间有氧与晚间足弓/开胯节奏，随时手动微调</p>
        </div>
        <div class="row-wrap">
          <button class="btn btn-xs ${planViewMode === 'day' ? 'btn-primary' : 'btn-soft'}" id="mode-day-btn">单日精调</button>
          <button class="btn btn-xs ${planViewMode === 'matrix' ? 'btn-primary' : 'btn-soft'}" id="mode-matrix-btn">七日总览</button>
          <button class="btn btn-xs btn-danger-soft" id="reset-plan-btn">恢复默认</button>
        </div>
      </div>
      ${bodyHtml}
    </div>
  `;

  el.querySelector('#mode-day-btn').addEventListener('click', () => { planViewMode = 'day'; renderPlanTab(); });
  el.querySelector('#mode-matrix-btn').addEventListener('click', () => { planViewMode = 'matrix'; renderPlanTab(); });
  el.querySelector('#reset-plan-btn').addEventListener('click', () => {
    if (confirm('确定将周一至周日课表恢复为初始推荐方案吗？（已打卡记录和照片不会丢失）')) {
      state.weeklyPlan = deepClone(DEFAULT_WEEKLY_PLAN);
      saveState(state);
      renderPlanTab();
      showToast('已恢复默认体态训练周计划 ✨');
    }
  });

  el.querySelectorAll('[data-jump-edit-day]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedPlanDow = Number(btn.dataset.jumpEditDay);
      planViewMode = 'day';
      renderPlanTab();
    });
  });

  el.querySelectorAll('[data-plan-dow]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedPlanDow = Number(btn.dataset.planDow);
      renderPlanTab();
    });
  });

  const restBtn = el.querySelector('#toggle-rest-day-btn');
  if (restBtn) {
    restBtn.addEventListener('click', () => {
      state.weeklyPlan[selectedPlanDow].isRest = !state.weeklyPlan[selectedPlanDow].isRest;
      saveState(state);
      renderPlanTab();
      showToast(state.weeklyPlan[selectedPlanDow].isRest ? `${DAY_NAMES[selectedPlanDow]}已标记为主动恢复日` : `已取消恢复日标记`);
    });
  }

  const addNewBtn = el.querySelector('#plan-add-new-btn');
  if (addNewBtn) addNewBtn.addEventListener('click', () => openTaskEditorModal(selectedPlanDow, null, 'morning'));

  el.querySelectorAll('[data-add-task-slot]').forEach((btn) => {
    btn.addEventListener('click', () => openTaskEditorModal(selectedPlanDow, null, btn.dataset.addTaskSlot));
  });

  el.querySelectorAll('[data-edit-task]').forEach((btn) => {
    btn.addEventListener('click', () => openTaskEditorModal(selectedPlanDow, btn.dataset.editTask));
  });

  el.querySelectorAll('[data-del-task]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.delTask;
      if (confirm('确认从计划中删除这项训练吗？')) {
        state.weeklyPlan[selectedPlanDow].tasks = state.weeklyPlan[selectedPlanDow].tasks.filter((t) => t.id !== id);
        saveState(state);
        renderPlanTab();
        showToast('已删除该训练项');
      }
    });
  });

  el.querySelectorAll('[data-move-task]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.moveTask;
      const dir = Number(btn.dataset.dir);
      const tasks = state.weeklyPlan[selectedPlanDow].tasks;
      const idx = tasks.findIndex((t) => t.id === id);
      if (idx < 0) return;
      const targetSlot = tasks[idx].slot;
      // Find sibling index in same slot
      let swapIdx = -1;
      for (let i = idx + dir; i >= 0 && i < tasks.length; i += dir) {
        if (tasks[i].slot === targetSlot) { swapIdx = i; break; }
      }
      if (swapIdx >= 0) {
        [tasks[idx], tasks[swapIdx]] = [tasks[swapIdx], tasks[idx]];
        saveState(state);
        renderPlanTab();
      }
    });
  });
}

function openTaskEditorModal(dow, taskId, defaultSlot = 'morning') {
  const tasks = state.weeklyPlan[dow]?.tasks || [];
  const existing = taskId ? tasks.find((t) => t.id === taskId) : null;
  const formVal = existing || {
    title: '',
    slot: defaultSlot,
    time: defaultSlot === 'morning' ? '08:30' : defaultSlot === 'noon' ? '12:30' : '22:30',
    category: 'posture',
    duration: 20,
    tip: '',
    videoUrl: '',
    timerPreset: 'countdown-20'
  };

  const catOptions = Object.entries(CATEGORIES).map(([k, v]) =>
    `<option value="${k}" ${formVal.category === k ? 'selected' : ''}>${v.label}</option>`
  ).join('');

  const slotOptions = TIME_SLOTS.map((s) =>
    `<option value="${s.id}" ${formVal.slot === s.id ? 'selected' : ''}>${s.icon} ${s.label} (${s.range})</option>`
  ).join('');

  const timerOptions = [
    { id: '', label: '按时长自动倒计时' },
    ...GUIDED_ROUTINES.map((r) => ({ id: r.id, label: `分步引导：${r.name}` }))
  ].map((o) => `<option value="${o.id}" ${formVal.timerPreset === o.id ? 'selected' : ''}>${o.label}</option>`).join('');

  openModal(existing ? `微调${DAY_NAMES[dow]}训练项` : `新增${DAY_NAMES[dow]}训练项`, `
    <form class="stack-sm" id="task-editor-form">
      <div class="field">
        <label>训练名称 *</label>
        <input class="input" name="title" required value="${escapeHtml(formVal.title)}" placeholder="例如：弹力带美背训练 / 欧阳春晓足弓" />
      </div>
      <div class="grid-2">
        <div class="field">
          <label>所属时段</label>
          <select class="select" name="slot">${slotOptions}</select>
        </div>
        <div class="field">
          <label>具体时间</label>
          <input class="input" name="time" value="${escapeHtml(formVal.time)}" placeholder="例如：08:30 – 09:00" />
        </div>
      </div>
      <div class="grid-2">
        <div class="field">
          <label>训练分类</label>
          <select class="select" name="category">${catOptions}</select>
        </div>
        <div class="field">
          <label>预计时长（分钟）</label>
          <input class="input" type="number" min="1" max="180" name="duration" value="${Number(formVal.duration || 20)}" />
        </div>
      </div>
      <div class="field">
        <label>关联计时模式</label>
        <select class="select" name="timerPreset">${timerOptions}</select>
      </div>
      <div class="field">
        <label>外链跟练视频（选填，支持 B 站/小红书链接）</label>
        <input class="input" type="url" name="videoUrl" value="${escapeHtml(formVal.videoUrl || '')}" placeholder="https://..." />
      </div>
      <div class="field">
        <label>动作要点 / 脊柱侧弯提示（选填）</label>
        <textarea class="textarea" name="tip" placeholder="例如：核心收紧不塌腰，感受中下斜方肌发力...">${escapeHtml(formVal.tip || '')}</textarea>
      </div>
      <div class="row-wrap" style="justify-content:flex-end;margin-top:6px;">
        <button type="button" class="btn btn-soft" id="cancel-task-edit">取消</button>
        <button type="submit" class="btn btn-primary">保存计划</button>
      </div>
    </form>
  `, (body) => {
    body.querySelector('#cancel-task-edit').addEventListener('click', closeModal);
    body.querySelector('#task-editor-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const duration = Math.max(1, Number(fd.get('duration') || 20));
      const preset = fd.get('timerPreset') || `countdown-${duration}`;
      const newObj = {
        id: existing ? existing.id : `task-${Date.now()}`,
        title: String(fd.get('title')).trim(),
        slot: fd.get('slot'),
        time: String(fd.get('time') || '').trim(),
        category: fd.get('category'),
        duration,
        tip: String(fd.get('tip') || '').trim(),
        videoUrl: String(fd.get('videoUrl') || '').trim(),
        timerPreset: preset
      };
      if (existing) {
        const idx = state.weeklyPlan[dow].tasks.findIndex((t) => t.id === existing.id);
        state.weeklyPlan[dow].tasks[idx] = newObj;
      } else {
        state.weeklyPlan[dow].tasks.push(newObj);
      }
      saveState(state);
      closeModal();
      renderPlanTab();
      showToast(existing ? '训练项已更新 ✨' : '已加入周计划 ✨');
    });
  });
}

/* ==========================================================================
   TAB 3: WORKOUT TIMER (Guided Interval / Countdown / Stopwatch)
   ========================================================================== */

let timerState = {
  mode: 'guided', // 'guided' | 'countdown' | 'stopwatch'
  running: false,
  intervalId: null,
  linkedTask: null, // { dow, dateKey, taskId, title }
  // Guided mode
  routineId: 'routine-upper',
  stepIndex: 0,
  inRest: false,
  remainingSec: GUIDED_ROUTINES[0].steps[0].seconds,
  totalStepSec: GUIDED_ROUTINES[0].steps[0].seconds,
  // Countdown mode
  countdownMinutes: 30,
  countdownRemaining: 30 * 60,
  // Stopwatch mode
  elapsedSec: 0
};

function getActiveRoutine() {
  return GUIDED_ROUTINES.find((r) => r.id === timerState.routineId) || GUIDED_ROUTINES[0];
}

function stopTimerInterval() {
  if (timerState.intervalId) {
    clearInterval(timerState.intervalId);
    timerState.intervalId = null;
  }
  timerState.running = false;
  releaseWakeLock();
}

function loadGuidedRoutine(routineId) {
  stopTimerInterval();
  timerState.mode = 'guided';
  timerState.routineId = routineId;
  const r = getActiveRoutine();
  timerState.stepIndex = 0;
  timerState.inRest = false;
  timerState.remainingSec = r.steps[0].seconds;
  timerState.totalStepSec = r.steps[0].seconds;
}

function loadCountdownMinutes(mins) {
  stopTimerInterval();
  timerState.mode = 'countdown';
  timerState.countdownMinutes = Math.max(1, Number(mins || 20));
  timerState.countdownRemaining = timerState.countdownMinutes * 60;
}

function launchTimerPreset(preset, linkedTask) {
  timerState.linkedTask = linkedTask || null;
  if (preset && preset.startsWith('routine-')) {
    loadGuidedRoutine(preset);
  } else if (preset && preset.startsWith('countdown-')) {
    const mins = Number(preset.replace('countdown-', '')) || 20;
    loadCountdownMinutes(mins);
  } else {
    loadCountdownMinutes(20);
  }
  switchTab('timer');
}

function startOrPauseTimer() {
  if (timerState.running) {
    stopTimerInterval();
    renderTimerTab();
    return;
  }
  timerState.running = true;
  requestWakeLock();
  playTone(620, 0.1, 'sine', 0.1);
  timerState.intervalId = setInterval(timerTick, 1000);
  renderTimerTab();
}

function timerTick() {
  if (timerState.mode === 'guided') {
    timerState.remainingSec--;
    if (timerState.remainingSec > 0 && timerState.remainingSec <= 3) {
      playTone(540, 0.08, 'sine', 0.09);
    }
    if (timerState.remainingSec <= 0) {
      const r = getActiveRoutine();
      const step = r.steps[timerState.stepIndex];
      if (!timerState.inRest && step.rest > 0) {
        // Enter rest
        timerState.inRest = true;
        timerState.remainingSec = step.rest;
        timerState.totalStepSec = step.rest;
        playTone(760, 0.18, 'triangle', 0.12);
        if (activeTab === 'timer') renderTimerTab();
        return;
      } else {
        // Next step
        if (timerState.stepIndex + 1 < r.steps.length) {
          timerState.stepIndex++;
          timerState.inRest = false;
          timerState.remainingSec = r.steps[timerState.stepIndex].seconds;
          timerState.totalStepSec = r.steps[timerState.stepIndex].seconds;
          playTone(660, 0.18, 'triangle', 0.12);
          if (activeTab === 'timer') renderTimerTab();
          return;
        } else {
          onTimerFinished(r.name);
          return;
        }
      }
    }
  } else if (timerState.mode === 'countdown') {
    timerState.countdownRemaining--;
    if (timerState.countdownRemaining > 0 && timerState.countdownRemaining <= 3) {
      playTone(540, 0.08, 'sine', 0.09);
    }
    if (timerState.countdownRemaining <= 0) {
      onTimerFinished(`${timerState.countdownMinutes} 分钟跟练倒计时`);
      return;
    }
  } else {
    timerState.elapsedSec++;
  }
  if (activeTab === 'timer') renderTimerLiveDisplay();
}

function onTimerFinished(label) {
  stopTimerInterval();
  playSuccessChord();
  renderTimerTab();
  const linked = timerState.linkedTask;
  openModal('训练完成！浪浪和波波为你蹦迪鼓掌 🎉', `
    <div class="stack-md" style="text-align:center;">
      <div style="display:flex;justify-content:center;gap:6px;">
        ${renderLanglangSVG('celebrate', 112)}
        ${renderBoboSVG('celebrate', 112)}
      </div>
      <div>
        <h4 style="margin:0 0 6px;font-size:18px;">太棒啦！「${escapeHtml(label)}」已完成</h4>
        <p style="margin:0;font-size:13.5px;color:var(--ink-secondary);">浪浪冰蓝大眼写满满意，波波挥舞绿逗猫棒撒花！记得喝点温水感受肩背舒展～</p>
      </div>
      <div class="row-wrap" style="justify-content:center;">
        ${linked ? `<button class="btn btn-sage" id="timer-done-checkin">✓ 勾选「${escapeHtml(linked.title.slice(0, 12))}」已打卡</button>` : ''}
        <button class="btn btn-primary" id="timer-done-photo">📸 拍一张运动打卡照</button>
        <button class="btn btn-soft" id="timer-done-close">好哒</button>
      </div>
    </div>
  `, (body) => {
    const ck = body.querySelector('#timer-done-checkin');
    if (ck && linked) {
      ck.addEventListener('click', () => {
        if (!state.checkins[linked.dateKey]) state.checkins[linked.dateKey] = {};
        if (!state.checkins[linked.dateKey][linked.taskId]) {
          toggleTaskCheckin(linked.dow, linked.dateKey, linked.taskId);
        }
        closeModal();
      });
    }
    body.querySelector('#timer-done-photo').addEventListener('click', () => {
      closeModal();
      openPhotoUploadModal('workout', linked ? linked.title : label);
    });
    body.querySelector('#timer-done-close').addEventListener('click', closeModal);
  });
}

function renderTimerLiveDisplay() {
  const clockEl = document.getElementById('timer-clock-val');
  const progEl = document.getElementById('timer-progress-circle');
  const phaseEl = document.getElementById('timer-phase-badge');
  const moveEl = document.getElementById('timer-move-title');
  const cueEl = document.getElementById('timer-move-cue');
  const metaEl = document.getElementById('timer-step-meta');
  if (!clockEl || !progEl) return;

  const circ = 2 * Math.PI * 98;
  let ratio = 1;

  if (timerState.mode === 'guided') {
    const r = getActiveRoutine();
    const step = r.steps[timerState.stepIndex];
    const nextStep = r.steps[timerState.stepIndex + 1];
    clockEl.textContent = formatMinSec(timerState.remainingSec);
    ratio = timerState.totalStepSec ? timerState.remainingSec / timerState.totalStepSec : 0;
    phaseEl.textContent = timerState.inRest ? '组间放松呼吸' : '保持专注发力';
    phaseEl.classList.toggle('is-rest', timerState.inRest);
    progEl.classList.toggle('is-rest', timerState.inRest);
    moveEl.textContent = timerState.inRest
      ? (nextStep ? `即将进入：${nextStep.name}` : '最后调整呼吸')
      : step.name;
    cueEl.textContent = timerState.inRest
      ? '波波提示：趁休息抖抖肩膀、顺畅呼吸，准备好进入下一组～'
      : `🐾 浪浪监工要点：${step.cue}`;
    metaEl.textContent = `第 ${timerState.stepIndex + 1} / ${r.steps.length} 组`;

    document.querySelectorAll('.routine-step').forEach((row, idx) => {
      row.classList.toggle('current', idx === timerState.stepIndex);
      row.classList.toggle('done', idx < timerState.stepIndex);
    });
  } else if (timerState.mode === 'countdown') {
    clockEl.textContent = formatMinSec(timerState.countdownRemaining);
    ratio = timerState.countdownRemaining / (timerState.countdownMinutes * 60);
    phaseEl.textContent = timerState.running ? '跟练进行中' : '准备就绪';
    phaseEl.classList.remove('is-rest');
    progEl.classList.remove('is-rest');
    moveEl.textContent = timerState.linkedTask ? timerState.linkedTask.title : `${timerState.countdownMinutes} 分钟有氧 / 视频跟练`;
    cueEl.textContent = '🐾 波波陪练中：保持呼吸均匀、核心微收、抬头平视前方，不跟别人比只和自己比！';
    metaEl.textContent = `目标 ${timerState.countdownMinutes} 分钟`;
  } else {
    clockEl.textContent = formatMinSec(timerState.elapsedSec);
    ratio = ((timerState.elapsedSec % 60) / 60) || 1;
    phaseEl.textContent = timerState.running ? '自由计时中' : '自由正计时';
    phaseEl.classList.remove('is-rest');
    progEl.classList.remove('is-rest');
    moveEl.textContent = '自由拉伸 / 普拉提复盘计时';
    cueEl.textContent = '🐾 浪浪陪着你：慢慢找肌肉控制感，做完可以一键拍照留档。';
    metaEl.textContent = '不限时自由模式';
  }

  progEl.setAttribute('stroke-dasharray', circ.toFixed(1));
  progEl.setAttribute('stroke-dashoffset', (circ * (1 - Math.max(0, Math.min(1, ratio)))).toFixed(1));
}

function renderTimerTab() {
  const el = document.getElementById('tab-timer');
  const activeR = getActiveRoutine();

  let selectorHtml = '';
  if (timerState.mode === 'guided') {
    selectorHtml = `
      <div class="row-wrap" style="justify-content:center;margin-bottom:12px;">
        ${GUIDED_ROUTINES.map((r) => `
          <button class="filter-pill ${r.id === timerState.routineId ? 'active' : ''}" data-pick-routine="${r.id}">
            ${escapeHtml(r.name)}
          </button>
        `).join('')}
      </div>
    `;
  } else if (timerState.mode === 'countdown') {
    selectorHtml = `
      <div class="row-wrap" style="justify-content:center;margin-bottom:12px;">
        ${[10, 15, 18, 25, 30, 35, 40].map((m) => `
          <button class="filter-pill tabular ${timerState.countdownMinutes === m ? 'active' : ''}" data-pick-mins="${m}">
            ${m} 分钟
          </button>
        `).join('')}
        <button class="filter-pill" id="custom-min-btn">自定义</button>
      </div>
    `;
  }

  const stepsListHtml = timerState.mode === 'guided' ? `
    <div class="card">
      <div class="row-between" style="margin-bottom:4px;">
        <strong style="font-size:14.5px;">📋 本套动作序列（${escapeHtml(activeR.tag)}）</strong>
        <span class="badge badge-blue">${activeR.steps.length} 步</span>
      </div>
      <div class="routine-step-list">
        ${activeR.steps.map((s, idx) => `
          <div class="routine-step ${idx === timerState.stepIndex ? 'current' : idx < timerState.stepIndex ? 'done' : ''}" data-jump-step="${idx}" style="cursor:pointer;">
            <span>${idx + 1}. ${escapeHtml(s.name)}</span>
            <span class="badge badge-neutral tabular">${s.seconds}s${s.rest ? ` / 休${s.rest}s` : ''}</span>
          </div>
        `).join('')}
      </div>
    </div>
  ` : '';

  el.innerHTML = `
    <div class="stack-md">
      <div class="section-header" style="margin-bottom:0;">
        <div>
          <h2 class="section-title">⏱️ 跟练计时器</h2>
          <p class="section-sub">带柔和提示音与防息屏支持，专注动作质量不数秒</p>
        </div>
        <button class="btn btn-xs ${soundEnabled ? 'btn-soft' : 'btn-danger-soft'}" id="toggle-sound-btn">
          ${soundEnabled ? '🔊 提示音开' : '🔇 已静音'}
        </button>
      </div>

      <div class="segment-tabs">
        <button class="segment-btn ${timerState.mode === 'guided' ? 'active' : ''}" data-timer-mode="guided">动作组间跟练</button>
        <button class="segment-btn ${timerState.mode === 'countdown' ? 'active' : ''}" data-timer-mode="countdown">有氧 / 倒计时</button>
        <button class="segment-btn ${timerState.mode === 'stopwatch' ? 'active' : ''}" data-timer-mode="stopwatch">自由正计时</button>
      </div>

      <div class="timer-stage">
        <div class="timer-cartoon-arena">
          <div class="timer-arena-cats">
            ${timerState.running
              ? (timerState.mode === 'guided' && timerState.inRest
                  ? renderLanglangSVG('breathe', 88)
                  : timerState.mode === 'countdown'
                  ? renderBoboSVG('cardio', 88)
                  : `${renderLanglangSVG('wall_angel', 78)}${renderBoboSVG('wall_angel', 78)}`)
              : `${renderLanglangSVG('supervise', 76)}${renderBoboSVG('cheer', 76)}`}
          </div>
          <div>
            <div style="font-size:14px;font-weight:800;">
              ${timerState.running
                ? (timerState.mode === 'guided' && timerState.inRest
                    ? '浪浪带你同步慢呼吸放松中…'
                    : timerState.mode === 'countdown'
                    ? '波波正在活力踏步陪你燃脂！'
                    : '浪浪 & 波波同步举爪跟你做体态拉伸！')
                : '浪浪在太空舱等你按下开始键～'}
            </div>
            <div style="font-size:12px;color:var(--ink-secondary);margin-top:2px;">
              ${timerState.linkedTask ? `已关联今日任务：${escapeHtml(timerState.linkedTask.title)}` : '动作和动画实时同步，练完可一键打卡传照'}
            </div>
            ${timerState.running && timerState.mode === 'guided' && timerState.inRest
              ? '<span class="breathe-cue-pill">🫧 跟着光环：缓慢吸气展开肋骨 → 吐气沉肩</span>'
              : ''}
          </div>
        </div>

        ${selectorHtml}

        <div class="timer-circle-wrap">
          <svg class="timer-svg" width="224" height="224" viewBox="0 0 224 224">
            <circle class="timer-track" cx="112" cy="112" r="98"></circle>
            <circle class="timer-progress" id="timer-progress-circle" cx="112" cy="112" r="98"></circle>
          </svg>
          <div class="timer-center">
            <span class="timer-phase-tag" id="timer-phase-badge">准备就绪</span>
            <div class="timer-clock tabular" id="timer-clock-val">00:00</div>
            <div class="timer-step-meta tabular" id="timer-step-meta"></div>
          </div>
        </div>

        <div class="timer-move-name" id="timer-move-title"></div>
        <div class="timer-move-cue" id="timer-move-cue"></div>

        <div class="timer-controls">
          ${timerState.mode === 'guided' ? `<button class="btn btn-soft" id="timer-prev-btn">⏮ 上一组</button>` : ''}
          <button class="btn btn-lg ${timerState.running ? 'btn-amber' : 'btn-primary'}" id="timer-play-btn" style="min-width:136px;">
            ${timerState.running ? '⏸ 暂停' : '▶ 开始跟练'}
          </button>
          ${timerState.mode === 'guided' ? `<button class="btn btn-soft" id="timer-next-btn">下一组 ⏭</button>` : ''}
          <button class="btn btn-outline" id="timer-reset-btn">↺ 重置</button>
          ${timerState.mode === 'stopwatch' && timerState.elapsedSec > 0 ? `<button class="btn btn-sage" id="timer-finish-sw">✓ 结束并记录</button>` : ''}
        </div>
      </div>

      ${stepsListHtml}
    </div>
  `;

  renderTimerLiveDisplay();

  el.querySelector('#toggle-sound-btn').addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    if (soundEnabled) playTone(660, 0.1, 'sine', 0.1);
    renderTimerTab();
  });

  el.querySelectorAll('[data-timer-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      stopTimerInterval();
      timerState.mode = btn.dataset.timerMode;
      renderTimerTab();
    });
  });

  el.querySelectorAll('[data-pick-routine]').forEach((btn) => {
    btn.addEventListener('click', () => {
      loadGuidedRoutine(btn.dataset.pickRoutine);
      renderTimerTab();
    });
  });

  el.querySelectorAll('[data-pick-mins]').forEach((btn) => {
    btn.addEventListener('click', () => {
      loadCountdownMinutes(Number(btn.dataset.pickMins));
      renderTimerTab();
    });
  });

  const customMinBtn = el.querySelector('#custom-min-btn');
  if (customMinBtn) {
    customMinBtn.addEventListener('click', () => {
      const m = prompt('输入倒计时分钟数（1–120）：', String(timerState.countdownMinutes));
      if (m && Number(m) > 0) {
        loadCountdownMinutes(Math.min(120, Number(m)));
        renderTimerTab();
      }
    });
  }

  el.querySelector('#timer-play-btn').addEventListener('click', startOrPauseTimer);
  el.querySelector('#timer-reset-btn').addEventListener('click', () => {
    if (timerState.mode === 'guided') loadGuidedRoutine(timerState.routineId);
    else if (timerState.mode === 'countdown') loadCountdownMinutes(timerState.countdownMinutes);
    else { stopTimerInterval(); timerState.elapsedSec = 0; }
    renderTimerTab();
  });

  const prevBtn = el.querySelector('#timer-prev-btn');
  if (prevBtn) {
    prevBtn.addEventListener('click', () => {
      const r = getActiveRoutine();
      timerState.stepIndex = Math.max(0, timerState.stepIndex - 1);
      timerState.inRest = false;
      timerState.remainingSec = r.steps[timerState.stepIndex].seconds;
      timerState.totalStepSec = r.steps[timerState.stepIndex].seconds;
      renderTimerTab();
    });
  }

  const nextBtn = el.querySelector('#timer-next-btn');
  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      const r = getActiveRoutine();
      if (timerState.stepIndex + 1 < r.steps.length) {
        timerState.stepIndex++;
        timerState.inRest = false;
        timerState.remainingSec = r.steps[timerState.stepIndex].seconds;
        timerState.totalStepSec = r.steps[timerState.stepIndex].seconds;
        renderTimerTab();
      } else {
        onTimerFinished(r.name);
      }
    });
  }

  const finishSw = el.querySelector('#timer-finish-sw');
  if (finishSw) {
    finishSw.addEventListener('click', () => {
      onTimerFinished(`自由训练 ${Math.max(1, Math.round(timerState.elapsedSec / 60))} 分钟`);
    });
  }

  el.querySelectorAll('[data-jump-step]').forEach((row) => {
    row.addEventListener('click', () => {
      const idx = Number(row.dataset.jumpStep);
      const r = getActiveRoutine();
      timerState.stepIndex = idx;
      timerState.inRest = false;
      timerState.remainingSec = r.steps[idx].seconds;
      timerState.totalStepSec = r.steps[idx].seconds;
      renderTimerTab();
    });
  });
}

/* ==========================================================================
   TAB 4: WORKOUT MARKET (运动市场 · 高赞有氧/无氧/体态学习视频库)
   ========================================================================== */

function renderMarketTab() {
  const el = document.getElementById('tab-market');
  const allItems = getAllMarketItems();
  const q = marketFilter.search.trim().toLowerCase();

  const filtered = allItems.filter((item) => {
    if (marketFilter.category !== 'all' && item.category !== marketFilter.category) return false;
    if (marketFilter.beginnerOnly && !item.beginnerFriendly) return false;
    if (marketFilter.noJumpOnly && !item.noJump) return false;
    if (marketFilter.favOnly && !state.favorites.includes(item.id)) return false;
    if (q) {
      const hay = `${item.title} ${item.creator} ${item.target} ${item.desc}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const filterCats = [
    { id: 'all', label: '全部课程' },
    { id: 'cardio', label: '🏃 有氧燃脂' },
    { id: 'anaerobic', label: '💪 无氧塑形' },
    { id: 'posture', label: '🧘 体态与脊柱' },
    { id: 'foot_hip', label: '🩰 足弓与开胯' },
    { id: 'stretch', label: '🌙 拉伸放松' }
  ];

  const cardsHtml = filtered.length ? filtered.map((item) => {
    const cat = CATEGORIES[item.category] || CATEGORIES.posture;
    const isFav = state.favorites.includes(item.id);
    const isCustom = String(item.id).startsWith('custom-');
    return `
      <article class="market-card">
        <div class="market-card-head">
          <div>
            <div class="row-wrap">
              <span class="badge ${cat.badge}">${cat.label}</span>
              <span class="badge badge-neutral tabular">${item.duration} 分钟</span>
              <span class="badge badge-neutral">${escapeHtml(item.difficulty)}</span>
              ${item.noJump ? '<span class="badge badge-sage">无跑跳护脊</span>' : ''}
            </div>
            <h3 class="market-title">${escapeHtml(item.title)}</h3>
            <div class="market-creator">UP主 / 来源：${escapeHtml(item.creator)} · 针对：${escapeHtml(item.target)}</div>
          </div>
          <button class="fav-btn ${isFav ? 'active' : ''}" data-toggle-fav="${escapeHtml(item.id)}" aria-label="收藏">
            ${isFav ? '♥' : '♡'}
          </button>
        </div>
        <p class="market-desc">${escapeHtml(item.desc)}</p>
        ${item.safety ? `<div class="market-safety">🐾 体态/侧弯适配：${escapeHtml(item.safety)}</div>` : ''}
        <div class="row-wrap" style="margin-top:auto;padding-top:4px;">
          <a class="btn btn-xs btn-primary" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">🎬 B站高赞直达 ↗</a>
          <button class="btn btn-xs btn-amber" data-add-market-to-plan="${escapeHtml(item.id)}">+ 加入周计划</button>
          <button class="btn btn-xs btn-soft" data-market-timer="${item.duration}" data-market-title="${escapeHtml(item.title)}">⏱️ 计时</button>
          ${isCustom ? `<button class="btn btn-xs btn-danger-soft" data-del-custom-market="${escapeHtml(item.id)}">删除</button>` : ''}
        </div>
      </article>
    `;
  }).join('') : `<div class="empty-state">没有找到符合条件的课程，试试放宽筛选或点击右上角「+ 收录自己的视频」～</div>`;

  el.innerHTML = `
    <div class="stack-md">
      <div class="section-header" style="margin-bottom:0;">
        <div>
          <h2 class="section-title">🎬 运动市场 · 高赞视频学习库</h2>
          <p class="section-sub">精选有氧、无氧抗阻、上背体态、足弓开胯高赞课程，直达 B 站热门并一键加入你的周计划</p>
        </div>
        <button class="btn btn-xs btn-primary" id="add-custom-video-btn">+ 收录我的视频</button>
      </div>

      <div class="market-cat-banner">
        <div style="flex-shrink:0;">${renderBoboSVG('coach', 72)}</div>
        <div>
          <strong style="font-size:14px;">波波健身买手推荐：</strong>
          <div style="font-size:12.5px;color:var(--ink-secondary);margin-top:2px;">有氧选无跑跳护膝、无氧重点练背和稳髋！看中哪节课点一下「+ 加入周计划」，浪浪会自动帮你排进每日清单 🐾</div>
        </div>
      </div>

      <div class="card card-sm stack-sm">
        <input class="input" id="market-search-input" type="search" value="${escapeHtml(marketFilter.search)}" placeholder="搜课程、UP主或部位（如：欧阳春晓 / Jo姐 / 无氧 / 弹力带 / 驼背）" />
        <div class="filter-scroll">
          ${filterCats.map((c) => `
            <button class="filter-pill ${marketFilter.category === c.id ? 'active' : ''}" data-mk-cat="${c.id}">${c.label}</button>
          `).join('')}
        </div>
        <div class="row-wrap">
          <button class="btn btn-xs ${marketFilter.beginnerOnly ? 'btn-sage' : 'btn-soft'}" id="mk-beginner-btn">🌱 小白友好</button>
          <button class="btn btn-xs ${marketFilter.noJumpOnly ? 'btn-sage' : 'btn-soft'}" id="mk-nojump-btn">🦴 无跑跳/护膝</button>
          <button class="btn btn-xs ${marketFilter.favOnly ? 'btn-amber' : 'btn-soft'}" id="mk-fav-btn">♥ 我的收藏 (${state.favorites.length})</button>
          <span style="font-size:12px;color:var(--ink-muted);margin-left:auto;">共 ${filtered.length} 节可选</span>
        </div>
      </div>

      <div class="market-grid">${cardsHtml}</div>
    </div>
  `;

  el.querySelector('#market-search-input').addEventListener('input', (e) => {
    marketFilter.search = e.target.value;
    renderMarketTab();
  });
  el.querySelectorAll('[data-mk-cat]').forEach((btn) => {
    btn.addEventListener('click', () => { marketFilter.category = btn.dataset.mkCat; renderMarketTab(); });
  });
  el.querySelector('#mk-beginner-btn').addEventListener('click', () => { marketFilter.beginnerOnly = !marketFilter.beginnerOnly; renderMarketTab(); });
  el.querySelector('#mk-nojump-btn').addEventListener('click', () => { marketFilter.noJumpOnly = !marketFilter.noJumpOnly; renderMarketTab(); });
  el.querySelector('#mk-fav-btn').addEventListener('click', () => { marketFilter.favOnly = !marketFilter.favOnly; renderMarketTab(); });

  el.querySelectorAll('[data-toggle-fav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.toggleFav;
      if (state.favorites.includes(id)) {
        state.favorites = state.favorites.filter((x) => x !== id);
        showToast('已取消收藏');
      } else {
        state.favorites.push(id);
        showToast('♥ 已加入我的收藏');
      }
      saveState(state);
      renderMarketTab();
    });
  });

  el.querySelectorAll('[data-add-market-to-plan]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = allItems.find((x) => x.id === btn.dataset.addMarketToPlan);
      if (item) openAddMarketToPlanModal(item);
    });
  });

  el.querySelectorAll('[data-market-timer]').forEach((btn) => {
    btn.addEventListener('click', () => {
      launchTimerPreset(`countdown-${btn.dataset.marketTimer}`, {
        dow: realTodayDow,
        dateKey: formatDateKey(new Date()),
        taskId: `market-${Date.now()}`,
        title: btn.dataset.marketTitle
      });
    });
  });

  el.querySelectorAll('[data-del-custom-market]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.customMarketItems = state.customMarketItems.filter((x) => x.id !== btn.dataset.delCustomMarket);
      saveState(state);
      renderMarketTab();
      showToast('已删除自定义视频');
    });
  });

  el.querySelector('#add-custom-video-btn').addEventListener('click', openCustomVideoModal);
}

function openAddMarketToPlanModal(item) {
  const dayOptions = ORDERED_DAYS.map((dow) =>
    `<option value="${dow}" ${dow === realTodayDow ? 'selected' : ''}>${DAY_NAMES[dow]}</option>`
  ).join('');
  const slotOptions = TIME_SLOTS.map((s) =>
    `<option value="${s.id}" ${s.id === (item.recommendedSlot || 'morning') ? 'selected' : ''}>${s.icon} ${s.label} (${s.range})</option>`
  ).join('');

  openModal('加入我的每周训练计划', `
    <form class="stack-sm" id="add-to-plan-form">
      <div class="card card-sm" style="background:var(--bg-canvas);">
        <strong style="font-size:14px;">${escapeHtml(item.title)}</strong>
        <div style="font-size:12px;color:var(--ink-secondary);margin-top:4px;">预计 ${item.duration} 分钟 · ${escapeHtml(item.creator)}</div>
      </div>
      <div class="grid-2">
        <div class="field">
          <label>安排到星期几</label>
          <select class="select" name="dow">${dayOptions}</select>
        </div>
        <div class="field">
          <label>安排到哪个时段</label>
          <select class="select" name="slot">${slotOptions}</select>
        </div>
      </div>
      <div class="field">
        <label>具体时间备注</label>
        <input class="input" name="time" value="${item.recommendedSlot === 'night' ? '22:30' : item.recommendedSlot === 'noon' ? '12:30' : '08:30'}" />
      </div>
      <div class="row-wrap" style="justify-content:flex-end;margin-top:6px;">
        <button type="button" class="btn btn-soft" id="cancel-add-mk">取消</button>
        <button type="submit" class="btn btn-primary">确认加入计划</button>
      </div>
    </form>
  `, (body) => {
    body.querySelector('#cancel-add-mk').addEventListener('click', closeModal);
    body.querySelector('#add-to-plan-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const dow = Number(fd.get('dow'));
      const slot = fd.get('slot');
      state.weeklyPlan[dow].tasks.push({
        id: `mk-task-${Date.now()}`,
        slot,
        time: String(fd.get('time') || '').trim(),
        title: item.title,
        category: item.category,
        duration: item.duration,
        tip: item.safety || item.desc,
        videoUrl: item.url,
        timerPreset: `countdown-${item.duration}`
      });
      state.weeklyPlan[dow].isRest = false;
      saveState(state);
      closeModal();
      showToast(`🎉 已将「${item.title.slice(0, 12)}」加入${DAY_NAMES[dow]}计划！`);
    });
  });
}

function openCustomVideoModal() {
  const catOptions = Object.entries(CATEGORIES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
  openModal('收录自己的跟练视频', `
    <form class="stack-sm" id="custom-video-form">
      <div class="field">
        <label>视频标题 *</label>
        <input class="input" name="title" required placeholder="例如：欧阳春晓足弓训练 B站直达版" />
      </div>
      <div class="field">
        <label>视频链接 URL *</label>
        <input class="input" type="url" name="url" required placeholder="https://www.bilibili.com/video/BV..." />
      </div>
      <div class="grid-2">
        <div class="field">
          <label>分类</label>
          <select class="select" name="category">${catOptions}</select>
        </div>
        <div class="field">
          <label>时长（分钟）</label>
          <input class="input" type="number" name="duration" value="15" min="1" max="120" />
        </div>
      </div>
      <div class="grid-2">
        <div class="field">
          <label>UP主 / 博主名</label>
          <input class="input" name="creator" placeholder="例如：欧阳春晓 / 周六野" />
        </div>
        <div class="field">
          <label>锻炼部位</label>
          <input class="input" name="target" placeholder="例如：足弓 / 上背 / 核心" />
        </div>
      </div>
      <div class="field">
        <label>简介 / 注意事项</label>
        <textarea class="textarea" name="desc" placeholder="记录为什么喜欢这个视频或自己的跟练感受..."></textarea>
      </div>
      <div class="row-wrap" style="justify-content:flex-end;">
        <button type="button" class="btn btn-soft" id="cancel-cv">取消</button>
        <button type="submit" class="btn btn-primary">保存到运动市场</button>
      </div>
    </form>
  `, (body) => {
    body.querySelector('#cancel-cv').addEventListener('click', closeModal);
    body.querySelector('#custom-video-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const item = {
        id: `custom-${Date.now()}`,
        title: String(fd.get('title')).trim(),
        url: String(fd.get('url')).trim(),
        category: fd.get('category'),
        duration: Number(fd.get('duration') || 15),
        creator: String(fd.get('creator') || '自定义收录').trim(),
        target: String(fd.get('target') || '综合体态').trim(),
        difficulty: '自定义',
        beginnerFriendly: true,
        noJump: true,
        desc: String(fd.get('desc') || '自己收藏的精选跟练视频').trim(),
        safety: '',
        recommendedSlot: 'night'
      };
      state.customMarketItems.unshift(item);
      state.favorites.push(item.id);
      saveState(state);
      closeModal();
      renderMarketTab();
      showToast('已收录到运动市场并自动收藏 ♥');
    });
  });
}

/* ==========================================================================
   TAB 5: ARCHIVE (Heatmap, Body Trend Chart, Before/After Slider, Photo Feed)
   ========================================================================== */

function buildHeatmapHtml() {
  const cells = [];
  const today = new Date();
  // 12 weeks = 84 days ending today
  const start = new Date(today);
  start.setDate(today.getDate() - 83);
  for (let i = 0; i < 84; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const key = formatDateKey(d);
    const count = Object.keys(state.checkins[key] || {}).length;
    const lvl = count === 0 ? '' : count === 1 ? 'l1' : count === 2 ? 'l2' : count === 3 ? 'l3' : 'l4';
    cells.push(`<div class="hm-cell ${lvl}" title="${key}：完成 ${count} 项" data-hm-date="${key}" data-hm-count="${count}"></div>`);
  }
  return `
    <div class="heatmap-wrap">
      <div class="heatmap-grid">${cells.join('')}</div>
    </div>
  `;
}

function buildBodyTrendSvg() {
  const data = [...state.bodyMetrics].sort((a, b) => a.date.localeCompare(b.date)).slice(-12);
  if (!data.length) return '<div class="empty-state">记录第一条身体数据后，这里会生成变化趋势图</div>';
  const w = 520;
  const h = 165;
  const padX = 34;
  const padY = 22;

  const weights = data.map((d) => Number(d.weight || 57));
  const minW = Math.min(...weights) - 1;
  const maxW = Math.max(...weights) + 1;

  const xPos = (i) => data.length === 1 ? w / 2 : padX + (i / (data.length - 1)) * (w - padX * 2);
  const yWeight = (val) => h - padY - ((val - minW) / (maxW - minW || 1)) * (h - padY * 2);
  const yScore = (val) => h - padY - ((val - 1) / 4) * (h - padY * 2);

  const weightPts = data.map((d, i) => `${xPos(i).toFixed(1)},${yWeight(Number(d.weight || 57)).toFixed(1)}`).join(' ');
  const posturePts = data.map((d, i) => `${xPos(i).toFixed(1)},${yScore(Number(d.postureScore || 3)).toFixed(1)}`).join(' ');

  return `
    <svg class="chart-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
      <line x1="${padX}" y1="${padY}" x2="${w - padX}" y2="${padY}" stroke="var(--border-soft)" stroke-dasharray="4 4" />
      <line x1="${padX}" y1="${h / 2}" x2="${w - padX}" y2="${h / 2}" stroke="var(--border-soft)" stroke-dasharray="4 4" />
      <line x1="${padX}" y1="${h - padY}" x2="${w - padX}" y2="${h - padY}" stroke="var(--border-soft)" />
      ${data.length > 1 ? `<polyline fill="none" stroke="var(--lang-blue)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" points="${weightPts}" />` : ''}
      ${data.length > 1 ? `<polyline fill="none" stroke="var(--wand-sage)" stroke-width="2.6" stroke-dasharray="6 4" stroke-linecap="round" stroke-linejoin="round" points="${posturePts}" />` : ''}
      ${data.map((d, i) => `
        <circle cx="${xPos(i).toFixed(1)}" cy="${yWeight(Number(d.weight || 57)).toFixed(1)}" r="4.5" fill="var(--lang-blue)" />
        <circle cx="${xPos(i).toFixed(1)}" cy="${yScore(Number(d.postureScore || 3)).toFixed(1)}" r="4" fill="var(--wand-sage)" />
        <text x="${xPos(i).toFixed(1)}" y="${h - 4}" text-anchor="middle" font-size="10" fill="var(--ink-muted)">${d.date.slice(5)}</text>
      `).join('')}
    </svg>
  `;
}

function renderArchiveTab() {
  const el = document.getElementById('tab-archive');
  const stats = calcTotalStats();
  const streak = calcStreak();
  const latestMetric = [...state.bodyMetrics].sort((a, b) => b.date.localeCompare(a.date))[0];
  const posturePhotos = photosCache.filter((p) => p.kind === 'posture');
  const workoutPhotos = photosCache.filter((p) => p.kind === 'workout');

  let subContent = '';

  if (archiveSubTab === 'overview') {
    const metricsRows = [...state.bodyMetrics].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8).map((m) => `
      <div class="plan-task-row">
        <div class="plan-task-info">
          <div class="row-wrap">
            <strong class="tabular" style="font-size:13.5px;">${escapeHtml(m.date)}</strong>
            <span class="badge badge-blue tabular">体重 ${Number(m.weight).toFixed(1)} kg</span>
            <span class="badge badge-sage tabular">体态自评 ${m.postureScore}/5</span>
            <span class="badge badge-amber tabular">肩颈舒适 ${m.neckScore}/5</span>
          </div>
          ${m.note ? `<div style="font-size:12px;color:var(--ink-secondary);margin-top:4px;">${escapeHtml(m.note)}</div>` : ''}
        </div>
        ${m.id !== 'init-baseline' ? `<button class="tiny-icon-btn" data-del-metric="${escapeHtml(m.id)}" title="删除">🗑️</button>` : ''}
      </div>
    `).join('');

    subContent = `
      <div class="stack-md">
        <!-- 12-Week Pawprint Heatmap -->
        <div class="card">
          <div class="row-between" style="margin-bottom:10px;">
            <div>
              <strong style="font-size:15px;">🐾 近 12 周打卡热力图</strong>
              <div style="font-size:12px;color:var(--ink-secondary);" id="hm-hover-tip">点击或悬停任意绿格子查看当天运动记录</div>
            </div>
            <span class="badge badge-sage tabular">连续 ${streak} 天</span>
          </div>
          ${buildHeatmapHtml()}
        </div>

        <!-- Body & Posture Trend -->
        <div class="card">
          <div class="row-between" style="margin-bottom:8px;">
            <div>
              <strong style="font-size:15px;">📈 身体与体态变化趋势</strong>
              <div style="font-size:12px;color:var(--ink-secondary);">
                <span style="color:var(--lang-blue);font-weight:700;">● 实线：体重 (kg)</span> &nbsp;
                <span style="color:var(--wand-sage);font-weight:700;">● 虚线：体态自评 (1–5分)</span>
              </div>
            </div>
            <button class="btn btn-xs btn-primary" id="add-metric-btn">+ 记录身体数据</button>
          </div>
          ${buildBodyTrendSvg()}
          <div class="stack-sm" style="margin-top:12px;">${metricsRows}</div>
        </div>
      </div>
    `;
  } else if (archiveSubTab === 'compare') {
    const anglePhotos = posturePhotos.filter((p) => (p.angle || 'side') === compareAngle);
    if (anglePhotos.length >= 2) {
      if (!anglePhotos.some((p) => p.id === compareLeftId)) compareLeftId = anglePhotos[anglePhotos.length - 1].id;
      if (!anglePhotos.some((p) => p.id === compareRightId)) compareRightId = anglePhotos[0].id;
    }
    const leftP = anglePhotos.find((p) => p.id === compareLeftId);
    const rightP = anglePhotos.find((p) => p.id === compareRightId);

    const sliderBlock = anglePhotos.length >= 2 && leftP && rightP ? `
      <div class="stack-sm">
        <div class="grid-2">
          <div class="field">
            <label>左侧（较早对比照）</label>
            <select class="select" id="compare-left-sel">
              ${anglePhotos.map((p) => `<option value="${p.id}" ${p.id === compareLeftId ? 'selected' : ''}>${p.date} ${escapeHtml(p.note || '')}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>右侧（近期对比照）</label>
            <select class="select" id="compare-right-sel">
              ${anglePhotos.map((p) => `<option value="${p.id}" ${p.id === compareRightId ? 'selected' : ''}>${p.date} ${escapeHtml(p.note || '')}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="compare-box" id="compare-box">
          <img class="compare-img" src="${rightP.dataUrl}" alt="近期体态" />
          <div class="compare-overlay" id="compare-overlay">
            <img src="${leftP.dataUrl}" alt="早期体态" id="compare-left-img" />
          </div>
          <div class="compare-divider" id="compare-divider">
            <div class="compare-handle">🐾</div>
          </div>
          <span class="compare-tag left tabular">前 · ${leftP.date}</span>
          <span class="compare-tag right tabular">后 · ${rightP.date}</span>
        </div>
        <p style="text-align:center;font-size:12px;color:var(--ink-secondary);margin:0;">左右拖动中间滑块，直观对比头前伸、驼背与肩线变化 ✨</p>
      </div>
    ` : `
      <div class="empty-state">
        <p style="margin:0 0 10px;">当前角度（${compareAngle === 'front' ? '正面' : compareAngle === 'side' ? '侧面' : '背面'}）已有 <strong>${anglePhotos.length}</strong> 张体态照，上传至少 <strong>2 张</strong>即可解锁左右滑动前后对比！</p>
        <p style="margin:0 0 12px;font-size:12px;">建议每 2–4 周在同一面墙、穿贴身衣物拍一次自然站姿「侧面 + 背面」照，最能看出驼背、头前伸与 12° S 弯改善～</p>
        <button class="btn btn-primary" id="upload-posture-empty-btn">📸 上传体态对比照</button>
      </div>
    `;

    subContent = `
      <div class="card stack-md">
        <div class="row-between">
          <div class="row-wrap">
            ${[{ id: 'side', label: '侧面（看头前伸/驼背）' }, { id: 'back', label: '背面（看肩线/脊柱）' }, { id: 'front', label: '正面（看高低肩）' }].map((a) => `
              <button class="filter-pill ${compareAngle === a.id ? 'active' : ''}" data-cmp-angle="${a.id}">${a.label}</button>
            `).join('')}
          </div>
          <button class="btn btn-xs btn-primary" id="upload-posture-btn">+ 传体态照</button>
        </div>
        ${sliderBlock}
        ${anglePhotos.length ? `
          <div>
            <strong style="font-size:13.5px;display:block;margin-bottom:8px;">该角度全部记录（${anglePhotos.length} 张）</strong>
            <div class="photo-grid">
              ${anglePhotos.map((p) => `
                <div class="photo-card">
                  <img class="photo-thumb" src="${p.dataUrl}" alt="体态照" data-open-lightbox="${p.id}" />
                  <button class="photo-del-btn" data-del-photo="${p.id}" title="删除">✕</button>
                  <div class="photo-caption">
                    <div class="tabular" style="font-weight:700;">${p.date}</div>
                    <div style="color:var(--ink-secondary);">${escapeHtml(p.note || '体态记录')}</div>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    `;
  } else {
    // Workout Photo Gallery
    subContent = `
      <div class="card stack-md">
        <div class="row-between">
          <div>
            <strong style="font-size:15px;">📸 运动打卡相册（${workoutPhotos.length} 张）</strong>
            <div style="font-size:12px;color:var(--ink-secondary);">照片自动压缩并安全存在本设备浏览器 IndexedDB 中，无需联网上传服务器</div>
          </div>
          <button class="btn btn-xs btn-primary" id="upload-workout-btn">+ 传运动照</button>
        </div>
        ${workoutPhotos.length ? `
          <div class="photo-grid">
            ${workoutPhotos.map((p) => `
              <div class="photo-card">
                <img class="photo-thumb" src="${p.dataUrl}" alt="运动打卡" data-open-lightbox="${p.id}" />
                <button class="photo-del-btn" data-del-photo="${p.id}" title="删除">✕</button>
                <div class="photo-caption">
                  <div class="row-between">
                    <span class="tabular" style="font-weight:700;">${p.date}</span>
                    ${p.mood ? `<span class="badge badge-amber">${escapeHtml(p.mood)}</span>` : ''}
                  </div>
                  <div style="color:var(--ink-secondary);margin-top:3px;">${escapeHtml(p.note || '今日运动打卡')}</div>
                </div>
              </div>
            `).join('')}
          </div>
        ` : `
          <div class="empty-state">
            <div style="display:flex;justify-content:center;gap:4px;margin-bottom:6px;">
              ${renderLanglangSVG('camera', 92)}
              ${renderBoboSVG('cheer', 86)}
            </div>
            <p style="margin:0 0 10px;">浪浪已经举好蓝相机啦～拍一张铺好瑜伽垫或和浪浪波波一起练的照片吧！</p>
            <button class="btn btn-primary" id="upload-workout-empty-btn">📸 上传第一张运动打卡照</button>
          </div>
        `}
      </div>
    `;
  }

  el.innerHTML = `
    <div class="stack-md">
      <div class="section-header" style="margin-bottom:0;">
        <div>
          <h2 class="section-title">📸 蜕变档案 · 数据与相册</h2>
          <p class="section-sub">纯静态本地存储（IndexedDB 压缩存图），隐私安全，随时一键备份</p>
        </div>
        <div class="row-wrap">
          <button class="btn btn-xs btn-soft" id="export-backup-btn">⬇ 导出备份</button>
          <label class="btn btn-xs btn-outline" style="cursor:pointer;">
            ⬆ 导入恢复
            <input type="file" accept="application/json" id="import-backup-input" style="display:none;" />
          </label>
        </div>
      </div>

      <!-- KPI Cards -->
      <div class="grid-2">
        <div class="card card-sm row-between">
          <div>
            <div style="font-size:12px;color:var(--ink-secondary);">累计打卡 / 运动时长</div>
            <div style="font-size:22px;font-weight:800;" class="tabular">${stats.totalCheckins} 次 · ${stats.totalMinutes} 分钟</div>
          </div>
          <span style="font-size:28px;">🐾</span>
        </div>
        <div class="card card-sm row-between">
          <div>
            <div style="font-size:12px;color:var(--ink-secondary);">最新体重 / 存档照片</div>
            <div style="font-size:22px;font-weight:800;" class="tabular">${latestMetric ? Number(latestMetric.weight).toFixed(1) : '57.0'} kg · ${photosCache.length} 张</div>
          </div>
          <span style="font-size:28px;">✨</span>
        </div>
      </div>

      <div class="segment-tabs">
        <button class="segment-btn ${archiveSubTab === 'overview' ? 'active' : ''}" data-arch-sub="overview">热力图 &amp; 数据</button>
        <button class="segment-btn ${archiveSubTab === 'compare' ? 'active' : ''}" data-arch-sub="compare">体态前后对比</button>
        <button class="segment-btn ${archiveSubTab === 'gallery' ? 'active' : ''}" data-arch-sub="gallery">运动打卡相册</button>
      </div>

      ${subContent}

      <!-- Real Cat Keepsake Polaroid Card -->
      <div class="card">
        <div class="row-between" style="margin-bottom:10px;">
          <div>
            <strong style="font-size:14.5px;">🐱 监工本尊纪念相框</strong>
            <div style="font-size:12px;color:var(--ink-secondary);">卡通灵感原型：英短浪浪（蓝白毛衣）&amp; 美短波波（鹅黄小熊背心）</div>
          </div>
          <span class="badge badge-amber">永久珍藏</span>
        </div>
        <div class="real-cat-polaroids">
          <div class="polaroid-item">
            <img src="./assets/langlang.jpg" alt="浪浪本尊" />
            <span>浪浪 · 冰蓝大眼</span>
          </div>
          <div class="polaroid-item">
            <img src="./assets/bobo.jpg" alt="波波本尊" />
            <span>波波 · 咬绿逗猫棒</span>
          </div>
          <div class="polaroid-item">
            <img src="./assets/both.jpg" alt="双猫合影" />
            <span>双猫巡检合影</span>
          </div>
        </div>
      </div>
    </div>
  `;

  el.querySelectorAll('[data-arch-sub]').forEach((btn) => {
    btn.addEventListener('click', () => { archiveSubTab = btn.dataset.archSub; renderArchiveTab(); });
  });

  el.querySelector('#export-backup-btn').addEventListener('click', async () => {
    await exportFullBackup(state);
    showToast('完整备份（含计划、数据与照片）已导出 ⬇');
  });

  el.querySelector('#import-backup-input').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      state = await importFullBackup(file);
      photosCache = await getAllPhotos();
      applyTheme();
      renderArchiveTab();
      showToast('备份已成功恢复 ✨');
    } catch (err) {
      alert('导入失败：' + err.message);
    }
  });

  // Heatmap click info
  el.querySelectorAll('[data-hm-date]').forEach((cell) => {
    cell.addEventListener('click', () => {
      const tip = document.getElementById('hm-hover-tip');
      if (tip) tip.textContent = `${cell.dataset.hmDate}：完成 ${cell.dataset.hmCount} 项训练打卡`;
    });
  });

  const addMetricBtn = el.querySelector('#add-metric-btn');
  if (addMetricBtn) addMetricBtn.addEventListener('click', openAddMetricModal);

  el.querySelectorAll('[data-del-metric]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.bodyMetrics = state.bodyMetrics.filter((m) => m.id !== btn.dataset.delMetric);
      saveState(state);
      renderArchiveTab();
      showToast('已删除该条数据');
    });
  });

  // Compare tab bindings
  el.querySelectorAll('[data-cmp-angle]').forEach((btn) => {
    btn.addEventListener('click', () => { compareAngle = btn.dataset.cmpAngle; renderArchiveTab(); });
  });
  const leftSel = el.querySelector('#compare-left-sel');
  if (leftSel) leftSel.addEventListener('change', (e) => { compareLeftId = e.target.value; renderArchiveTab(); });
  const rightSel = el.querySelector('#compare-right-sel');
  if (rightSel) rightSel.addEventListener('change', (e) => { compareRightId = e.target.value; renderArchiveTab(); });

  const cmpBox = el.querySelector('#compare-box');
  if (cmpBox) bindComparisonSlider(cmpBox);

  const upPosture1 = el.querySelector('#upload-posture-btn');
  const upPosture2 = el.querySelector('#upload-posture-empty-btn');
  if (upPosture1) upPosture1.addEventListener('click', () => openPhotoUploadModal('posture', '', compareAngle));
  if (upPosture2) upPosture2.addEventListener('click', () => openPhotoUploadModal('posture', '', compareAngle));

  const upWork1 = el.querySelector('#upload-workout-btn');
  const upWork2 = el.querySelector('#upload-workout-empty-btn');
  if (upWork1) upWork1.addEventListener('click', () => openPhotoUploadModal('workout'));
  if (upWork2) upWork2.addEventListener('click', () => openPhotoUploadModal('workout'));

  el.querySelectorAll('[data-open-lightbox]').forEach((img) => {
    img.addEventListener('click', () => {
      const p = photosCache.find((x) => x.id === img.dataset.openLightbox);
      if (!p) return;
      openModal(`${p.date} · ${p.kind === 'posture' ? '体态记录' : '运动打卡'}`, `
        <div class="stack-sm">
          <img class="lightbox-img" src="${p.dataUrl}" alt="大图预览" />
          <div style="font-size:13.5px;color:var(--ink-secondary);">${escapeHtml(p.note || '')}</div>
        </div>
      `);
    });
  });

  el.querySelectorAll('[data-del-photo]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (!confirm('确定删除这张照片吗？')) return;
      await deletePhotoRecord(btn.dataset.delPhoto);
      photosCache = await getAllPhotos();
      renderArchiveTab();
      showToast('照片已删除');
    });
  });
}

function bindComparisonSlider(box) {
  const overlay = box.querySelector('#compare-overlay');
  const leftImg = box.querySelector('#compare-left-img');
  const divider = box.querySelector('#compare-divider');
  let dragging = false;

  function syncWidth() {
    if (leftImg) leftImg.style.width = `${box.clientWidth}px`;
  }
  syncWidth();
  window.addEventListener('resize', syncWidth, { once: true });

  function updatePos(clientX) {
    const rect = box.getBoundingClientRect();
    const pct = Math.max(4, Math.min(96, ((clientX - rect.left) / rect.width) * 100));
    overlay.style.width = `${pct}%`;
    divider.style.left = `${pct}%`;
  }

  box.addEventListener('pointerdown', (e) => {
    dragging = true;
    box.setPointerCapture(e.pointerId);
    updatePos(e.clientX);
  });
  box.addEventListener('pointermove', (e) => {
    if (dragging) updatePos(e.clientX);
  });
  box.addEventListener('pointerup', () => { dragging = false; });
}

function openAddMetricModal() {
  const latest = [...state.bodyMetrics].sort((a, b) => b.date.localeCompare(a.date))[0];
  openModal('记录身体与体态变化数据', `
    <form class="stack-sm" id="metric-form">
      <div class="grid-2">
        <div class="field">
          <label>日期</label>
          <input class="input" type="date" name="date" value="${formatDateKey(new Date())}" required />
        </div>
        <div class="field">
          <label>体重 (kg)</label>
          <input class="input" type="number" step="0.1" name="weight" value="${latest ? latest.weight : 57.0}" required />
        </div>
      </div>
      <div class="grid-2">
        <div class="field">
          <label>体态挺拔自评 (1–5分)</label>
          <select class="select" name="postureScore">
            <option value="5">5 分 · 非常挺拔舒展</option>
            <option value="4" selected>4 分 · 明显更直更有意识</option>
            <option value="3">3 分 · 保持稳定</option>
            <option value="2">2 分 · 久坐有点含胸</option>
            <option value="1">1 分 · 肩背偏紧</option>
          </select>
        </div>
        <div class="field">
          <label>肩颈与腰背舒适度 (1–5分)</label>
          <select class="select" name="neckScore">
            <option value="5">5 分 · 非常轻松无酸痛</option>
            <option value="4" selected>4 分 · 较舒适</option>
            <option value="3">3 分 · 轻微发紧</option>
            <option value="2">2 分 · 略感酸胀</option>
            <option value="1">1 分 · 很僵硬需松解</option>
          </select>
        </div>
      </div>
      <div class="field">
        <label>身体感受 / 普拉提老师反馈</label>
        <textarea class="textarea" name="note" placeholder="例如：今天芭蕾软开髋部更松了，靠墙站立后脑勺贴墙轻松很多！"></textarea>
      </div>
      <div class="row-wrap" style="justify-content:flex-end;">
        <button type="button" class="btn btn-soft" id="cancel-metric">取消</button>
        <button type="submit" class="btn btn-primary">保存记录</button>
      </div>
    </form>
  `, (body) => {
    body.querySelector('#cancel-metric').addEventListener('click', closeModal);
    body.querySelector('#metric-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      state.bodyMetrics.push({
        id: `m-${Date.now()}`,
        date: fd.get('date'),
        weight: Number(fd.get('weight')),
        postureScore: Number(fd.get('postureScore')),
        neckScore: Number(fd.get('neckScore')),
        note: String(fd.get('note') || '').trim()
      });
      saveState(state);
      closeModal();
      renderArchiveTab();
      showToast('身体变化数据已更新 📈');
    });
  });
}

function openPhotoUploadModal(defaultKind = 'workout', defaultNote = '', defaultAngle = 'side') {
  let compressedDataUrl = '';
  openModal('上传运动 / 体态记录照片', `
    <form class="stack-sm" id="photo-upload-form">
      <div class="grid-2">
        <div class="field">
          <label>照片分类</label>
          <select class="select" name="kind" id="photo-kind-sel">
            <option value="workout" ${defaultKind === 'workout' ? 'selected' : ''}>📸 运动打卡相册</option>
            <option value="posture" ${defaultKind === 'posture' ? 'selected' : ''}>🧘 体态前后对比照</option>
          </select>
        </div>
        <div class="field">
          <label>拍摄日期</label>
          <input class="input" type="date" name="date" value="${formatDateKey(new Date())}" required />
        </div>
      </div>

      <div class="field" id="angle-field" style="${defaultKind === 'posture' ? '' : 'display:none;'}">
        <label>体态拍摄角度</label>
        <select class="select" name="angle">
          <option value="side" ${defaultAngle === 'side' ? 'selected' : ''}>侧面（观察头前伸与驼背）</option>
          <option value="back" ${defaultAngle === 'back' ? 'selected' : ''}>背面（观察肩线与脊柱）</option>
          <option value="front" ${defaultAngle === 'front' ? 'selected' : ''}>正面（观察高低肩与骨盆）</option>
        </select>
      </div>

      <div class="field" id="mood-field" style="${defaultKind === 'workout' ? '' : 'display:none;'}">
        <label>运动状态标签</label>
        <select class="select" name="mood">
          <option value="状态超好">✨ 状态超好</option>
          <option value="微酸到位">🔥 微酸到位</option>
          <option value="坚持打卡">🐾 坚持打卡</option>
          <option value="双猫围观">🐱 双猫围观</option>
        </select>
      </div>

      <div class="field">
        <label>选择或拍摄照片 *（自动压缩存本地，安全无后端）</label>
        <input class="input" type="file" accept="image/*" id="photo-file-input" required />
      </div>

      <div id="photo-preview-box" style="display:none;text-align:center;">
        <img id="photo-preview-img" style="max-height:200px;border-radius:14px;object-fit:cover;" alt="预览" />
      </div>

      <div class="field">
        <label>文字记录（选填）</label>
        <input class="input" name="note" value="${escapeHtml(defaultNote)}" placeholder="例如：周三芭蕾软开 + 晚间开胯完成！" />
      </div>

      <div class="row-wrap" style="justify-content:flex-end;">
        <button type="button" class="btn btn-soft" id="cancel-photo-up">取消</button>
        <button type="submit" class="btn btn-primary" id="submit-photo-up">存入蜕变档案</button>
      </div>
    </form>
  `, (body) => {
    const kindSel = body.querySelector('#photo-kind-sel');
    const angleField = body.querySelector('#angle-field');
    const moodField = body.querySelector('#mood-field');
    kindSel.addEventListener('change', () => {
      const isPosture = kindSel.value === 'posture';
      angleField.style.display = isPosture ? '' : 'none';
      moodField.style.display = isPosture ? 'none' : '';
    });

    const fileInput = body.querySelector('#photo-file-input');
    const previewBox = body.querySelector('#photo-preview-box');
    const previewImg = body.querySelector('#photo-preview-img');
    fileInput.addEventListener('change', async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        compressedDataUrl = await compressImageFile(f);
        previewImg.src = compressedDataUrl;
        previewBox.style.display = 'block';
      } catch (err) {
        alert('图片处理失败：' + err.message);
      }
    });

    body.querySelector('#cancel-photo-up').addEventListener('click', closeModal);
    body.querySelector('#photo-upload-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!compressedDataUrl) {
        alert('请先选择一张照片');
        return;
      }
      const fd = new FormData(e.target);
      const kind = fd.get('kind');
      const rec = {
        id: `photo-${Date.now()}`,
        kind,
        date: fd.get('date'),
        angle: kind === 'posture' ? fd.get('angle') : '',
        mood: kind === 'workout' ? fd.get('mood') : '',
        note: String(fd.get('note') || '').trim(),
        dataUrl: compressedDataUrl,
        createdAt: new Date().toISOString()
      };
      await savePhotoRecord(rec);
      photosCache = await getAllPhotos();
      closeModal();
      showToast('📸 照片已安全存入本地档案！浪浪点赞 ✨');
      if (activeTab === 'archive') {
        archiveSubTab = kind === 'posture' ? 'compare' : 'gallery';
        if (kind === 'posture') compareAngle = rec.angle || 'side';
        renderArchiveTab();
      }
    });
  });
}

/* ==========================================================================
   App Bootstrap
   ========================================================================== */

async function initApp() {
  applyTheme();
  renderBrandCats();
  renderCornerCat();

  // Floating corner cat interactive click
  const cornerBtn = document.getElementById('corner-cat-btn');
  if (cornerBtn) {
    cornerBtn.addEventListener('click', (e) => {
      cornerBtn.classList.remove('cat-pet-bounce');
      void cornerBtn.offsetWidth;
      cornerBtn.classList.add('cat-pet-bounce');
      const catKey = state.theme === 'night' ? 'langlang' : 'bobo';
      const quote = petCatInteractive(catKey, e);
      showCornerBubble(quote, 4200);
      if (activeTab === 'today') {
        const counter = document.querySelector('.pet-counter-pill');
        if (counter) counter.textContent = `🐾 点小猫可撸猫互动 · 已撸 ${state.petCount || 0} 次`;
      }
    });
  }

  // Header date
  const mobileDate = document.getElementById('mobile-date-label');
  if (mobileDate) {
    mobileDate.textContent = `${formatDateKey(new Date())} · ${DAY_NAMES[realTodayDow]}`;
  }

  // Nav bindings
  document.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Theme buttons
  document.getElementById('desktop-theme-btn')?.addEventListener('click', toggleTheme);
  document.getElementById('mobile-theme-btn')?.addEventListener('click', toggleTheme);
  document.getElementById('mobile-desk-btn')?.addEventListener('click', () => toggleDeskReminder());

  // Modal close
  document.getElementById('modal-close').addEventListener('click', closeModal);
  document.getElementById('modal-backdrop').addEventListener('click', (e) => {
    if (e.target.id === 'modal-backdrop') closeModal();
  });

  // Resume desk reminder if enabled
  if (state.deskReminder.enabled) startDeskReminderTimer();

  // Load IndexedDB photos asynchronously
  try {
    photosCache = await getAllPhotos();
  } catch (e) {
    console.warn('IndexedDB unavailable:', e);
    photosCache = [];
  }

  renderTodayTab();
}

document.addEventListener('DOMContentLoaded', initApp);
