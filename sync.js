/* ==========================================================================
   GitHub Private Repository Automatic Cloud Sync (State + Incremental Photos)
   Token is stored ONLY locally on each device (never exported or hardcoded)
   ========================================================================== */

const GH_SYNC_CFG_KEY = 'pawsture_gh_sync_cfg_v1';

let syncRuntime = {
  status: 'idle', // 'unconfigured' | 'idle' | 'syncing' | 'synced' | 'error'
  message: '',
  inFlight: false,
  pendingPush: false,
  debounceTimer: null,
  lastPullMs: 0
};

function getDefaultSyncConfig() {
  return {
    enabled: false,
    repo: 'hhuyuee/pawsture-studio-data',
    branch: 'main',
    token: '',
    syncPhotos: true,
    lastSyncAt: ''
  };
}

function loadSyncConfig() {
  try {
    const raw = localStorage.getItem(GH_SYNC_CFG_KEY);
    if (!raw) return getDefaultSyncConfig();
    return { ...getDefaultSyncConfig(), ...JSON.parse(raw) };
  } catch (_) {
    return getDefaultSyncConfig();
  }
}

function saveSyncConfig(cfg) {
  try {
    localStorage.setItem(GH_SYNC_CFG_KEY, JSON.stringify(cfg));
  } catch (e) {
    console.error('Failed to save sync config:', e);
  }
}

function isSyncConfigured(cfg = loadSyncConfig()) {
  return Boolean(cfg.enabled && cfg.token && cfg.repo && cfg.repo.includes('/'));
}

/* UTF-8 safe Base64 helpers (safe for Chinese text & large image payloads) */
function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToUtf8(b64) {
  const clean = String(b64 || '').replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/* GitHub REST API wrappers */
async function ghRequest(cfg, path, options = {}) {
  const url = `https://api.github.com/repos/${cfg.repo}${path}`;
  const res = await fetch(url, {
    ...options,
    cache: 'no-store',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${cfg.token.trim()}`,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {})
    }
  });
  if (res.status === 404) return { notFound: true, status: 404, data: null };
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (_) {}
  if (!res.ok) {
    const msg = data?.message || `HTTP ${res.status}`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return { notFound: false, status: res.status, data };
}

async function ghGetJsonFile(cfg, filePath) {
  const res = await ghRequest(cfg, `/contents/${filePath}?ref=${encodeURIComponent(cfg.branch || 'main')}`);
  if (res.notFound || !res.data) return null;
  let rawText = '';
  if (res.data.content) {
    rawText = base64ToUtf8(res.data.content);
  } else if (res.data.sha) {
    // Fallback to Git Blobs API for files > 1MB
    const blobRes = await ghRequest(cfg, `/git/blobs/${res.data.sha}`);
    if (blobRes.data && blobRes.data.content) {
      rawText = base64ToUtf8(blobRes.data.content);
    }
  }
  return {
    sha: res.data.sha,
    json: rawText ? JSON.parse(rawText) : null
  };
}

async function ghPutJsonFile(cfg, filePath, obj, message, sha = null) {
  const body = {
    message,
    content: utf8ToBase64(JSON.stringify(obj)),
    branch: cfg.branch || 'main'
  };
  if (sha) body.sha = sha;
  const res = await ghRequest(cfg, `/contents/${filePath}`, {
    method: 'PUT',
    body: JSON.stringify(body)
  });
  return res.data?.content?.sha || null;
}

async function ghDeleteFile(cfg, filePath, sha, message) {
  await ghRequest(cfg, `/contents/${filePath}`, {
    method: 'DELETE',
    body: JSON.stringify({
      message,
      sha,
      branch: cfg.branch || 'main'
    })
  });
}

async function verifyGitHubSyncConfig(cfg) {
  const res = await ghRequest(cfg, '');
  if (res.notFound || !res.data) {
    throw new Error(`找不到仓库 ${cfg.repo}，请确认仓库名正确且 Token 已勾选该仓库权限`);
  }
  return {
    fullName: res.data.full_name,
    isPrivate: Boolean(res.data.private),
    canPush: Boolean(res.data.permissions?.push ?? true)
  };
}

/* Conflict-Free Smart Merge between Local & Cloud State */
function mergeAppStates(local, remote) {
  if (!remote) return local;
  const localTs = Date.parse(local.updatedAt || 0) || 0;
  const remoteTs = Date.parse(remote.updatedAt || 0) || 0;
  const newer = remoteTs > localTs ? remote : local;

  // Tombstones for deletions (keep latest timestamp per key)
  const deletedCheckins = { ...(remote.deletedCheckins || {}), ...(local.deletedCheckins || {}) };
  Object.keys(deletedCheckins).forEach((k) => {
    const lt = local.deletedCheckins?.[k] || 0;
    const rt = remote.deletedCheckins?.[k] || 0;
    deletedCheckins[k] = Math.max(lt, rt);
  });

  // Union merge check-ins across devices (respecting deletion tombstones)
  const mergedCheckins = {};
  const allDates = new Set([...Object.keys(remote.checkins || {}), ...Object.keys(local.checkins || {})]);
  allDates.forEach((dk) => {
    const lDay = local.checkins?.[dk] || {};
    const rDay = remote.checkins?.[dk] || {};
    const allTasks = new Set([...Object.keys(rDay), ...Object.keys(lDay)]);
    allTasks.forEach((tid) => {
      const lItem = lDay[tid];
      const rItem = rDay[tid];
      const best = lItem && rItem
        ? ((Date.parse(lItem.doneAt || 0) >= Date.parse(rItem.doneAt || 0)) ? lItem : rItem)
        : (lItem || rItem);
      const delTs = deletedCheckins[`${dk}::${tid}`] || 0;
      const doneTs = Date.parse(best?.doneAt || 0) || 0;
      if (best && doneTs >= delTs) {
        if (!mergedCheckins[dk]) mergedCheckins[dk] = {};
        mergedCheckins[dk][tid] = best;
      }
    });
  });

  // Union merge body metrics (respecting deletedMetrics)
  const deletedMetrics = Array.from(new Set([...(remote.deletedMetrics || []), ...(local.deletedMetrics || [])]));
  const delMetricSet = new Set(deletedMetrics);
  const metricMap = new Map();
  [...(remote.bodyMetrics || []), ...(local.bodyMetrics || [])].forEach((m) => {
    if (m && m.id && !delMetricSet.has(m.id)) metricMap.set(m.id, m);
  });
  const mergedMetrics = Array.from(metricMap.values()).sort((a, b) => (a.date || '').localeCompare(b.date || ''));

  // Union merge custom market items (respecting deletedMarketIds)
  const deletedMarketIds = Array.from(new Set([...(remote.deletedMarketIds || []), ...(local.deletedMarketIds || [])]));
  const delMarketSet = new Set(deletedMarketIds);
  const marketMap = new Map();
  [...(remote.customMarketItems || []), ...(local.customMarketItems || [])].forEach((m) => {
    if (m && m.id && !delMarketSet.has(m.id)) marketMap.set(m.id, m);
  });

  // Union deleted photos
  const deletedPhotos = Array.from(new Set([...(remote.deletedPhotos || []), ...(local.deletedPhotos || [])]));

  return {
    ...local,
    theme: local.theme, // keep per-device theme preference
    weeklyPlan: newer.weeklyPlan || local.weeklyPlan,
    pilatesMemo: newer.pilatesMemo !== undefined ? newer.pilatesMemo : local.pilatesMemo,
    favorites: Array.from(new Set([...(remote.favorites || []), ...(local.favorites || [])])),
    deskReminder: newer.deskReminder || local.deskReminder,
    petCount: Math.max(Number(local.petCount || 0), Number(remote.petCount || 0)),
    checkins: mergedCheckins,
    bodyMetrics: mergedMetrics.length ? mergedMetrics : local.bodyMetrics,
    customMarketItems: Array.from(marketMap.values()),
    deletedCheckins,
    deletedMetrics,
    deletedMarketIds,
    deletedPhotos,
    updatedAt: new Date(Math.max(localTs, remoteTs, Date.now())).toISOString()
  };
}

/* Incremental Photo Sync (photos/<id>.json in Private Repo) */
async function syncPhotosWithGitHub(cfg, currentState) {
  if (!cfg.syncPhotos) return { downloaded: 0, uploaded: 0, deleted: 0 };

  const delSet = new Set(currentState.deletedPhotos || []);
  const localPhotos = await getAllPhotos();
  const localMap = new Map();
  for (const p of localPhotos) {
    if (delSet.has(p.id)) {
      await deletePhotoRecord(p.id);
    } else {
      localMap.set(p.id, p);
    }
  }

  // List remote photos/ directory
  const dirRes = await ghRequest(cfg, `/contents/photos?ref=${encodeURIComponent(cfg.branch || 'main')}`);
  const remoteFiles = (!dirRes.notFound && Array.isArray(dirRes.data)) ? dirRes.data : [];
  const remoteMap = new Map();
  remoteFiles.forEach((f) => {
    if (f.name && f.name.endsWith('.json')) {
      const id = f.name.slice(0, -5);
      remoteMap.set(id, { path: f.path, sha: f.sha });
    }
  });

  let downloaded = 0;
  let uploaded = 0;
  let deleted = 0;

  // 1. Delete remote photos marked as deleted
  for (const [id, info] of remoteMap.entries()) {
    if (delSet.has(id)) {
      await ghDeleteFile(cfg, info.path, info.sha, `Delete photo ${id}`);
      remoteMap.delete(id);
      deleted++;
    }
  }

  // 2. Download remote photos missing locally
  for (const [id, info] of remoteMap.entries()) {
    if (!localMap.has(id) && !delSet.has(id)) {
      const fileObj = await ghGetJsonFile(cfg, info.path);
      if (fileObj && fileObj.json && fileObj.json.id && fileObj.json.dataUrl) {
        await savePhotoRecord(fileObj.json);
        downloaded++;
      }
    }
  }

  // 3. Upload local photos missing remotely
  for (const [id, photo] of localMap.entries()) {
    if (!remoteMap.has(id) && !delSet.has(id)) {
      await ghPutJsonFile(cfg, `photos/${id}.json`, photo, `Sync photo ${id}`);
      uploaded++;
    }
  }

  return { downloaded, uploaded, deleted };
}

/* Main Bidirectional Sync Runner */
function notifySyncUI() {
  if (typeof updateSyncStatusUI === 'function') updateSyncStatusUI();
}

async function runGitHubSync(mode = 'both', silent = false) {
  // mode: 'both' (smart merge + push) | 'pull' (cloud overwrites local) | 'push' (local overwrites cloud)
  const cfg = loadSyncConfig();
  if (!isSyncConfigured(cfg)) {
    syncRuntime.status = 'unconfigured';
    notifySyncUI();
    return false;
  }
  if (syncRuntime.inFlight) {
    syncRuntime.pendingPush = true;
    return false;
  }

  syncRuntime.inFlight = true;
  syncRuntime.status = 'syncing';
  syncRuntime.message = '正在与 GitHub 私有仓库同步…';
  notifySyncUI();

  try {
    const remoteFile = await ghGetJsonFile(cfg, 'state.json');
    const remoteSha = remoteFile?.sha || null;
    const remoteState = remoteFile?.json || null;

    if (mode === 'pull') {
      if (remoteState) {
        state = { ...getDefaultState(), ...remoteState, theme: state.theme };
        saveStateLocalOnly(state);
      }
      await syncPhotosWithGitHub(cfg, state);
    } else if (mode === 'push') {
      state.updatedAt = new Date().toISOString();
      saveStateLocalOnly(state);
      await ghPutJsonFile(cfg, 'state.json', state, `Sync state from 喵态馆 (${formatDateKey(new Date())})`, remoteSha);
      await syncPhotosWithGitHub(cfg, state);
    } else {
      // Smart bidirectional merge
      const merged = mergeAppStates(state, remoteState);
      state = merged;
      saveStateLocalOnly(state);
      await ghPutJsonFile(cfg, 'state.json', state, `Auto-sync 喵态馆 (${formatDateKey(new Date())})`, remoteSha);
      await syncPhotosWithGitHub(cfg, state);
    }

    photosCache = await getAllPhotos();
    cfg.lastSyncAt = new Date().toISOString();
    saveSyncConfig(cfg);
    syncRuntime.status = 'synced';
    syncRuntime.lastPullMs = Date.now();
    syncRuntime.message = '';
    notifySyncUI();

    if (typeof renderActiveTab === 'function') renderActiveTab();
    if (!silent && typeof showToast === 'function') {
      showToast('☁️ GitHub 私有云同步完成！电脑与手机已一致 ✨');
    }
    return true;
  } catch (err) {
    console.warn('GitHub sync failed:', err);
    syncRuntime.status = 'error';
    syncRuntime.message = err.message || '网络异常';
    notifySyncUI();
    if (!silent && typeof showToast === 'function') {
      showToast(`⚠️ 云同步失败：${syncRuntime.message}`);
    }
    return false;
  } finally {
    syncRuntime.inFlight = false;
    if (syncRuntime.pendingPush) {
      syncRuntime.pendingPush = false;
      scheduleAutoSync();
    }
  }
}

function scheduleAutoSync(delayMs = 2400) {
  const cfg = loadSyncConfig();
  if (!isSyncConfigured(cfg)) return;
  if (syncRuntime.debounceTimer) clearTimeout(syncRuntime.debounceTimer);
  syncRuntime.debounceTimer = setTimeout(() => {
    syncRuntime.debounceTimer = null;
    runGitHubSync('both', true);
  }, delayMs);
}
