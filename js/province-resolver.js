// 4-Stage Vietnam 2025 Administrative Unit Resolver (34 New Provinces <-> 63 Old Provinces)
(function (global) {
  'use strict';

  const N = global.THACO_NORMALIZER;
  const C = global.THACO_CONSTANTS;
  const DB = global.VN_ADMIN_DB;

  // Build normalized alias map for fast matching of province strings and abbreviations
  const PROV_MATCH = {}; // norm -> { type: 'NEW'|'OLD', name: canonical }

  function registerAlias(alias, type, canon) {
    const k = N.normalizeText(alias);
    if (k && !PROV_MATCH[k]) PROV_MATCH[k] = { type, name: canon };
  }

  if (DB) {
    // 1. Register 34 new provinces first
    DB.newProvinces.forEach(np => {
      registerAlias(np, 'NEW', np);
      registerAlias('tinh ' + np, 'NEW', np);
      registerAlias('thanh pho ' + np, 'NEW', np);
      registerAlias('tp ' + np, 'NEW', np);
    });
    // 2. Register 63 old provinces (only override/add if distinct from new name)
    DB.oldProvinces.forEach(op => {
      const k = N.normalizeText(op);
      if (!PROV_MATCH[k]) {
        registerAlias(op, 'OLD', op);
        registerAlias('tinh ' + op, 'OLD', op);
        registerAlias('thanh pho ' + op, 'OLD', op);
        registerAlias('tp ' + op, 'OLD', op);
      }
    });
  }

  // Common real-world abbreviations discovered in T6.26.xlsx
  const ABBREV_LIST = [
    ['hn', 'NEW', 'Hà Nội'], ['tphn', 'NEW', 'Hà Nội'], ['tp hn', 'NEW', 'Hà Nội'], ['ha noi', 'NEW', 'Hà Nội'], ['hanoi', 'NEW', 'Hà Nội'],
    ['hcm', 'NEW', 'Hồ Chí Minh'], ['tphcm', 'NEW', 'Hồ Chí Minh'], ['tp hcm', 'NEW', 'Hồ Chí Minh'], ['sai gon', 'NEW', 'Hồ Chí Minh'], ['saigon', 'NEW', 'Hồ Chí Minh'], ['hochiminh', 'NEW', 'Hồ Chí Minh'],
    ['danang', 'NEW', 'Đà Nẵng'], ['tp da nang', 'NEW', 'Đà Nẵng'], ['t da nang', 'NEW', 'Đà Nẵng'],
    ['tphp', 'NEW', 'Hải Phòng'], ['tp hp', 'NEW', 'Hải Phòng'], ['hp', 'NEW', 'Hải Phòng'], ['haiphong', 'NEW', 'Hải Phòng'],
    ['tpct', 'NEW', 'Cần Thơ'], ['tp ct', 'NEW', 'Cần Thơ'], ['ct', 'NEW', 'Cần Thơ'], ['cantho', 'NEW', 'Cần Thơ'],
    ['tth', 'NEW', 'Huế'], ['thua thien hue', 'NEW', 'Huế'], ['t hue', 'NEW', 'Huế'], ['tp hue', 'NEW', 'Huế'],
    ['kh', 'NEW', 'Khánh Hòa'], ['nb', 'NEW', 'Ninh Bình'], ['ld', 'NEW', 'Lâm Đồng'], ['bn', 'NEW', 'Bắc Ninh'],
    ['qt', 'NEW', 'Quảng Trị'], ['na', 'NEW', 'Nghệ An'], ['t ninh', 'NEW', 'Tây Ninh'], ['ag', 'NEW', 'An Giang'],
    ['dt', 'NEW', 'Đồng Tháp'], ['ls', 'NEW', 'Lạng Sơn'], ['th', 'NEW', 'Thanh Hóa'], ['ht', 'NEW', 'Hà Tĩnh'],
    ['sl', 'NEW', 'Sơn La'], ['cb', 'NEW', 'Cao Bằng'], ['pt', 'NEW', 'Phú Thọ'], ['hy', 'NEW', 'Hưng Yên'],
    ['vl', 'NEW', 'Vĩnh Long'], ['cm', 'NEW', 'Cà Mau'], ['gl', 'NEW', 'Gia Lai'], ['dl', 'NEW', 'Đắk Lắk'],
    ['db', 'NEW', 'Điện Biên'], ['tq', 'NEW', 'Tuyên Quang'], ['ng an', 'NEW', 'Nghệ An'],
    ['brvt', 'OLD', 'BÀ RỊA - VŨNG TÀU'], ['br vt', 'OLD', 'BÀ RỊA - VŨNG TÀU'], ['vung tau', 'OLD', 'BÀ RỊA - VŨNG TÀU'], ['ba ria', 'OLD', 'BÀ RỊA - VŨNG TÀU'],
    ['dac lac', 'NEW', 'Đắk Lắk'], ['dak lac', 'NEW', 'Đắk Lắk'], ['daclac', 'NEW', 'Đắk Lắk'], ['daklak', 'NEW', 'Đắk Lắk'],
    ['dac nong', 'OLD', 'ĐẮK NÔNG'], ['daknong', 'OLD', 'ĐẮK NÔNG'],
    ['thanh pho dong nai', 'NEW', 'Đồng Nai'], ['tp dong nai', 'NEW', 'Đồng Nai'], ['dongnai', 'NEW', 'Đồng Nai'],
    ['tp vinh', 'OLD', 'NGHỆ AN'], ['binh duong', 'OLD', 'BÌNH DƯƠNG'], ['bd', 'OLD', 'BÌNH DƯƠNG'],
    ['bp', 'OLD', 'BÌNH PHƯỚC'], ['tn', 'NEW', 'Tây Ninh'], ['la', 'OLD', 'LONG AN'],
    ['hd', 'OLD', 'HẢI DƯƠNG'], ['tb', 'OLD', 'THÁI BÌNH'], ['bg', 'OLD', 'BẮC GIANG'],
    ['nd', 'OLD', 'NAM ĐỊNH'], ['hnam', 'OLD', 'HÀ NAM'], ['vp', 'OLD', 'VĨNH PHÚC'],
    ['hb', 'OLD', 'HÒA BÌNH'], ['yb', 'OLD', 'YÊN BÁI'], ['hg', 'OLD', 'HÀ GIANG'],
    ['bk', 'OLD', 'BẮC KẠN'], ['qnam', 'OLD', 'QUẢNG NAM'], ['qb', 'OLD', 'QUẢNG BÌNH'],
    ['bth', 'OLD', 'BÌNH THUẬN'], ['bdinh', 'OLD', 'BÌNH ĐỊNH'], ['kt', 'OLD', 'KON TUM'],
    ['py', 'OLD', 'PHÚ YÊN'], ['nt', 'OLD', 'NINH THUẬN'], ['tg', 'OLD', 'TIỀN GIANG'],
    ['btre', 'OLD', 'BẾN TRE'], ['tv', 'OLD', 'TRÀ VINH'], ['hgiang', 'OLD', 'HẬU GIANG'],
    ['st', 'OLD', 'SÓC TRĂNG'], ['bl', 'OLD', 'BẠC LIÊU'], ['kg', 'OLD', 'KIÊN GIANG'],
    ['vn', 'SKIP', '']
  ];
  ABBREV_LIST.forEach(([a, t, name]) => {
    if (t !== 'SKIP') PROV_MATCH[N.normalizeText(a)] = { type: t, name };
  });

  // Ambiguous short abbreviations that must be disambiguated using plate prefix / regPoint / ward DB
  const AMBIG_ABBREV = {
    'tpdn': ['Đồng Nai', 'Đà Nẵng'],
    'tp dn': ['Đồng Nai', 'Đà Nẵng'],
    'dn': ['Đồng Nai', 'Đà Nẵng'],
    'qn': ['Quảng Ninh', 'Quảng Ngãi'],
    'lc': ['Lào Cai', 'Lai Châu']
  };

  function disambiguateNewProv(candidates, normParts, ptNorm, plateNew) {
    // 1. Check ward DB across candidate provinces
    if (DB && DB.wardToOld) {
      for (const cand of candidates) {
        const wDict = DB.wardToOld[N.normalizeText(cand)];
        if (!wDict) continue;
        for (let i = normParts.length - 1; i >= 0; i--) {
          const s = normParts[i];
          const m = s.match(/(?:^|\s)(phuong|p|xa|x|thi tran|tt|dac khu)\s+([a-z0-9\s]{2,40})$/);
          if (m) {
            const pref = m[1] === 'p' ? 'phuong' : (m[1] === 'x' ? 'xa' : (m[1] === 'tt' ? 'thi tran' : m[1]));
            if (wDict[pref + ' ' + m[2].trim()] || wDict[m[2].trim()]) return cand;
          } else if (i === normParts.length - 2) {
            const bare = stripAdminPrefix(s);
            if (bare.length >= 3 && wDict[bare]) return cand;
          }
        }
        if (ptNorm) {
          const rpWard = ptNorm.match(/^cong\s+an\s+(phuong|xa|thi\s+tran|dac\s+khu)\s+(.+)$/);
          if (rpWard && (wDict[rpWard[1] + ' ' + rpWard[2].trim()] || wDict[rpWard[2].trim()])) return cand;
        }
      }
    }
    // 2. Check license plate prefix if it matches one of the candidates
    if (plateNew && candidates.includes(plateNew)) return plateNew;
    // 3. Default to first candidate (Đồng Nai dominates TPĐN: 2,312 vs 3 in real data)
    return candidates[0];
  }

  // Sort longest multi-word province names for tail-matching strings without commas
  const SORTED_PROV_TAIL = Object.keys(PROV_MATCH)
    .filter(k => k.length >= 4 && !/^(tp|tinh|thanh pho)\s/.test(k))
    .sort((a, b) => b.length - a.length);

  function stripAdminPrefix(normSeg) {
    return normSeg
      .replace(/^(thanh pho|tp|tinh|phuong|xa|thi tran|tt|dac khu|quan|huyen|thi xa|tx|p|x)\s+/g, '')
      .trim();
  }

  function extractPlatePrefix(plate) {
    if (!plate) return '';
    const m = String(plate).trim().match(/^(\d{2})/);
    return m ? m[1] : '';
  }

  function matchProvinceSegment(segNorm) {
    if (!segNorm) return null;
    if (PROV_MATCH[segNorm]) return PROV_MATCH[segNorm];
    const bare = stripAdminPrefix(segNorm);
    if (bare && PROV_MATCH[bare]) return PROV_MATCH[bare];
    // Handle trailing province without comma, e.g. "L20A Vincom D/Khoi P.SG TP.HCM"
    const tailMatch = segNorm.match(/(tp\s*hcm|tphcm|hcm|tpdn|tp\s*ha\s*noi|ha\s*noi|hn|hai\s*phong|da\s*nang|can\s*tho|dong\s*nai)$/);
    if (tailMatch && PROV_MATCH[tailMatch[1]]) return PROV_MATCH[tailMatch[1]];
    // Check known province names at the end of segment
    for (let i = 0; i < SORTED_PROV_TAIL.length; i++) {
      const k = SORTED_PROV_TAIL[i];
      if (segNorm.length > k.length && segNorm.endsWith(' ' + k)) {
        return PROV_MATCH[k];
      }
    }
    return null;
  }

  function lookupCandidate(dict, key) {
    if (!dict || !key) return null;
    if (Object.prototype.hasOwnProperty.call(dict, key)) return dict[key];
    return null;
  }

  function pickFromCandidate(cand, validOlds, plateOld) {
    if (!cand) return null;
    if (typeof cand === 'string') {
      return { oldProvince: cand, ambiguous: false };
    }
    if (Array.isArray(cand)) {
      if (plateOld && cand.includes(plateOld)) {
        return { oldProvince: plateOld, ambiguous: false };
      }
      const inValid = cand.find(c => validOlds.includes(c));
      return { oldProvince: inValid || cand[0], ambiguous: true };
    }
    return null;
  }

  function extractAddressSignature(address) {
    const norm = N.normalizeText(address || '');
    if (!norm) return '';
    // Prefer ward/commune/special-zone segment + trailing province context (stable across house numbers)
    const m = norm.match(/(?:^|\s)((?:phuong|p|xa|x|thi tran|tt|dac khu)\s+[a-z0-9]+(?:\s+[a-z0-9]+){0,6})$/);
    if (m && m[1].length >= 5) return m[1].trim();
    const parts = N.decodeHtml(address || '').split(/[,\n;]+/).map(s => N.normalizeText(s)).filter(Boolean);
    if (parts.length >= 2) return parts.slice(-2).join(' ').trim();
    return norm;
  }

  function buildUserProvinceRules(customRules) {
    const map = new Map();
    if (!Array.isArray(customRules)) return map;
    customRules.forEach(r => {
      if (r && r.matchType === 'PROVINCE' && r.matchValue && r.newProvince && r.oldProvince) {
        map.set(N.normalizeText(r.matchValue), { newProvince: r.newProvince, oldProvince: r.oldProvince });
      }
    });
    return map;
  }

  function resolveProvince(plate, address, regPoint, userProvRules) {
    if (!DB) {
      return { newProvince: '', oldProvince: '', confidence: 'LOW', method: 'NO_DB' };
    }

    // Check user-learned province rules first
    if (userProvRules && userProvRules.size > 0 && address) {
      const normAddr = N.normalizeText(address);
      const sig = extractAddressSignature(address);
      const hitRule = userProvRules.get(normAddr) || (sig ? userProvRules.get(sig) : null);
      if (hitRule) {
        return {
          newProvince: hitRule.newProvince,
          oldProvince: hitRule.oldProvince,
          confidence: 'HIGH',
          method: 'USER_PROV_RULE'
        };
      }
    }

    const platePrefix = extractPlatePrefix(plate);
    const plateOld = platePrefix ? (C.PLATE_PREFIX_TO_OLD[platePrefix] || '') : '';
    const plateNew = plateOld ? (DB.oldToNew[plateOld] || '') : '';

    let newProvince = '';
    let explicitOld = '';
    let method = '';

    // 1. Parse Address segments from right to left
    const addrRaw = N.decodeHtml(address || '');
    const rawParts = addrRaw.split(/[,\n;]+/).map(s => s.trim()).filter(Boolean);
    const normParts = rawParts.map(s => N.normalizeText(s));
    const ptNorm = N.normalizeText(regPoint || '');

    for (let i = normParts.length - 1; i >= Math.max(0, normParts.length - 2); i--) {
      if (AMBIG_ABBREV[normParts[i]]) {
        newProvince = disambiguateNewProv(AMBIG_ABBREV[normParts[i]], normParts, ptNorm, plateNew);
        method = 'ADDR_AMBIG_RESOLVED';
        break;
      }
      const hit = matchProvinceSegment(normParts[i]);
      if (hit) {
        if (hit.type === 'NEW') {
          if (!newProvince) { newProvince = hit.name; method = 'ADDR_NEW'; }
        } else {
          if (!explicitOld) explicitOld = hit.name;
          if (!newProvince) { newProvince = DB.oldToNew[hit.name] || ''; method = 'ADDR_OLD'; }
        }
        // If we hit a province at the last segment, also check penultimate segment for explicit old province
        if (i === normParts.length - 1 && normParts.length >= 2 && !explicitOld) {
          const prevHit = matchProvinceSegment(normParts[i - 1]);
          if (prevHit && prevHit.type === 'OLD' && DB.oldToNew[prevHit.name] === newProvince) {
            explicitOld = prevHit.name;
          }
        }
        break;
      }
    }

    // 2. Check Điểm đăng ký (e.g. "PC08 Bắc Ninh - Điểm ĐK Bắc Giang" or "Công an Đặc khu Phú Quốc")
    if (ptNorm) {
      // Pattern: "pc08 <newProv> diem dk <oldProv>"
      const pcMatch = ptNorm.match(/^pc08\s+(.+?)(?:\s+diem\s+dk\s+(.+))?$/);
      if (pcMatch) {
        if (!newProvince) {
          const m1 = matchProvinceSegment(pcMatch[1].trim());
          if (m1) {
            newProvince = m1.type === 'NEW' ? m1.name : (DB.oldToNew[m1.name] || '');
            method = 'REGPOINT_PC08';
          }
        }
        if (pcMatch[2] && !explicitOld) {
          const m2 = matchProvinceSegment(pcMatch[2].trim());
          if (m2 && m2.type === 'OLD' && (!newProvince || DB.oldToNew[m2.name] === newProvince)) {
            explicitOld = m2.name;
          } else if (m2 && m2.type === 'NEW') {
            const seatOld = (DB.newToOlds[m2.name] || [])[0];
            if (seatOld && (!newProvince || DB.oldToNew[seatOld] === newProvince)) {
              explicitOld = seatOld;
            }
          }
        }
      }
    }

    // 3. Fallback to license plate prefix for newProvince
    if (!newProvince && plateNew) {
      newProvince = plateNew;
      method = 'PLATE_FALLBACK';
    }

    if (!newProvince) {
      return { newProvince: 'Chưa xác định', oldProvince: 'CHƯA XÁC ĐỊNH', confidence: 'LOW', method: 'UNRESOLVED' };
    }

    const validOlds = DB.newToOlds[newProvince] || [];
    const newKey = N.normalizeText(newProvince);

    // Stage 2: Resolve oldProvince (63 canonical names)
    // 2.1 Unchanged province (11 provinces)
    if (validOlds.length === 1) {
      return { newProvince, oldProvince: validOlds[0], confidence: 'HIGH', method: method || 'UNCHANGED' };
    }

    // 2.2 Explicit old province present in address or regPoint (e.g., "Hải Dương, Hải Phòng")
    if (explicitOld && validOlds.includes(explicitOld)) {
      return { newProvince, oldProvince: explicitOld, confidence: 'HIGH', method: 'EXPLICIT_OLD' };
    }

    const wDict = DB.wardToOld[newKey];
    const dDict = DB.districtToOld[newKey];
    const owDict = DB.oldWardToOld[newKey];

    // 2.3 Extract ward/commune/special-zone from regPoint ("Công an Phường/Xã/Đặc khu X")
    if (ptNorm && wDict) {
      const rpWard = ptNorm.match(/^cong\s+an\s+(phuong|xa|thi\s+tran|dac\s+khu)\s+(.+)$/);
      if (rpWard) {
        const fullW = rpWard[1] + ' ' + rpWard[2].trim();
        const bareW = rpWard[2].trim();
        const hit = pickFromCandidate(lookupCandidate(wDict, fullW) || lookupCandidate(wDict, bareW), validOlds, plateOld);
        if (hit) {
          return { newProvince, oldProvince: hit.oldProvince, confidence: hit.ambiguous ? 'MEDIUM' : 'HIGH', method: 'REGPOINT_WARD' };
        }
      }
    }

    // 2.4 Extract ward/commune/special-zone from address segments (prioritize segments with Phường/Xã/P./X./TT./Đặc khu)
    if (wDict) {
      const wardCandidates = [];
      for (let i = normParts.length - 1; i >= 0; i--) {
        const s = normParts[i];
        const m = s.match(/(?:^|\s)(phuong|p|xa|x|thi tran|tt|dac khu)\s+([a-z0-9\s]{2,40})$/);
        if (m) {
          const pref = m[1] === 'p' ? 'phuong' : (m[1] === 'x' ? 'xa' : (m[1] === 'tt' ? 'thi tran' : m[1]));
          wardCandidates.push({ full: pref + ' ' + m[2].trim(), bare: m[2].trim() });
        }
      }
      // Also include penultimate/third-to-last raw comma segment as bare ward candidate
      if (normParts.length >= 2) {
        const pen = stripAdminPrefix(normParts[normParts.length - 2]);
        if (pen && pen.length >= 2) wardCandidates.push({ full: normParts[normParts.length - 2], bare: pen });
      }
      if (normParts.length >= 3) {
        const pen2 = stripAdminPrefix(normParts[normParts.length - 3]);
        if (pen2 && pen2.length >= 2) wardCandidates.push({ full: normParts[normParts.length - 3], bare: pen2 });
      }

      for (let i = 0; i < wardCandidates.length; i++) {
        const wc = wardCandidates[i];
        const hit = pickFromCandidate(lookupCandidate(wDict, wc.full) || lookupCandidate(wDict, wc.bare), validOlds, plateOld);
        if (hit) {
          return { newProvince, oldProvince: hit.oldProvince, confidence: hit.ambiguous ? 'MEDIUM' : 'HIGH', method: 'WARD_DB' };
        }
      }
    }

    // 2.5 Check old district tokens in address
    if (dDict) {
      for (let i = normParts.length - 1; i >= 0; i--) {
        const s = normParts[i];
        const dm = s.match(/(?:^|\s)(quan|huyen|thi xa|tx|tp|thanh pho)\s+([a-z0-9\s]{2,35})$/);
        if (dm) {
          const hit = pickFromCandidate(lookupCandidate(dDict, dm[2].trim()) || lookupCandidate(dDict, s), validOlds, plateOld);
          if (hit) return { newProvince, oldProvince: hit.oldProvince, confidence: hit.ambiguous ? 'MEDIUM' : 'HIGH', method: 'DISTRICT_DB' };
        }
      }
    }

    // 2.6 Check unambiguous old ward names in address
    if (owDict) {
      for (let i = normParts.length - 1; i >= 0; i--) {
        const bare = stripAdminPrefix(normParts[i]);
        const hit = pickFromCandidate(lookupCandidate(owDict, normParts[i]) || lookupCandidate(owDict, bare), validOlds, plateOld);
        if (hit) return { newProvince, oldProvince: hit.oldProvince, confidence: 'HIGH', method: 'OLD_WARD_DB' };
      }
    }

    // 2.7 Check license plate prefix IF it belongs to this merged newProvince!
    if (plateOld && validOlds.includes(plateOld)) {
      return { newProvince, oldProvince: plateOld, confidence: 'HIGH', method: 'PLATE_IN_MERGED' };
    }

    // 2.8 Also scan entire normalized address for any ward name in wDict (handles missing commas like "P.Bình Thạnh TP.HCM" or "P Thái Bình Tỉnh Hưng Yên")
    if (wDict && addrRaw.length > 5) {
      const fullNorm = N.normalizeText(addrRaw);
      const pm = fullNorm.match(/(?:^|\s)(?:phuong|p|xa|x|dac khu|thi tran|tt)\s+([a-z0-9]+(?:\s+[a-z0-9]+){0,4})/);
      if (pm) {
        const tokens = pm[1].split(' ');
        for (let len = Math.min(4, tokens.length); len >= 1; len--) {
          const cand = tokens.slice(0, len).join(' ');
          const hit = pickFromCandidate(lookupCandidate(wDict, cand), validOlds, plateOld);
          if (hit) return { newProvince, oldProvince: hit.oldProvince, confidence: hit.ambiguous ? 'MEDIUM' : 'HIGH', method: 'ADDR_SCAN_WARD' };
        }
      }
    }

    // 2.9 Fallback to primary (seat) old province of newProvince (flagged LOW so user can review if needed)
    return { newProvince, oldProvince: validOlds[0], confidence: 'LOW', method: 'SEAT_FALLBACK' };
  }

  global.THACO_PROVINCE_RESOLVER = {
    resolveProvince,
    extractPlatePrefix,
    extractAddressSignature,
    buildUserProvinceRules
  };
})(typeof self !== 'undefined' ? self : window);
