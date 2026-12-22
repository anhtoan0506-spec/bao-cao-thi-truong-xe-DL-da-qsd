// Pre-Aggregated Multi-Dimensional Fact Tuples & Rollup Engine (Bảng 1, Bảng 2, Bảng 3)
(function (global) {
  'use strict';

  const C = global.THACO_CONSTANTS;
  const N = global.THACO_NORMALIZER;

  function createEmptyFuel4() {
    return {
      n: { GASOLINE: 0, DIESEL: 0, EV: 0, HYBRID: 0 },
      t: { GASOLINE: 0, DIESEL: 0, EV: 0, HYBRID: 0 }
    };
  }

  function createEmptyColorBucket() {
    return {
      t1: {}, // rowId -> { n: 0, t: 0 }
      t2: {}, // modelId -> count (transfer only)
      t3: {}, // oldProvince -> { KIA: 0, MAZDA: 0, PEUGEOT: 0, BMW_MINI: 0 } (transfer only)
      fuel4: createEmptyFuel4()
    };
  }

  function createEmptyCube() {
    return {
      ALL: createEmptyColorBucket(),
      WHITE: createEmptyColorBucket(),
      YELLOW: createEmptyColorBucket(),
      BLUE: createEmptyColorBucket(),
      OTHER: createEmptyColorBucket()
    };
  }

  function incT1(bucket, rowId, field, qty) {
    const q = qty || 1;
    if (!bucket.t1[rowId]) bucket.t1[rowId] = { n: 0, t: 0 };
    bucket.t1[rowId][field] += q;
  }

  function incT2(bucket, modelId, qty) {
    bucket.t2[modelId] = (bucket.t2[modelId] || 0) + (qty || 1);
  }

  function incT3(bucket, oldProv, brandCol, qty) {
    if (!bucket.t3[oldProv]) bucket.t3[oldProv] = { KIA: 0, MAZDA: 0, PEUGEOT: 0, BMW_MINI: 0 };
    bucket.t3[oldProv][brandCol] += (qty || 1);
  }

  function normalizeFuelKey(fuel) {
    if (fuel === 'GASOLINE' || fuel === 'DIESEL' || fuel === 'EV' || fuel === 'HYBRID') return fuel;
    return 'GASOLINE'; // legacy fallback
  }

  function fuelKeyToTable1Row(fuel) {
    if (fuel === 'EV') return 'FUEL_EV';
    if (fuel === 'HYBRID') return 'FUEL_HYBRID';
    return 'FUEL_ICE'; // GASOLINE + DIESEL
  }

  // Fact tuple layout: [status, plateColor, fuel4, newProvince, oldProvince, b1Id, t2ModelId, t3Col, count]
  function createFactAccumulator() {
    const map = new Map();
    return {
      add(rec) {
        if (!N.isPassengerCar(rec.vehicleType)) return;
        if (rec.status !== 'NEW' && rec.status !== 'TRANSFER') return;
        if (rec.yearMfg !== undefined && !N.isValidMfgYear(rec.yearMfg)) return;
        const fuel = normalizeFuelKey(rec.fuel);
        const plateColor = rec.plateColor || 'OTHER';
        const newProv = rec.newProvince || 'Chưa xác định';
        const oldProv = rec.oldProvince || 'CHƯA XÁC ĐỊNH';
        const b1Id = N.classifyTable1BrandId(rec.brand, rec.model);
        const t2Info = rec.status === 'TRANSFER' ? N.classifyTable2Model(rec.brand, rec.model) : null;
        const t2ModelId = t2Info ? t2Info.modelId : '';
        const t3Col = rec.status === 'TRANSFER' ? (N.classifyTable3BrandCol(rec.brand) || '') : '';
        const key = `${rec.status}|${plateColor}|${fuel}|${newProv}|${oldProv}|${b1Id}|${t2ModelId}|${t3Col}`;
        const prev = map.get(key);
        if (prev) {
          prev[8] += 1;
        } else {
          map.set(key, [rec.status, plateColor, fuel, newProv, oldProv, b1Id, t2ModelId, t3Col, 1]);
        }
      },
      toArray() {
        return Array.from(map.values());
      }
    };
  }

  function addRecordToCube(cube, rec) {
    if (!N.isPassengerCar(rec.vehicleType)) return;
    if (rec.status !== 'NEW' && rec.status !== 'TRANSFER') return;
    if (rec.yearMfg !== undefined && !N.isValidMfgYear(rec.yearMfg)) return;

    const field = rec.status === 'NEW' ? 'n' : 't';
    const b1Id = N.classifyTable1BrandId(rec.brand, rec.model);
    const fuel = normalizeFuelKey(rec.fuel);
    const fuelRow = fuelKeyToTable1Row(fuel);

    const t2Info = rec.status === 'TRANSFER' ? N.classifyTable2Model(rec.brand, rec.model) : null;
    const t3Col = rec.status === 'TRANSFER' ? N.classifyTable3BrandCol(rec.brand) : null;
    const oldProv = rec.oldProvince || 'CHƯA XÁC ĐỊNH';

    const targetBuckets = [cube.ALL];
    if (rec.plateColor === 'WHITE') targetBuckets.push(cube.WHITE);
    else if (rec.plateColor === 'YELLOW') targetBuckets.push(cube.YELLOW);
    else if (rec.plateColor === 'BLUE') targetBuckets.push(cube.BLUE);
    else targetBuckets.push(cube.OTHER);

    for (let i = 0; i < targetBuckets.length; i++) {
      const b = targetBuckets[i];
      incT1(b, b1Id, field, 1);
      incT1(b, fuelRow, field, 1);
      if (b.fuel4) b.fuel4[field][fuel] += 1;
      if (t2Info) incT2(b, t2Info.modelId, 1);
      if (t3Col) incT3(b, oldProv, t3Col, 1);
    }
  }

  function buildFactsFromRows(rows, colMap) {
    const acc = createFactAccumulator();
    const hasYearCol = colMap && colMap.yearMfg !== undefined && colMap.yearMfg >= 0;
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const vType = r[colMap.vehicleType];
      if (!N.isPassengerCar(vType)) continue;
      const status = N.classifyStatus(r[colMap.status]);
      if (status !== 'NEW' && status !== 'TRANSFER') continue;
      const yearMfgVal = hasYearCol ? r[colMap.yearMfg] : undefined;
      if (hasYearCol && !N.isValidMfgYear(yearMfgVal)) continue;
      const brand = r[colMap.brand];
      const model = r[colMap.model];
      const fuel = N.classifyFuel(r[colMap.fuel], brand, model);
      const plateColor = N.classifyPlateColor(r[colMap.plateColor]);
      acc.add({
        vehicleType: vType,
        brand,
        model,
        fuel,
        status,
        plateColor,
        yearMfg: yearMfgVal,
        newProvince: colMap.newProvince >= 0 ? r[colMap.newProvince] : 'Chưa xác định',
        oldProvince: colMap.oldProvince >= 0 ? r[colMap.oldProvince] : 'CHƯA XÁC ĐỊNH'
      });
    }
    return acc.toArray();
  }

  function computeCubeFromRows(rows, colMap) {
    const cube = createEmptyCube();
    const acc = createFactAccumulator();
    const hasYearCol = colMap && colMap.yearMfg !== undefined && colMap.yearMfg >= 0;
    let totalCarNew = 0, totalCarTransfer = 0;
    let totalOtherType = 0, excludedByMfgYear = 0;
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const vType = r[colMap.vehicleType];
      if (!N.isPassengerCar(vType)) { totalOtherType++; continue; }
      const status = N.classifyStatus(r[colMap.status]);
      if (status !== 'NEW' && status !== 'TRANSFER') continue;
      const yearMfgVal = hasYearCol ? r[colMap.yearMfg] : undefined;
      if (hasYearCol && !N.isValidMfgYear(yearMfgVal)) {
        excludedByMfgYear++;
        continue;
      }
      if (status === 'NEW') totalCarNew++; else totalCarTransfer++;
      const brand = r[colMap.brand];
      const model = r[colMap.model];
      const fuel = N.classifyFuel(r[colMap.fuel], brand, model);
      const plateColor = N.classifyPlateColor(r[colMap.plateColor]);
      const rec = {
        vehicleType: vType,
        brand,
        model,
        fuel,
        status,
        plateColor,
        yearMfg: yearMfgVal,
        newProvince: colMap.newProvince >= 0 ? r[colMap.newProvince] : 'Chưa xác định',
        oldProvince: colMap.oldProvince >= 0 ? r[colMap.oldProvince] : 'CHƯA XÁC ĐỊNH'
      };
      addRecordToCube(cube, rec);
      acc.add(rec);
    }
    return { cube, facts: acc.toArray(), totalCarNew, totalCarTransfer, totalOtherType, excludedByMfgYear };
  }

  function normalizeFilters(filtersOrLegacy) {
    if (!filtersOrLegacy) {
      return { company: 'ALL', newProvince: 'ALL', oldProvince: 'ALL', usageType: 'ALL', fuel: 'ALL' };
    }
    if (typeof filtersOrLegacy === 'string') {
      return { company: 'ALL', newProvince: 'ALL', oldProvince: 'ALL', usageType: filtersOrLegacy || 'ALL', fuel: 'ALL' };
    }
    return {
      company: filtersOrLegacy.company || 'ALL',
      newProvince: filtersOrLegacy.newProvince || 'ALL',
      oldProvince: filtersOrLegacy.oldProvince || 'ALL',
      usageType: filtersOrLegacy.usageType || 'ALL',
      fuel: filtersOrLegacy.fuel || 'ALL'
    };
  }

  // Fast (<3ms) multi-dimensional cross-filter from fact tuples
  function buildBucketFromFacts(facts, filtersInput) {
    const f = normalizeFilters(filtersInput);
    const out = createEmptyColorBucket();
    if (!Array.isArray(facts) || !facts.length) return out;

    const coObj = f.company !== 'ALL' && C.COMPANY_BY_ID ? C.COMPANY_BY_ID[f.company] : null;
    const companyProvSet = coObj ? new Set(coObj.provinces) : null;
    const filterNewP = f.newProvince !== 'ALL';
    const filterOldP = f.oldProvince !== 'ALL';
    const filterUsage = f.usageType !== 'ALL';
    const filterFuel = f.fuel !== 'ALL';

    for (let i = 0; i < facts.length; i++) {
      const tup = facts[i];
      // [status, plateColor, fuel, newProv, oldProv, b1Id, t2ModelId, t3Col, count]
      if (filterUsage && tup[1] !== f.usageType) continue;
      if (filterFuel && tup[2] !== f.fuel) continue;
      if (filterNewP && tup[3] !== f.newProvince) continue;
      if (filterOldP && tup[4] !== f.oldProvince) continue;
      if (companyProvSet && !companyProvSet.has(tup[4])) continue;

      const status = tup[0];
      const field = status === 'NEW' ? 'n' : 't';
      const fuel = tup[2];
      const oldProv = tup[4];
      const b1Id = tup[5];
      const t2ModelId = tup[6];
      const t3Col = tup[7];
      const qty = tup[8];

      incT1(out, b1Id, field, qty);
      incT1(out, fuelKeyToTable1Row(fuel), field, qty);
      if (out.fuel4[field][fuel] !== undefined) out.fuel4[field][fuel] += qty;

      if (status === 'TRANSFER') {
        if (t2ModelId) incT2(out, t2ModelId, qty);
        if (t3Col) incT3(out, oldProv, t3Col, qty);
      }
    }
    return out;
  }

  // Merge array of buckets (for Quarters / YTD)
  function mergeBuckets(buckets) {
    const out = createEmptyColorBucket();
    buckets.forEach(b => {
      if (!b) return;
      for (const [k, v] of Object.entries(b.t1 || {})) {
        if (!out.t1[k]) out.t1[k] = { n: 0, t: 0 };
        out.t1[k].n += v.n || 0;
        out.t1[k].t += v.t || 0;
      }
      for (const [k, v] of Object.entries(b.t2 || {})) {
        out.t2[k] = (out.t2[k] || 0) + (v || 0);
      }
      for (const [p, cols] of Object.entries(b.t3 || {})) {
        if (!out.t3[p]) out.t3[p] = { KIA: 0, MAZDA: 0, PEUGEOT: 0, BMW_MINI: 0 };
        out.t3[p].KIA += cols.KIA || 0;
        out.t3[p].MAZDA += cols.MAZDA || 0;
        out.t3[p].PEUGEOT += cols.PEUGEOT || 0;
        out.t3[p].BMW_MINI += cols.BMW_MINI || 0;
      }
      if (b.fuel4) {
        ['GASOLINE', 'DIESEL', 'EV', 'HYBRID'].forEach(fk => {
          out.fuel4.n[fk] += (b.fuel4.n && b.fuel4.n[fk]) || 0;
          out.fuel4.t[fk] += (b.fuel4.t && b.fuel4.t[fk]) || 0;
        });
      }
    });
    return out;
  }

  // Resolve full Bảng 1 values for a single bucket (including all subtotals & grand totals)
  function resolveTable1Values(bucket) {
    const vals = {};
    const t1 = (bucket && bucket.t1) || {};
    C.TABLE1_ROWS.forEach(row => {
      if (!row.sumOf) {
        vals[row.id] = { n: (t1[row.id] && t1[row.id].n) || 0, t: (t1[row.id] && t1[row.id].t) || 0 };
      }
    });
    const passes = ['subbrand_total', 'subtotal_sub', 'subtotal', 'grand_total', 'thaco_total'];
    passes.forEach(kind => {
      C.TABLE1_ROWS.forEach(row => {
        if (row.kind === kind && row.sumOf) {
          let n = 0, t = 0;
          row.sumOf.forEach(cid => {
            const v = vals[cid] || { n: 0, t: 0 };
            n += v.n; t += v.t;
          });
          vals[row.id] = { n, t };
        }
      });
    });
    return vals;
  }

  // Resolve full Bảng 2 values for a single bucket
  function resolveTable2Values(bucket) {
    const t2 = (bucket && bucket.t2) || {};
    const models = {};
    const groupTotals = {};
    let thacoTotal = 0;
    C.TABLE2_GROUPS.forEach(grp => {
      let sum = 0;
      grp.models.forEach(m => {
        const c = t2[m.id] || 0;
        models[m.id] = c;
        sum += c;
      });
      groupTotals[grp.totalId] = sum;
      thacoTotal += sum;
    });
    return { models, groupTotals, thacoTotal };
  }

  // Resolve full Bảng 3 values for a single bucket
  function resolveTable3Values(bucket) {
    const t3 = (bucket && bucket.t3) || {};
    const provVals = {};
    const companyVals = {};
    const regionVals = {};
    const grand = { KIA: 0, MAZDA: 0, PEUGEOT: 0, BMW_MINI: 0, THACO: 0 };

    const addCols = (dst, src) => {
      dst.KIA += src.KIA || 0;
      dst.MAZDA += src.MAZDA || 0;
      dst.PEUGEOT += src.PEUGEOT || 0;
      dst.BMW_MINI += src.BMW_MINI || 0;
      dst.THACO += (src.KIA || 0) + (src.MAZDA || 0) + (src.PEUGEOT || 0) + (src.BMW_MINI || 0);
    };

    C.TABLE3_REGIONS.forEach(reg => {
      const rSum = { KIA: 0, MAZDA: 0, PEUGEOT: 0, BMW_MINI: 0, THACO: 0 };
      reg.companies.forEach(co => {
        const cSum = { KIA: 0, MAZDA: 0, PEUGEOT: 0, BMW_MINI: 0, THACO: 0 };
        co.provinces.forEach(p => {
          const pv = t3[p] || { KIA: 0, MAZDA: 0, PEUGEOT: 0, BMW_MINI: 0 };
          const obj = {
            KIA: pv.KIA || 0,
            MAZDA: pv.MAZDA || 0,
            PEUGEOT: pv.PEUGEOT || 0,
            BMW_MINI: pv.BMW_MINI || 0,
            THACO: (pv.KIA || 0) + (pv.MAZDA || 0) + (pv.PEUGEOT || 0) + (pv.BMW_MINI || 0)
          };
          provVals[p] = obj;
          addCols(cSum, obj);
        });
        companyVals[co.id] = cSum;
        addCols(rSum, cSum);
      });
      regionVals[reg.id] = rSum;
      addCols(grand, rSum);
    });

    const unresolved = t3['CHƯA XÁC ĐỊNH'] || { KIA: 0, MAZDA: 0, PEUGEOT: 0, BMW_MINI: 0 };
    const unresolvedSum = (unresolved.KIA || 0) + (unresolved.MAZDA || 0) + (unresolved.PEUGEOT || 0) + (unresolved.BMW_MINI || 0);

    return { provVals, companyVals, regionVals, grand, unresolved, unresolvedSum };
  }

  // Build year-level period buckets map using 4-dimension filters object (or legacy plate string)
  function buildYearPeriodBuckets(monthRecords, filtersInput) {
    const filters = normalizeFilters(filtersInput);
    const byMonth = {};
    (monthRecords || []).forEach(mr => {
      if (!mr) return;
      if (Array.isArray(mr.facts)) {
        byMonth[mr.month] = buildBucketFromFacts(mr.facts, filters);
      } else if (mr.cube) {
        byMonth[mr.month] = mr.cube[filters.usageType] || mr.cube.ALL || createEmptyColorBucket();
      }
    });
    const periods = {};
    C.PERIOD_DEFS.forEach(pd => {
      const list = pd.months.map(m => byMonth[m]).filter(Boolean);
      periods[pd.id] = list.length ? mergeBuckets(list) : createEmptyColorBucket();
    });
    return { periods, availableMonths: Object.keys(byMonth).map(Number).sort((a, b) => a - b) };
  }

  global.THACO_AGGREGATOR = {
    createEmptyFuel4,
    createEmptyColorBucket,
    createEmptyCube,
    createFactAccumulator,
    buildFactsFromRows,
    buildBucketFromFacts,
    addRecordToCube,
    computeCubeFromRows,
    mergeBuckets,
    resolveTable1Values,
    resolveTable2Values,
    resolveTable3Values,
    buildYearPeriodBuckets,
    normalizeFilters
  };
})(typeof self !== 'undefined' ? self : window);
