// Main Application Controller for THACO AUTO Registration & Transfer Analytics
/* global THACO_CONSTANTS, THACO_NORMALIZER, THACO_AGGREGATOR, THACO_STORAGE, THACO_API, THACO_EXCEL_EXPORT, VN_ADMIN_DB, Chart */
(function () {
  'use strict';

  const C = window.THACO_CONSTANTS;
  const N = window.THACO_NORMALIZER;
  const AG = window.THACO_AGGREGATOR;
  const DB = window.THACO_STORAGE;
  const API = window.THACO_API;
  const EX = window.THACO_EXCEL_EXPORT;

  const state = {
    cloudMode: false,
    currentUser: null,
    usersList: [],
    editingUsername: null,
    year: 2026,
    filters: {
      company: 'ALL',
      newProvince: 'ALL',
      oldProvince: 'ALL',
      usageType: 'ALL',
      fuel: 'ALL'
    },
    activeTab: 'dashboard',
    activeReport: 't1',
    reportViewMode: 'ACTIVE',
    dashPeriod: 'YTD',
    allMonths: [],
    customRules: [],
    selectedMonthId: null,
    activeMonthData: null, // { id, headers, colMap, rows, reviewQueue, stats }
    previewPage: 0,
    previewPageSize: 80,
    reviewFilter: 'ALL',
    worker: null,
    charts: {}
  };

  const fmtInt = n => (Number(n) || 0).toLocaleString('vi-VN');
  const fmtPct = (num, den) => {
    if (!den || den === 0) return '-';
    return ((num / den) * 100).toFixed(1).replace('.', ',') + '%';
  };
  const esc = s => String(s === null || s === undefined ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  let toastTimer = null;
  function showToast(msg, kind = '') {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.className = 'toast' + (kind ? ' ' + kind : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 4200);
  }

  function getYearMonths() {
    return state.allMonths.filter(m => m.year === state.year).sort((a, b) => a.month - b.month);
  }

  function getFilterSummaryLabel() {
    const f = state.filters;
    const parts = [];
    if (f.company !== 'ALL' && C.COMPANY_BY_ID && C.COMPANY_BY_ID[f.company]) {
      parts.push(`Công ty: ${C.COMPANY_BY_ID[f.company].label}`);
    }
    if (f.newProvince !== 'ALL') parts.push(`Tỉnh mới: ${f.newProvince}`);
    if (f.oldProvince !== 'ALL') parts.push(`Tỉnh cũ: ${f.oldProvince}`);
    if (f.usageType !== 'ALL') {
      const u = (C.VEHICLE_USAGE_FILTERS || []).find(x => x.id === f.usageType);
      parts.push(`Loại hình: ${u ? u.label : f.usageType}`);
    }
    if (f.fuel !== 'ALL') {
      const fl = (C.FUEL_FILTERS || []).find(x => x.id === f.fuel);
      parts.push(`Nhiên liệu: ${fl ? fl.label : f.fuel}`);
    }
    return parts.length ? parts.join(' | ') : 'Tất cả (Toàn quốc · Tất cả loại hình & nhiên liệu)';
  }

  function isAdmin() {
    return !state.currentUser || state.currentUser.role === 'ADMIN';
  }

  function getAuthorizedCompanies() {
    if (isAdmin()) return C.COMPANIES_FLAT || [];
    const allowed = new Set(state.currentUser.allowedCompanies || []);
    return (C.COMPANIES_FLAT || []).filter(co => allowed.has(co.id));
  }

  function getAuthorizedOldProvinces() {
    if (isAdmin()) return window.VN_ADMIN_DB ? window.VN_ADMIN_DB.oldProvinces : [];
    const set = new Set();
    getAuthorizedCompanies().forEach(co => co.provinces.forEach(p => set.add(p)));
    return Array.from(set);
  }

  function applyRolePermissions() {
    const admin = isAdmin();
    const userWrap = document.getElementById('userMenuWrap');
    const userBadge = document.getElementById('userBadgeText');
    if (userWrap && userBadge) {
      userWrap.classList.toggle('hidden', !state.cloudMode || !state.currentUser);
      if (state.currentUser) {
        const roleTag = admin ? 'Admin' : 'Công ty';
        userBadge.textContent = `${state.currentUser.displayName || state.currentUser.username} (${roleTag})`;
      }
    }

    // Hide/show Admin-only controls & tabs
    const quickUp = document.getElementById('btnQuickUpload');
    if (quickUp) quickUp.classList.toggle('hidden', !admin);
    const emptyUp = document.getElementById('btnEmptyUpload');
    if (emptyUp) emptyUp.classList.toggle('hidden', !admin);
    const syncBtn = document.getElementById('btnSyncAllCloud');
    if (syncBtn) syncBtn.classList.toggle('hidden', !(state.cloudMode && admin));

    ['import', 'review', 'settings'].forEach(tabId => {
      const btn = document.querySelector(`.nav-tab[data-tab="${tabId}"]`);
      if (btn) btn.classList.toggle('hidden', !admin);
    });
    const usersTabBtn = document.getElementById('navTabUsers');
    if (usersTabBtn) usersTabBtn.classList.toggle('hidden', !(state.cloudMode && admin));

    // If COMPANY user is on an admin tab, redirect to dashboard
    if (!admin && !['dashboard', 'reports'].includes(state.activeTab)) {
      switchTab('dashboard');
    }

    // Lock or narrow company filter for COMPANY users
    const authCos = getAuthorizedCompanies();
    if (!admin && authCos.length === 1) {
      state.filters.company = authCos[0].id;
    } else if (!admin && authCos.length > 1 && state.filters.company !== 'ALL' && !authCos.some(c => c.id === state.filters.company)) {
      state.filters.company = 'ALL';
    }
  }

  function populateFilterDropdowns() {
    const selCo = document.getElementById('filterCompany');
    const selNew = document.getElementById('filterNewProv');
    const selOld = document.getElementById('filterOldProv');
    const selUsage = document.getElementById('filterUsage');
    const selFuel = document.getElementById('filterFuel');
    if (!selNew || !selOld || !window.VN_ADMIN_DB) return;

    const admin = isAdmin();
    const authCos = getAuthorizedCompanies();

    // Regional companies dropdown (all 21 for Admin; restricted for COMPANY user)
    if (selCo) {
      if (admin) {
        selCo.innerHTML = `<option value="ALL">Tất cả (21 Công ty)</option>` +
          authCos.map(co => `<option value="${esc(co.id)}">${esc(co.label)}</option>`).join('');
        selCo.disabled = false;
      } else if (authCos.length === 1) {
        selCo.innerHTML = `<option value="${esc(authCos[0].id)}">${esc(authCos[0].label)}</option>`;
        state.filters.company = authCos[0].id;
        selCo.disabled = true;
      } else {
        selCo.innerHTML = `<option value="ALL">Tất cả (${authCos.length} Công ty)</option>` +
          authCos.map(co => `<option value="${esc(co.id)}">${esc(co.label)}</option>`).join('');
        selCo.disabled = false;
      }
      selCo.value = state.filters.company;
    }

    // Authorized old provinces pool
    const authOldList = getAuthorizedOldProvinces();
    const authOldSet = new Set(authOldList);

    // 34 new provinces (narrowed to authorized provinces for COMPANY user)
    let newList = window.VN_ADMIN_DB.newProvinces;
    if (!admin) {
      const authNewSet = new Set();
      authOldList.forEach(op => {
        const np = window.VN_ADMIN_DB.oldToNew[op];
        if (np) authNewSet.add(np);
      });
      newList = newList.filter(np => authNewSet.has(np));
    }
    if (state.filters.newProvince !== 'ALL' && !newList.includes(state.filters.newProvince)) {
      state.filters.newProvince = 'ALL';
    }
    selNew.innerHTML = `<option value="ALL">Tất cả (${newList.length} tỉnh)</option>` +
      newList.map(np => `<option value="${esc(np)}">${esc(np)}</option>`).join('');
    selNew.value = state.filters.newProvince;

    // Cascading 63 old provinces (respects authorized scope, company, and newProvince)
    let oldList = state.filters.newProvince === 'ALL'
      ? authOldList
      : (window.VN_ADMIN_DB.newToOlds[state.filters.newProvince] || []).filter(op => authOldSet.has(op));
    if (state.filters.company !== 'ALL' && C.COMPANY_BY_ID && C.COMPANY_BY_ID[state.filters.company]) {
      const coSet = new Set(C.COMPANY_BY_ID[state.filters.company].provinces);
      oldList = oldList.filter(op => coSet.has(op));
    }
    if (state.filters.oldProvince !== 'ALL' && !oldList.includes(state.filters.oldProvince)) {
      state.filters.oldProvince = 'ALL';
    }
    const defaultOldLabel = (state.filters.newProvince === 'ALL' && state.filters.company === 'ALL' && admin)
      ? `Tất cả (63 tỉnh)`
      : `Tất cả (${oldList.length} tỉnh cũ)`;
    selOld.innerHTML = `<option value="ALL">${defaultOldLabel}</option>` +
      oldList.map(op => `<option value="${esc(op)}">${esc(op)}</option>`).join('');
    selOld.value = state.filters.oldProvince;

    selUsage.value = state.filters.usageType;
    selFuel.value = state.filters.fuel;

    // Active highlight & reset button
    const companyLocked = !admin && authCos.length <= 1;
    let activeCount = 0;
    [
      [selCo, state.filters.company !== 'ALL' && !companyLocked],
      [selNew, state.filters.newProvince !== 'ALL'],
      [selOld, state.filters.oldProvince !== 'ALL'],
      [selUsage, state.filters.usageType !== 'ALL'],
      [selFuel, state.filters.fuel !== 'ALL']
    ].forEach(([el, isAct]) => {
      if (!el) return;
      el.classList.toggle('gf-active', isAct);
      if (isAct) activeCount++;
    });

    const resetBtn = document.getElementById('btnResetFilters');
    const countEl = document.getElementById('activeFilterCount');
    if (resetBtn && countEl) {
      countEl.textContent = String(activeCount);
      resetBtn.classList.toggle('hidden', activeCount === 0);
    }

    const mobToggle = document.getElementById('btnToggleMobileFilters');
    const mobSummary = document.getElementById('mobileFilterSummary');
    if (mobToggle && mobSummary) {
      mobSummary.textContent = activeCount > 0 ? `${activeCount} đang lọc` : 'Tất cả';
      mobToggle.classList.toggle('has-active', activeCount > 0);
    }
  }

  function updateFilterBarVisibility() {
    const bar = document.getElementById('globalFilterBar');
    if (!bar) return;
    bar.classList.toggle('hidden', !(state.activeTab === 'dashboard' || state.activeTab === 'reports'));
  }

  function getWorker() {
    if (!state.worker) {
      state.worker = new Worker('worker.js?v=11');
      state.worker.onmessage = handleWorkerMessage;
      state.worker.onerror = err => {
        setProgress(0, '', false);
        showToast('Lỗi xử lý dữ liệu: ' + (err.message || 'Không xác định'), 'error');
      };
    }
    return state.worker;
  }

  function setProgress(pct, label, show = true) {
    const box = document.getElementById('progressBox');
    if (!show) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden');
    document.getElementById('progressBar').style.width = `${pct}%`;
    document.getElementById('progressPercent').textContent = `${pct}%`;
    document.getElementById('progressLabel').textContent = label || '';
  }

  async function handleWorkerMessage(e) {
    const { type, percent, message, payload } = e.data || {};
    if (type === 'PROGRESS') {
      setProgress(percent, message, true);
    } else if (type === 'ERROR') {
      setProgress(0, '', false);
      showToast('Lỗi: ' + message, 'error');
    } else if (type === 'PARSE_DONE') {
      try {
        setProgress(98, 'Đang lưu dữ liệu vào bộ nhớ nội bộ (IndexedDB)...', true);
        const meta = {
          id: payload.id,
          year: payload.year,
          month: payload.month,
          schemaVersion: C.SCHEMA_VERSION,
          fileName: payload.fileName,
          uploadedAt: new Date().toISOString(),
          colMap: payload.colMap,
          stats: payload.stats,
          cube: payload.cube,
          facts: payload.facts
        };
        const rowRec = {
          id: payload.id,
          headers: payload.headers,
          colMap: payload.colMap,
          rows: payload.rows,
          reviewQueue: payload.reviewQueue
        };
        await DB.saveMonth(meta, rowRec);
        if (state.cloudMode && isAdmin() && API) {
          setProgress(99, 'Đang đồng bộ số liệu lên Vercel Cloud...', true);
          await API.publishCloudMonth(meta);
        }

        state.year = payload.year;
        document.getElementById('yearSelect').value = String(state.year);
        state.selectedMonthId = payload.id;
        state.activeMonthData = rowRec;
        state.dashPeriod = `M${payload.month}`;
        state.previewPage = 0;

        await refreshState();
        setProgress(100, 'Hoàn tất!', true);
        setTimeout(() => setProgress(0, '', false), 900);
        showToast(`Đã xử lý xong Tháng ${payload.month}/${payload.year}: ${fmtInt(payload.stats.totalRows)} dòng (${fmtInt(payload.stats.carNew + payload.stats.carTransfer)} xe Ô tô con) trong ${(payload.stats.processMs / 1000).toFixed(1)}s`, 'success');
      } catch (err) {
        setProgress(0, '', false);
        showToast('Lưu IndexedDB thất bại: ' + err.message, 'error');
      }
    } else if (type === 'EXPORT_RAW_DONE') {
      setProgress(0, '', false);
      EX.downloadBlob(payload.buffer, payload.fileName, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      showToast('Đã xuất file Excel dữ liệu đã làm sạch: ' + payload.fileName, 'success');
    }
  }

  async function refreshState() {
    let months = [];
    let rules = [];

    if (state.cloudMode && API) {
      if (!state.currentUser) return;
      if (isAdmin()) {
        const [cloudMonths, localMonths, cloudRules, localRules] = await Promise.all([
          API.fetchCloudMonths().catch(() => []),
          DB.getAllMonths(),
          API.fetchCloudRules().catch(() => []),
          DB.getAllCustomRules()
        ]);
        // Merge: Cloud authoritative, plus any local-only months not yet pushed
        const byId = new Map();
        cloudMonths.forEach(m => byId.set(m.id, { ...m, syncedToCloud: true }));
        localMonths.forEach(m => {
          if (!byId.has(m.id)) byId.set(m.id, { ...m, syncedToCloud: false });
          else {
            const cm = byId.get(m.id);
            if (m.facts && m.facts.length >= (cm.facts ? cm.facts.length : 0)) {
              byId.set(m.id, { ...m, syncedToCloud: true });
            }
          }
        });
        months = Array.from(byId.values()).sort((a, b) => (a.year - b.year) || (a.month - b.month));
        rules = cloudRules.length >= localRules.length ? cloudRules : localRules;
      } else {
        // COMPANY user: strictly read server-filtered cloud months
        months = await API.fetchCloudMonths();
        rules = [];
      }
    } else {
      [months, rules] = await Promise.all([DB.getAllMonths(), DB.getAllCustomRules()]);
    }

    // Auto-migrate any saved local months to latest schema (Admin / local only)
    if (isAdmin()) {
      for (let i = 0; i < months.length; i++) {
        const m = months[i];
        if (!Array.isArray(m.facts) || m.schemaVersion !== C.SCHEMA_VERSION) {
          const rr = await DB.getMonthRows(m.id);
          if (rr && Array.isArray(rr.rows) && rr.colMap) {
            if (Array.isArray(rr.headers)) {
              const firstVTypeIdx = rr.headers.findIndex(h => N.normalizeText(h) === 'loai xe');
              if (firstVTypeIdx >= 0) rr.colMap.vehicleType = firstVTypeIdx;
              if (rr.colMap.yearMfg === undefined || rr.colMap.yearMfg < 0) {
                const idx = rr.headers.findIndex(h => N.normalizeText(h).includes('nam san xuat'));
                if (idx >= 0) rr.colMap.yearMfg = idx;
              }
            }
            const recomputed = AG.computeCubeFromRows(rr.rows, rr.colMap);
            m.cube = recomputed.cube;
            m.facts = recomputed.facts;
            m.colMap = rr.colMap;
            if (!m.stats) m.stats = {};
            m.stats.carNew = recomputed.totalCarNew;
            m.stats.carTransfer = recomputed.totalCarTransfer;
            m.stats.excludedByMfgYear = recomputed.excludedByMfgYear || 0;
            m.schemaVersion = C.SCHEMA_VERSION;
            await DB.saveMonth(m, rr);
          }
        }
      }
    }
    state.allMonths = months;
    state.customRules = rules;

    // Ensure selectedMonthId points to valid month
    const ym = getYearMonths();
    if (!state.selectedMonthId || !months.some(m => m.id === state.selectedMonthId)) {
      state.selectedMonthId = ym.length ? ym[ym.length - 1].id : (months.length ? months[months.length - 1].id : null);
    }

    if (isAdmin() && state.selectedMonthId && (!state.activeMonthData || state.activeMonthData.id !== state.selectedMonthId)) {
      state.activeMonthData = await DB.getMonthRows(state.selectedMonthId);
    }

    // Pills
    document.getElementById('pillMonthsCount').textContent = String(ym.length);
    const totalReview = ym.reduce((s, m) => s + ((m.stats && m.stats.reviewCount) || 0), 0);
    document.getElementById('pillReviewCount').textContent = String(totalReview);

    applyRolePermissions();
    populateFilterDropdowns();
    updateFilterBarVisibility();
    updateReconcileBadge();
    renderDashPeriodSelect();
    renderDashboard();
    renderSavedMonths();
    renderProcessStatsAndPreview();
    renderReviewTab();
    renderReports();
    renderProvinceReference();
  }

  function updateReconcileBadge() {
    const el = document.getElementById('reconcileBadge');
    const ym = getYearMonths();
    if (!ym.length) { el.innerHTML = ''; return; }
    const { periods } = AG.buildYearPeriodBuckets(ym, state.filters);
    const ytd = periods.YTD;
    const t1 = AG.resolveTable1Values(ytd).TOTAL_THACO.t;
    const t2 = AG.resolveTable2Values(ytd).thacoTotal;
    const t3 = AG.resolveTable3Values(ytd).grand.THACO;
    const t3Un = AG.resolveTable3Values(ytd).unresolvedSum;
    if (t1 === t2 && t2 === t3 && t3Un === 0) {
      el.innerHTML = `<span class="status-ok" title="Tổng sang tên THACO AUTO khớp tuyệt đối cả 3 bảng"><span class="status-dot"></span>Khớp 3 bảng · ${fmtInt(t1)} xe</span>`;
    } else {
      el.innerHTML = `<span class="status-warn" title="B1=${t1}, B2=${t2}, B3=${t3}, Chưa xác định tỉnh=${t3Un}"><span class="status-dot"></span>Lệch B1:${fmtInt(t1)} B2:${fmtInt(t2)} B3:${fmtInt(t3)}</span>`;
    }
  }

  function switchTab(tabId) {
    state.activeTab = tabId;
    document.querySelectorAll('.nav-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tabId));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === 'tab-' + tabId));
    updateFilterBarVisibility();
    if (tabId === 'dashboard') renderDashboard();
    else if (tabId === 'reports') renderReports();
    else if (tabId === 'review') renderReviewTab();
  }

  // ---------------- FILE UPLOAD ----------------
  async function handleFileSelected(file) {
    if (!file) return;
    switchTab('import');
    const overrideMonth = parseInt(document.getElementById('uploadMonthOverride').value, 10) || null;
    const overrideYear = parseInt(document.getElementById('uploadYearOverride').value, 10) || null;
    setProgress(3, `Đang nạp file ${file.name} (${(file.size / 1048576).toFixed(1)} MB)...`, true);
    const buf = await file.arrayBuffer();
    const w = getWorker();
    w.postMessage({
      type: 'PARSE_FILE',
      payload: {
        buffer: buf,
        fileName: file.name,
        customRules: state.customRules,
        overrideYear,
        overrideMonth
      }
    }, [buf]);
  }

  // ---------------- DASHBOARD ----------------
  function renderDashPeriodSelect() {
    const sel = document.getElementById('dashPeriodSelect');
    const ym = getYearMonths();
    const opts = [];
    ym.forEach(m => opts.push({ id: `M${m.month}`, label: `Tháng ${m.month}/${m.year}` }));
    if (ym.some(m => m.month <= 3)) opts.push({ id: 'Q1', label: `Quý I/${state.year}` });
    if (ym.some(m => m.month >= 4 && m.month <= 6)) opts.push({ id: 'Q2', label: `Quý II/${state.year}` });
    if (ym.some(m => m.month >= 7 && m.month <= 9)) opts.push({ id: 'Q3', label: `Quý III/${state.year}` });
    if (ym.some(m => m.month >= 10)) opts.push({ id: 'Q4', label: `Quý IV/${state.year}` });
    opts.push({ id: 'YTD', label: `Lũy kế năm ${state.year}` });

    if (!opts.some(o => o.id === state.dashPeriod)) {
      state.dashPeriod = opts.length ? opts[0].id : 'YTD';
    }
    sel.innerHTML = opts.map(o => `<option value="${o.id}" ${o.id === state.dashPeriod ? 'selected' : ''}>${o.label}</option>`).join('');
  }

  function destroyChart(id) {
    if (state.charts[id]) { state.charts[id].destroy(); delete state.charts[id]; }
  }

  function renderDashboard() {
    const ym = getYearMonths();
    const emptyEl = document.getElementById('dashEmptyState');
    const contentEl = document.getElementById('dashContent');
    if (!ym.length) {
      emptyEl.classList.remove('hidden');
      contentEl.classList.add('hidden');
      document.getElementById('dashSubtitle').textContent = `Chưa có dữ liệu tháng nào trong năm ${state.year}. Hãy tải file Excel dữ liệu thô để bắt đầu.`;
      return;
    }
    emptyEl.classList.add('hidden');
    contentEl.classList.remove('hidden');

    const { periods, availableMonths } = AG.buildYearPeriodBuckets(ym, state.filters);
    const bucket = periods[state.dashPeriod] || periods.YTD;
    const t1 = AG.resolveTable1Values(bucket);
    const t2 = AG.resolveTable2Values(bucket);
    const t3 = AG.resolveTable3Values(bucket);

    const periodObj = C.PERIOD_DEFS.find(p => p.id === state.dashPeriod) || { label: `Năm ${state.year}` };
    document.getElementById('dashSubtitle').textContent =
      `Kỳ: ${periodObj.label} (${state.year})  |  Tháng đã nạp: ${availableMonths.map(m => 'T' + m).join(', ')}  |  NSX: ${C.MFG_YEAR_MIN}–${C.MFG_YEAR_MAX}  |  Bộ lọc: ${getFilterSummaryLabel()}`;

    const mNew = t1.TOTAL_MARKET.n;
    const mTr = t1.TOTAL_MARKET.t;
    const thNew = t1.TOTAL_THACO.n;
    const thTr = t1.TOTAL_THACO.t;

    document.getElementById('kpiNew').textContent = fmtInt(mNew);
    document.getElementById('kpiNewMeta').textContent = `THACO AUTO: ${fmtInt(thNew)} (${fmtPct(thNew, mNew)})`;
    document.getElementById('kpiTransfer').textContent = fmtInt(mTr);
    document.getElementById('kpiTransferMeta').textContent = `THACO AUTO: ${fmtInt(thTr)} (${fmtPct(thTr, mTr)})`;
    document.getElementById('kpiRatio').textContent = fmtPct(mTr, mNew);
    document.getElementById('kpiThacoTransfer').textContent = fmtInt(thTr);
    document.getElementById('kpiThacoShare').textContent = `Thị phần sang tên: ${fmtPct(thTr, mTr)} | QSD/Mới: ${fmtPct(thTr, thNew)}`;
    const f4t = (bucket.fuel4 && bucket.fuel4.t) || { GASOLINE: 0, DIESEL: 0, EV: 0, HYBRID: 0 };
    document.getElementById('kpiFuelSplit').innerHTML = `
      <div class="kpi-fuel-row"><span>Xăng</span><strong>${fmtInt(f4t.GASOLINE)}</strong></div>
      <div class="kpi-fuel-row"><span>Dầu</span><strong>${fmtInt(f4t.DIESEL)}</strong></div>
      <div class="kpi-fuel-row"><span>Điện</span><strong>${fmtInt(f4t.EV)}</strong></div>
      <div class="kpi-fuel-row"><span>Hybrid</span><strong>${fmtInt(f4t.HYBRID)}</strong></div>
    `;
    document.getElementById('kpiRegionSplit').textContent =
      `Bắc: ${fmtInt(t3.regionVals.NORTH.THACO)} · Nam: ${fmtInt(t3.regionVals.SOUTH.THACO)}`;

    if (!window.Chart) return;

    const gridColor = 'rgba(17, 24, 39, 0.06)';
    const tickColor = '#6b7487';
    const isMobile = window.innerWidth <= 640;

    // Chart 1: Top 12 Brands New vs Transfer (Disciplined Ink + Navy)
    const brandRows = C.TABLE1_ROWS
      .filter(r => r.kind === 'brand' || r.kind === 'subbrand')
      .map(r => ({ label: r.label, n: (t1[r.id] && t1[r.id].n) || 0, t: (t1[r.id] && t1[r.id].t) || 0, isThaco: !!r.isThaco }))
      .sort((a, b) => (b.t + b.n) - (a.t + a.n))
      .slice(0, 12);

    destroyChart('topBrands');
    state.charts.topBrands = new Chart(document.getElementById('chartTopBrands'), {
      type: 'bar',
      data: {
        labels: brandRows.map(b => b.label),
        datasets: [
          { label: 'Đăng ký mới', data: brandRows.map(b => b.n), backgroundColor: '#cbd5e1', borderRadius: 2 },
          { label: 'Đăng ký sang tên', data: brandRows.map(b => b.t), backgroundColor: '#0a2c5c', borderRadius: 2 }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: 'top', labels: { boxWidth: isMobile ? 10 : 12, font: { size: isMobile ? 11 : 12 }, color: '#4b5565' } } },
        scales: {
          x: { grid: { display: false }, ticks: { color: tickColor, maxRotation: isMobile ? 45 : 35, minRotation: isMobile ? 45 : 0, font: { size: isMobile ? 10 : 11 } } },
          y: { beginAtZero: true, grid: { color: gridColor }, ticks: { color: tickColor, font: { size: isMobile ? 10 : 11 } } }
        }
      }
    });

    // Chart 2: THACO Brand Mix Doughnut (Unified Ink Ramp + Navy Accent)
    destroyChart('thacoMix');
    state.charts.thacoMix = new Chart(document.getElementById('chartThacoMix'), {
      type: 'doughnut',
      data: {
        labels: ['KIA', 'MAZDA', 'PEUGEOT (gồm Jeep/RAM)', 'BMW (gồm MINI)'],
        datasets: [{
          data: [
            t2.groupTotals.TOTAL_KIA || 0,
            t2.groupTotals.TOTAL_MAZDA || 0,
            t2.groupTotals.TOTAL_PG || 0,
            t2.groupTotals.TOTAL_BMW || 0
          ],
          backgroundColor: ['#0a2c5c', '#425e91', '#64748b', '#cbd5e1'],
          borderWidth: 2, borderColor: '#ffffff'
        }]
      },
      options: {
        cutout: isMobile ? '58%' : '64%',
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: isMobile ? 'bottom' : 'right', labels: { boxWidth: isMobile ? 10 : 12, padding: isMobile ? 10 : 12, font: { size: isMobile ? 11 : 12 }, color: '#4b5565' } } }
      }
    });

    // Chart 3: Top 10 THACO Models
    const modelItems = [];
    C.TABLE2_GROUPS.forEach(g => {
      g.models.forEach(m => {
        const val = t2.models[m.id] || 0;
        if (val > 0) modelItems.push({ label: `${g.id} ${m.label}`, val });
      });
    });
    modelItems.sort((a, b) => b.val - a.val);
    const top10M = modelItems.slice(0, 10);

    destroyChart('topModels');
    state.charts.topModels = new Chart(document.getElementById('chartTopModels'), {
      type: 'bar',
      data: {
        labels: top10M.map(x => x.label),
        datasets: [{ label: 'Sang tên', data: top10M.map(x => x.val), backgroundColor: '#425e91', borderRadius: 2 }]
      },
      options: {
        indexAxis: 'y',
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { beginAtZero: true, grid: { color: gridColor }, ticks: { color: tickColor, font: { size: isMobile ? 10 : 11 } } },
          y: { grid: { display: false }, ticks: { color: '#111827', font: { size: isMobile ? 10 : 11 } } }
        }
      }
    });

    // Chart 4: Monthly Trend (Line chart for time series per unslop craft; plot null for unloaded months)
    const availSet = new Set(availableMonths);
    const labelsM = [], mktTrArr = [], thacoTrArr = [];
    for (let m = 1; m <= 12; m++) {
      labelsM.push(`T${m}`);
      if (availSet.has(m)) {
        const tv = AG.resolveTable1Values(periods[`M${m}`]);
        mktTrArr.push(tv.TOTAL_MARKET.t);
        thacoTrArr.push(tv.TOTAL_THACO.t);
      } else {
        mktTrArr.push(null);
        thacoTrArr.push(null);
      }
    }
    destroyChart('monthlyTrend');
    state.charts.monthlyTrend = new Chart(document.getElementById('chartMonthlyTrend'), {
      type: 'line',
      data: {
        labels: labelsM,
        datasets: [
          {
            label: 'Toàn thị trường (QSD)',
            data: mktTrArr,
            borderColor: '#94a3b8',
            backgroundColor: 'rgba(148, 163, 184, 0.14)',
            borderWidth: 2,
            pointRadius: isMobile ? 2.5 : 3,
            pointBackgroundColor: '#94a3b8',
            tension: 0.25,
            fill: true
          },
          {
            label: 'THACO AUTO (QSD)',
            data: thacoTrArr,
            borderColor: '#0a2c5c',
            backgroundColor: 'rgba(10, 44, 92, 0.08)',
            borderWidth: 2.5,
            pointRadius: isMobile ? 3 : 4,
            pointBackgroundColor: '#0a2c5c',
            tension: 0.25,
            fill: true
          }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: 'top', labels: { boxWidth: isMobile ? 10 : 12, font: { size: isMobile ? 11 : 12 }, color: '#4b5565' } } },
        scales: {
          x: { grid: { display: false }, ticks: { color: tickColor, font: { size: isMobile ? 10 : 11 } } },
          y: { beginAtZero: true, grid: { color: gridColor }, ticks: { color: tickColor, font: { size: isMobile ? 10 : 11 } } }
        }
      }
    });

    // Chart 5: Top 10 Regional Companies (when company='ALL') OR constituent Old Provinces (when a specific company is selected)
    let chart5Items = [];
    if (state.filters.company !== 'ALL' && C.COMPANY_BY_ID && C.COMPANY_BY_ID[state.filters.company]) {
      const selCo = C.COMPANY_BY_ID[state.filters.company];
      const regObj = C.TABLE3_REGIONS.find(r => r.companies.some(c => c.id === selCo.id));
      const regId = regObj ? regObj.id : 'NORTH';
      chart5Items = selCo.provinces.map(p => ({
        label: p,
        val: (t3.provVals[p] && t3.provVals[p].THACO) || 0,
        region: regId
      })).sort((a, b) => b.val - a.val);
      document.getElementById('chartRegionBadge').textContent =
        `${selCo.label.replace('THACO AUTO ', '')}: ${fmtInt(t3.companyVals[selCo.id] ? t3.companyVals[selCo.id].THACO : 0)} xe`;
    } else {
      C.TABLE3_REGIONS.forEach(reg => {
        reg.companies.forEach(co => {
          chart5Items.push({
            label: co.label.replace('THACO AUTO ', ''),
            val: (t3.companyVals[co.id] && t3.companyVals[co.id].THACO) || 0,
            region: reg.id
          });
        });
      });
      chart5Items.sort((a, b) => b.val - a.val);
      chart5Items = chart5Items.slice(0, 10);
      document.getElementById('chartRegionBadge').textContent =
        `Bắc: ${fmtInt(t3.regionVals.NORTH.THACO)} · Nam: ${fmtInt(t3.regionVals.SOUTH.THACO)}`;
    }

    destroyChart('topCompanies');
    state.charts.topCompanies = new Chart(document.getElementById('chartTopCompanies'), {
      type: 'bar',
      data: {
        labels: chart5Items.map(x => x.label),
        datasets: [{
          label: 'Sang tên THACO',
          data: chart5Items.map(x => x.val),
          backgroundColor: chart5Items.map(x => x.region === 'NORTH' ? '#0a2c5c' : '#64748b'),
          borderRadius: 2
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { beginAtZero: true, grid: { color: gridColor }, ticks: { color: tickColor, font: { size: isMobile ? 10 : 11 } } },
          y: { grid: { display: false }, ticks: { color: '#111827', font: { size: isMobile ? 10 : 11 } } }
        }
      }
    });
  }

  // ---------------- IMPORT / SAVED MONTHS / PREVIEW ----------------
  function renderSavedMonths() {
    const list = document.getElementById('savedMonthsList');
    document.getElementById('savedMonthsTotalLabel').textContent = `${state.allMonths.length} tháng`;
    if (!state.allMonths.length) {
      list.innerHTML = `<div class="muted-placeholder">Chưa có tháng nào được lưu.</div>`;
      return;
    }
    list.innerHTML = state.allMonths.map(m => {
      const sel = m.id === state.selectedMonthId ? 'selected' : '';
      const st = m.stats || {};
      return `
        <div class="month-item ${sel}">
          <div>
            <div class="month-item-title">Tháng ${m.month}/${m.year} — ${esc(m.fileName)}</div>
            <div class="month-item-sub">Tổng ${fmtInt(st.totalRows)} dòng · Ô tô con: ${fmtInt(st.carNew)} mới / ${fmtInt(st.carTransfer)} sang tên · Tự điền: ${fmtInt(st.imputedTypeCount)} loại / ${fmtInt(st.imputedBrandCount)} hãng</div>
          </div>
          <div class="btn-row">
            <button type="button" class="btn btn-outline btn-sm" data-action="select-month" data-id="${m.id}">Xem</button>
            <button type="button" class="btn btn-primary btn-sm" data-action="export-month" data-id="${m.id}">Xuất thô</button>
            <button type="button" class="btn btn-danger btn-sm" data-action="delete-month" data-id="${m.id}">Xóa</button>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderProcessStatsAndPreview() {
    const meta = state.allMonths.find(m => m.id === state.selectedMonthId);
    const statsCard = document.getElementById('processStatsCard');
    const previewCard = document.getElementById('previewCard');
    if (!meta || !state.activeMonthData || state.activeMonthData.id !== meta.id) {
      statsCard.classList.add('hidden');
      previewCard.classList.add('hidden');
      return;
    }
    statsCard.classList.remove('hidden');
    previewCard.classList.remove('hidden');
    const st = meta.stats;
    document.getElementById('processStatsTitle').textContent = `Kết quả làm sạch — Tháng ${meta.month}/${meta.year} (${meta.fileName})`;
    const provPct = st.totalRows ? ((st.provHigh + st.provMedium) / st.totalRows * 100).toFixed(1) : '0.0';
    document.getElementById('diagGrid').innerHTML = `
      <div class="diag-box"><div class="dl">Tổng dòng dữ liệu</div><div class="dv">${fmtInt(st.totalRows)}</div></div>
      <div class="diag-box good"><div class="dl">Ô tô con NSX 2020–2026 (Mới / QSD)</div><div class="dv">${fmtInt(st.carNew)} / ${fmtInt(st.carTransfer)}</div></div>
      <div class="diag-box warn"><div class="dl">Loại trừ NSX ngoài 2020–2026</div><div class="dv">${fmtInt(st.excludedByMfgYear || 0)}</div></div>
      <div class="diag-box good"><div class="dl">Đã bổ sung Loại xe trống</div><div class="dv">${fmtInt(st.imputedTypeCount)} / ${fmtInt(st.origBlankType)}</div></div>
      <div class="diag-box good"><div class="dl">Đã bổ sung Nhãn hiệu trống</div><div class="dv">${fmtInt(st.imputedBrandCount)} / ${fmtInt(st.origBlankBrand)}</div></div>
      <div class="diag-box ${st.provLow > 0 ? 'warn' : 'good'}"><div class="dl">Độ chính xác Tỉnh cũ</div><div class="dv">${provPct}%</div></div>
      <div class="diag-box ${st.reviewCount > 0 ? 'warn' : 'good'}"><div class="dl">Dòng cần rà soát</div><div class="dv">${fmtInt(st.reviewCount)}</div></div>
    `;
    renderPreviewTable();
  }

  function renderPreviewTable() {
    const md = state.activeMonthData;
    if (!md) return;
    const cm = md.colMap;
    const query = N.normalizeText(document.getElementById('previewSearch').value || '');
    const onlyCars = document.getElementById('chkOnlyCars').checked;
    const onlyValidYear = document.getElementById('chkOnlyValidYear').checked;
    const onlyImputed = document.getElementById('chkOnlyImputed').checked;

    const showCols = [
      { label: 'Ngày ĐK', idx: cm.regDate },
      { label: 'Biển số', idx: cm.plate },
      { label: 'Địa chỉ', idx: cm.address },
      { label: 'TỈNH THÀNH MỚI', idx: cm.newProvince, cls: 'cell-newprov' },
      { label: 'TỈNH THÀNH CŨ', idx: cm.oldProvince, cls: 'cell-newprov' },
      { label: 'Loại xe', idx: cm.vehicleType },
      { label: 'Nhãn hiệu', idx: cm.brand },
      { label: 'Số loại', idx: cm.model },
      { label: 'Số khung', idx: cm.vin },
      { label: 'Trạng thái', idx: cm.status },
      { label: 'Màu biển', idx: cm.plateColor },
      { label: 'Nhiên liệu', idx: cm.fuel },
      { label: 'Năm SX', idx: cm.yearMfg !== undefined ? cm.yearMfg : -1 },
      { label: 'Xử lý', idx: cm.note }
    ];

    document.getElementById('previewThead').innerHTML = `<tr>${showCols.map(c => `<th>${c.label}</th>`).join('')}</tr>`;

    // Filter fast (stop collecting display matches beyond 5000 if unfiltered to keep UI instant)
    const filtered = [];
    const rows = md.rows;
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (onlyCars && !N.isPassengerCar(r[cm.vehicleType])) continue;
      if (onlyValidYear && cm.yearMfg !== undefined && cm.yearMfg >= 0 && !N.isValidMfgYear(r[cm.yearMfg])) continue;
      const note = String(r[cm.note] || '');
      if (onlyImputed && !note) continue;
      if (query) {
        const hay = N.normalizeText(`${r[cm.plate]} ${r[cm.address]} ${r[cm.newProvince]} ${r[cm.oldProvince]} ${r[cm.brand]} ${r[cm.model]} ${r[cm.vin]}`);
        if (!hay.includes(query)) continue;
      }
      filtered.push(r);
    }

    const totalPages = Math.max(1, Math.ceil(filtered.length / state.previewPageSize));
    if (state.previewPage >= totalPages) state.previewPage = totalPages - 1;
    const start = state.previewPage * state.previewPageSize;
    const pageRows = filtered.slice(start, start + state.previewPageSize);

    document.getElementById('previewTbody').innerHTML = pageRows.map(r => {
      const note = String(r[cm.note] || '');
      const trCls = note.includes('CẦN RÀ SOÁT') ? 'row-review' : (note.includes('Bổ sung') ? 'row-imputed' : '');
      return `<tr class="${trCls}">${showCols.map(c => {
        const v = c.idx >= 0 ? r[c.idx] : '';
        return `<td class="${c.cls || ''}" title="${esc(v)}">${esc(v)}</td>`;
      }).join('')}</tr>`;
    }).join('');

    document.getElementById('previewPageInfo').textContent =
      `Hiển thị ${filtered.length ? fmtInt(start + 1) : 0}–${fmtInt(Math.min(start + state.previewPageSize, filtered.length))} / ${fmtInt(filtered.length)} dòng khớp (Trang ${state.previewPage + 1}/${totalPages})`;
  }

  async function triggerExportCleanedRaw(monthId) {
    const id = monthId || state.selectedMonthId;
    if (!id) return;
    const meta = state.allMonths.find(m => m.id === id);
    const md = (state.activeMonthData && state.activeMonthData.id === id) ? state.activeMonthData : await DB.getMonthRows(id);
    if (!meta || !md) { showToast('Không tìm thấy dữ liệu dòng của tháng này.', 'error'); return; }
    const fileName = `DuLieu_DaXuLy_T${meta.month}.${String(meta.year).slice(2)}.xlsx`;
    try {
      if (md.rows.length <= 25000) {
        showToast('Đang xuất file Excel định dạng THACO AUTO...', '');
        await EX.exportRawStyledExcelJS({ headers: md.headers, rows: md.rows, fileName });
        showToast('Đã xuất thành công: ' + fileName, 'success');
      } else {
        setProgress(10, 'Đang xuất file lớn (>25.000 dòng) bằng bộ nén tốc độ cao...', true);
        showToast('Đang nén xuất file Excel >100k dòng, vui lòng đợi vài giây...', '');
        getWorker().postMessage({ type: 'EXPORT_RAW_XLSX', payload: { headers: md.headers, rows: md.rows, fileName } });
      }
    } catch (err) {
      showToast('Lỗi xuất Excel: ' + err.message, 'error');
    }
  }

  // ---------------- REVIEW & SELF-LEARNING ----------------
  function renderReviewTab() {
    const sel = document.getElementById('reviewMonthSelect');
    sel.innerHTML = state.allMonths.map(m =>
      `<option value="${m.id}" ${m.id === state.selectedMonthId ? 'selected' : ''}>Tháng ${m.month}/${m.year} (${(m.stats && m.stats.reviewCount) || 0} dòng)</option>`
    ).join('');

    const tbody = document.getElementById('reviewTbody');
    if (!state.activeMonthData || !state.activeMonthData.reviewQueue || !state.activeMonthData.reviewQueue.length) {
      tbody.innerHTML = `<tr><td colspan="9" class="muted-placeholder">Không có dòng nào cần rà soát cho tháng đang chọn.</td></tr>`;
    } else {
      const rq = state.activeMonthData.reviewQueue.filter(item =>
        state.reviewFilter === 'ALL' || item.issueType === state.reviewFilter
      ).slice(0, 120);

      if (!rq.length) {
        tbody.innerHTML = `<tr><td colspan="9" class="muted-placeholder">Không có dòng nào thuộc bộ lọc này.</td></tr>`;
      } else {
        const newProvOptions = (window.VN_ADMIN_DB ? window.VN_ADMIN_DB.newProvinces : []);
        const oldProvOptions = (window.VN_ADMIN_DB ? window.VN_ADMIN_DB.oldProvinces : []);
        tbody.innerHTML = rq.map(item => `
          <tr data-rowidx="${item.rowIndex}" data-issue="${esc(item.issueType)}">
            <td><span class="badge-issue ${item.issueType === 'MISSING_INFO' ? 'miss' : 'prov'}">${item.issueType === 'MISSING_INFO' ? 'Thiếu thông tin' : 'Tỉnh cũ thấp'}</span></td>
            <td>${esc(item.plate)}</td>
            <td title="${esc(item.address)}">${esc(item.address)}</td>
            <td>
              <select class="input-select rev-newprov">
                ${newProvOptions.map(np => `<option value="${esc(np)}" ${np === item.newProvince ? 'selected' : ''}>${esc(np)}</option>`).join('')}
              </select>
            </td>
            <td>
              <select class="input-select rev-oldprov">
                ${oldProvOptions.map(op => `<option value="${esc(op)}" ${op === item.oldProvince ? 'selected' : ''}>${esc(op)}</option>`).join('')}
              </select>
            </td>
            <td title="${esc(item.vin)} | ${esc(item.model)}"><strong>${esc(item.model)}</strong><br><span style="font-size:11px;color:#64748b">${esc(item.vin)}</span></td>
            <td><input type="text" class="input-text rev-type" style="min-width:110px;padding:3px 6px;font-size:12px;" value="${esc(item.vehicleType)}" placeholder="Ô tô con" /></td>
            <td><input type="text" class="input-text rev-brand" style="min-width:105px;padding:3px 6px;font-size:12px;" value="${esc(item.brand)}" placeholder="Nhãn hiệu" /></td>
            <td>
              <button type="button" class="btn btn-primary btn-sm" data-action="save-review-row" data-rowidx="${item.rowIndex}" data-model="${esc(item.model)}" data-vin="${esc(item.vin)}">Lưu &amp; Học</button>
            </td>
          </tr>
        `).join('');
      }
    }

    // Separate Province rules table vs Vehicle rules table
    const provRules = state.customRules.filter(r => r.matchType === 'PROVINCE');
    const vehicleRules = state.customRules.filter(r => r.matchType !== 'PROVINCE');

    const provRulesCountEl = document.getElementById('provRulesCountLabel');
    if (provRulesCountEl) provRulesCountEl.textContent = `${provRules.length} quy tắc`;

    const provRulesTbody = document.getElementById('provRulesTbody');
    if (provRulesTbody) {
      if (!provRules.length) {
        provRulesTbody.innerHTML = `<tr><td colspan="6" class="muted-placeholder">Chưa có quy tắc Tỉnh thành nào được lưu.</td></tr>`;
      } else {
        provRulesTbody.innerHTML = provRules.map(r => `
          <tr>
            <td>Địa chỉ → Tỉnh</td>
            <td><strong>${esc(r.matchValue)}</strong></td>
            <td>${esc(r.newProvince || '')}</td>
            <td>${esc(r.oldProvince || '')}</td>
            <td>${r.updatedAt ? new Date(r.updatedAt).toLocaleString('vi-VN') : ''}</td>
            <td><button type="button" class="btn btn-danger btn-sm" data-action="delete-rule" data-key="${esc(r.key)}">Xóa</button></td>
          </tr>`).join('');
      }
    }

    const rulesTbody = document.getElementById('rulesTbody');
    if (!vehicleRules.length) {
      rulesTbody.innerHTML = `<tr><td colspan="6" class="muted-placeholder">Chưa có quy tắc Xe nào được lưu.</td></tr>`;
    } else {
      rulesTbody.innerHTML = vehicleRules.map(r => `
        <tr>
          <td>${r.matchType === 'VIN8' ? '8 ký tự VIN' : 'Số loại'}</td>
          <td><strong>${esc(r.matchValue)}</strong></td>
          <td>${esc(r.brand || '')}</td>
          <td>${esc(r.vehicleType || '')}</td>
          <td>${r.updatedAt ? new Date(r.updatedAt).toLocaleString('vi-VN') : ''}</td>
          <td><button type="button" class="btn btn-danger btn-sm" data-action="delete-rule" data-key="${esc(r.key)}">Xóa</button></td>
        </tr>`).join('');
    }
  }

  async function saveReviewRow(rowIdx, trEl, model, vin) {
    const md = state.activeMonthData;
    const meta = state.allMonths.find(m => m.id === state.selectedMonthId);
    if (!md || !meta) return;
    const cm = md.colMap;
    const newType = trEl.querySelector('.rev-type').value.trim();
    const newBrand = N.normalizeBrand(trEl.querySelector('.rev-brand').value.trim(), model);
    const newNewProv = trEl.querySelector('.rev-newprov').value;
    const newOldProv = trEl.querySelector('.rev-oldprov').value;
    const issueType = trEl.dataset.issue || '';

    const targetRow = md.rows[rowIdx];
    if (!targetRow) return;
    const origNewProv = targetRow[cm.newProvince];
    const origOldProv = targetRow[cm.oldProvince];
    const rowAddress = cm.address >= 0 ? String(targetRow[cm.address] || '') : '';

    targetRow[cm.vehicleType] = newType;
    targetRow[cm.brand] = newBrand;
    targetRow[cm.newProvince] = newNewProv;
    targetRow[cm.oldProvince] = newOldProv;
    targetRow[cm.note] = 'Đã rà soát thủ công';

    let batchCount = 1;
    const mKey = N.normalizeKey(model);
    if (mKey && newType && newBrand && issueType === 'MISSING_INFO') {
      for (let i = 0; i < md.rows.length; i++) {
        if (i === rowIdx) continue;
        if (N.normalizeKey(md.rows[i][cm.model]) === mKey) {
          const note = String(md.rows[i][cm.note] || '');
          if (note.includes('CẦN RÀ SOÁT: Thiếu')) {
            md.rows[i][cm.vehicleType] = newType;
            md.rows[i][cm.brand] = newBrand;
            md.rows[i][cm.note] = 'Áp dụng từ quy tắc tự học';
            batchCount++;
          }
        }
      }
      await DB.saveCustomRule({ matchType: 'MODEL', matchValue: model, brand: newBrand, vehicleType: newType });
    }

    // Learn & batch-apply province rule when resolving a LOW_PROVINCE row or when province was edited
    const PR = window.THACO_PROVINCE_RESOLVER;
    const addrSig = PR && rowAddress ? PR.extractAddressSignature(rowAddress) : '';
    const normAddr = N.normalizeText(rowAddress);
    const shouldLearnProv = (issueType === 'LOW_PROVINCE' || newNewProv !== origNewProv || newOldProv !== origOldProv) && (addrSig || normAddr);
    if (shouldLearnProv && newNewProv && newOldProv) {
      const ruleVal = addrSig || normAddr;
      for (let i = 0; i < md.rows.length; i++) {
        if (i === rowIdx) continue;
        const rAddr = cm.address >= 0 ? String(md.rows[i][cm.address] || '') : '';
        const rSig = PR ? PR.extractAddressSignature(rAddr) : '';
        if ((addrSig && rSig === addrSig) || (normAddr && N.normalizeText(rAddr) === normAddr)) {
          const note = String(md.rows[i][cm.note] || '');
          if (note.includes('CẦN RÀ SOÁT TỈNH') || note === '') {
            md.rows[i][cm.newProvince] = newNewProv;
            md.rows[i][cm.oldProvince] = newOldProv;
            md.rows[i][cm.note] = 'Áp dụng quy tắc tỉnh đã học';
            batchCount++;
          }
        }
      }
      await DB.saveCustomRule({
        matchType: 'PROVINCE',
        matchValue: ruleVal,
        newProvince: newNewProv,
        oldProvince: newOldProv
      });
    }

    // Remove resolved rows from reviewQueue
    md.reviewQueue = md.reviewQueue.filter(item => {
      if (item.rowIndex === rowIdx) return false;
      if (mKey && newType && newBrand && issueType === 'MISSING_INFO' && item.issueType === 'MISSING_INFO' && N.normalizeKey(item.model) === mKey) return false;
      if (shouldLearnProv && item.issueType === 'LOW_PROVINCE') {
        const iSig = PR ? PR.extractAddressSignature(item.address) : '';
        if ((addrSig && iSig === addrSig) || (normAddr && N.normalizeText(item.address) === normAddr)) return false;
      }
      return true;
    });

    // Recompute monthly cube & multi-dimensional facts immediately so all 3 tables & filters stay 100% accurate
    const recomputed = AG.computeCubeFromRows(md.rows, cm);
    meta.cube = recomputed.cube;
    meta.facts = recomputed.facts;
    meta.schemaVersion = C.SCHEMA_VERSION;
    meta.stats.carNew = recomputed.totalCarNew;
    meta.stats.carTransfer = recomputed.totalCarTransfer;
    meta.stats.excludedByMfgYear = recomputed.excludedByMfgYear || 0;
    meta.stats.reviewCount = md.reviewQueue.length;

    await DB.saveMonth(meta, md);
    if (state.cloudMode && isAdmin() && API) {
      await API.publishCloudMonth(meta).catch(() => {});
      const allRules = await DB.getAllCustomRules();
      await API.saveCloudRules(allRules).catch(() => {});
    }
    await refreshState();
    showToast(`Đã cập nhật ${batchCount} dòng & lưu quy tắc tự học cho các tháng sau.`, 'success');
  }

  // ---------------- 3 REPORT TABLES ----------------
  function getVisiblePeriods() {
    const ym = getYearMonths();
    if (state.reportViewMode === 'FULL') return C.PERIOD_DEFS;
    const monthsSet = new Set(ym.map(m => m.month));
    return C.PERIOD_DEFS.filter(pd => {
      if (pd.isYtd) return true;
      if (pd.isQuarter) return pd.months.some(m => monthsSet.has(m));
      return pd.months.some(m => monthsSet.has(m));
    });
  }

  function renderReports() {
    const ym = getYearMonths();
    const wrap = document.getElementById('reportTableWrap');
    const noteBar = document.getElementById('reportNoteBar');
    if (!ym.length) {
      wrap.innerHTML = `<div class="muted-placeholder" style="padding:48px;">Chưa có dữ liệu năm ${state.year}. Hãy tải file Excel tháng tại tab <strong>Nhập &amp; Xử lý dữ liệu</strong>.</div>`;
      noteBar.textContent = 'Sẵn sàng hiển thị 3 bảng báo cáo sau khi tải dữ liệu.';
      return;
    }

    const { periods, availableMonths } = AG.buildYearPeriodBuckets(ym, state.filters);
    const visPeriods = getVisiblePeriods();
    document.getElementById('reportSubtitle').textContent =
      `Năm ${state.year}  |  Tháng đã nạp: ${availableMonths.map(m => 'T' + m).join(', ')}  |  NSX: ${C.MFG_YEAR_MIN}–${C.MFG_YEAR_MAX}  |  Bộ lọc: ${getFilterSummaryLabel()}`;

    if (state.activeReport === 't1') {
      noteBar.innerHTML = `<strong>Bảng 1:</strong> Tỷ trọng = <code>ĐK Sang tên / ĐK Mới</code> (hiển thị <code>-</code> khi ĐK Mới = 0). <em>MAZDA PREMIUM</em> gồm CX-60, CX-90, MX-5. Xe Trung Quốc khác (Wuling, Haval, GAC, Hongqi...) cộng vào dòng <em>Xe khác</em> dưới SUBARU. <em>THACO AUTO</em> = KIA + Mazda + Mazda Premium + Peugeot + BMW + MINI + Jeep &amp; RAM.`;
      wrap.innerHTML = buildTable1Html(visPeriods, periods);
    } else if (state.activeReport === 't2') {
      noteBar.innerHTML = `<strong>Bảng 2:</strong> Tỷ trọng dòng xe = <code>Dòng xe / Tổng thương hiệu</code>; tỷ trọng tổng thương hiệu = <code>Thương hiệu / THACO AUTO</code>. Theo quy ước: <strong>JEEP &amp; RAM</strong> cộng dồn vào <code>PG (KHÁC)</code>; <strong>MINI</strong> cộng dồn vào <code>BMW (KHÁC)</code>.`;
      wrap.innerHTML = buildTable2Html(visPeriods, periods);
    } else {
      noteBar.innerHTML = `<strong>Bảng 3:</strong> Thống kê đăng ký sang tên xe du lịch <strong>THACO AUTO</strong> theo <strong>63 Tỉnh/Thành cũ</strong>, gom thành 21 Công ty Tỉnh thành chia 2 miền Bắc / Nam. <strong>PEUGEOT</strong> bao gồm JEEP &amp; RAM.`;
      wrap.innerHTML = buildTable3Html(visPeriods, periods);
    }
  }

  function buildTable1Html(visPeriods, periods) {
    const pVals = visPeriods.map(pd => AG.resolveTable1Values(periods[pd.id]));
    let h1 = `<tr><th class="sticky-col-1" rowspan="2" style="min-width:150px">NHÓM THƯƠNG HIỆU</th><th class="sticky-col-2" colspan="2" rowspan="2" style="min-width:210px">THƯƠNG HIỆU</th>`;
    let h2 = `<tr>`;
    visPeriods.forEach(pd => {
      const cls = pd.isYtd ? 'hdr-ytd' : (pd.isQuarter ? 'hdr-q' : '');
      h1 += `<th colspan="3" class="${cls}">${pd.label}</th>`;
      h2 += `<th class="${cls}">ĐK MỚI</th><th class="${cls}">ĐK SANG TÊN</th><th class="${cls}">TỶ TRỌNG</th>`;
    });
    h1 += `</tr>`; h2 += `</tr>`;

    const premCount = 8; // GRP_PREMIUM .. PREMIUM_OTHER
    const mainCount = 27; // GRP_NEAR_MAINSTREAM .. MAINSTREAM_OTHER

    let body = '';
    C.TABLE1_ROWS.forEach(rd => {
      let trCls = '';
      if (rd.kind === 'subtotal') trCls = 'rpt-subtotal';
      else if (rd.kind === 'subtotal_sub' || rd.kind === 'subbrand_total') trCls = 'rpt-sub-china';
      else if (rd.kind === 'grand_total') trCls = 'rpt-grand';
      else if (rd.kind === 'thaco_total') trCls = 'rpt-thaco';
      else if (rd.kind === 'fuel') trCls = 'rpt-fuel';

      body += `<tr class="${trCls}">`;
      if (rd.id === 'GRP_PREMIUM') {
        body += `<td class="sticky-col-1" rowspan="${premCount}" style="background:#f8f8ff;color:#0a2c5c;font-weight:800;text-align:center">THƯƠNG HIỆU<br>PREMIUM</td>`;
      } else if (rd.id === 'GRP_NEAR_MAINSTREAM') {
        body += `<td class="sticky-col-1" rowspan="${mainCount}" style="background:#f8f8ff;color:#0a2c5c;font-weight:800;text-align:center">THƯƠNG HIỆU<br>MAINSTREAM</td>`;
      }

      if (rd.kind === 'grand_total' || rd.kind === 'thaco_total' || rd.kind === 'fuel') {
        body += `<td class="sticky-col-1" colspan="3" style="font-weight:800">${esc(rd.label)}</td>`;
      } else if (rd.parent) {
        if (rd.id === 'OMODA') body += `<td class="sticky-col-2" rowspan="3" style="background:#fff;text-align:center;font-weight:700">CHERY</td>`;
        if (rd.id === 'GEELY') body += `<td class="sticky-col-2" rowspan="3" style="background:#fff;text-align:center;font-weight:700">TASCO</td>`;
        const bStyle = rd.bg ? `background:${rd.bg};` : 'background:#fff;';
        body += `<td class="sticky-col-3" style="${bStyle}">${esc(rd.label)}</td>`;
      } else {
        const bStyle = rd.bg ? `background:${rd.bg};color:${rd.fg || '#0f172a'};` : (rd.kind === 'brand' ? 'background:#fff;' : '');
        const fw = rd.isThaco ? 'font-weight:700;' : '';
        body += `<td class="sticky-col-2" colspan="2" style="${bStyle}${fw}">${esc(rd.label)}</td>`;
      }

      visPeriods.forEach((pd, pIdx) => {
        const v = pVals[pIdx][rd.id] || { n: 0, t: 0 };
        const pCls = pd.isYtd ? 'col-ytd' : (pd.isQuarter ? 'col-q' : '');
        body += `<td class="num ${pCls}">${fmtInt(v.n)}</td><td class="num ${pCls}">${fmtInt(v.t)}</td><td class="pct ${pCls}">${fmtPct(v.t, v.n)}</td>`;
      });
      body += `</tr>`;
    });

    return `<table class="rpt-table rpt-table-t1"><thead>${h1}${h2}</thead><tbody>${body}</tbody></table>`;
  }

  function buildTable2Html(visPeriods, periods) {
    const pVals = visPeriods.map(pd => AG.resolveTable2Values(periods[pd.id]));
    let h1 = `<tr><th class="sticky-col-1" rowspan="2" style="min-width:190px">DÒNG XE</th>`;
    let h2 = `<tr>`;
    visPeriods.forEach(pd => {
      const cls = pd.isYtd ? 'hdr-ytd' : (pd.isQuarter ? 'hdr-q' : '');
      h1 += `<th colspan="2" class="${cls}">${pd.label}</th>`;
      h2 += `<th class="${cls}">SANG TÊN</th><th class="${cls}">TỶ TRỌNG</th>`;
    });
    h1 += `</tr>`; h2 += `</tr>`;

    let body = '';
    C.TABLE2_GROUPS.forEach(grp => {
      grp.models.forEach(m => {
        body += `<tr><td class="sticky-col-1" style="background:#fff">${esc(m.label)}</td>`;
        visPeriods.forEach((pd, pIdx) => {
          const val = pVals[pIdx].models[m.id] || 0;
          const gTot = pVals[pIdx].groupTotals[grp.totalId] || 0;
          const pCls = pd.isYtd ? 'col-ytd' : (pd.isQuarter ? 'col-q' : '');
          body += `<td class="num ${pCls}">${fmtInt(val)}</td><td class="pct ${pCls}">${fmtPct(val, gTot)}</td>`;
        });
        body += `</tr>`;
      });
      body += `<tr class="rpt-subtotal"><td class="sticky-col-1" style="background:#d6e1ff">${esc(grp.totalLabel)}</td>`;
      visPeriods.forEach((pd, pIdx) => {
        const gTot = pVals[pIdx].groupTotals[grp.totalId] || 0;
        const thTot = pVals[pIdx].thacoTotal || 0;
        const pCls = pd.isYtd ? 'col-ytd' : (pd.isQuarter ? 'col-q' : '');
        body += `<td class="num ${pCls}">${fmtInt(gTot)}</td><td class="pct ${pCls}">${fmtPct(gTot, thTot)}</td>`;
      });
      body += `</tr>`;
    });

    body += `<tr class="rpt-thaco"><td class="sticky-col-1" style="background:#0a2c5c">THACO AUTO</td>`;
    visPeriods.forEach((pd, pIdx) => {
      const thTot = pVals[pIdx].thacoTotal || 0;
      const pCls = pd.isYtd ? 'col-ytd' : (pd.isQuarter ? 'col-q' : '');
      body += `<td class="num ${pCls}">${fmtInt(thTot)}</td><td class="pct ${pCls}">${thTot > 0 ? '100,0%' : '-'}</td>`;
    });
    body += `</tr>`;

    return `<table class="rpt-table rpt-table-t2"><thead>${h1}${h2}</thead><tbody>${body}</tbody></table>`;
  }

  function buildTable3Html(visPeriods, periods) {
    const pVals = visPeriods.map(pd => AG.resolveTable3Values(periods[pd.id]));
    let h1 = `<tr><th class="sticky-col-1" rowspan="2" style="min-width:220px">CÔNG TY TỈNH THÀNH</th>`;
    let h2 = `<tr>`;
    visPeriods.forEach(pd => {
      const cls = pd.isYtd ? 'hdr-ytd' : (pd.isQuarter ? 'hdr-q' : '');
      const lbl = pd.isYtd ? `NĂM ${state.year}` : pd.label.toUpperCase();
      h1 += `<th colspan="5" class="${cls}">${lbl}</th>`;
      h2 += `<th class="${cls}">KIA</th><th class="${cls}">MAZDA</th><th class="${cls}">PEUGEOT</th><th class="${cls}">BMW-MINI</th><th class="${cls}">THACO</th>`;
    });
    h1 += `</tr>`; h2 += `</tr>`;

    const cols = ['KIA', 'MAZDA', 'PEUGEOT', 'BMW_MINI', 'THACO'];
    const rowCells = (obj, pd) => {
      const pCls = pd.isYtd ? 'col-ytd' : (pd.isQuarter ? 'col-q' : '');
      return cols.map((k, j) => `<td class="num ${pCls}" ${j === 4 ? 'style="font-weight:700"' : ''}>${fmtInt(obj[k])}</td>`).join('');
    };

    let body = '';
    C.TABLE3_REGIONS.forEach(reg => {
      reg.companies.forEach(co => {
        body += `<tr class="rpt-subtotal"><td class="sticky-col-1" style="background:#d6e1ff">${esc(co.label)}</td>`;
        visPeriods.forEach((pd, pIdx) => { body += rowCells(pVals[pIdx].companyVals[co.id], pd); });
        body += `</tr>`;
        co.provinces.forEach(p => {
          const isFilteringProv = state.filters.company !== 'ALL' || state.filters.newProvince !== 'ALL' || state.filters.oldProvince !== 'ALL';
          const allowedByCo = state.filters.company === 'ALL' || co.id === state.filters.company;
          const allowedByNew = state.filters.newProvince === 'ALL' || (window.VN_ADMIN_DB && window.VN_ADMIN_DB.oldToNew[p] === state.filters.newProvince);
          const allowedByOld = state.filters.oldProvince === 'ALL' || p === state.filters.oldProvince;
          const isMatch = allowedByCo && allowedByNew && allowedByOld;
          const pRowCls = isFilteringProv ? (isMatch ? 'rpt-prov rpt-prov-active' : 'rpt-prov rpt-prov-dim') : 'rpt-prov';
          body += `<tr class="${pRowCls}"><td class="sticky-col-1 lbl">${esc(p)}</td>`;
          visPeriods.forEach((pd, pIdx) => { body += rowCells(pVals[pIdx].provVals[p], pd); });
          body += `</tr>`;
        });
      });
      body += `<tr class="rpt-region"><td class="sticky-col-1" style="background:#fce5cd">${esc(reg.label)}</td>`;
      visPeriods.forEach((pd, pIdx) => { body += rowCells(pVals[pIdx].regionVals[reg.id], pd); });
      body += `</tr>`;
    });

    body += `<tr class="rpt-grand-red"><td class="sticky-col-1" style="background:#f4cccc">TỔNG CỘNG</td>`;
    visPeriods.forEach((pd, pIdx) => { body += rowCells(pVals[pIdx].grand, pd); });
    body += `</tr>`;

    return `<table class="rpt-table rpt-table-t3"><thead>${h1}${h2}</thead><tbody>${body}</tbody></table>`;
  }

  async function triggerExportThreeTables() {
    const ym = getYearMonths();
    if (!ym.length) { showToast('Chưa có dữ liệu tháng nào trong năm ' + state.year + ' để xuất báo cáo.', 'error'); return; }
    try {
      showToast('Đang tạo file Excel 3 bảng chuẩn THACO AUTO (có công thức động)...', '');
      const fileName = await EX.exportThreeTablesReport({
        year: state.year,
        filters: state.filters,
        filterSummaryLabel: getFilterSummaryLabel(),
        monthRecords: ym
      });
      showToast('Đã xuất báo cáo thành công: ' + fileName, 'success');
    } catch (err) {
      showToast('Lỗi xuất báo cáo: ' + err.message, 'error');
    }
  }

  // ---------------- SETTINGS: PROVINCE REF TABLE ----------------
  function renderProvinceReference() {
    const tbody = document.getElementById('provRefTbody');
    if (!window.VN_ADMIN_DB) return;
    const q = N.normalizeText(document.getElementById('provRefSearch').value || '');
    const coLabelById = {};
    C.TABLE3_REGIONS.forEach(r => r.companies.forEach(co => { coLabelById[co.id] = co.label; }));

    const rows = window.VN_ADMIN_DB.newProvinces.filter(np => {
      if (!q) return true;
      const olds = (window.VN_ADMIN_DB.newToOlds[np] || []).join(' ');
      return N.normalizeText(`${np} ${olds}`).includes(q);
    });

    tbody.innerHTML = rows.map((np, i) => {
      const olds = window.VN_ADMIN_DB.newToOlds[np] || [];
      const cos = [...new Set(olds.map(o => coLabelById[C.OLD_PROV_TO_COMPANY[o]] || ''))].filter(Boolean);
      return `<tr>
        <td>${i + 1}</td>
        <td><strong>${esc(np)}</strong></td>
        <td>${olds.map(o => `<span class="badge-muted" style="margin-right:4px">${esc(o)}</span>`).join('')}</td>
        <td style="text-align:center">${olds.length}</td>
        <td>${esc(cos.join(', '))}</td>
      </tr>`;
    }).join('');
  }

  // ---------------- EVENT WIRING ----------------
  function wireEvents() {
    document.querySelectorAll('.nav-tab').forEach(b => {
      b.addEventListener('click', () => switchTab(b.dataset.tab));
    });
    const mobFilterBtn = document.getElementById('btnToggleMobileFilters');
    const filterBar = document.getElementById('globalFilterBar');
    if (mobFilterBtn && filterBar) {
      mobFilterBtn.addEventListener('click', () => {
        const isOpen = filterBar.classList.toggle('mobile-open');
        mobFilterBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      });
    }
    let lastIsMobile = window.innerWidth <= 640;
    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        const nowMobile = window.innerWidth <= 640;
        if (nowMobile !== lastIsMobile) {
          lastIsMobile = nowMobile;
          if (state.activeTab === 'dashboard' && getYearMonths().length > 0) {
            renderDashboard();
          }
        }
      }, 150);
    });
    const applyFiltersAndRender = () => {
      populateFilterDropdowns();
      updateReconcileBadge();
      renderDashboard();
      renderReports();
    };
    document.getElementById('filterCompany').addEventListener('change', e => {
      state.filters.company = e.target.value;
      state.filters.oldProvince = 'ALL';
      applyFiltersAndRender();
    });
    document.getElementById('filterNewProv').addEventListener('change', e => {
      state.filters.newProvince = e.target.value;
      state.filters.oldProvince = 'ALL'; // reset child province when parent changes
      applyFiltersAndRender();
    });
    document.getElementById('filterOldProv').addEventListener('change', e => {
      state.filters.oldProvince = e.target.value;
      applyFiltersAndRender();
    });
    document.getElementById('filterUsage').addEventListener('change', e => {
      state.filters.usageType = e.target.value;
      applyFiltersAndRender();
    });
    document.getElementById('filterFuel').addEventListener('change', e => {
      state.filters.fuel = e.target.value;
      applyFiltersAndRender();
    });
    document.getElementById('btnResetFilters').addEventListener('click', () => {
      const authCos = getAuthorizedCompanies();
      const defaultCo = (!isAdmin() && authCos.length === 1) ? authCos[0].id : 'ALL';
      state.filters = { company: defaultCo, newProvince: 'ALL', oldProvince: 'ALL', usageType: 'ALL', fuel: 'ALL' };
      applyFiltersAndRender();
    });
    document.getElementById('yearSelect').addEventListener('change', async e => {
      state.year = parseInt(e.target.value, 10);
      await refreshState();
    });
    document.getElementById('dashPeriodSelect').addEventListener('change', e => {
      state.dashPeriod = e.target.value;
      renderDashboard();
    });

    document.getElementById('btnQuickUpload').addEventListener('click', () => {
      switchTab('import');
      document.getElementById('fileInput').click();
    });
    document.getElementById('btnEmptyUpload').addEventListener('click', () => {
      switchTab('import');
      document.getElementById('fileInput').click();
    });
    document.getElementById('btnExportReport').addEventListener('click', triggerExportThreeTables);
    document.getElementById('btnExportReportTab').addEventListener('click', triggerExportThreeTables);
    document.getElementById('btnExportCleanedRaw').addEventListener('click', () => triggerExportCleanedRaw());

    // Dropzone
    const dz = document.getElementById('dropzone');
    const fi = document.getElementById('fileInput');
    dz.addEventListener('click', () => fi.click());
    dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('dragover'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
    dz.addEventListener('drop', e => {
      e.preventDefault(); dz.classList.remove('dragover');
      if (e.dataTransfer.files && e.dataTransfer.files[0]) handleFileSelected(e.dataTransfer.files[0]);
    });
    fi.addEventListener('change', e => {
      if (e.target.files && e.target.files[0]) { handleFileSelected(e.target.files[0]); e.target.value = ''; }
    });

    // Saved months actions
    document.getElementById('savedMonthsList').addEventListener('click', async e => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const { action, id } = btn.dataset;
      if (action === 'select-month') {
        state.selectedMonthId = id;
        state.activeMonthData = await DB.getMonthRows(id);
        state.previewPage = 0;
        renderSavedMonths();
        renderProcessStatsAndPreview();
        renderReviewTab();
      } else if (action === 'export-month') {
        await triggerExportCleanedRaw(id);
      } else if (action === 'delete-month') {
        if (!confirm(`Bạn chắc chắn muốn xóa dữ liệu ${id}?`)) return;
        await DB.deleteMonth(id);
        if (state.cloudMode && isAdmin() && API) {
          await API.deleteCloudMonth(id).catch(() => {});
        }
        if (state.selectedMonthId === id) { state.selectedMonthId = null; state.activeMonthData = null; }
        await refreshState();
        showToast('Đã xóa tháng ' + id);
      }
    });

    // Preview search/filters/pagination
    ['previewSearch', 'chkOnlyCars', 'chkOnlyValidYear', 'chkOnlyImputed'].forEach(id => {
      document.getElementById(id).addEventListener('input', () => { state.previewPage = 0; renderPreviewTable(); });
    });
    document.getElementById('btnPrevPage').addEventListener('click', () => { if (state.previewPage > 0) { state.previewPage--; renderPreviewTable(); } });
    document.getElementById('btnNextPage').addEventListener('click', () => { state.previewPage++; renderPreviewTable(); });

    // Review tab
    document.getElementById('reviewMonthSelect').addEventListener('change', async e => {
      state.selectedMonthId = e.target.value;
      state.activeMonthData = await DB.getMonthRows(state.selectedMonthId);
      renderReviewTab();
    });
    document.querySelectorAll('[data-revfilter]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.reviewFilter = btn.dataset.revfilter;
        document.querySelectorAll('[data-revfilter]').forEach(b => b.classList.toggle('active-filter', b === btn));
        renderReviewTab();
      });
    });
    document.getElementById('reviewTbody').addEventListener('change', e => {
      const selNew = e.target.closest('select.rev-newprov');
      if (!selNew || !window.VN_ADMIN_DB) return;
      const tr = selNew.closest('tr');
      const selOld = tr && tr.querySelector('select.rev-oldprov');
      if (!selOld) return;
      const validOlds = window.VN_ADMIN_DB.newToOlds[selNew.value] || [];
      if (validOlds.length && !validOlds.includes(selOld.value)) {
        selOld.value = validOlds[0];
      }
    });
    document.getElementById('reviewTbody').addEventListener('click', async e => {
      const btn = e.target.closest('button[data-action="save-review-row"]');
      if (!btn) return;
      await saveReviewRow(Number(btn.dataset.rowidx), btn.closest('tr'), btn.dataset.model, btn.dataset.vin);
    });
    document.getElementById('btnAddRuleToggle').addEventListener('click', () => {
      document.getElementById('addRuleForm').classList.toggle('hidden');
    });
    document.getElementById('btnSaveRule').addEventListener('click', async () => {
      const matchType = document.getElementById('ruleMatchType').value;
      const matchValue = document.getElementById('ruleMatchValue').value.trim();
      const brand = N.normalizeBrand(document.getElementById('ruleBrand').value.trim());
      const vehicleType = document.getElementById('ruleType').value;
      if (!matchValue || !brand) { showToast('Vui lòng nhập đầy đủ giá trị khớp và nhãn hiệu.', 'error'); return; }
      await DB.saveCustomRule({ matchType, matchValue, brand, vehicleType });
      if (state.cloudMode && isAdmin() && API) {
        const allRules = await DB.getAllCustomRules();
        await API.saveCloudRules(allRules).catch(() => {});
      }
      document.getElementById('ruleMatchValue').value = '';
      document.getElementById('ruleBrand').value = '';
      await refreshState();
      showToast('Đã lưu quy tắc tự học.', 'success');
    });
    const handleDeleteRuleClick = async e => {
      const btn = e.target.closest('button[data-action="delete-rule"]');
      if (!btn) return;
      await DB.deleteCustomRule(btn.dataset.key);
      if (state.cloudMode && isAdmin() && API) {
        const allRules = await DB.getAllCustomRules();
        await API.saveCloudRules(allRules).catch(() => {});
      }
      await refreshState();
      showToast('Đã xóa quy tắc.');
    };
    const provRulesTbodyEl = document.getElementById('provRulesTbody');
    if (provRulesTbodyEl) provRulesTbodyEl.addEventListener('click', handleDeleteRuleClick);
    document.getElementById('rulesTbody').addEventListener('click', handleDeleteRuleClick);

    // Report sub-tabs
    document.querySelectorAll('.subtab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.activeReport = btn.dataset.report;
        document.querySelectorAll('.subtab-btn').forEach(b => b.classList.toggle('active', b === btn));
        renderReports();
      });
    });
    document.getElementById('reportViewMode').addEventListener('change', e => {
      state.reportViewMode = e.target.value;
      renderReports();
    });

    // Settings
    document.getElementById('provRefSearch').addEventListener('input', renderProvinceReference);
    document.getElementById('btnBackupJson').addEventListener('click', async () => {
      const json = await DB.exportBackupJson();
      EX.downloadBlob(json, `THACO_AUTO_Backup_${new Date().toISOString().slice(0, 10)}.json`, 'application/json');
      showToast('Đã tải xuống file sao lưu JSON.', 'success');
    });
    document.getElementById('btnRestoreJson').addEventListener('click', () => document.getElementById('restoreJsonInput').click());
    document.getElementById('restoreJsonInput').addEventListener('change', async e => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try {
        const res = await DB.importBackupJson(await f.text());
        await refreshState();
        showToast(`Đã khôi phục ${res.months} tháng & ${res.rules} quy tắc.`, 'success');
      } catch (err) {
        showToast('Lỗi khôi phục: ' + err.message, 'error');
      }
      e.target.value = '';
    });
    document.getElementById('btnClearAll').addEventListener('click', async () => {
      if (!confirm('Xóa toàn bộ dữ liệu các tháng và quy tắc đã lưu trên máy này?')) return;
      await DB.clearAllData();
      state.selectedMonthId = null; state.activeMonthData = null;
      await refreshState();
      showToast('Đã xóa toàn bộ dữ liệu nội bộ.');
    });
  }

  // ---------------- CLOUD SYNC & USER MANAGEMENT (ADMIN) ----------------
  function renderUserCompaniesCheckboxes(selectedIds = []) {
    const grid = document.getElementById('userCompaniesGrid');
    if (!grid || !C.COMPANIES_FLAT) return;
    const set = new Set(selectedIds || []);
    grid.innerHTML = C.COMPANIES_FLAT.map(co => `
      <label class="company-check-item">
        <input type="checkbox" name="uCompany" value="${esc(co.id)}" ${set.has(co.id) ? 'checked' : ''} />
        <span>${esc(co.label)}</span>
      </label>
    `).join('');
  }

  function renderUsersTable() {
    const tbody = document.getElementById('usersTbody');
    const lbl = document.getElementById('usersCountLabel');
    if (!tbody) return;
    if (lbl) lbl.textContent = `${state.usersList.length} tài khoản`;
    if (!state.usersList.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="muted-placeholder">Chưa có tài khoản nào.</td></tr>`;
      return;
    }
    tbody.innerHTML = state.usersList.map(u => {
      const coText = u.role === 'ADMIN'
        ? '<em>Toàn quốc (21 Công ty)</em>'
        : (u.allowedCompanies || []).map(cid => (C.COMPANY_BY_ID[cid] ? C.COMPANY_BY_ID[cid].label.replace('THACO AUTO ', '') : cid)).join(', ');
      const statusBadge = u.active !== false
        ? `<span class="badge-issue ok">Hoạt động</span>`
        : `<span class="badge-issue miss">Đã khóa</span>`;
      return `
        <tr>
          <td class="mono"><strong>${esc(u.username)}</strong></td>
          <td>${esc(u.displayName)}</td>
          <td>${u.role === 'ADMIN' ? '<strong>Admin</strong>' : 'Công ty'}</td>
          <td title="${esc(coText)}">${coText}</td>
          <td>${statusBadge}</td>
          <td>
            <div class="btn-row">
              <button type="button" class="btn btn-outline btn-sm" data-action="edit-user" data-user="${esc(u.username)}">Sửa</button>
              <button type="button" class="btn btn-danger btn-sm" data-action="delete-user" data-user="${esc(u.username)}">Xóa</button>
            </div>
          </td>
        </tr>`;
    }).join('');
  }

  async function loadUsersTab() {
    if (!state.cloudMode || !isAdmin() || !API) return;
    try {
      state.usersList = await API.listUsers();
      renderUsersTable();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function showLoginScreen() {
    document.body.classList.add('auth-locked');
    const overlay = document.getElementById('loginOverlay');
    if (overlay) overlay.classList.remove('hidden');
    const btn = document.getElementById('btnLoginSubmit');
    if (btn) btn.disabled = false;
    const input = document.getElementById('loginUsername');
    if (input) input.focus();
  }

  function hideLoginScreen() {
    const overlay = document.getElementById('loginOverlay');
    if (overlay) overlay.classList.add('hidden');
    document.body.classList.remove('auth-locked');
  }

  function wireAuthAndUsersEvents() {
    // Login Form
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
      loginForm.addEventListener('submit', async e => {
        e.preventDefault();
        const errEl = document.getElementById('loginError');
        const btn = document.getElementById('btnLoginSubmit');
        errEl.classList.add('hidden');
        btn.disabled = true;
        btn.textContent = 'Đang đăng nhập...';
        try {
          const username = document.getElementById('loginUsername').value.trim();
          const password = document.getElementById('loginPassword').value;
          state.currentUser = await API.login(username, password);
          hideLoginScreen();
          document.getElementById('loginPassword').value = '';
          applyRolePermissions();
          await refreshState();
          if (isAdmin()) await loadUsersTab();
          showToast(`Xin chào ${state.currentUser.displayName}!`, 'success');
        } catch (err) {
          errEl.textContent = err.message;
          errEl.classList.remove('hidden');
        } finally {
          btn.disabled = false;
          btn.textContent = 'Đăng nhập';
        }
      });
    }

    // Logout & Change Password
    const btnLogout = document.getElementById('btnLogout');
    if (btnLogout) {
      btnLogout.addEventListener('click', async () => {
        await API.logout();
        state.currentUser = null;
        state.allMonths = [];
        state.filters = { company: 'ALL', newProvince: 'ALL', oldProvince: 'ALL', usageType: 'ALL', fuel: 'ALL' };
        showLoginScreen();
      });
    }

    const pwdModal = document.getElementById('pwdModal');
    const btnChangePwd = document.getElementById('btnChangePwd');
    if (btnChangePwd && pwdModal) {
      btnChangePwd.addEventListener('click', () => {
        document.getElementById('pwdError').classList.add('hidden');
        document.getElementById('pwdForm').reset();
        pwdModal.showModal();
      });
      document.getElementById('btnCancelPwd').addEventListener('click', () => pwdModal.close());
      document.getElementById('pwdForm').addEventListener('submit', async e => {
        e.preventDefault();
        const errEl = document.getElementById('pwdError');
        errEl.classList.add('hidden');
        try {
          await API.changePassword(
            document.getElementById('oldPwdInput').value,
            document.getElementById('newPwdInput').value
          );
          pwdModal.close();
          showToast('Đã cập nhật mật khẩu thành công.', 'success');
        } catch (err) {
          errEl.textContent = err.message;
          errEl.classList.remove('hidden');
        }
      });
    }

    // Admin Sync All Local Months to Cloud
    const btnSyncAll = document.getElementById('btnSyncAllCloud');
    if (btnSyncAll) {
      btnSyncAll.addEventListener('click', async () => {
        if (!state.cloudMode || !isAdmin()) return;
        btnSyncAll.disabled = true;
        const origLabel = btnSyncAll.textContent;
        try {
          const localMonths = (await DB.getAllMonths()).filter(m => Array.isArray(m.facts));
          let count = 0;
          for (const m of localMonths) {
            btnSyncAll.textContent = `Đang đồng bộ (${count + 1}/${localMonths.length})...`;
            await API.publishCloudMonth(m);
            count++;
          }
          const localRules = await DB.getAllCustomRules();
          if (localRules.length) await API.saveCloudRules(localRules);
          await refreshState();
          showToast(`Đã đồng bộ ${count} tháng lên Vercel Cloud.`, 'success');
        } catch (err) {
          showToast('Lỗi đồng bộ: ' + err.message, 'error');
        } finally {
          btnSyncAll.textContent = origLabel;
          btnSyncAll.disabled = false;
        }
      });
    }

    // User Management Form
    renderUserCompaniesCheckboxes([]);
    const uRole = document.getElementById('uRole');
    const uCoSec = document.getElementById('uCompaniesSection');
    if (uRole && uCoSec) {
      uRole.addEventListener('change', () => uCoSec.classList.toggle('hidden', uRole.value === 'ADMIN'));
    }
    document.getElementById('btnSelectAllCo').addEventListener('click', () => {
      document.querySelectorAll('#userCompaniesGrid input[type="checkbox"]').forEach(c => { c.checked = true; });
    });
    document.getElementById('btnClearAllCo').addEventListener('click', () => {
      document.querySelectorAll('#userCompaniesGrid input[type="checkbox"]').forEach(c => { c.checked = false; });
    });

    const resetUserForm = () => {
      state.editingUsername = null;
      document.getElementById('userManageForm').reset();
      document.getElementById('uUsername').disabled = false;
      document.getElementById('userFormTitle').textContent = 'Tạo hoặc cập nhật tài khoản';
      document.getElementById('uPwdHint').textContent = '(tối thiểu 6 ký tự)';
      document.getElementById('btnCancelEditUser').classList.add('hidden');
      uCoSec.classList.remove('hidden');
      renderUserCompaniesCheckboxes([]);
    };
    document.getElementById('btnCancelEditUser').addEventListener('click', resetUserForm);

    document.getElementById('userManageForm').addEventListener('submit', async e => {
      e.preventDefault();
      const username = document.getElementById('uUsername').value.trim().toLowerCase();
      const displayName = document.getElementById('uDisplayName').value.trim();
      const password = document.getElementById('uPassword').value;
      const role = document.getElementById('uRole').value;
      const active = document.getElementById('uActive').value === 'true';
      const allowedCompanies = Array.from(document.querySelectorAll('#userCompaniesGrid input[type="checkbox"]:checked')).map(c => c.value);
      try {
        state.usersList = await API.saveUser({ username, displayName, password, role, active, allowedCompanies });
        renderUsersTable();
        resetUserForm();
        showToast('Đã lưu tài khoản thành công.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('usersTbody').addEventListener('click', async e => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const uname = btn.dataset.user;
      if (btn.dataset.action === 'edit-user') {
        const u = state.usersList.find(x => x.username === uname);
        if (!u) return;
        state.editingUsername = u.username;
        document.getElementById('uUsername').value = u.username;
        document.getElementById('uUsername').disabled = true;
        document.getElementById('uDisplayName').value = u.displayName;
        document.getElementById('uPassword').value = '';
        document.getElementById('uPwdHint').textContent = '(để trống nếu giữ nguyên mật khẩu cũ)';
        document.getElementById('uRole').value = u.role;
        document.getElementById('uActive').value = u.active !== false ? 'true' : 'false';
        uCoSec.classList.toggle('hidden', u.role === 'ADMIN');
        renderUserCompaniesCheckboxes(u.allowedCompanies || []);
        document.getElementById('userFormTitle').textContent = `Sửa tài khoản: ${u.username}`;
        document.getElementById('btnCancelEditUser').classList.remove('hidden');
      } else if (btn.dataset.action === 'delete-user') {
        if (!confirm(`Xóa tài khoản "${uname}"?`)) return;
        try {
          state.usersList = await API.deleteUser(uname);
          renderUsersTable();
          showToast('Đã xóa tài khoản.');
        } catch (err) {
          showToast(err.message, 'error');
        }
      }
    });

    // Load users whenever switching to users tab
    const navUsers = document.getElementById('navTabUsers');
    if (navUsers) navUsers.addEventListener('click', loadUsersTab);
  }

  // Expose light hook for debugging/verification
  window.__THACO_APP__ = { state, refreshState, triggerExportThreeTables };

  document.addEventListener('DOMContentLoaded', async () => {
    wireEvents();
    wireAuthAndUsersEvents();
    if (API) {
      const sess = await API.detectSession();
      state.cloudMode = sess.cloudMode;
      state.currentUser = sess.user;
    } else {
      state.cloudMode = false;
      state.currentUser = { username: 'local', displayName: 'Nội bộ', role: 'ADMIN', allowedCompanies: [] };
    }

    if (state.cloudMode && !state.currentUser) {
      showLoginScreen();
      return;
    }

    hideLoginScreen();
    applyRolePermissions();
    await refreshState();
  });
})();
