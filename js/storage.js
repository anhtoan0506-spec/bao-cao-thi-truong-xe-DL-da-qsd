// IndexedDB Persistence Layer (months, monthRows, customRules)
(function (global) {
  'use strict';

  const DB_NAME = 'ThacoAutoRegistrationDB';
  const DB_VERSION = 1;
  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = e => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('months')) {
          const s = db.createObjectStore('months', { keyPath: 'id' });
          s.createIndex('year', 'year', { unique: false });
        }
        if (!db.objectStoreNames.contains('monthRows')) {
          db.createObjectStore('monthRows', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('customRules')) {
          db.createObjectStore('customRules', { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  function txPromise(storeNames, mode, fn) {
    return openDB().then(db => new Promise((resolve, reject) => {
      const tx = db.transaction(storeNames, mode);
      let result;
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('IndexedDB aborted'));
      result = fn(tx);
    }));
  }

  function reqToPromise(req) {
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveMonth(metaRecord, rowRecord) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['months', 'monthRows'], 'readwrite');
      tx.objectStore('months').put(metaRecord);
      if (rowRecord) tx.objectStore('monthRows').put(rowRecord);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function getAllMonths() {
    const db = await openDB();
    const tx = db.transaction(['months'], 'readonly');
    const all = await reqToPromise(tx.objectStore('months').getAll());
    return (all || []).sort((a, b) => (a.year - b.year) || (a.month - b.month));
  }

  async function getMonthMeta(id) {
    const db = await openDB();
    const tx = db.transaction(['months'], 'readonly');
    return reqToPromise(tx.objectStore('months').get(id));
  }

  async function getMonthRows(id) {
    const db = await openDB();
    const tx = db.transaction(['monthRows'], 'readonly');
    return reqToPromise(tx.objectStore('monthRows').get(id));
  }

  async function deleteMonth(id) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['months', 'monthRows'], 'readwrite');
      tx.objectStore('months').delete(id);
      tx.objectStore('monthRows').delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function saveCustomRule(rule) {
    const key = `${rule.matchType}:${rule.matchValue.toUpperCase().trim()}`;
    const rec = { ...rule, key, updatedAt: new Date().toISOString() };
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['customRules'], 'readwrite');
      tx.objectStore('customRules').put(rec);
      tx.oncomplete = () => resolve(rec);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function getAllCustomRules() {
    const db = await openDB();
    const tx = db.transaction(['customRules'], 'readonly');
    const all = await reqToPromise(tx.objectStore('customRules').getAll());
    return (all || []).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  }

  async function deleteCustomRule(key) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['customRules'], 'readwrite');
      tx.objectStore('customRules').delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function exportBackupJson() {
    const [months, customRules] = await Promise.all([getAllMonths(), getAllCustomRules()]);
    return JSON.stringify({
      app: 'THACO_AUTO_SANG_TEN_ANALYTICS',
      version: 1,
      exportedAt: new Date().toISOString(),
      months,
      customRules
    }, null, 2);
  }

  async function importBackupJson(jsonText) {
    const data = JSON.parse(jsonText);
    if (!data || data.app !== 'THACO_AUTO_SANG_TEN_ANALYTICS') {
      throw new Error('File sao lưu không đúng định dạng.');
    }
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['months', 'customRules'], 'readwrite');
      (data.months || []).forEach(m => tx.objectStore('months').put(m));
      (data.customRules || []).forEach(r => tx.objectStore('customRules').put(r));
      tx.oncomplete = () => resolve({
        months: (data.months || []).length,
        rules: (data.customRules || []).length
      });
      tx.onerror = () => reject(tx.error);
    });
  }

  async function clearAllData() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['months', 'monthRows', 'customRules'], 'readwrite');
      tx.objectStore('months').clear();
      tx.objectStore('monthRows').clear();
      tx.objectStore('customRules').clear();
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  global.THACO_STORAGE = {
    saveMonth, getAllMonths, getMonthMeta, getMonthRows, deleteMonth,
    saveCustomRule, getAllCustomRules, deleteCustomRule,
    exportBackupJson, importBackupJson, clearAllData
  };
})(typeof self !== 'undefined' ? self : window);
