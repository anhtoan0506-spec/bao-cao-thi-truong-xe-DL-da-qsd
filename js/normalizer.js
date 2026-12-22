// Vietnamese Text, Brand, Fuel, Plate Color & Date Normalizers
(function (global) {
  'use strict';

  function decodeHtml(s) {
    if (!s) return '';
    return String(s)
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'");
  }

  function stripDiacritics(s) {
    if (!s) return '';
    return String(s)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D');
  }

  function normalizeText(s) {
    if (!s) return '';
    return stripDiacritics(decodeHtml(s))
      .toLowerCase()
      .replace(/[\-\u2013\u2014_/.,()]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function normalizeKey(s) {
    return decodeHtml(s || '')
      .toUpperCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  const BRAND_TYPO_MAP = {
    'VINFSAT': 'VINFAST',
    'VINFAT': 'VINFAST',
    'VIN FAST': 'VINFAST',
    'MERCEDES': 'MERCEDES-BENZ',
    'MERCEDESS-BENZ': 'MERCEDES-BENZ',
    'MERCEDESS BENZ': 'MERCEDES-BENZ',
    'MERCEDES BENZ': 'MERCEDES-BENZ',
    'MERCEDES-BENS': 'MERCEDES-BENZ',
    'MECEDES-BENZ': 'MERCEDES-BENZ',
    'MECEDES': 'MERCEDES-BENZ',
    'MAYBACH': 'MERCEDES-BENZ',
    'MERCEDES-MAYBACH': 'MERCEDES-BENZ',
    'MITUBISCHI': 'MITSUBISHI',
    'MITSHUBISHI': 'MITSUBISHI',
    'MITSUBISI': 'MITSUBISHI',
    'MITSUBISHI MOTORS': 'MITSUBISHI',
    'VOLKWAGEN': 'VOLKSWAGEN',
    'WOLKWAGEN': 'VOLKSWAGEN',
    'VOLKSWAGON': 'VOLKSWAGEN',
    'WOLKSWAGEN': 'VOLKSWAGEN',
    'VW': 'VOLKSWAGEN',
    'PORCHE': 'PORSCHE',
    'PORSCH': 'PORSCHE',
    'SABARU': 'SUBARU',
    'CHEVLOREL': 'CHEVROLET',
    'CHEVROET': 'CHEVROLET',
    'CHEVORLET': 'CHEVROLET',
    'MINI COOPERS': 'MINI',
    'MINI COOPER': 'MINI',
    'MINI-COOPER': 'MINI',
    'ROLL-ROYCE': 'ROLLS-ROYCE',
    'ROLLS ROYCE': 'ROLLS-ROYCE',
    'ROLLSROYCE': 'ROLLS-ROYCE',
    'LANDROVER': 'LAND ROVER',
    'LAND-ROVER': 'LAND ROVER',
    'RANGE ROVER': 'LAND ROVER',
    'LYNK & CO': 'LYNK&CO',
    'LYNK CO': 'LYNK&CO',
    'LYNK&CO': 'LYNK&CO',
    'LYNK &CO': 'LYNK&CO',
    'LYNK& CO': 'LYNK&CO',
    'ASTONMARTIN': 'ASTON MARTIN',
    'ASTON-MARTIN': 'ASTON MARTIN',
    'SSANG YONG': 'SSANGYONG',
    'HUYNDAI': 'HYUNDAI',
    'HYUNDAI MOTOR': 'HYUNDAI',
    'PEUGOET': 'PEUGEOT',
    'PEUGOT': 'PEUGEOT',
    'M151': 'JEEP',
    'JEEP & RAM': 'JEEP',
    'JEEP&RAM': 'JEEP',
    'GWM TANK': 'GWM',
    'ALFA-ROMEO': 'ALFA ROMEO',
    'SKODA AUTO': 'SKODA',
    'OMODA & JAECOO': 'OMODA',
    'MG MOTOR': 'MG'
  };

  function normalizeBrand(raw, modelRaw) {
    let b = normalizeKey(raw);
    if (!b || b === '.' || b === '-' || b === '0' || b === 'NA' || b === 'N/A') return '';
    // Fix common trailing punctuation
    b = b.replace(/[.,;]+$/, '').trim();
    // Collapse LYNK &AMP; CO etc.
    if (/LYNK\s*&?\s*CO/i.test(b)) return 'LYNK&CO';
    if (BRAND_TYPO_MAP[b]) return BRAND_TYPO_MAP[b];
    // Handle raw "CHERY" containing OMODA or JAECOO in model
    if (b === 'CHERY' && modelRaw) {
      const m = normalizeKey(modelRaw);
      if (m.includes('JAECOO')) return 'JAECOO';
      if (m.includes('OMODA')) return 'OMODA';
    }
    // Handle "THACO" on passenger car (rare edge case)
    if (b === 'THACO' && modelRaw) {
      const m = normalizeKey(modelRaw);
      if (m.includes('KIA') || m.includes('MORNING') || m.includes('SOLUTO') || m.includes('CERATO') || m.includes('SELTOS') || m.includes('SONET')) return 'KIA';
      if (m.includes('MAZDA') || m.includes('CX-5') || m.includes('CX5') || m.includes('CX-8')) return 'MAZDA';
      if (m.includes('PEUGEOT') || m.includes('3008') || m.includes('2008') || m.includes('5008')) return 'PEUGEOT';
    }
    return b;
  }

  function isPassengerCar(vehicleType) {
    const n = normalizeText(vehicleType);
    return n === 'o to con';
  }

  function classifyStatus(raw) {
    const n = normalizeText(raw);
    if (!n) return 'OTHER';
    if (n.includes('lan dau')) return 'NEW';
    if (n.includes('sang ten')) return 'TRANSFER';
    return 'OTHER';
  }

  function classifyPlateColor(raw) {
    const n = normalizeText(raw);
    if (!n) return 'OTHER';
    if (n.includes('trang')) return 'WHITE';
    if (n.includes('vang')) return 'YELLOW';
    if (n.includes('xanh')) return 'BLUE';
    return 'OTHER';
  }

  const EV_BRANDS = new Set(['WULING', 'AION', 'NETA', 'ZEEKR', 'TESLA', 'POLESTAR', 'RIVIAN', 'XIAOMI']);
  const EV_MODEL_RE = /(^|[\s\-])(VF\s*[356789]|VF\s*E34|VF\s*MPV|LIMO\s*GREEN|MINIO\s*GREEN|HERIO\s*GREEN|NERIO\s*GREEN|EX2|EX5|IONIQ\s*[56]|EV[369]|DOLPHIN|ATTO\s*3|ATTO\s*2|BYD\s*M6|M6\b|SEALION\s*7|TAYCAN|E[\-\s]?TRON|ACEMAN|MINI\s*SE|IX[13]?|I4|I5|I7|EQ[ABES]|MINI\s*EV|BINGO|EQ1|MACAN\s*EV)([\s\-]|$)/i;
  const HYBRID_MODEL_RE = /(\bHEV\b|\bPHEV\b|E:HEV|E[\-\s]?POWER|DM[\-\s]?I|HYBRID|\b4XE\b)/i;

  const DIESEL_MODEL_RE = /(\b2\.[02458]D\b|\bDIESEL\b|\bDIEZEL\b|\bCRDI\b|\bTDI\b|\bD4D\b|\bTDCI\b)/i;

  function isCombustionFuel(fuelCode) {
    return fuelCode === 'GASOLINE' || fuelCode === 'DIESEL';
  }

  function classifyFuel(fuelRaw, brand, model) {
    const nf = normalizeText(fuelRaw);
    const b = (brand || '').toUpperCase();
    const m = normalizeKey(model || '');

    if (nf) {
      const hasElectric = nf.includes('dien');
      const hasDiesel = nf.includes('dau') || nf.includes('diezel') || nf.includes('diesel');
      const hasGas = nf.includes('xang') || nf.includes('ga');
      if (nf.includes('hybrid') || nf.includes('phev') || (hasElectric && (hasDiesel || hasGas))) return 'HYBRID';
      if (hasElectric) return 'EV';
      if (hasDiesel) return 'DIESEL';
      if (hasGas) return 'GASOLINE';
    }
    // Infer if fuel is empty
    if (HYBRID_MODEL_RE.test(m)) return 'HYBRID';
    if (b === 'VINFAST' && !m.includes('LUX') && !m.includes('FADIL') && !m.includes('PRESIDENT')) return 'EV';
    if (EV_BRANDS.has(b) || EV_MODEL_RE.test(m)) {
      if (b === 'BYD' && m.includes('SEALION 6')) return 'HYBRID';
      if (b === 'BYD' && (m.includes('SEAL') || m.includes('HAN') || m.includes('TANG') || m.includes('ATTO') || m.includes('DOLPHIN') || m.includes('M6'))) return 'EV';
      if (EV_MODEL_RE.test(m)) return 'EV';
    }
    if (DIESEL_MODEL_RE.test(m)) return 'DIESEL';
    return 'GASOLINE';
  }

  function parseMfgYear(val) {
    if (val === null || val === undefined || val === '') return 0;
    if (typeof val === 'number') {
      const y = Math.round(val);
      return (y >= 1900 && y <= 2100) ? y : 0;
    }
    const m = String(val).trim().match(/\b(19\d{2}|20\d{2})\b/);
    return m ? parseInt(m[1], 10) : 0;
  }

  function isValidMfgYear(val) {
    const C = global.THACO_CONSTANTS;
    const minY = (C && C.MFG_YEAR_MIN) || 2020;
    const maxY = (C && C.MFG_YEAR_MAX) || 2026;
    const y = parseMfgYear(val);
    return y >= minY && y <= maxY;
  }

  function detectDateFormatDMY(samples) {
    let dmyScore = 0, mdyScore = 0;
    for (let i = 0; i < samples.length; i++) {
      const v = samples[i];
      if (typeof v !== 'string') continue;
      const m = v.trim().match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
      if (!m) continue;
      const a = parseInt(m[1], 10);
      const b = parseInt(m[2], 10);
      if (a > 12 && b <= 12) dmyScore += 5;
      else if (b > 12 && a <= 12) mdyScore += 5;
    }
    if (mdyScore > dmyScore) return false;
    return true; // Default Vietnam DD/MM/YYYY
  }

  function parseRegDate(val, preferDMY) {
    if (val === null || val === undefined || val === '') return null;
    if (typeof val === 'number' && val > 25000 && val < 80000) {
      // Excel serial date (UTC epoch 1899-12-30)
      const ms = Math.round((val - 25569) * 86400 * 1000);
      const d = new Date(ms);
      return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
    }
    const s = String(val).trim();
    // ISO YYYY-MM-DD
    let m = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
    if (m) return { year: +m[1], month: +m[2], day: +m[3] };
    // DD/MM/YYYY or MM/DD/YYYY
    m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if (m) {
      const a = +m[1], b = +m[2], y = +m[3];
      if (a > 12 && b <= 12) return { year: y, month: b, day: a };
      if (b > 12 && a <= 12) return { year: y, month: a, day: b };
      return preferDMY ? { year: y, month: b, day: a } : { year: y, month: a, day: b };
    }
    return null;
  }

  function formatDateDMY(parsed, raw) {
    if (!parsed) return raw ? String(raw) : '';
    const dd = String(parsed.day).padStart(2, '0');
    const mm = String(parsed.month).padStart(2, '0');
    return `${dd}/${mm}/${parsed.year}`;
  }

  function extractMonthYearFromFileName(name) {
    if (!name) return null;
    // Matches T6.26, T06.2026, T6-2026, 2026-06, 06_2026
    let m = name.match(/T(\d{1,2})[.\-_ ]?(\d{2,4})/i);
    if (m) {
      const month = +m[1];
      let year = +m[2];
      if (year < 100) year += 2000;
      if (month >= 1 && month <= 12 && year >= 2020 && year <= 2035) return { month, year };
    }
    m = name.match(/(20\d{2})[.\-_](\d{1,2})/);
    if (m) {
      const year = +m[1], month = +m[2];
      if (month >= 1 && month <= 12) return { month, year };
    }
    m = name.match(/(\d{1,2})[.\-_](20\d{2})/);
    if (m) {
      const month = +m[1], year = +m[2];
      if (month >= 1 && month <= 12) return { month, year };
    }
    return null;
  }

  // Map normalized brand + model -> Bảng 1 row id
  function classifyTable1BrandId(brand, model) {
    const b = (brand || '').toUpperCase();
    const m = normalizeKey(model || '');
    if (b === 'JEEP' || b === 'RAM') return 'JEEP_RAM';
    if (b === 'BMW') return 'BMW';
    if (b === 'MINI') return 'MINI';
    if (b === 'MERCEDES-BENZ') return 'MERCEDES';
    if (b === 'LEXUS') return 'LEXUS';
    if (b === 'AUDI') return 'AUDI';
    if (global.THACO_CONSTANTS.PREMIUM_OTHER_BRANDS.has(b)) return 'PREMIUM_OTHER';

    if (b === 'VOLVO') return 'VOLVO';
    if (b === 'VOLKSWAGEN') return 'VOLKSWAGEN';
    if (b === 'PEUGEOT') return 'PEUGEOT';
    if (b === 'MAZDA') {
      if (/CX[\s\-]*(60|90)|MX[\s\-]*5/i.test(m)) return 'MAZDA_PREMIUM';
      return 'MAZDA';
    }
    if (b === 'TOYOTA') return 'TOYOTA';
    if (b === 'MITSUBISHI') return 'MITSUBISHI';
    if (b === 'HONDA') return 'HONDA';
    if (b === 'FORD') return 'FORD';
    if (b === 'KIA') return 'KIA';
    if (b === 'HYUNDAI') return 'HYUNDAI';
    if (b === 'SKODA') return 'SKODA';
    if (b === 'VINFAST') return 'VINFAST';
    if (b === 'BYD') return 'BYD';
    if (b === 'OMODA') return 'OMODA';
    if (b === 'JAECOO') return 'JAECOO';
    if (b === 'GEELY') return 'GEELY';
    if (b === 'LYNK&CO') return 'LYNK_CO';
    if (b === 'MG') return 'MG';
    if (b === 'SUZUKI') return 'SUZUKI';
    if (b === 'SUBARU') return 'SUBARU';
    // All remaining brands (including other Chinese brands like Wuling, Haval, GAC, Hongqi, Dongfeng...) -> Xe khác (Mainstream)
    return 'MAINSTREAM_OTHER';
  }

  // Map THACO AUTO passenger car -> Bảng 2 { groupId, modelId }
  function classifyTable2Model(brand, model) {
    const b = (brand || '').toUpperCase();
    const m = normalizeKey(model || '');
    const mn = normalizeText(model || '');

    if (b === 'KIA') {
      if (/\bMORNING\b|\bPICANTO\b/.test(m)) return { groupId: 'KIA', modelId: 'KIA_MORNING' };
      if (/\bSOLUTO\b/.test(m)) return { groupId: 'KIA', modelId: 'KIA_SOLUTO' };
      if (/\bK3\b|\bCERATO\b|\bFORTE\b/.test(m)) return { groupId: 'KIA', modelId: 'KIA_K3' };
      if (/\bK5\b|\bOPTIMA\b/.test(m)) return { groupId: 'KIA', modelId: 'KIA_K5' };
      if (/\bSONET\b/.test(m)) return { groupId: 'KIA', modelId: 'KIA_SONET' };
      if (/\bSELTOS\b/.test(m)) return { groupId: 'KIA', modelId: 'KIA_SELTOS' };
      if (/\bCARENS\b|\bRONDO\b/.test(m)) return { groupId: 'KIA', modelId: 'KIA_CARENS' };
      if (/\bSPORTAGE\b/.test(m)) return { groupId: 'KIA', modelId: 'KIA_SPORTAGE' };
      if (/\bSORENTO\b/.test(m)) return { groupId: 'KIA', modelId: 'KIA_SORENTO' };
      if (/\bCARNIVAL\b|\bSEDONA\b/.test(m)) return { groupId: 'KIA', modelId: 'KIA_CARNIVAL' };
      return { groupId: 'KIA', modelId: 'KIA_OTHER' };
    }

    if (b === 'MAZDA') {
      if (/CX[\s\-]*30\b/.test(m)) return { groupId: 'MAZDA', modelId: 'MAZDA_CX30' };
      if (/CX[\s\-]*3\b/.test(m)) return { groupId: 'MAZDA', modelId: 'MAZDA_CX3' };
      if (/CX[\s\-]*5\b/.test(m)) return { groupId: 'MAZDA', modelId: 'MAZDA_CX5' };
      if (/CX[\s\-]*8\b/.test(m)) return { groupId: 'MAZDA', modelId: 'MAZDA_CX8' };
      if (/CX[\s\-]*(60|90)|MX[\s\-]*5/.test(m)) return { groupId: 'MAZDA', modelId: 'MAZDA_OTHER' };
      if (/MAZDA\s*2\b|^2(\s|$)/.test(m) || /^2[A-Z]/.test(m) || mn === 'm2') return { groupId: 'MAZDA', modelId: 'MAZDA_2' };
      if (/MAZDA\s*3\b|^3(\s|$)/.test(m) || /^3\s+B/.test(m) || mn === 'm3' || /\b3\s*HATCH|\b3\s*SEDAN|\b3\s*SPORT/.test(m)) return { groupId: 'MAZDA', modelId: 'MAZDA_3' };
      if (/MAZDA\s*6\b|^6(\s|$)/.test(m) || mn === 'm6') return { groupId: 'MAZDA', modelId: 'MAZDA_6' };
      // Check Mazda 2/3/6 embedded as e.g. "M2", "M3", "MAZDA2", "MAZDA3", "MAZDA6"
      if (/\bMAZDA2\b/.test(m)) return { groupId: 'MAZDA', modelId: 'MAZDA_2' };
      if (/\bMAZDA3\b/.test(m)) return { groupId: 'MAZDA', modelId: 'MAZDA_3' };
      if (/\bMAZDA6\b/.test(m)) return { groupId: 'MAZDA', modelId: 'MAZDA_6' };
      return { groupId: 'MAZDA', modelId: 'MAZDA_OTHER' };
    }

    if (b === 'PEUGEOT' || b === 'JEEP' || b === 'RAM') {
      if (b === 'PEUGEOT') {
        if (/\b2008\b/.test(m)) return { groupId: 'PEUGEOT', modelId: 'PG_2008' };
        if (/\b3008\b/.test(m)) return { groupId: 'PEUGEOT', modelId: 'PG_3008' };
        if (/\b5008\b/.test(m)) return { groupId: 'PEUGEOT', modelId: 'PG_5008' };
        if (/\b408\b/.test(m)) return { groupId: 'PEUGEOT', modelId: 'PG_408' };
        if (/TRAVELLER/.test(m)) return { groupId: 'PEUGEOT', modelId: 'PG_TRAVELLER' };
      }
      // Per user rule: JEEP & RAM roll into PEUGEOT -> PG (KHÁC)
      return { groupId: 'PEUGEOT', modelId: 'PG_OTHER' };
    }

    if (b === 'BMW' || b === 'MINI') {
      if (b === 'BMW') {
        if (/\b3\s*SERIES|\b3[1234]\d[IDE]?|\bM3\b/.test(m)) return { groupId: 'BMW', modelId: 'BMW_3' };
        if (/\b4\s*SERIES|\b4[234]\d[IDE]?|\bM4\b/.test(m)) return { groupId: 'BMW', modelId: 'BMW_4' };
        if (/\b5\s*SERIES|\b5[2345]\d[IDE]?|\bM5\b|\b5GT\b/.test(m)) return { groupId: 'BMW', modelId: 'BMW_5' };
        if (/\b6\s*SERIES|\b6[345]\d[IDE]?/.test(m)) return { groupId: 'BMW', modelId: 'BMW_6' };
        if (/\b7\s*SERIES|\b7[3456]\d[LIDE]?/.test(m)) return { groupId: 'BMW', modelId: 'BMW_7' };
        if (/\bX3\b/.test(m)) return { groupId: 'BMW', modelId: 'BMW_X3' };
        if (/\bX4\b/.test(m)) return { groupId: 'BMW', modelId: 'BMW_X4' };
        if (/\bX5\b/.test(m)) return { groupId: 'BMW', modelId: 'BMW_X5' };
        if (/\bX6\b/.test(m)) return { groupId: 'BMW', modelId: 'BMW_X6' };
        if (/\bX7\b/.test(m)) return { groupId: 'BMW', modelId: 'BMW_X7' };
        if (/\bZ4\b/.test(m)) return { groupId: 'BMW', modelId: 'BMW_Z4' };
      }
      // Per user rule: MINI rolls into BMW -> BMW (KHÁC)
      return { groupId: 'BMW', modelId: 'BMW_OTHER' };
    }

    return null;
  }

  function classifyTable3BrandCol(brand) {
    const b = (brand || '').toUpperCase();
    if (b === 'KIA') return 'KIA';
    if (b === 'MAZDA') return 'MAZDA';
    if (b === 'PEUGEOT' || b === 'JEEP' || b === 'RAM') return 'PEUGEOT';
    if (b === 'BMW' || b === 'MINI') return 'BMW_MINI';
    return null;
  }

  global.THACO_NORMALIZER = {
    decodeHtml,
    stripDiacritics,
    normalizeText,
    normalizeKey,
    normalizeBrand,
    isPassengerCar,
    classifyStatus,
    classifyPlateColor,
    classifyFuel,
    isCombustionFuel,
    parseMfgYear,
    isValidMfgYear,
    detectDateFormatDMY,
    parseRegDate,
    formatDateDMY,
    extractMonthYearFromFileName,
    classifyTable1BrandId,
    classifyTable2Model,
    classifyTable3BrandCol
  };
})(typeof self !== 'undefined' ? self : window);
