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
let archiveStatMode = 'auto'; // 'auto' | 'checkins' | 'plan'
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
  if (h >= 6 && h < 12) return 'morning';
  if (h >= 12 && h < 14) return 'noon';
  if (h >= 14 && h < 18) return 'afternoon';
  if (h >= 18 && h < 22) return 'evening';
  if (h >= 22 || h < 6) return 'night';
  return 'anytime';
}

function inferSlotFromTime(startTime) {
  if (!startTime || !/^\d{1,2}:\d{2}$/.test(startTime)) return 'anytime';
  const h = Number(startTime.split(':')[0]);
  if (h >= 6 && h < 12) return 'morning';
  if (h >= 12 && h < 14) return 'noon';
  if (h >= 14 && h < 18) return 'afternoon';
  if (h >= 18 && h < 22) return 'evening';
  return 'night';
}

function parseTimeRange(timeStr) {
  // Support "18:00-19:00", "18.00-19.00", "18:00 – 19:00", "18点-19点", "18:30"
  const norm = String(timeStr || '').replace(/：/g, ':').replace(/(\d{1,2})\.(\d{2})/g, '$1:$2').replace(/(\d{1,2})点(\d{2})?/g, (_, h, m) => `${h}:${m || '00'}`);
  const m = norm.match(/(\d{1,2}:\d{2})(?:\s*[–\-~至到]\s*(\d{1,2}:\d{2}))?/);
  if (!m) return { start: '', end: '' };
  const pad = (t) => {
    const [hh, mm] = t.split(':').map(Number);
    if (hh > 23 || mm > 59) return '';
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  };
  return { start: pad(m[1]), end: m[2] ? pad(m[2]) : '' };
}

function formatTimeRange(start, end) {
  if (start && end) return `${start} – ${end}`;
  if (start) return start;
  return '全天自由';
}

function calcDurationFromRange(start, end) {
  if (!start || !end) return null;
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  let diff = (eh * 60 + em) - (sh * 60 + sm);
  if (diff <= 0) diff += 24 * 60;
  return diff > 0 && diff <= 360 ? diff : null;
}

function addMinutesToTime(start, mins) {
  if (!start || !/^\d{2}:\d{2}$/.test(start)) return '';
  const [h, m] = start.split(':').map(Number);
  const total = (h * 60 + m + Number(mins || 30)) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function timeSortKey(task) {
  const parsed = parseTimeRange(task.time);
  if (!parsed.start) return 9999;
  const [h, m] = parsed.start.split(':').map(Number);
  return h * 60 + m;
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

function resolveCheckinCategory(taskId, item) {
  if (item && item.category) return item.category;
  for (const dow of ORDERED_DAYS) {
    const found = (state.weeklyPlan[dow]?.tasks || []).find((t) => t.id === taskId);
    if (found && found.category) return found.category;
  }
  const title = String(item?.title || '');
  if (title.includes('普拉提')) return 'pilates';
  if (title.includes('芭蕾')) return 'ballet';
  if (title.includes('有氧') || title.includes('走步') || title.includes('爬坡') || title.includes('快走')) return 'cardio';
  if (title.includes('足弓') || title.includes('开胯')) return 'foot_hip';
  if (title.includes('无氧') || title.includes('弹力带') || title.includes('哑铃') || title.includes('臀中肌')) return 'anaerobic';
  if (title.includes('拉伸') || title.includes('放松') || title.includes('恢复') || title.includes('舒缓')) return 'stretch';
  return 'posture';
}

function aggregateByCategory(entries) {
  const map = new Map();
  let totalCount = 0;
  entries.forEach(({ category, duration }) => {
    const key = category || 'posture';
    if (!map.has(key)) {
      map.set(key, { key, info: getCategoryInfo(key), count: 0, minutes: 0 });
    }
    const row = map.get(key);
    row.count += 1;
    row.minutes += Number(duration || 0);
    totalCount += 1;
  });
  const list = Array.from(map.values()).sort((a, b) => b.count - a.count || b.minutes - a.minutes);
  const maxCount = list.length ? list[0].count : 1;
  return list.map((row) => ({
    ...row,
    pct: totalCount ? Math.round((row.count / totalCount) * 100) : 0,
    barPct: Math.max(8, Math.round((row.count / maxCount) * 100))
  }));
}

function calcCheckinCategoryStats() {
  const entries = [];
  Object.values(state.checkins).forEach((dayMap) => {
    Object.entries(dayMap || {}).forEach(([taskId, item]) => {
      entries.push({
        category: resolveCheckinCategory(taskId, item),
        duration: Number(item?.duration || 15)
      });
    });
  });
  return aggregateByCategory(entries);
}

function calcPlanCategoryStats() {
  const entries = [];
  ORDERED_DAYS.forEach((dow) => {
    (state.weeklyPlan[dow]?.tasks || []).forEach((t) => {
      entries.push({ category: t.category || 'posture', duration: Number(t.duration || 0) });
    });
  });
  return aggregateByCategory(entries);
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
    mStatus.classList.toggle('hidden', !state.deskReminder.enabled);
    mStatus.textContent = state.deskReminder.enabled ? `${Math.ceil(deskRemainingSec / 60)}m` : '';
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

  // Render all active full-day slots (show slots with tasks OR current active hour slot)
  const slotsHtml = TIME_SLOTS.map((slot) => {
    const slotTasks = (dayPlan.tasks || [])
      .filter((t) => (t.slot || inferSlotFromTime(parseTimeRange(t.time).start)) === slot.id)
      .sort((a, b) => timeSortKey(a) - timeSortKey(b));
    const isNow = currentSlot === slot.id;
    if (!slotTasks.length && !isNow) return '';
    const tasksHtml = slotTasks.length
      ? slotTasks.map((task) => {
          const isDone = Boolean(dayChecks[task.id]);
          const catInfo = getCategoryInfo(task.category);
          return `
            <div class="task-item ${isDone ? 'completed' : ''}">
              <button class="check-btn" data-toggle-task="${escapeHtml(task.id)}" data-date-key="${dateKey}" aria-label="打卡">
                ${isDone ? '🐾' : ''}
              </button>
              <div class="task-body">
                <div class="task-top">
                  <span class="badge ${catInfo.badge}">${catInfo.icon} ${escapeHtml(catInfo.label)}</span>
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
      : `<div class="empty-state" style="padding:14px;">当前时段暂无安排，点击右上角「+ 加一项」随时安排任意时间～</div>`;

    return `
      <div class="slot-card ${isNow ? 'current-slot' : ''}">
        <div class="slot-head">
          <div class="slot-title-wrap">
            <span style="font-size:18px;">${slot.icon}</span>
            <span class="slot-name">${slot.label}</span>
            <span class="slot-time tabular">${slot.range}</span>
          </div>
          <div class="row-wrap">
            ${isNow ? '<span class="badge badge-blue">当前时段</span>' : ''}
            <button class="btn btn-xs btn-soft" data-today-add-slot="${slot.id}">+ 加一项</button>
          </div>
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
          <div class="desk-pill-group" role="group" aria-label="久坐提醒间隔">
            ${[30, 45, 50].map((m) => `
              <button class="desk-pill tabular ${state.deskReminder.intervalMin === m ? 'active' : ''}" data-desk-min="${m}">${m}分</button>
            `).join('')}
          </div>
          <button class="btn btn-xs ${state.deskReminder.enabled ? 'btn-amber' : 'btn-primary'}" id="desk-toggle-btn">
            ${state.deskReminder.enabled ? '暂停提醒' : '开启提醒'}
          </button>
          <button class="btn btn-xs btn-outline" id="desk-quick-2min">2分钟急救</button>
        </div>
      </div>

      <!-- Time Slots -->
      <div class="stack-md">
        ${slotsHtml}
        <button class="btn btn-outline" id="today-add-anytime-btn" style="width:100%;border-style:dashed;">
          + 在${DAY_NAMES[selectedTodayDow]}任意时间（如 18:00–19:00）新增一项训练
        </button>
      </div>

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

  el.querySelectorAll('[data-today-add-slot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openTaskEditorModal(selectedTodayDow, null, btn.dataset.todayAddSlot);
    });
  });

  const todayAddAny = el.querySelector('#today-add-anytime-btn');
  if (todayAddAny) {
    todayAddAny.addEventListener('click', () => {
      openTaskEditorModal(selectedTodayDow, null, 'evening');
    });
  }

  el.querySelector('#desk-toggle-btn').addEventListener('click', () => toggleDeskReminder());
  el.querySelectorAll('[data-desk-min]').forEach((btn) => {
    btn.addEventListener('click', () => toggleDeskReminder(Number(btn.dataset.deskMin)));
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
    if (!state.deletedCheckins) state.deletedCheckins = {};
    state.deletedCheckins[`${dateKey}::${taskId}`] = Date.now();
    showToast('已取消打卡记录');
  } else {
    state.checkins[dateKey][taskId] = {
      doneAt: new Date().toISOString(),
      duration: task.duration || 15,
      title: task.title,
      category: task.category || 'posture'
    };
    if (state.deletedCheckins) delete state.deletedCheckins[`${dateKey}::${taskId}`];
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

  // Auto-sync on startup & when returning to the app
  if (isSyncConfigured()) {
    runGitHubSync('both', true);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && isSyncConfigured() && Date.now() - syncRuntime.lastPullMs > 45000) {
      runGitHubSync('both', true);
    }
  });
}

/* ==========================================================================
   TAB 2: WEEKLY PLAN MANAGER (Fixed Schedule + Manual Tweaking)
   ========================================================================== */

function exportScheduleToICS() {
  const byDayMap = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  const escIcs = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  const pad2 = (n) => String(n).padStart(2, '0');
  const fmtDt = (d, hh, mm) => `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}T${pad2(hh)}${pad2(mm)}00`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//PawstureStudio//Miaotaiguan//CN',
    'CALSCALE:GREGORIAN',
    'X-WR-CALNAME:喵态馆 · 浪浪与波波运动计划'
  ];

  let eventCount = 0;
  ORDERED_DAYS.forEach((dow) => {
    const dp = state.weeklyPlan[dow];
    if (!dp || !dp.tasks) return;
    const baseDate = getDateForDowInCurrentWeek(dow);
    dp.tasks.forEach((t) => {
      const parsed = parseTimeRange(t.time);
      const startStr = parsed.start || (TIME_SLOTS.find((s) => s.id === t.slot)?.defaultStart) || '';
      if (!startStr) return;
      const [sh, sm] = startStr.split(':').map(Number);
      const dur = Math.max(5, Number(t.duration || 30));
      const endTotal = sh * 60 + sm + dur;
      const eh = Math.floor(endTotal / 60) % 24;
      const em = endTotal % 60;
      const cat = getCategoryInfo(t.category);
      lines.push(
        'BEGIN:VEVENT',
        `UID:${t.id}-${dow}@pawsture.studio`,
        `DTSTART:${fmtDt(baseDate, sh, sm)}`,
        `DTEND:${fmtDt(baseDate, eh, em)}`,
        `RRULE:FREQ=WEEKLY;BYDAY=${byDayMap[dow]}`,
        `SUMMARY:${escIcs(`🐾 ${t.title}`)}`,
        `DESCRIPTION:${escIcs(`[${cat.label}] ${t.tip || '浪浪与波波提醒你按时打卡！'}\\n打开喵态馆：https://hhuyuee.github.io/pawsture-studio/`)}`,
        'BEGIN:VALARM',
        'TRIGGER:-PT10M',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escIcs(`10分钟后开始：${t.title}`)}`,
        'END:VALARM',
        'END:VEVENT'
      );
      eventCount++;
    });
  });

  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  triggerFileDownload(blob, '喵态馆每周运动提醒.ics');
  showToast(`📅 已导出 ${eventCount} 条每周循环提醒，用手机日历打开即可响铃督促！`);
}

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
                ${(dp.tasks || []).length ? [...dp.tasks].sort((a, b) => timeSortKey(a) - timeSortKey(b)).map((t) => {
                  const slotObj = TIME_SLOTS.find((s) => s.id === t.slot) || TIME_SLOTS[0];
                  const cat = getCategoryInfo(t.category);
                  return `
                    <div class="plan-task-row">
                      <div class="plan-task-info">
                        <div class="row-wrap" style="margin-bottom:3px;">
                          <span style="font-size:11px;color:var(--ink-secondary);">${slotObj.icon} ${escapeHtml(t.time || slotObj.range)}</span>
                          <span class="badge ${cat.badge}">${cat.icon} ${escapeHtml(cat.label)}</span>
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
      const slotTasks = (dp.tasks || []).filter((t) => (t.slot || 'morning') === slot.id);
      return `
        <div class="card card-sm ${slotTasks.length ? '' : 'slot-compact-empty'}">
          <div class="row-between" style="${slotTasks.length ? 'margin-bottom:10px;' : ''}">
            <div class="row-wrap">
              <span>${slot.icon}</span>
              <strong style="font-size:14px;">${slot.label}</strong>
              <span class="slot-time tabular">${slot.range}</span>
              ${slotTasks.length ? `<span class="badge badge-blue tabular">${slotTasks.length}项</span>` : '<span style="font-size:11.5px;color:var(--ink-muted);">空闲</span>'}
            </div>
            <button class="btn btn-xs btn-soft" data-add-task-slot="${slot.id}">+ 添加</button>
          </div>
          ${slotTasks.length ? `
            <div class="stack-sm">
              ${slotTasks.map((t) => {
                const cat = getCategoryInfo(t.category);
                return `
                  <div class="plan-task-row">
                    <div class="plan-task-info">
                      <div class="row-wrap" style="margin-bottom:4px;">
                        <span class="badge ${cat.badge}">${cat.icon} ${escapeHtml(cat.label)}</span>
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
              }).join('')}
            </div>
          ` : ''}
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

  const planCatStats = calcPlanCategoryStats();
  const totalWeekTasks = planCatStats.reduce((s, r) => s + r.count, 0);
  const totalWeekMins = planCatStats.reduce((s, r) => s + r.minutes, 0);
  const planCatBarHtml = `
    <div class="card card-sm">
      <div class="row-between" style="margin-bottom:8px;">
        <strong style="font-size:13.5px;">📊 本周按运动种类统计</strong>
        <span class="badge badge-neutral tabular">共 ${totalWeekTasks} 次 · ${totalWeekMins} 分钟</span>
      </div>
      <div class="plan-cat-summary">
        ${planCatStats.length ? planCatStats.map((r) => `
          <span class="cat-count-chip ${r.info.badge} tabular">
            ${r.info.icon} ${escapeHtml(r.info.label)} <strong>${r.count}次</strong>
            <span style="opacity:0.75;font-weight:600;">· ${r.minutes}m</span>
          </span>
        `).join('') : '<span style="font-size:12px;color:var(--ink-secondary);">本周暂未安排训练</span>'}
      </div>
    </div>
  `;

  el.innerHTML = `
    <div class="stack-md">
      <div class="section-header" style="margin-bottom:0;">
        <div>
          <h2 class="section-title">📅 每周训练计划</h2>
          <p class="section-sub">覆盖全天 24 小时 6 大时段，随时微调并查看各类配比</p>
        </div>
        <div class="row-wrap">
          <button class="btn btn-xs btn-amber" id="export-ics-btn">📅 同步日历</button>
          <button class="btn btn-xs btn-danger-soft" id="reset-plan-btn">恢复默认</button>
        </div>
      </div>
      <div class="segment-tabs seg-2">
        <button class="segment-btn ${planViewMode === 'day' ? 'active' : ''}" id="mode-day-btn">单日精调</button>
        <button class="segment-btn ${planViewMode === 'matrix' ? 'active' : ''}" id="mode-matrix-btn">七日总览</button>
      </div>
      ${planCatBarHtml}
      ${bodyHtml}
    </div>
  `;

  el.querySelector('#mode-day-btn').addEventListener('click', () => { planViewMode = 'day'; renderPlanTab(); });
  el.querySelector('#mode-matrix-btn').addEventListener('click', () => { planViewMode = 'matrix'; renderPlanTab(); });
  el.querySelector('#export-ics-btn').addEventListener('click', exportScheduleToICS);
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

function openTaskEditorModal(dow, taskId, defaultSlot = 'evening') {
  const tasks = state.weeklyPlan[dow]?.tasks || [];
  const existing = taskId ? tasks.find((t) => t.id === taskId) : null;
  const slotMeta = TIME_SLOTS.find((s) => s.id === (existing ? existing.slot : defaultSlot)) || TIME_SLOTS[3];
  const initTimeStr = existing
    ? (existing.time || '全天自由')
    : formatTimeRange(slotMeta.defaultStart, slotMeta.defaultEnd);

  const formVal = existing || {
    title: '',
    slot: defaultSlot,
    time: initTimeStr,
    category: 'posture',
    duration: calcDurationFromRange(slotMeta.defaultStart, slotMeta.defaultEnd) || 30,
    tip: '',
    videoUrl: '',
    timerPreset: ''
  };

  let chosenSlot = formVal.slot || 'evening';
  let chosenCat = formVal.category || 'posture';
  let isCustomCat = !CATEGORIES[chosenCat];
  let chosenTimer = (formVal.timerPreset && formVal.timerPreset.startsWith('routine-')) ? formVal.timerPreset : '';

  const timePresets = ['08:30 – 09:00', '12:30 – 13:30', '15:00 – 16:00', '18:00 – 19:00', '20:00 – 21:00', '22:30 – 22:50', '全天自由'];
  const timerChoices = [
    { id: '', label: '⏱️ 按时长倒计时' },
    ...GUIDED_ROUTINES.map((r) => ({ id: r.id, label: `🐾 ${r.name}` }))
  ];

  openModal(existing ? `微调${DAY_NAMES[dow]}训练项` : `新增${DAY_NAMES[dow]}训练项`, `
    <form class="stack-sm" id="task-editor-form">
      <div class="field">
        <label>训练名称 *</label>
        <input class="input" name="title" required value="${escapeHtml(formVal.title)}" placeholder="例如：下班椭圆机 / 弹力带美背 / 欧阳春晓足弓" />
      </div>

      <!-- Flexible Time Text Input + Quick Presets + Visual Slot Pills -->
      <div class="card card-sm stack-sm" style="background:var(--bg-canvas);padding:12px;">
        <div class="field">
          <label>⏰ 时间段（支持直接手打如 18:00-19:00 / 18.00-19.00，或点下方快捷胶囊）</label>
          <div class="time-input-combo">
            <input class="input tabular" type="text" name="timeText" id="task-time-text" value="${escapeHtml(formVal.time)}" placeholder="例如：18:00 – 19:00 或 下班后" />
            <div class="time-preset-row">
              ${timePresets.map((tp) => `
                <button type="button" class="time-preset-chip tabular ${formVal.time === tp ? 'active' : ''}" data-time-preset="${tp}">${tp}</button>
              `).join('')}
            </div>
          </div>
        </div>
        <div class="field">
          <label>所属全天时段（输入时间会自动匹配，也可点选）</label>
          <div class="chip-picker grid-3" id="task-slot-picker">
            ${TIME_SLOTS.map((s) => `
              <button type="button" class="chip-opt chip-opt-stack ${chosenSlot === s.id ? 'active' : ''}" data-pick-slot="${s.id}">
                <span>${s.icon} ${s.label}</span>
                <span class="chip-opt-sub tabular">${s.range}</span>
              </button>
            `).join('')}
          </div>
        </div>
      </div>

      <!-- Pretty Category Pills + Custom Text Input -->
      <div class="field">
        <label>训练分类（点选或自定义输入）</label>
        <div class="chip-picker" id="task-cat-picker">
          ${Object.entries(CATEGORIES).map(([k, v]) => `
            <button type="button" class="chip-opt ${chosenCat === k ? 'active' : ''}" data-pick-cat="${k}">${v.icon} ${v.label}</button>
          `).join('')}
          <button type="button" class="chip-opt ${isCustomCat ? 'active-amber' : ''}" id="cat-custom-toggle">✏️ 自定义</button>
        </div>
        <input class="input" id="cat-custom-input" style="margin-top:6px;${isCustomCat ? '' : 'display:none;'}" value="${isCustomCat ? escapeHtml(chosenCat) : ''}" placeholder="输入自定义分类，如：游泳 / 舞蹈 / 拉伸打卡" />
      </div>

      <div class="field">
        <label>预计时长（分钟，输入起止时间会自动算出）</label>
        <div class="row-wrap">
          <input class="input tabular" type="number" min="1" max="240" name="duration" id="task-duration-input" value="${Number(formVal.duration || 30)}" style="width:110px;" />
          ${[15, 20, 30, 45, 60].map((m) => `
            <button type="button" class="time-preset-chip tabular" data-dur-preset="${m}">${m}m</button>
          `).join('')}
        </div>
      </div>

      <div class="field">
        <label>关联计时模式</label>
        <div class="chip-picker" id="task-timer-picker">
          ${timerChoices.map((o) => `
            <button type="button" class="chip-opt ${chosenTimer === o.id ? 'active-sage' : ''}" data-pick-timer="${o.id}">${o.label}</button>
          `).join('')}
        </div>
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
    const timeInput = body.querySelector('#task-time-text');
    const durInput = body.querySelector('#task-duration-input');
    const customCatBtn = body.querySelector('#cat-custom-toggle');
    const customCatInput = body.querySelector('#cat-custom-input');

    function setActiveSlot(slotId) {
      chosenSlot = slotId;
      body.querySelectorAll('[data-pick-slot]').forEach((b) => {
        b.classList.toggle('active', b.dataset.pickSlot === slotId);
      });
    }

    function syncFromTimeText() {
      const val = timeInput.value.trim();
      if (!val || val.includes('全天')) {
        setActiveSlot('anytime');
        return;
      }
      const parsed = parseTimeRange(val);
      if (parsed.start) {
        setActiveSlot(inferSlotFromTime(parsed.start));
        const mins = calcDurationFromRange(parsed.start, parsed.end);
        if (mins) durInput.value = mins;
      }
    }

    timeInput.addEventListener('input', syncFromTimeText);
    timeInput.addEventListener('blur', () => {
      const parsed = parseTimeRange(timeInput.value.trim());
      if (parsed.start) {
        timeInput.value = formatTimeRange(parsed.start, parsed.end);
      }
    });

    body.querySelectorAll('[data-time-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        timeInput.value = btn.dataset.timePreset;
        body.querySelectorAll('[data-time-preset]').forEach((x) => x.classList.toggle('active', x === btn));
        syncFromTimeText();
      });
    });

    body.querySelectorAll('[data-pick-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setActiveSlot(btn.dataset.pickSlot);
        if (btn.dataset.pickSlot === 'anytime' && !timeInput.value.trim()) {
          timeInput.value = '全天自由';
        }
      });
    });

    body.querySelectorAll('[data-pick-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        chosenCat = btn.dataset.pickCat;
        isCustomCat = false;
        body.querySelectorAll('[data-pick-cat]').forEach((x) => x.classList.toggle('active', x === btn));
        customCatBtn.classList.remove('active-amber');
        customCatInput.style.display = 'none';
      });
    });

    customCatBtn.addEventListener('click', () => {
      isCustomCat = true;
      body.querySelectorAll('[data-pick-cat]').forEach((x) => x.classList.remove('active'));
      customCatBtn.classList.add('active-amber');
      customCatInput.style.display = '';
      customCatInput.focus();
    });

    body.querySelectorAll('[data-dur-preset]').forEach((btn) => {
      btn.addEventListener('click', () => { durInput.value = btn.dataset.durPreset; });
    });

    body.querySelectorAll('[data-pick-timer]').forEach((btn) => {
      btn.addEventListener('click', () => {
        chosenTimer = btn.dataset.pickTimer;
        body.querySelectorAll('[data-pick-timer]').forEach((x) => x.classList.toggle('active-sage', x === btn));
      });
    });

    body.querySelector('#cancel-task-edit').addEventListener('click', closeModal);
    body.querySelector('#task-editor-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const duration = Math.max(1, Number(fd.get('duration') || 30));
      const rawTime = String(timeInput.value || '').trim();
      const parsed = parseTimeRange(rawTime);
      const finalTime = parsed.start ? formatTimeRange(parsed.start, parsed.end) : (rawTime || '全天自由');
      const finalCat = isCustomCat ? (customCatInput.value.trim() || '自定义') : chosenCat;
      const preset = chosenTimer || `countdown-${duration}`;
      const newObj = {
        id: existing ? existing.id : `task-${Date.now()}`,
        title: String(fd.get('title')).trim(),
        slot: chosenSlot,
        time: finalTime,
        category: finalCat,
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
      if (activeTab === 'plan') renderPlanTab();
      else renderTodayTab();
      showToast(existing ? '训练项已更新 ✨' : `已加入${DAY_NAMES[dow]} ${finalTime} ✨`);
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

  const baseCatIds = ['cardio', 'anaerobic', 'posture', 'foot_hip', 'stretch'];
  const extraCatIds = Array.from(new Set(allItems.map((i) => i.category).filter((c) => c && !baseCatIds.includes(c))));
  const filterCats = [
    { id: 'all', label: '全部课程', count: allItems.length },
    ...[...baseCatIds, ...extraCatIds].map((id) => {
      const info = getCategoryInfo(id);
      return {
        id,
        label: `${info.icon} ${info.label}`,
        count: allItems.filter((x) => x.category === id).length
      };
    })
  ];

  const cardsHtml = filtered.length ? filtered.map((item) => {
    const cat = getCategoryInfo(item.category);
    const isFav = state.favorites.includes(item.id);
    const isCustom = String(item.id).startsWith('custom-');
    return `
      <article class="market-card">
        <div class="market-card-head">
          <div>
            <div class="row-wrap">
              <span class="badge ${cat.badge}">${cat.icon} ${escapeHtml(cat.label)}</span>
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
            <button class="filter-pill ${marketFilter.category === c.id ? 'active' : ''}" data-mk-cat="${escapeHtml(c.id)}">
              ${escapeHtml(c.label)}<span class="pill-count tabular">${c.count}</span>
            </button>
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
      const delId = btn.dataset.delCustomMarket;
      state.customMarketItems = state.customMarketItems.filter((x) => x.id !== delId);
      if (!state.deletedMarketIds) state.deletedMarketIds = [];
      if (!state.deletedMarketIds.includes(delId)) state.deletedMarketIds.push(delId);
      saveState(state);
      renderMarketTab();
      showToast('已删除自定义视频');
    });
  });

  el.querySelector('#add-custom-video-btn').addEventListener('click', openCustomVideoModal);
}

function openAddMarketToPlanModal(item) {
  let chosenDow = realTodayDow;
  let chosenSlot = item.recommendedSlot || 'evening';
  const slotMeta = TIME_SLOTS.find((s) => s.id === chosenSlot) || TIME_SLOTS[3];
  const initStart = slotMeta.defaultStart || '18:00';
  const initTimeStr = formatTimeRange(initStart, addMinutesToTime(initStart, item.duration || 30));
  const timePresets = ['08:30 – 09:00', '12:30 – 13:00', '18:00 – 19:00', '20:00 – 20:30', '22:30 – 22:50', '全天自由'];

  openModal('加入我的每周训练计划', `
    <form class="stack-sm" id="add-to-plan-form">
      <div class="card card-sm" style="background:var(--bg-canvas);">
        <strong style="font-size:14px;">${escapeHtml(item.title)}</strong>
        <div style="font-size:12px;color:var(--ink-secondary);margin-top:4px;">预计 ${item.duration} 分钟 · ${escapeHtml(item.creator)}</div>
      </div>

      <div class="field">
        <label>安排到星期几</label>
        <div class="chip-picker grid-7">
          ${ORDERED_DAYS.map((dow) => `
            <button type="button" class="chip-opt ${dow === chosenDow ? 'active' : ''}" data-mk-dow="${dow}">${DAY_NAMES[dow].replace('周', '')}</button>
          `).join('')}
        </div>
      </div>

      <div class="field">
        <label>⏰ 具体时间（支持直接输入如 18:00-19:00 或点快捷胶囊）</label>
        <input class="input tabular" type="text" id="mk-time-text" value="${escapeHtml(initTimeStr)}" placeholder="例如：18:00 – 19:00" />
        <div class="time-preset-row" style="margin-top:6px;">
          ${timePresets.map((tp) => `
            <button type="button" class="time-preset-chip tabular" data-mk-tpreset="${tp}">${tp}</button>
          `).join('')}
        </div>
      </div>

      <div class="field">
        <label>所属时段分组</label>
        <div class="chip-picker grid-3">
          ${TIME_SLOTS.map((s) => `
            <button type="button" class="chip-opt chip-opt-stack ${s.id === chosenSlot ? 'active' : ''}" data-mk-slot="${s.id}">
              <span>${s.icon} ${s.label}</span>
              <span class="chip-opt-sub tabular">${s.range}</span>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="row-wrap" style="justify-content:flex-end;margin-top:6px;">
        <button type="button" class="btn btn-soft" id="cancel-add-mk">取消</button>
        <button type="submit" class="btn btn-primary">确认加入计划</button>
      </div>
    </form>
  `, (body) => {
    const timeEl = body.querySelector('#mk-time-text');
    function setSlot(id) {
      chosenSlot = id;
      body.querySelectorAll('[data-mk-slot]').forEach((b) => b.classList.toggle('active', b.dataset.mkSlot === id));
    }
    body.querySelectorAll('[data-mk-dow]').forEach((btn) => {
      btn.addEventListener('click', () => {
        chosenDow = Number(btn.dataset.mkDow);
        body.querySelectorAll('[data-mk-dow]').forEach((x) => x.classList.toggle('active', x === btn));
      });
    });
    body.querySelectorAll('[data-mk-slot]').forEach((btn) => {
      btn.addEventListener('click', () => setSlot(btn.dataset.mkSlot));
    });
    body.querySelectorAll('[data-mk-tpreset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        timeEl.value = btn.dataset.mkTpreset;
        const p = parseTimeRange(timeEl.value);
        setSlot(p.start ? inferSlotFromTime(p.start) : 'anytime');
      });
    });
    timeEl.addEventListener('input', () => {
      const p = parseTimeRange(timeEl.value);
      if (p.start) setSlot(inferSlotFromTime(p.start));
    });
    body.querySelector('#cancel-add-mk').addEventListener('click', closeModal);
    body.querySelector('#add-to-plan-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const raw = timeEl.value.trim();
      const p = parseTimeRange(raw);
      const timeStr = p.start ? formatTimeRange(p.start, p.end) : (raw || '全天自由');
      state.weeklyPlan[chosenDow].tasks.push({
        id: `mk-task-${Date.now()}`,
        slot: chosenSlot,
        time: timeStr,
        title: item.title,
        category: item.category,
        duration: calcDurationFromRange(p.start, p.end) || item.duration,
        tip: item.safety || item.desc,
        videoUrl: item.url,
        timerPreset: `countdown-${item.duration}`
      });
      state.weeklyPlan[chosenDow].isRest = false;
      saveState(state);
      closeModal();
      showToast(`🎉 已将「${item.title.slice(0, 12)}」加入${DAY_NAMES[chosenDow]} ${timeStr}！`);
    });
  });
}

function openCustomVideoModal() {
  let chosenCat = 'posture';
  let isCustomCat = false;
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
      <div class="field">
        <label>分类（点选或自定义输入）</label>
        <div class="chip-picker">
          ${Object.entries(CATEGORIES).map(([k, v]) => `
            <button type="button" class="chip-opt ${chosenCat === k ? 'active' : ''}" data-cv-cat="${k}">${v.icon} ${v.label}</button>
          `).join('')}
          <button type="button" class="chip-opt" id="cv-custom-toggle">✏️ 自定义</button>
        </div>
        <input class="input" id="cv-custom-input" style="margin-top:6px;display:none;" placeholder="输入自定义分类名称" />
      </div>
      <div class="grid-2">
        <div class="field">
          <label>时长（分钟）</label>
          <input class="input tabular" type="number" name="duration" value="15" min="1" max="120" />
        </div>
        <div class="field">
          <label>UP主 / 博主名</label>
          <input class="input" name="creator" placeholder="例如：欧阳春晓 / 周六野" />
        </div>
      </div>
      <div class="field">
        <label>锻炼部位</label>
        <input class="input" name="target" placeholder="例如：足弓 / 上背 / 核心" />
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
    const cvBtn = body.querySelector('#cv-custom-toggle');
    const cvIn = body.querySelector('#cv-custom-input');
    body.querySelectorAll('[data-cv-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        chosenCat = btn.dataset.cvCat;
        isCustomCat = false;
        body.querySelectorAll('[data-cv-cat]').forEach((x) => x.classList.toggle('active', x === btn));
        cvBtn.classList.remove('active-amber');
        cvIn.style.display = 'none';
      });
    });
    cvBtn.addEventListener('click', () => {
      isCustomCat = true;
      body.querySelectorAll('[data-cv-cat]').forEach((x) => x.classList.remove('active'));
      cvBtn.classList.add('active-amber');
      cvIn.style.display = '';
      cvIn.focus();
    });
    body.querySelector('#cancel-cv').addEventListener('click', closeModal);
    body.querySelector('#custom-video-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const item = {
        id: `custom-${Date.now()}`,
        title: String(fd.get('title')).trim(),
        url: String(fd.get('url')).trim(),
        category: isCustomCat ? (cvIn.value.trim() || '自定义') : chosenCat,
        duration: Number(fd.get('duration') || 15),
        creator: String(fd.get('creator') || '自定义收录').trim(),
        target: String(fd.get('target') || '综合体态').trim(),
        difficulty: '自定义',
        beginnerFriendly: true,
        noJump: true,
        desc: String(fd.get('desc') || '自己收藏的精选跟练视频').trim(),
        safety: '',
        recommendedSlot: 'evening'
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
    const checkinCats = calcCheckinCategoryStats();
    const planCats = calcPlanCategoryStats();
    const effectiveMode = archiveStatMode === 'auto' ? (stats.totalCheckins > 0 ? 'checkins' : 'plan') : archiveStatMode;
    const activeCatList = effectiveMode === 'checkins' ? checkinCats : planCats;

    const categoryStatsCardHtml = `
      <div class="card">
        <div class="row-between" style="margin-bottom:12px;">
          <div>
            <strong style="font-size:15px;">📊 按运动种类数量统计</strong>
            <div style="font-size:12px;color:var(--ink-secondary);">
              ${effectiveMode === 'checkins' ? '统计你已真实打卡完成的各类运动次数与累计时长' : '统计你当前每周计划中各类运动的频次与时间分配'}
            </div>
          </div>
          <div class="desk-pill-group">
            <button class="desk-pill ${effectiveMode === 'checkins' ? 'active' : ''}" data-arch-stat-mode="checkins">已打卡 (${stats.totalCheckins})</button>
            <button class="desk-pill ${effectiveMode === 'plan' ? 'active' : ''}" data-arch-stat-mode="plan">周计划 (${planCats.reduce((s, r) => s + r.count, 0)})</button>
          </div>
        </div>
        ${activeCatList.length ? `
          <div class="cat-stat-list">
            ${activeCatList.map((row) => `
              <div class="cat-stat-item">
                <div class="cat-stat-head">
                  <span class="badge ${row.info.badge}">${row.info.icon} ${escapeHtml(row.info.label)}</span>
                  <span class="tabular" style="font-weight:700;color:var(--ink-primary);">
                    ${row.count} 次 <span style="color:var(--ink-secondary);font-weight:600;">· ${row.minutes} 分钟 (${row.pct}%)</span>
                  </span>
                </div>
                <div class="cat-bar-track">
                  <div class="cat-bar-fill ${row.info.badge}" style="width:${row.barPct}%;"></div>
                </div>
              </div>
            `).join('')}
          </div>
        ` : `
          <div class="empty-state" style="padding:16px;">
            还没有打卡记录哦～在「今日看板」勾选完成一项训练，这里就会按运动种类自动统计！也可以先点右上角切到「周计划」查看每周配比 🐾
          </div>
        `}
      </div>
    `;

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
        <!-- Category Breakdown Card -->
        ${categoryStatsCardHtml}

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
          <button class="btn btn-xs btn-primary" id="archive-sync-btn">☁️ 云同步设置</button>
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

  el.querySelectorAll('[data-arch-stat-mode]').forEach((btn) => {
    btn.addEventListener('click', () => { archiveStatMode = btn.dataset.archStatMode; renderArchiveTab(); });
  });

  el.querySelector('#archive-sync-btn')?.addEventListener('click', openSyncSettingsModal);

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
      const mid = btn.dataset.delMetric;
      state.bodyMetrics = state.bodyMetrics.filter((m) => m.id !== mid);
      if (!state.deletedMetrics) state.deletedMetrics = [];
      if (!state.deletedMetrics.includes(mid)) state.deletedMetrics.push(mid);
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
      const pid = btn.dataset.delPhoto;
      await deletePhotoRecord(pid);
      if (!state.deletedPhotos) state.deletedPhotos = [];
      if (!state.deletedPhotos.includes(pid)) state.deletedPhotos.push(pid);
      saveState(state);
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
  let postureScore = 4;
  let neckScore = 4;
  const pLabels = ['偏紧', '微含胸', '稳定', '更挺拔', '超舒展'];
  const nLabels = ['僵硬', '酸胀', '微紧', '舒适', '超轻松'];

  openModal('记录身体与体态变化数据', `
    <form class="stack-sm" id="metric-form">
      <div class="grid-2">
        <div class="field">
          <label>日期</label>
          <input class="input tabular" type="date" name="date" value="${formatDateKey(new Date())}" required />
        </div>
        <div class="field">
          <label>体重 (kg)</label>
          <input class="input tabular" type="number" step="0.1" name="weight" value="${latest ? latest.weight : 57.0}" required />
        </div>
      </div>
      <div class="field">
        <label>体态挺拔自评（1–5分）</label>
        <div class="rating-row">
          ${[1, 2, 3, 4, 5].map((n) => `
            <button type="button" class="rating-pill ${n === postureScore ? 'active' : ''}" data-pscore="${n}">
              <span>${n}分</span><small>${pLabels[n - 1]}</small>
            </button>
          `).join('')}
        </div>
      </div>
      <div class="field">
        <label>肩颈与腰背舒适度（1–5分）</label>
        <div class="rating-row">
          ${[1, 2, 3, 4, 5].map((n) => `
            <button type="button" class="rating-pill ${n === neckScore ? 'active' : ''}" data-nscore="${n}">
              <span>${n}分</span><small>${nLabels[n - 1]}</small>
            </button>
          `).join('')}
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
    body.querySelectorAll('[data-pscore]').forEach((btn) => {
      btn.addEventListener('click', () => {
        postureScore = Number(btn.dataset.pscore);
        body.querySelectorAll('[data-pscore]').forEach((x) => x.classList.toggle('active', x === btn));
      });
    });
    body.querySelectorAll('[data-nscore]').forEach((btn) => {
      btn.addEventListener('click', () => {
        neckScore = Number(btn.dataset.nscore);
        body.querySelectorAll('[data-nscore]').forEach((x) => x.classList.toggle('active', x === btn));
      });
    });
    body.querySelector('#cancel-metric').addEventListener('click', closeModal);
    body.querySelector('#metric-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      state.bodyMetrics.push({
        id: `m-${Date.now()}`,
        date: fd.get('date'),
        weight: Number(fd.get('weight')),
        postureScore,
        neckScore,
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
  let chosenKind = defaultKind;
  let chosenAngle = defaultAngle;
  let chosenMood = '状态超好';
  const moodPresets = ['✨ 状态超好', '🔥 微酸到位', '🐾 坚持打卡', '🐱 双猫围观'];

  openModal('上传运动 / 体态记录照片', `
    <form class="stack-sm" id="photo-upload-form">
      <div class="field">
        <label>照片分类</label>
        <div class="chip-picker grid-2">
          <button type="button" class="chip-opt ${chosenKind === 'workout' ? 'active' : ''}" data-pkind="workout">📸 运动打卡相册</button>
          <button type="button" class="chip-opt ${chosenKind === 'posture' ? 'active' : ''}" data-pkind="posture">🧘 体态前后对比照</button>
        </div>
      </div>

      <div class="field">
        <label>拍摄日期</label>
        <input class="input tabular" type="date" name="date" value="${formatDateKey(new Date())}" required />
      </div>

      <div class="field" id="angle-field" style="${chosenKind === 'posture' ? '' : 'display:none;'}">
        <label>体态拍摄角度</label>
        <div class="chip-picker grid-3">
          <button type="button" class="chip-opt ${chosenAngle === 'side' ? 'active' : ''}" data-pangle="side">侧面 · 头前伸</button>
          <button type="button" class="chip-opt ${chosenAngle === 'back' ? 'active' : ''}" data-pangle="back">背面 · 脊柱肩线</button>
          <button type="button" class="chip-opt ${chosenAngle === 'front' ? 'active' : ''}" data-pangle="front">正面 · 高低肩</button>
        </div>
      </div>

      <div class="field" id="mood-field" style="${chosenKind === 'workout' ? '' : 'display:none;'}">
        <label>运动状态标签（点选或直接输入）</label>
        <div class="chip-picker">
          ${moodPresets.map((m) => `
            <button type="button" class="chip-opt ${m.includes(chosenMood) ? 'active-amber' : ''}" data-pmood="${m.replace(/^[^\s]+\s/, '')}">${m}</button>
          `).join('')}
        </div>
        <input class="input" id="photo-mood-input" style="margin-top:6px;" value="${escapeHtml(chosenMood)}" placeholder="也可以直接输入心情标签，如：暴汗超爽" />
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
    const angleField = body.querySelector('#angle-field');
    const moodField = body.querySelector('#mood-field');
    const moodInput = body.querySelector('#photo-mood-input');

    body.querySelectorAll('[data-pkind]').forEach((btn) => {
      btn.addEventListener('click', () => {
        chosenKind = btn.dataset.pkind;
        body.querySelectorAll('[data-pkind]').forEach((x) => x.classList.toggle('active', x === btn));
        angleField.style.display = chosenKind === 'posture' ? '' : 'none';
        moodField.style.display = chosenKind === 'workout' ? '' : 'none';
      });
    });

    body.querySelectorAll('[data-pangle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        chosenAngle = btn.dataset.pangle;
        body.querySelectorAll('[data-pangle]').forEach((x) => x.classList.toggle('active', x === btn));
      });
    });

    body.querySelectorAll('[data-pmood]').forEach((btn) => {
      btn.addEventListener('click', () => {
        chosenMood = btn.dataset.pmood;
        moodInput.value = chosenMood;
        body.querySelectorAll('[data-pmood]').forEach((x) => x.classList.toggle('active-amber', x === btn));
      });
    });

    moodInput.addEventListener('input', () => {
      chosenMood = moodInput.value.trim();
      body.querySelectorAll('[data-pmood]').forEach((x) => x.classList.toggle('active-amber', x.dataset.pmood === chosenMood));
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
      const rec = {
        id: `photo-${Date.now()}`,
        kind: chosenKind,
        date: fd.get('date'),
        angle: chosenKind === 'posture' ? chosenAngle : '',
        mood: chosenKind === 'workout' ? (moodInput.value.trim() || '坚持打卡') : '',
        note: String(fd.get('note') || '').trim(),
        dataUrl: compressedDataUrl,
        createdAt: new Date().toISOString()
      };
      await savePhotoRecord(rec);
      photosCache = await getAllPhotos();
      saveState(state);
      closeModal();
      showToast(isSyncConfigured() ? '📸 照片已存入并正在自动同步到私有云 ✨' : '📸 照片已安全存入本地档案！浪浪点赞 ✨');
      if (activeTab === 'archive') {
        archiveSubTab = chosenKind === 'posture' ? 'compare' : 'gallery';
        if (chosenKind === 'posture') compareAngle = rec.angle || 'side';
        renderArchiveTab();
      }
    });
  });
}

/* ==========================================================================
   GitHub Cloud Sync UI & Settings Modal
   ========================================================================== */

function formatShortTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function updateSyncStatusUI() {
  const cfg = loadSyncConfig();
  const configured = isSyncConfigured(cfg);
  const dBtn = document.getElementById('desktop-sync-btn');
  const dIcon = document.getElementById('desktop-sync-icon');
  const dLabel = document.getElementById('desktop-sync-label');
  const mBtn = document.getElementById('mobile-sync-btn');
  const mIcon = document.getElementById('mobile-sync-icon');
  const mLabel = document.getElementById('mobile-sync-label');

  let cls = '';
  let icon = '☁️';
  let dText = '开启云同步';
  let mText = '云同步';

  if (configured) {
    if (syncRuntime.status === 'syncing') {
      cls = 'syncing';
      icon = '🔄';
      dText = '正在同步…';
      mText = '同步中';
    } else if (syncRuntime.status === 'error') {
      cls = 'error';
      icon = '⚠️';
      dText = '同步异常（点击）';
      mText = '异常';
    } else {
      cls = 'synced';
      icon = '☁️';
      const hm = formatShortTime(cfg.lastSyncAt);
      dText = hm ? `已同步 · ${hm}` : '云同步已开启';
      mText = hm ? `${hm}` : '已同步';
    }
  }

  [dBtn, mBtn].forEach((b) => {
    if (!b) return;
    b.classList.remove('synced', 'syncing', 'error');
    if (cls) b.classList.add(cls);
  });
  if (dIcon) dIcon.textContent = icon;
  if (dLabel) dLabel.textContent = dText;
  if (mIcon) mIcon.textContent = icon;
  if (mLabel) mLabel.textContent = mText;
}

function openSyncSettingsModal() {
  const cfg = loadSyncConfig();
  const configured = isSyncConfigured(cfg);
  const lastStr = cfg.lastSyncAt ? new Date(cfg.lastSyncAt).toLocaleString('zh-CN', { hour12: false }) : '尚未同步';

  openModal('☁️ GitHub 私有云自动同步', `
    <div class="stack-md">
      <div class="card card-sm" style="background:var(--lang-blue-soft);border-color:color-mix(in srgb, var(--lang-blue) 30%, transparent);">
        <div class="row-between">
          <strong style="font-size:13.5px;color:var(--lang-blue-deep);">
            ${configured ? '✅ 自动云同步已开启' : '🔒 多端互通：电脑网页 ↔ 安卓 App'}
          </strong>
          <span class="badge badge-blue">私有仓库 · 仅本人可见</span>
        </div>
        <div style="font-size:12px;color:var(--ink-secondary);margin-top:4px;">
          ${configured
            ? `已连接私有仓库 <strong>${escapeHtml(cfg.repo)}</strong> · 最近同步：${escapeHtml(lastStr)}`
            : '已为你建好专属私有数据仓库 <strong>hhuyuee/pawsture-studio-data</strong>，填入一次 Token 后，每次打卡/改计划/传照片自动静默同步，无需后端服务器！'}
        </div>
        ${syncRuntime.status === 'error' && syncRuntime.message ? `<div style="font-size:12px;color:var(--coral);margin-top:6px;">上次失败原因：${escapeHtml(syncRuntime.message)}</div>` : ''}
      </div>

      ${configured ? `
        <div class="row-wrap">
          <button class="btn btn-xs btn-sage" id="sync-now-both">🔄 立即双向同步</button>
          <button class="btn btn-xs btn-soft" id="sync-now-push">⬆️ 本地覆盖云端</button>
          <button class="btn btn-xs btn-soft" id="sync-now-pull">⬇️ 云端覆盖本地</button>
          <button class="btn btn-xs btn-danger-soft" id="sync-disconnect-btn">退出同步</button>
        </div>
      ` : ''}

      <form class="stack-sm" id="gh-sync-form">
        <div class="field">
          <label>私有数据仓库（owner/repo）</label>
          <input class="input" name="repo" required value="${escapeHtml(cfg.repo || 'hhuyuee/pawsture-studio-data')}" placeholder="hhuyuee/pawsture-studio-data" />
        </div>
        <div class="field">
          <label>GitHub 细粒度 Token（仅存在当前设备本地，绝不上传）</label>
          <input class="input" type="password" name="token" value="${escapeHtml(cfg.token || '')}" placeholder="github_pat_... 或 ghp_..." autocomplete="off" />
        </div>
        <label style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;cursor:pointer;">
          <input type="checkbox" name="syncPhotos" ${cfg.syncPhotos !== false ? 'checked' : ''} />
          同时自动同步运动打卡照 &amp; 体态对比照（存于私有仓库）
        </label>

        <div class="card card-sm" style="background:var(--bg-canvas);padding:12px;">
          <div class="row-between" style="margin-bottom:6px;">
            <strong style="font-size:12.5px;">🔑 30 秒生成最小权限 Token 步骤：</strong>
            <a class="btn btn-xs btn-outline" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">去 GitHub 生成 ↗</a>
          </div>
          <ol class="sync-step-list">
            <li>点右上角打开 GitHub，Name 填 <code>pawsture-sync</code>，Expiration 选 1 年或更长；</li>
            <li>Repository access 选 <strong>Only select repositories</strong> → 只勾选 <code>pawsture-studio-data</code>；</li>
            <li>展开 <strong>Repository permissions</strong> → 找到 <code>Contents</code> 改为 <strong>Read and write</strong> → 点生成并复制粘贴到上方即可！</li>
          </ol>
          <div style="font-size:11.5px;color:var(--ink-muted);margin-top:6px;">💡 在电脑网页和安卓 App 里分别粘贴同一个 Token，两端立刻永久自动互通！</div>
        </div>

        <div class="row-wrap" style="justify-content:flex-end;margin-top:4px;">
          <button type="button" class="btn btn-soft" id="cancel-sync-modal">取消</button>
          <button type="submit" class="btn btn-primary" id="save-sync-btn">验证并开启自动同步</button>
        </div>
      </form>
    </div>
  `, (body) => {
    body.querySelector('#cancel-sync-modal').addEventListener('click', closeModal);

    body.querySelector('#sync-now-both')?.addEventListener('click', async () => {
      closeModal();
      await runGitHubSync('both', false);
    });
    body.querySelector('#sync-now-push')?.addEventListener('click', async () => {
      if (!confirm('确认用当前设备的数据覆盖云端？')) return;
      closeModal();
      await runGitHubSync('push', false);
    });
    body.querySelector('#sync-now-pull')?.addEventListener('click', async () => {
      if (!confirm('确认用云端数据覆盖当前设备？')) return;
      closeModal();
      await runGitHubSync('pull', false);
    });
    body.querySelector('#sync-disconnect-btn')?.addEventListener('click', () => {
      if (!confirm('退出云同步不会删除云端或本地已存数据，确定关闭吗？')) return;
      const next = { ...loadSyncConfig(), enabled: false, token: '' };
      saveSyncConfig(next);
      syncRuntime.status = 'unconfigured';
      updateSyncStatusUI();
      closeModal();
      showToast('已关闭当前设备的云同步');
    });

    body.querySelector('#gh-sync-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const btn = body.querySelector('#save-sync-btn');
      const nextCfg = {
        ...loadSyncConfig(),
        enabled: true,
        repo: String(fd.get('repo') || '').trim(),
        token: String(fd.get('token') || '').trim(),
        syncPhotos: Boolean(fd.get('syncPhotos'))
      };
      if (!nextCfg.token) {
        alert('请先粘贴 GitHub Token');
        return;
      }
      btn.disabled = true;
      btn.textContent = '验证权限中…';
      try {
        const info = await verifyGitHubSyncConfig(nextCfg);
        if (!info.isPrivate && !confirm(`提示：仓库 ${info.fullName} 当前是公开仓库！建议只用私有仓库同步个人体态数据，仍要继续吗？`)) {
          btn.disabled = false;
          btn.textContent = '验证并开启自动同步';
          return;
        }
        saveSyncConfig(nextCfg);
        closeModal();
        showToast(`✅ 已连接私有仓库 ${info.fullName}，正在首次同步…`);
        await runGitHubSync('both', false);
      } catch (err) {
        alert('连接失败：' + err.message);
        btn.disabled = false;
        btn.textContent = '验证并开启自动同步';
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
  updateSyncStatusUI();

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

  // Theme & Sync buttons
  document.getElementById('desktop-theme-btn')?.addEventListener('click', toggleTheme);
  document.getElementById('mobile-theme-btn')?.addEventListener('click', toggleTheme);
  document.getElementById('desktop-sync-btn')?.addEventListener('click', openSyncSettingsModal);
  document.getElementById('mobile-sync-btn')?.addEventListener('click', openSyncSettingsModal);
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

  // Auto-sync on startup & when returning to the app
  if (isSyncConfigured()) {
    runGitHubSync('both', true);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && isSyncConfigured() && Date.now() - syncRuntime.lastPullMs > 45000) {
      runGitHubSync('both', true);
    }
  });
}

document.addEventListener('DOMContentLoaded', initApp);
