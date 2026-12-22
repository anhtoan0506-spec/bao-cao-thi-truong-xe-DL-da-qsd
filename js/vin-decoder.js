// 4-Stage Missing Brand / Vehicle Type Imputation & In-File Self-Learning Engine
(function (global) {
  'use strict';

  const N = global.THACO_NORMALIZER;
  const RULES = global.VIN_RULES;

  function incMap(map, key, val) {
    if (!key || !val) return;
    let bucket = map.get(key);
    if (!bucket) { bucket = new Map(); map.set(key, bucket); }
    bucket.set(val, (bucket.get(val) || 0) + 1);
  }

  function pickMajority(map, key) {
    const bucket = map.get(key);
    if (!bucket) return null;
    let bestVal = null, bestCnt = 0, total = 0;
    for (const [v, c] of bucket.entries()) {
      total += c;
      if (c > bestCnt) { bestCnt = c; bestVal = v; }
    }
    if (bestVal && (total === 1 || bestCnt / total >= 0.75)) {
      return { value: bestVal, count: bestCnt, total };
    }
    return null;
  }

  function buildLearningIndex(rawRows, colIdx) {
    const modelBrand = new Map();
    const modelType = new Map();
    const vin8Brand = new Map();
    const vin8Type = new Map();

    for (let i = 0; i < rawRows.length; i++) {
      const r = rawRows[i];
      const vType = r[colIdx.vehicleType] ? String(r[colIdx.vehicleType]).trim() : '';
      const brand = r[colIdx.brand] ? N.normalizeBrand(r[colIdx.brand], r[colIdx.model]) : '';
      const model = r[colIdx.model] ? N.normalizeKey(r[colIdx.model]) : '';
      const vin = r[colIdx.vin] ? String(r[colIdx.vin]).trim().toUpperCase().replace(/[^A-Z0-9]/g, '') : '';

      if (model && model.length >= 2) {
        if (brand) incMap(modelBrand, model, brand);
        if (vType) incMap(modelType, model, vType);
      }
      if (vin.length >= 8) {
        const v8 = vin.slice(0, 8);
        if (brand) incMap(vin8Brand, v8, brand);
        if (vType) incMap(vin8Type, v8, vType);
      }
    }

    return { modelBrand, modelType, vin8Brand, vin8Type };
  }

  function buildUserRuleMaps(customRules) {
    const byModel = new Map();
    const byVin8 = new Map();
    if (!Array.isArray(customRules)) return { byModel, byVin8 };
    customRules.forEach(rule => {
      if (!rule || !rule.matchValue) return;
      const k = N.normalizeKey(rule.matchValue);
      if (rule.matchType === 'VIN8') byVin8.set(k.replace(/[^A-Z0-9]/g, '').slice(0, 8), rule);
      else byModel.set(k, rule);
    });
    return { byModel, byVin8 };
  }

  function decodeMissing({ vehicleType, brand, model, vin, seats, payload, learnIdx, userRules }) {
    let outType = vehicleType ? String(vehicleType).trim() : '';
    let outBrand = brand ? N.normalizeBrand(brand, model) : '';
    const origTypeEmpty = !outType;
    const origBrandEmpty = !brand || !String(brand).trim();

    if (!origTypeEmpty && !origBrandEmpty) {
      return {
        vehicleType: outType,
        brand: outBrand,
        imputedType: false,
        imputedBrand: false,
        needsReview: false,
        method: ''
      };
    }

    const mKey = N.normalizeKey(model || '');
    const vClean = String(vin || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    const v8 = vClean.length >= 8 ? vClean.slice(0, 8) : '';
    const wmi = vClean.length >= 3 ? vClean.slice(0, 3) : '';
    const seatNum = parseInt(String(seats || '').replace(/[^\d]/g, ''), 10) || 0;
    const payloadNum = parseFloat(String(payload || '').replace(',', '.')) || 0;

    let methods = [];
    let imputedType = false;
    let imputedBrand = false;

    // Stage 1: User-saved learned rules
    const uRule = (mKey && userRules.byModel.get(mKey)) || (v8 && userRules.byVin8.get(v8));
    if (uRule) {
      if (!outType && uRule.vehicleType) { outType = uRule.vehicleType; imputedType = true; methods.push('USER_RULE_TYPE'); }
      if (!outBrand && uRule.brand) { outBrand = N.normalizeBrand(uRule.brand, model); imputedBrand = true; methods.push('USER_RULE_BRAND'); }
    }

    // Stage 2: In-file Self-Learning (exact Số loại match -> VIN8 match)
    if (learnIdx) {
      if (!outType && mKey) {
        const mt = pickMajority(learnIdx.modelType, mKey);
        if (mt) { outType = mt.value; imputedType = true; methods.push('INFILE_MODEL_TYPE'); }
      }
      if (!outBrand && mKey) {
        const mb = pickMajority(learnIdx.modelBrand, mKey);
        if (mb) { outBrand = mb.value; imputedBrand = true; methods.push('INFILE_MODEL_BRAND'); }
      }
      if (!outType && v8) {
        const vt = pickMajority(learnIdx.vin8Type, v8);
        if (vt) { outType = vt.value; imputedType = true; methods.push('INFILE_VIN8_TYPE'); }
      }
      if (!outBrand && v8) {
        const vb = pickMajority(learnIdx.vin8Brand, v8);
        if (vb) { outBrand = vb.value; imputedBrand = true; methods.push('INFILE_VIN8_BRAND'); }
      }
    }

    // Stage 3: Built-in Model Keyword & WMI Rules
    if (RULES) {
      if (mKey && (!outType || !outBrand)) {
        for (let i = 0; i < RULES.MODEL_RULES.length; i++) {
          const rule = RULES.MODEL_RULES[i];
          if (rule.re.test(mKey)) {
            if (!outBrand && rule.brand) { outBrand = rule.brand; imputedBrand = true; methods.push('MODEL_RULE_BRAND'); }
            if (!outType && rule.type) {
              // Respect EECO 2-seat VAN vs 5/7-seat passenger car
              if (mKey.includes('EECO') && seatNum >= 4) {
                outType = 'Ô tô con';
              } else {
                outType = rule.type;
              }
              imputedType = true;
              methods.push('MODEL_RULE_TYPE');
            }
            break;
          }
        }
      }

      if (wmi && (!outType || !outBrand)) {
        const wm = RULES.WMI_MAP[wmi];
        if (wm) {
          if (!outBrand && wm.brand) { outBrand = wm.brand; imputedBrand = true; methods.push('WMI_BRAND'); }
          if (!outType && wm.type) {
            // Guard against misclassifying heavy/pickup/van with cargo payload
            if (wm.type === 'Ô tô con' && payloadNum >= 500) {
              outType = seatNum >= 4 ? 'Tải pickup cabin kép' : 'Ô tô tải';
            } else {
              outType = wm.type;
            }
            imputedType = true;
            methods.push('WMI_TYPE');
          }
        }
      }
    }

    // Final normalization of brand in case it was filled from model
    if (outBrand) outBrand = N.normalizeBrand(outBrand, model);

    // Determine if still missing or needs manual review
    const stillMissing = !outType || !outBrand;
    return {
      vehicleType: outType,
      brand: outBrand,
      imputedType,
      imputedBrand,
      needsReview: stillMissing,
      method: methods.join('+') || (stillMissing ? 'UNRESOLVED' : '')
    };
  }

  global.THACO_VIN_DECODER = { buildLearningIndex, buildUserRuleMaps, decodeMissing };
})(typeof self !== 'undefined' ? self : window);
