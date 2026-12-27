/* ==========================================================================
   Pure Static Persistence: localStorage (State) + IndexedDB (Photos) + Backup
   ========================================================================== */

const STORAGE_KEY = 'pawsture_studio_state_v1';
const DB_NAME = 'PawstureStudioPhotosDB';
const DB_VERSION = 1;
const PHOTO_STORE = 'photos';

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function formatDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDefaultState() {
  return {
    theme: 'light',
    weeklyPlan: deepClone(DEFAULT_WEEKLY_PLAN),
    // checkins: { 'YYYY-MM-DD': { taskId: { doneAt: ISOString, duration: number, title: string } } }
    checkins: {},
    // bodyMetrics: [{ id, date, weight, neckScore, postureScore, note }]
    bodyMetrics: [
      {
        id: 'init-baseline',
        date: formatDateKey(new Date()),
        weight: 57.0,
        neckScore: 3,
        postureScore: 3,
        note: '初始建档：身高 168cm，轻度 S 型脊柱侧弯 12°（胸右腰左），开启普拉提+芭蕾+居家重塑计划！'
      }
    ],
    pilatesMemo: '周二普拉提私教后，把老师布置的 1–2 个针对 12° S 弯（胸右腰左）凹侧呼吸与延展作业记在这里～',
    favorites: ['mk-oy-arch', 'mk-oy-hip', 'mk-jo-5000', 'mk-zoey-trap'],
    customMarketItems: [],
    deskReminder: {
      enabled: false,
      intervalMin: 45
    },
    petCount: 0,
    updatedAt: new Date().toISOString(),
    deletedCheckins: {},
    deletedMetrics: [],
    deletedMarketIds: [],
    deletedPhotos: []
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw);
    const def = getDefaultState();
    return {
      ...def,
      ...parsed,
      weeklyPlan: parsed.weeklyPlan || def.weeklyPlan,
      checkins: parsed.checkins || {},
      bodyMetrics: Array.isArray(parsed.bodyMetrics) && parsed.bodyMetrics.length ? parsed.bodyMetrics : def.bodyMetrics,
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : def.favorites,
      customMarketItems: Array.isArray(parsed.customMarketItems) ? parsed.customMarketItems : [],
      deskReminder: { ...def.deskReminder, ...(parsed.deskReminder || {}) }
    };
  } catch (e) {
    console.warn('State load fallback:', e);
    return getDefaultState();
  }
}

function saveStateLocalOnly(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.error('Failed to save state:', e);
  }
}

function saveState(state, triggerSync = true) {
  state.updatedAt = new Date().toISOString();
  saveStateLocalOnly(state);
  if (triggerSync && typeof scheduleAutoSync === 'function') {
    scheduleAutoSync();
  }
}

/* ==========================================================================
   IndexedDB Photo Storage (Static, Zero Backend, Hundreds of Photos)
   ========================================================================== */

let dbPromise = null;

function openPhotoDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(PHOTO_STORE)) {
        const store = db.createObjectStore(PHOTO_STORE, { keyPath: 'id' });
        store.createIndex('date', 'date', { unique: false });
        store.createIndex('kind', 'kind', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function getAllPhotos() {
  const db = await openPhotoDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PHOTO_STORE, 'readonly');
    const req = tx.objectStore(PHOTO_STORE).getAll();
    req.onsuccess = () => {
      const list = req.result || [];
      list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      resolve(list);
    };
    req.onerror = () => reject(req.error);
  });
}

async function savePhotoRecord(record) {
  const db = await openPhotoDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PHOTO_STORE, 'readwrite');
    tx.objectStore(PHOTO_STORE).put(record);
    tx.oncomplete = () => resolve(record);
    tx.onerror = () => reject(tx.error);
  });
}

async function deletePhotoRecord(id) {
  const db = await openPhotoDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PHOTO_STORE, 'readwrite');
    tx.objectStore(PHOTO_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function clearAllPhotos() {
  const db = await openPhotoDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PHOTO_STORE, 'readwrite');
    tx.objectStore(PHOTO_STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/* Client-side Canvas Compression so static storage stays ultra-fast & light */
function compressImageFile(file, maxWidth = 1280, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('解析图片失败'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxWidth || height > maxWidth) {
          const ratio = Math.min(maxWidth / width, maxWidth / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/* Export & Import Full Backup (State + Photos) with Android Web Share fallback */
async function triggerFileDownload(blob, filename) {
  try {
    if (navigator.canShare && typeof File !== 'undefined') {
      const f = new File([blob], filename, { type: blob.type || 'application/octet-stream' });
      if (navigator.canShare({ files: [f] }) && /Android/i.test(navigator.userAgent)) {
        await navigator.share({ files: [f], title: filename });
        return;
      }
    }
  } catch (_) {}
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function exportFullBackup(state) {
  const photos = await getAllPhotos();
  const payload = {
    app: 'PawstureStudio',
    version: 1,
    exportedAt: new Date().toISOString(),
    state,
    photos
  };
  const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
  await triggerFileDownload(blob, `喵态馆备份_${formatDateKey(new Date())}.json`);
}

async function importFullBackup(file) {
  const text = await file.text();
  const parsed = JSON.parse(text);
  if (!parsed || parsed.app !== 'PawstureStudio' || !parsed.state) {
    throw new Error('备份文件格式不正确');
  }
  saveState(parsed.state);
  if (Array.isArray(parsed.photos)) {
    await clearAllPhotos();
    for (const p of parsed.photos) {
      await savePhotoRecord(p);
    }
  }
  return loadState();
}
