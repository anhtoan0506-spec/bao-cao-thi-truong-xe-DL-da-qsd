// Web Worker for fast off-main-thread Excel parsing, cleaning, province resolution & aggregation
/* global importScripts, XLSX, THACO_CONSTANTS, THACO_NORMALIZER, THACO_PROVINCE_RESOLVER, THACO_VIN_DECODER, THACO_AGGREGATOR */

importScripts(
  'vendor/xlsx.full.min.js',
  'data/vn-admin-db.js',
  'data/vin-rules.js',
  'js/constants.js?v=11',
  'js/normalizer.js?v=11',
  'js/province-resolver.js?v=11',
  'js/vin-decoder.js?v=11',
  'js/aggregator.js?v=11'
);

const N = self.THACO_NORMALIZER;
const PR = self.THACO_PROVINCE_RESOLVER;
const VD = self.THACO_VIN_DECODER;
const AG = self.THACO_AGGREGATOR;

function postProgress(percent, message) {
  self.postMessage({ type: 'PROGRESS', percent, message });
}

function detectColumns(headers) {
  const map = {
    stt: -1, regDate: -1, plate: -1, address: -1, vehicleType: -1,
    brand: -1, model: -1, vin: -1, engine: -1, status: -1,
    regPoint: -1, plateColor: -1, fuel: -1, capacity: -1,
    seats: -1, payload: -1, yearMfg: -1, origin: -1
  };
  headers.forEach((h, i) => {
    const k = N.normalizeText(h);
    if (!k) return;
    if (k === 'stt') map.stt = i;
    else if (k.includes('ngay dang ky') || k.includes('ngay dk')) map.regDate = i;
    else if (k === 'bien so' || k.includes('bien kiem soat')) map.plate = i;
    else if (k.includes('dia chi')) map.address = i;
    else if (map.vehicleType === -1 && (k === 'loai xe' || k.includes('chung loai'))) map.vehicleType = i;
    else if (k.includes('nhan hieu') || k.includes('thuong hieu')) map.brand = i;
    else if (k === 'so loai' || (map.model === -1 && (k.includes('ten thuong mai') || k.includes('dong xe') || k === 'model'))) map.model = i;
    else if (k.includes('so khung')) map.vin = i;
    else if (k.includes('so may')) map.engine = i;
    else if (k.includes('trang thai')) map.status = i;
    else if (k.includes('diem dang ky') || k.includes('noi dang ky')) map.regPoint = i;
    else if (k.includes('mau bien')) map.plateColor = i;
    else if (k.includes('nhien lieu')) map.fuel = i;
    else if (k.includes('xi lanh') || k.includes('cong suat')) map.capacity = i;
    else if (k.includes('cho ngoi')) map.seats = i;
    else if (k.includes('tai trong h hoa') || k.includes('tai trong hang')) map.payload = i;
    else if (k.includes('nam san xuat')) map.yearMfg = i;
    else if (k.includes('nguon goc')) map.origin = i;
  });
  return map;
}

function isRowEmpty(arr) {
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] !== null && arr[i] !== undefined && String(arr[i]).trim() !== '') return false;
  }
  return true;
}

function handleParseFile(payload) {
  const { buffer, fileName, customRules, overrideYear, overrideMonth } = payload;
  const t0 = performance.now();

  postProgress(8, 'Đang đọc file Excel (có thể mất 5–15 giây với file >100.000 dòng)...');
  const wb = XLSX.read(buffer, { type: 'array', dense: true, cellDates: false, cellFormula: false, cellStyles: false });
  const sheetName = wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  if (!ws) throw new Error('File Excel không có sheet dữ liệu.');

  postProgress(28, 'Đang chuyển đổi dữ liệu bảng...');
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
  if (!aoa || aoa.length < 2) throw new Error('File Excel không có dòng dữ liệu nào.');

  // Find header row (usually row 0, scan first 5 rows just in case)
  let headerRowIdx = 0;
  for (let r = 0; r < Math.min(5, aoa.length); r++) {
    const joined = aoa[r].map(x => N.normalizeText(x)).join(' ');
    if (joined.includes('bien so') && (joined.includes('nhan hieu') || joined.includes('so khung'))) {
      headerRowIdx = r;
      break;
    }
  }
  const origHeaders = aoa[headerRowIdx].map(x => String(x || '').trim());
  const colIdx = detectColumns(origHeaders);
  if (colIdx.plate === -1 || colIdx.address === -1 || colIdx.status === -1) {
    throw new Error('Không tìm thấy đủ các cột bắt buộc (Biển số, Địa chỉ, Trạng thái đăng ký). Vui lòng kiểm tra lại cấu trúc file.');
  }

  const rawRows = aoa.slice(headerRowIdx + 1).filter(r => r && r.length > 0 && !isRowEmpty(r));
  const totalRows = rawRows.length;

  // Detect date format (DD/MM/YYYY vs MM/DD/YYYY)
  const dateSamples = [];
  if (colIdx.regDate >= 0) {
    for (let i = 0; i < Math.min(500, totalRows); i += Math.max(1, Math.floor(totalRows / 500))) {
      dateSamples.push(rawRows[i][colIdx.regDate]);
    }
  }
  const preferDMY = N.detectDateFormatDMY(dateSamples);

  // Detect month & year from file data or filename
  const fnInfo = N.extractMonthYearFromFileName(fileName);
  const myCounts = {};
  if (colIdx.regDate >= 0) {
    const step = Math.max(1, Math.floor(totalRows / 300));
    for (let i = 0; i < totalRows; i += step) {
      const pd = N.parseRegDate(rawRows[i][colIdx.regDate], preferDMY);
      if (pd && pd.year >= 2020 && pd.year <= 2035) {
        const k = `${pd.year}-${pd.month}`;
        myCounts[k] = (myCounts[k] || 0) + 1;
      }
    }
  }
  let detectedYear = fnInfo ? fnInfo.year : new Date().getFullYear();
  let detectedMonth = fnInfo ? fnInfo.month : (new Date().getMonth() + 1);
  let bestCnt = 0;
  for (const [k, c] of Object.entries(myCounts)) {
    if (c > bestCnt) {
      bestCnt = c;
      const [y, m] = k.split('-').map(Number);
      detectedYear = y;
      detectedMonth = m;
    }
  }
  const finalYear = overrideYear || detectedYear;
  const finalMonth = overrideMonth || detectedMonth;

  postProgress(42, `Đang xây dựng chỉ mục tự học từ ${totalRows.toLocaleString('vi-VN')} dòng...`);
  const learnIdx = VD.buildLearningIndex(rawRows, colIdx);
  const userRules = VD.buildUserRuleMaps(customRules);
  const userProvRules = PR.buildUserProvinceRules(customRules);

  // Output schema: keep original columns, insert "TỈNH THÀNH MỚI", "TỈNH THÀNH CŨ" right after "Địa chỉ", append "Trạng thái xử lý"
  const insertPos = colIdx.address + 1;
  const outHeaders = [
    ...origHeaders.slice(0, insertPos),
    'TỈNH THÀNH MỚI',
    'TỈNH THÀNH CŨ',
    ...origHeaders.slice(insertPos),
    'Trạng thái xử lý'
  ];

  // Adjusted indices in cleaned output row
  const shift = i => (i < 0 ? -1 : (i >= insertPos ? i + 2 : i));
  const outColMap = {
    regDate: shift(colIdx.regDate),
    plate: shift(colIdx.plate),
    address: shift(colIdx.address),
    newProvince: insertPos,
    oldProvince: insertPos + 1,
    vehicleType: shift(colIdx.vehicleType),
    brand: shift(colIdx.brand),
    model: shift(colIdx.model),
    vin: shift(colIdx.vin),
    engine: shift(colIdx.engine),
    status: shift(colIdx.status),
    regPoint: shift(colIdx.regPoint),
    plateColor: shift(colIdx.plateColor),
    fuel: shift(colIdx.fuel),
    seats: shift(colIdx.seats),
    yearMfg: shift(colIdx.yearMfg),
    note: outHeaders.length - 1
  };

  postProgress(56, 'Đang chuẩn hóa Tỉnh thành (63 cũ / 34 mới) & bổ sung ô trống Loại xe / Nhãn hiệu...');
  const cleanedRows = new Array(totalRows);
  const cube = AG.createEmptyCube();
  const factAcc = AG.createFactAccumulator();
  const provCache = new Map();
  const reviewQueue = [];

  const stats = {
    totalRows,
    passengerCars: 0,
    carNew: 0,
    carTransfer: 0,
    excludedByMfgYear: 0,
    otherVehicleTypes: 0,
    otherStatus: 0,
    origBlankType: 0,
    origBlankBrand: 0,
    imputedTypeCount: 0,
    imputedBrandCount: 0,
    imputedCarTypeCount: 0,
    imputedCarBrandCount: 0,
    brandTypoFixed: 0,
    unresolvedBlankCount: 0,
    provHigh: 0,
    provMedium: 0,
    provLow: 0,
    provMethodCounts: {},
    fuelCounts: { GASOLINE: 0, DIESEL: 0, EV: 0, HYBRID: 0 },
    plateCounts: { WHITE: 0, YELLOW: 0, BLUE: 0, OTHER: 0 },
    processMs: 0,
    reviewCount: 0
  };

  for (let i = 0; i < totalRows; i++) {
    const r = rawRows[i];
    const plate = colIdx.plate >= 0 ? String(r[colIdx.plate] || '').trim() : '';
    const address = colIdx.address >= 0 ? String(r[colIdx.address] || '').trim() : '';
    const regPoint = colIdx.regPoint >= 0 ? String(r[colIdx.regPoint] || '').trim() : '';
    const origType = colIdx.vehicleType >= 0 ? String(r[colIdx.vehicleType] || '').trim() : '';
    const origBrand = colIdx.brand >= 0 ? String(r[colIdx.brand] || '').trim() : '';
    const model = colIdx.model >= 0 ? N.decodeHtml(String(r[colIdx.model] || '').trim()) : '';
    const vin = colIdx.vin >= 0 ? String(r[colIdx.vin] || '').trim() : '';
    const seats = colIdx.seats >= 0 ? r[colIdx.seats] : '';
    const payloadVal = colIdx.payload >= 0 ? r[colIdx.payload] : '';
    const statusRaw = colIdx.status >= 0 ? String(r[colIdx.status] || '').trim() : '';
    const plateColorRaw = colIdx.plateColor >= 0 ? String(r[colIdx.plateColor] || '').trim() : '';
    const fuelRaw = colIdx.fuel >= 0 ? String(r[colIdx.fuel] || '').trim() : '';

    if (!origType) stats.origBlankType++;
    if (!origBrand) stats.origBlankBrand++;

    // Decode missing Loại xe / Nhãn hiệu
    const decoded = VD.decodeMissing({
      vehicleType: origType,
      brand: origBrand,
      model,
      vin,
      seats,
      payload: payloadVal,
      learnIdx,
      userRules
    });

    if (origBrand && decoded.brand && decoded.brand !== N.normalizeKey(origBrand)) {
      stats.brandTypoFixed++;
    }
    if (decoded.imputedType) stats.imputedTypeCount++;
    if (decoded.imputedBrand) stats.imputedBrandCount++;
    if (decoded.needsReview) stats.unresolvedBlankCount++;

    // Resolve Province (cache identical address|regPoint|platePrefix for blazing speed)
    const pfx = PR.extractPlatePrefix(plate);
    const cacheKey = `${pfx}|${address}|${regPoint}`;
    let pRes = provCache.get(cacheKey);
    if (!pRes) {
      pRes = PR.resolveProvince(plate, address, regPoint, userProvRules);
      provCache.set(cacheKey, pRes);
    }

    if (pRes.confidence === 'HIGH') stats.provHigh++;
    else if (pRes.confidence === 'MEDIUM') stats.provMedium++;
    else stats.provLow++;
    stats.provMethodCounts[pRes.method] = (stats.provMethodCounts[pRes.method] || 0) + 1;

    // Build status note
    const notes = [];
    if (decoded.imputedType) notes.push(`Bổ sung Loại xe (${decoded.method})`);
    if (decoded.imputedBrand) notes.push(`Bổ sung Nhãn hiệu`);
    if (decoded.needsReview) notes.push('CẦN RÀ SOÁT: Thiếu Loại xe/Nhãn hiệu');
    if (pRes.confidence === 'LOW') notes.push(`CẦN RÀ SOÁT TỈNH (${pRes.method})`);

    // Format date cleanly for display/export
    let regDateDisplay = colIdx.regDate >= 0 ? r[colIdx.regDate] : '';
    if (typeof regDateDisplay === 'number') {
      const pd = N.parseRegDate(regDateDisplay, preferDMY);
      regDateDisplay = N.formatDateDMY(pd, regDateDisplay);
    }

    // Build output row preserving all original columns
    const outRow = new Array(outHeaders.length);
    for (let c = 0; c < origHeaders.length; c++) {
      let val = r[c];
      if (val === null || val === undefined) val = '';
      if (c === colIdx.regDate) val = regDateDisplay;
      else if (c === colIdx.vehicleType) val = decoded.vehicleType;
      else if (c === colIdx.brand) val = decoded.brand;
      else if (c === colIdx.model) val = model;

      if (c < insertPos) outRow[c] = val;
      else outRow[c + 2] = val;
    }
    outRow[insertPos] = pRes.newProvince;
    outRow[insertPos + 1] = pRes.oldProvince;
    outRow[outHeaders.length - 1] = notes.join('; ');
    cleanedRows[i] = outRow;

    // Aggregate into cube (strictly Ô tô con & NEW/TRANSFER)
    const isCar = N.isPassengerCar(decoded.vehicleType);
    const status = N.classifyStatus(statusRaw);
    const plateColor = N.classifyPlateColor(plateColorRaw);
    const yearMfgVal = colIdx.yearMfg >= 0 ? r[colIdx.yearMfg] : '';
    const isValidYear = colIdx.yearMfg < 0 || N.isValidMfgYear(yearMfgVal);

    if (isCar) {
      stats.passengerCars++;
      if (decoded.imputedType) stats.imputedCarTypeCount++;
      if (decoded.imputedBrand) stats.imputedCarBrandCount++;

      if (status === 'NEW' || status === 'TRANSFER') {
        if (!isValidYear) {
          stats.excludedByMfgYear++;
        } else {
          const fuel = N.classifyFuel(fuelRaw, decoded.brand, model);
          if (status === 'NEW') stats.carNew++;
          else stats.carTransfer++;
          stats.fuelCounts[fuel] = (stats.fuelCounts[fuel] || 0) + 1;
          stats.plateCounts[plateColor] = (stats.plateCounts[plateColor] || 0) + 1;

          const recObj = {
            vehicleType: decoded.vehicleType,
            brand: decoded.brand,
            model,
            fuel,
            status,
            plateColor,
            yearMfg: colIdx.yearMfg >= 0 ? yearMfgVal : undefined,
            newProvince: pRes.newProvince,
            oldProvince: pRes.oldProvince
          };
          AG.addRecordToCube(cube, recObj);
          factAcc.add(recObj);
        }
      } else {
        stats.otherStatus++;
      }
    } else {
      stats.otherVehicleTypes++;
    }

    // Add to Review Queue if unresolved blank OR low-confidence passenger car province (only within 2020-2026 scope)
    if ((decoded.needsReview || (isCar && isValidYear && pRes.confidence === 'LOW')) && reviewQueue.length < 2000) {
      reviewQueue.push({
        rowIndex: i,
        issueType: decoded.needsReview ? 'MISSING_INFO' : 'LOW_PROVINCE',
        plate,
        address,
        regPoint,
        newProvince: pRes.newProvince,
        oldProvince: pRes.oldProvince,
        vehicleType: decoded.vehicleType,
        brand: decoded.brand,
        model,
        vin,
        fuel: fuelRaw,
        seats: String(seats || ''),
        status: statusRaw,
        reason: notes.join('; ')
      });
    }

    if (i > 0 && i % 20000 === 0) {
      const pct = 56 + Math.round((i / totalRows) * 34);
      postProgress(pct, `Đang xử lý dòng ${i.toLocaleString('vi-VN')} / ${totalRows.toLocaleString('vi-VN')}...`);
    }
  }

  stats.reviewCount = reviewQueue.length;
  stats.processMs = Math.round(performance.now() - t0);

  postProgress(96, 'Đang hoàn tất tổng hợp 3 bảng báo cáo...');
  self.postMessage({
    type: 'PARSE_DONE',
    payload: {
      id: `${finalYear}-${String(finalMonth).padStart(2, '0')}`,
      year: finalYear,
      month: finalMonth,
      detectedYear,
      detectedMonth,
      fileName,
      headers: outHeaders,
      colMap: outColMap,
      rows: cleanedRows,
      cube,
      facts: factAcc.toArray(),
      stats,
      reviewQueue
    }
  });
}

function handleExportRawXlsx(payload) {
  const { headers, rows, fileName } = payload;
  postProgress(15, 'Đang tạo file Excel dữ liệu đã xử lý...');
  const aoa = [headers, ...rows];
  const ws = XLSX.utils.aoa_to_sheet(aoa);

  // Set readable column widths based on header names
  ws['!cols'] = headers.map(h => {
    const k = N.normalizeText(h);
    if (k.includes('dia chi')) return { wch: 44 };
    if (k.includes('tinh thanh')) return { wch: 18 };
    if (k.includes('trang thai xu ly')) return { wch: 32 };
    if (k.includes('trang thai')) return { wch: 22 };
    if (k.includes('diem dang ky')) return { wch: 26 };
    if (k.includes('mau bien')) return { wch: 26 };
    if (k.includes('so loai')) return { wch: 26 };
    if (k.includes('so khung')) return { wch: 20 };
    if (k.includes('so may')) return { wch: 18 };
    if (k === 'stt') return { wch: 8 };
    if (k.includes('ngay')) return { wch: 13 };
    if (k.includes('bien so')) return { wch: 13 };
    return { wch: 15 };
  });
  ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length, c: headers.length - 1 } }) };

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'DuLieu_DaXuLy');
  postProgress(75, 'Đang nén xuất file .xlsx...');
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array', compression: true });
  self.postMessage({ type: 'EXPORT_RAW_DONE', payload: { buffer: out, fileName } }, [out.buffer || out]);
}

self.onmessage = function (e) {
  const { type, payload } = e.data || {};
  try {
    if (type === 'PARSE_FILE') handleParseFile(payload);
    else if (type === 'EXPORT_RAW_XLSX') handleExportRawXlsx(payload);
  } catch (err) {
    self.postMessage({ type: 'ERROR', message: err && err.message ? err.message : String(err) });
  }
};
