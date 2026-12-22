// THACO AUTO Corporate ExcelJS Exporter (3-Table Report with Live Formulas & Styled Raw Export)
(function (global) {
  'use strict';

  const C = global.THACO_CONSTANTS;
  const AG = global.THACO_AGGREGATOR;

  // Color palette (ARGB)
  const PAL = {
    NAVY: 'FF0A2C5C',
    STEEL: 'FF425E91',
    STEEL_DARK: 'FF2C446E',
    LIGHT_BLUE: 'FFD6E1FF',
    CHINA_BLUE: 'FFDAE1F8',
    PEACH_BANNER: 'FFFCE4D6',
    PEACH_REGION: 'FFFCE5CD',
    RED_TOTAL: 'FFF4CCCC',
    CREAM_THACO_PREM: 'FFFFF2CC',
    KIA_RED: 'FFC0504D',
    MAZDA_DARK: 'FF1F2937',
    ICE_SUBTLE: 'FFEBF5FF',
    ZEBRA: 'FFF8FAFC',
    WHITE: 'FFFFFFFF',
    BORDER_LIGHT: 'FFCBD5E1',
    BORDER_DARK: 'FF0A2C5C',
    TEXT_DARK: 'FF111827',
    TEXT_MUTED: 'FF475569'
  };

  const FONT_FAMILY = 'Arial';

  function thinBorder(color = PAL.BORDER_LIGHT) {
    return { style: 'thin', color: { argb: color } };
  }
  function medBorder(color = PAL.BORDER_DARK) {
    return { style: 'medium', color: { argb: color } };
  }
  function gridBorder(top, bottom, left, right) {
    return {
      top: top || thinBorder(),
      bottom: bottom || thinBorder(),
      left: left || thinBorder(),
      right: right || thinBorder()
    };
  }
  function fill(argb) {
    return { type: 'pattern', pattern: 'solid', fgColor: { argb } };
  }
  function styleCell(cell, { bg, fg = PAL.TEXT_DARK, bold = false, size = 10, align = 'left', valign = 'middle', wrap = true, numFmt, border }) {
    if (bg) cell.fill = fill(bg);
    cell.font = { name: FONT_FAMILY, size, bold, color: { argb: fg } };
    cell.alignment = { horizontal: align, vertical: valign, wrapText: wrap };
    if (numFmt) cell.numFmt = numFmt;
    cell.border = border || gridBorder();
  }
  function colLetter(n) {
    let s = '';
    while (n > 0) {
      const m = (n - 1) % 26;
      s = String.fromCharCode(65 + m) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  function applySheetPrintSetup(ws, lastCol) {
    ws.views = [{ state: 'frozen', xSplit: 0, ySplit: 0, showGridLines: true }];
    ws.pageSetup = {
      orientation: 'landscape',
      paperSize: 9, // A4
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 }
    };
    ws.properties.defaultRowHeight = 20;
    if (lastCol) ws.pageSetup.printArea = `A1:${colLetter(lastCol)}${ws.rowCount}`;
  }

  // Helper: write a corporate title bar on report sheets
  function writeCorpTitle(ws, title, totalCols) {
    ws.mergeCells(1, 1, 1, totalCols);
    const c1 = ws.getCell(1, 1);
    c1.value = 'THACO AUTO — ' + title;
    styleCell(c1, { bg: PAL.NAVY, fg: PAL.WHITE, bold: true, size: 14, align: 'left', border: gridBorder(medBorder(), medBorder(), medBorder(), medBorder()) });
    ws.getRow(1).height = 30;
    return 3; // Next table start row (leaves Row 2 as a clean spacer)
  }

  // ---------------- BẢNG 1 WRITER ----------------
  function writeTable1(ws, startRow, periodBuckets) {
    const periods = C.PERIOD_DEFS; // 17 periods (12 months + 4 quarters + YTD)
    const lastCol = 3 + periods.length * 3; // 54 (BB)
    const periodColStart = pIdx => 4 + pIdx * 3; // 1-based col index of ĐK Mới

    // Banner Row
    const rBanner = startRow;
    ws.mergeCells(rBanner, 1, rBanner, lastCol);
    styleCell(ws.getCell(rBanner, 1), {
      bg: PAL.PEACH_BANNER, fg: PAL.NAVY, bold: true, size: 12, align: 'left',
      border: gridBorder(medBorder(), medBorder(), medBorder(), medBorder())
    });
    ws.getCell(rBanner, 1).value = 'BẢNG 1: THỐNG KÊ ĐĂNG KÝ MỚI & SANG TÊN THEO THƯƠNG HIỆU';
    ws.getRow(rBanner).height = 26;

    // Header Rows (3 rows)
    const rH1 = startRow + 1;
    const rH2 = startRow + 2;
    const rH3 = startRow + 3;
    ws.mergeCells(rH1, 1, rH3, 1);
    ws.mergeCells(rH1, 2, rH3, 3);
    ws.getCell(rH1, 1).value = 'NHÓM THƯƠNG HIỆU';
    ws.getCell(rH1, 2).value = 'THƯƠNG HIỆU';
    for (let r = rH1; r <= rH3; r++) {
      for (let c = 1; c <= 3; c++) {
        styleCell(ws.getCell(r, c), { bg: PAL.NAVY, fg: PAL.WHITE, bold: true, size: 10, align: 'center', border: gridBorder(medBorder(), medBorder(), thinBorder(PAL.STEEL), thinBorder(PAL.STEEL)) });
      }
    }
    ws.getRow(rH1).height = 20;
    ws.getRow(rH2).height = 18;
    ws.getRow(rH3).height = 38;

    periods.forEach((pd, pIdx) => {
      const c0 = periodColStart(pIdx);
      const hdrBg = pd.isYtd ? PAL.NAVY : (pd.isQuarter ? PAL.STEEL_DARK : PAL.STEEL);
      ws.mergeCells(rH1, c0, rH2, c0 + 2);
      ws.getCell(rH1, c0).value = pd.label;
      for (let r = rH1; r <= rH2; r++) {
        for (let c = c0; c <= c0 + 2; c++) {
          styleCell(ws.getCell(r, c), { bg: hdrBg, fg: PAL.WHITE, bold: true, size: 10, align: 'center', border: gridBorder(medBorder(), thinBorder(PAL.WHITE), thinBorder(PAL.WHITE), thinBorder(PAL.WHITE)) });
        }
      }
      const subHeaders = ['ĐĂNG KÝ MỚI', 'ĐK SANG TÊN', 'TỶ TRỌNG\n(XE QSD/ XE MỚI)'];
      subHeaders.forEach((sh, j) => {
        const cell = ws.getCell(rH3, c0 + j);
        cell.value = sh;
        styleCell(cell, { bg: hdrBg, fg: PAL.WHITE, bold: true, size: 8.5, align: 'center', border: gridBorder(thinBorder(PAL.WHITE), medBorder(), thinBorder(PAL.WHITE), thinBorder(PAL.WHITE)) });
      });
    });

    // Map row id -> Excel row number
    const rowNumById = {};
    const firstDataRow = rH3 + 1;
    C.TABLE1_ROWS.forEach((rd, idx) => { rowNumById[rd.id] = firstDataRow + idx; });

    // Pre-resolve buckets for cached formula results
    const periodVals = periods.map(pd => AG.resolveTable1Values(periodBuckets[pd.id]));

    // Write data rows
    C.TABLE1_ROWS.forEach((rd, idx) => {
      const rNum = firstDataRow + idx;
      const wsRow = ws.getRow(rNum);
      wsRow.height = (rd.kind === 'grand_total' || rd.kind === 'thaco_total') ? 24 : 20;

      // Label formatting
      let rowBg = PAL.WHITE;
      let labelBg = PAL.WHITE;
      let labelFg = PAL.TEXT_DARK;
      let isBold = false;
      if (rd.kind === 'subtotal') { rowBg = PAL.LIGHT_BLUE; labelBg = PAL.LIGHT_BLUE; labelFg = PAL.NAVY; isBold = true; }
      else if (rd.kind === 'subtotal_sub' || rd.kind === 'subbrand_total') { rowBg = PAL.CHINA_BLUE; labelBg = PAL.CHINA_BLUE; isBold = true; }
      else if (rd.kind === 'grand_total') { rowBg = PAL.STEEL; labelBg = PAL.STEEL; labelFg = PAL.WHITE; isBold = true; }
      else if (rd.kind === 'thaco_total') { rowBg = PAL.NAVY; labelBg = PAL.NAVY; labelFg = PAL.WHITE; isBold = true; }
      else if (rd.kind === 'fuel') { rowBg = PAL.ZEBRA; labelBg = PAL.ZEBRA; isBold = false; }
      else {
        if (rd.bg) labelBg = 'FF' + rd.bg.replace('#', '');
        if (rd.fg) labelFg = 'FF' + rd.fg.replace('#', '');
        isBold = !!rd.isThaco;
      }

      if (rd.parent) {
        ws.getCell(rNum, 3).value = rd.label;
        styleCell(ws.getCell(rNum, 3), { bg: labelBg, fg: labelFg, bold: isBold, size: 9.5, align: 'left' });
      } else if (rd.kind === 'grand_total' || rd.kind === 'thaco_total' || rd.kind === 'fuel') {
        ws.mergeCells(rNum, 1, rNum, 3);
        ws.getCell(rNum, 1).value = rd.label;
        for (let c = 1; c <= 3; c++) {
          styleCell(ws.getCell(rNum, c), { bg: labelBg, fg: labelFg, bold: isBold || rd.kind === 'fuel', size: 10, align: 'left', border: gridBorder(thinBorder(PAL.BORDER_LIGHT), (rd.kind === 'thaco_total' ? medBorder() : thinBorder()), medBorder(), thinBorder()) });
        }
      } else {
        ws.mergeCells(rNum, 2, rNum, 3);
        ws.getCell(rNum, 2).value = rd.label;
        for (let c = 2; c <= 3; c++) {
          styleCell(ws.getCell(rNum, c), { bg: labelBg, fg: labelFg, bold: isBold, size: 9.5, align: 'left' });
        }
      }

      // Values & live Excel formulas for each period
      periods.forEach((pd, pIdx) => {
        const c0 = periodColStart(pIdx);
        const cN = ws.getCell(rNum, c0);
        const cT = ws.getCell(rNum, c0 + 1);
        const cR = ws.getCell(rNum, c0 + 2);
        const cached = periodVals[pIdx][rd.id] || { n: 0, t: 0 };
        const cachedRatio = cached.n > 0 ? cached.t / cached.n : '-';

        const numBg = (rd.kind === 'grand_total' || rd.kind === 'thaco_total' || rd.kind === 'subtotal' || rd.kind === 'subtotal_sub' || rd.kind === 'subbrand_total')
          ? rowBg
          : (pd.isYtd ? 'FFEEF2FF' : (pd.isQuarter ? 'FFF1F5F9' : PAL.WHITE));
        const numFg = (rd.kind === 'grand_total' || rd.kind === 'thaco_total') ? PAL.WHITE : PAL.TEXT_DARK;
        const bdr = gridBorder(thinBorder(), (rd.kind === 'thaco_total' ? medBorder() : thinBorder()), (pIdx === 0 || pd.isQuarter || pd.isYtd ? thinBorder(PAL.STEEL) : thinBorder()), thinBorder());

        if (pd.isQuarter || pd.isYtd) {
          const srcIndices = pd.isYtd
            ? [3, 7, 11, 15] // Sum of Q1, Q2, Q3, Q4!
            : pd.months.map(m => periods.findIndex(x => x.id === `M${m}`));
          const fN = srcIndices.map(si => `${colLetter(periodColStart(si))}${rNum}`).join('+');
          const fT = srcIndices.map(si => `${colLetter(periodColStart(si) + 1)}${rNum}`).join('+');
          cN.value = { formula: fN, result: cached.n };
          cT.value = { formula: fT, result: cached.t };
        } else if (rd.sumOf && rd.sumOf.length > 0) {
          const fN = rd.sumOf.map(sid => `${colLetter(c0)}${rowNumById[sid]}`).join('+');
          const fT = rd.sumOf.map(sid => `${colLetter(c0 + 1)}${rowNumById[sid]}`).join('+');
          cN.value = { formula: fN, result: cached.n };
          cT.value = { formula: fT, result: cached.t };
        } else {
          cN.value = cached.n;
          cT.value = cached.t;
        }

        cR.value = {
          formula: `IF(${colLetter(c0)}${rNum}=0,"-",${colLetter(c0 + 1)}${rNum}/${colLetter(c0)}${rNum})`,
          result: cachedRatio
        };

        styleCell(cN, { bg: numBg, fg: numFg, bold: isBold || pd.isQuarter || pd.isYtd, size: 9.5, align: 'right', numFmt: '#,##0', border: bdr });
        styleCell(cT, { bg: numBg, fg: numFg, bold: isBold || pd.isQuarter || pd.isYtd, size: 9.5, align: 'right', numFmt: '#,##0', border: gridBorder(thinBorder(), (rd.kind === 'thaco_total' ? medBorder() : thinBorder()), thinBorder(), thinBorder()) });
        styleCell(cR, { bg: numBg, fg: numFg, bold: isBold || pd.isQuarter || pd.isYtd, size: 9.5, align: 'right', numFmt: '0.0%', border: gridBorder(thinBorder(), (rd.kind === 'thaco_total' ? medBorder() : thinBorder()), thinBorder(), (pd.isYtd ? medBorder() : thinBorder(PAL.STEEL))) });
      });
    });

    // Left group merges
    const rPremStart = rowNumById['GRP_PREMIUM'];
    const rPremEnd = rowNumById['PREMIUM_OTHER'];
    ws.mergeCells(rPremStart, 1, rPremEnd, 1);
    ws.getCell(rPremStart, 1).value = 'THƯƠNG HIỆU PREMIUM';
    for (let r = rPremStart; r <= rPremEnd; r++) {
      styleCell(ws.getCell(r, 1), { bg: 'FFF8F8FF', fg: PAL.NAVY, bold: true, size: 9.5, align: 'center', border: gridBorder(thinBorder(), thinBorder(), medBorder(), thinBorder()) });
    }

    const rMainStart = rowNumById['GRP_NEAR_MAINSTREAM'];
    const rMainEnd = rowNumById['MAINSTREAM_OTHER'];
    ws.mergeCells(rMainStart, 1, rMainEnd, 1);
    ws.getCell(rMainStart, 1).value = 'THƯƠNG HIỆU MAINSTREAM';
    for (let r = rMainStart; r <= rMainEnd; r++) {
      styleCell(ws.getCell(r, 1), { bg: 'FFF8F8FF', fg: PAL.NAVY, bold: true, size: 9.5, align: 'center', border: gridBorder(thinBorder(), thinBorder(), medBorder(), thinBorder()) });
    }

    // CHERY & TASCO vertical merges
    ws.mergeCells(rowNumById['OMODA'], 2, rowNumById['CHERY_TOTAL'], 2);
    ws.getCell(rowNumById['OMODA'], 2).value = 'CHERY';
    styleCell(ws.getCell(rowNumById['OMODA'], 2), { bg: PAL.WHITE, fg: PAL.TEXT_DARK, bold: true, size: 9.5, align: 'center' });

    ws.mergeCells(rowNumById['GEELY'], 2, rowNumById['TASCO_TOTAL'], 2);
    ws.getCell(rowNumById['GEELY'], 2).value = 'TASCO';
    styleCell(ws.getCell(rowNumById['GEELY'], 2), { bg: PAL.WHITE, fg: PAL.TEXT_DARK, bold: true, size: 9.5, align: 'center' });

    // Column widths
    ws.getColumn(1).width = 18;
    ws.getColumn(2).width = 13;
    ws.getColumn(3).width = 14;
    for (let c = 4; c <= lastCol; c++) ws.getColumn(c).width = 11;

    return firstDataRow + C.TABLE1_ROWS.length;
  }

  // ---------------- BẢNG 2 WRITER ----------------
  function writeTable2(ws, startRow, periodBuckets) {
    const periods = C.PERIOD_DEFS;
    const lastCol = 1 + periods.length * 2; // 35 (AI)
    const pStart = pIdx => 2 + pIdx * 2;

    const rBanner = startRow;
    ws.mergeCells(rBanner, 1, rBanner, lastCol);
    ws.getCell(rBanner, 1).value = 'BẢNG 2: THỐNG KÊ ĐĂNG KÝ SANG TÊN THEO DÒNG XE (THACO AUTO)';
    styleCell(ws.getCell(rBanner, 1), { bg: PAL.PEACH_BANNER, fg: PAL.NAVY, bold: true, size: 12, align: 'left', border: gridBorder(medBorder(), medBorder(), medBorder(), medBorder()) });
    ws.getRow(rBanner).height = 26;

    const rH1 = startRow + 1;
    const rH2 = startRow + 2;
    ws.mergeCells(rH1, 1, rH2, 1);
    ws.getCell(rH1, 1).value = 'DÒNG XE';
    styleCell(ws.getCell(rH1, 1), { bg: PAL.NAVY, fg: PAL.WHITE, bold: true, size: 10, align: 'center', border: gridBorder(medBorder(), medBorder(), medBorder(), thinBorder(PAL.WHITE)) });
    styleCell(ws.getCell(rH2, 1), { bg: PAL.NAVY, fg: PAL.WHITE, bold: true, size: 10, align: 'center', border: gridBorder(medBorder(), medBorder(), medBorder(), thinBorder(PAL.WHITE)) });
    ws.getRow(rH1).height = 22;
    ws.getRow(rH2).height = 34;

    periods.forEach((pd, pIdx) => {
      const c0 = pStart(pIdx);
      const hdrBg = pd.isYtd ? PAL.NAVY : (pd.isQuarter ? PAL.STEEL_DARK : PAL.STEEL);
      ws.mergeCells(rH1, c0, rH1, c0 + 1);
      ws.getCell(rH1, c0).value = pd.label;
      styleCell(ws.getCell(rH1, c0), { bg: hdrBg, fg: PAL.WHITE, bold: true, size: 10, align: 'center', border: gridBorder(medBorder(), thinBorder(PAL.WHITE), thinBorder(PAL.WHITE), thinBorder(PAL.WHITE)) });
      styleCell(ws.getCell(rH1, c0 + 1), { bg: hdrBg, fg: PAL.WHITE, bold: true, size: 10, align: 'center', border: gridBorder(medBorder(), thinBorder(PAL.WHITE), thinBorder(PAL.WHITE), thinBorder(PAL.WHITE)) });
      styleCell(ws.getCell(rH2, c0), { bg: hdrBg, fg: PAL.WHITE, bold: true, size: 8.5, align: 'center', border: gridBorder(thinBorder(PAL.WHITE), medBorder(), thinBorder(PAL.WHITE), thinBorder(PAL.WHITE)) });
      ws.getCell(rH2, c0).value = 'ĐĂNG KÝ SANG TÊN';
      styleCell(ws.getCell(rH2, c0 + 1), { bg: hdrBg, fg: PAL.WHITE, bold: true, size: 8.5, align: 'center', border: gridBorder(thinBorder(PAL.WHITE), medBorder(), thinBorder(PAL.WHITE), thinBorder(PAL.WHITE)) });
      ws.getCell(rH2, c0 + 1).value = 'TỶ TRỌNG\n(THEO THƯƠNG HIỆU)';
    });

    const periodVals = periods.map(pd => AG.resolveTable2Values(periodBuckets[pd.id]));

    // Pre-calculate row indices
    let curRow = rH2 + 1;
    const grpMeta = [];
    C.TABLE2_GROUPS.forEach(grp => {
      const mStart = curRow;
      const mRows = grp.models.map(m => ({ ...m, rNum: curRow++ }));
      const totalRow = curRow++;
      grpMeta.push({ grp, mStart, mRows, totalRow });
    });
    const thacoRow = curRow;

    // Write each brand group
    grpMeta.forEach(({ grp, mStart, mRows, totalRow }) => {
      mRows.forEach(mr => {
        ws.getRow(mr.rNum).height = 19;
        ws.getCell(mr.rNum, 1).value = mr.label;
        styleCell(ws.getCell(mr.rNum, 1), { bg: PAL.WHITE, fg: PAL.TEXT_DARK, size: 9.5, align: 'left', border: gridBorder(thinBorder(), thinBorder(), medBorder(), thinBorder()) });
        periods.forEach((pd, pIdx) => {
          const c0 = pStart(pIdx);
          const cnt = periodVals[pIdx].models[mr.id] || 0;
          const gTot = periodVals[pIdx].groupTotals[grp.totalId] || 0;
          const numBg = pd.isYtd ? 'FFEEF2FF' : (pd.isQuarter ? 'FFF1F5F9' : PAL.WHITE);

          if (pd.isQuarter || pd.isYtd) {
            const src = pd.isYtd ? [3, 7, 11, 15] : pd.months.map(m => periods.findIndex(x => x.id === `M${m}`));
            ws.getCell(mr.rNum, c0).value = { formula: src.map(si => `${colLetter(pStart(si))}${mr.rNum}`).join('+'), result: cnt };
          } else {
            ws.getCell(mr.rNum, c0).value = cnt;
          }
          ws.getCell(mr.rNum, c0 + 1).value = {
            formula: `IF(${colLetter(c0)}${totalRow}=0,"-",${colLetter(c0)}${mr.rNum}/${colLetter(c0)}${totalRow})`,
            result: gTot > 0 ? cnt / gTot : '-'
          };
          styleCell(ws.getCell(mr.rNum, c0), { bg: numBg, bold: pd.isQuarter || pd.isYtd, size: 9.5, align: 'right', numFmt: '#,##0' });
          styleCell(ws.getCell(mr.rNum, c0 + 1), { bg: numBg, bold: pd.isQuarter || pd.isYtd, size: 9.5, align: 'right', numFmt: '0.0%', border: gridBorder(thinBorder(), thinBorder(), thinBorder(), pd.isYtd ? medBorder() : thinBorder(PAL.STEEL)) });
        });
      });

      // Brand subtotal row
      ws.getRow(totalRow).height = 21;
      ws.getCell(totalRow, 1).value = grp.totalLabel;
      styleCell(ws.getCell(totalRow, 1), { bg: PAL.LIGHT_BLUE, fg: PAL.NAVY, bold: true, size: 9.5, align: 'left', border: gridBorder(thinBorder(), thinBorder(), medBorder(), thinBorder()) });
      periods.forEach((pd, pIdx) => {
        const c0 = pStart(pIdx);
        const gTot = periodVals[pIdx].groupTotals[grp.totalId] || 0;
        const thTot = periodVals[pIdx].thacoTotal || 0;
        ws.getCell(totalRow, c0).value = { formula: `SUM(${colLetter(c0)}${mStart}:${colLetter(c0)}${totalRow - 1})`, result: gTot };
        ws.getCell(totalRow, c0 + 1).value = {
          formula: `IF(${colLetter(c0)}${thacoRow}=0,"-",${colLetter(c0)}${totalRow}/${colLetter(c0)}${thacoRow})`,
          result: thTot > 0 ? gTot / thTot : '-'
        };
        styleCell(ws.getCell(totalRow, c0), { bg: PAL.LIGHT_BLUE, fg: PAL.NAVY, bold: true, size: 9.5, align: 'right', numFmt: '#,##0' });
        styleCell(ws.getCell(totalRow, c0 + 1), { bg: PAL.LIGHT_BLUE, fg: PAL.NAVY, bold: true, size: 9.5, align: 'right', numFmt: '0.0%', border: gridBorder(thinBorder(), thinBorder(), thinBorder(), pd.isYtd ? medBorder() : thinBorder(PAL.STEEL)) });
      });
    });

    // THACO AUTO grand total row
    ws.getRow(thacoRow).height = 24;
    ws.getCell(thacoRow, 1).value = 'THACO AUTO';
    styleCell(ws.getCell(thacoRow, 1), { bg: PAL.NAVY, fg: PAL.WHITE, bold: true, size: 10, align: 'left', border: gridBorder(medBorder(), medBorder(), medBorder(), thinBorder(PAL.WHITE)) });
    periods.forEach((pd, pIdx) => {
      const c0 = pStart(pIdx);
      const thTot = periodVals[pIdx].thacoTotal || 0;
      const sumExpr = grpMeta.map(gm => `${colLetter(c0)}${gm.totalRow}`).join('+');
      ws.getCell(thacoRow, c0).value = { formula: sumExpr, result: thTot };
      ws.getCell(thacoRow, c0 + 1).value = { formula: `IF(${colLetter(c0)}${thacoRow}=0,"-",1)`, result: thTot > 0 ? 1 : '-' };
      styleCell(ws.getCell(thacoRow, c0), { bg: PAL.NAVY, fg: PAL.WHITE, bold: true, size: 10, align: 'right', numFmt: '#,##0', border: gridBorder(medBorder(), medBorder(), thinBorder(PAL.WHITE), thinBorder(PAL.WHITE)) });
      styleCell(ws.getCell(thacoRow, c0 + 1), { bg: PAL.NAVY, fg: PAL.WHITE, bold: true, size: 10, align: 'right', numFmt: '0.0%', border: gridBorder(medBorder(), medBorder(), thinBorder(PAL.WHITE), pd.isYtd ? medBorder() : thinBorder(PAL.WHITE)) });
    });

    if (!ws.getColumn(1).width || ws.getColumn(1).width < 22) ws.getColumn(1).width = 22;
    return thacoRow + 1;
  }

  // ---------------- BẢNG 3 WRITER ----------------
  function writeTable3(ws, startRow, periodBuckets, year) {
    const periods = C.PERIOD_DEFS;
    const colsPerPeriod = 5; // KIA, MAZDA, PEUGEOT, BMW - MINI, THACO AUTO
    const lastCol = 1 + periods.length * colsPerPeriod; // 86 (CH)
    const pStart = pIdx => 2 + pIdx * colsPerPeriod;

    const rBanner = startRow;
    ws.mergeCells(rBanner, 1, rBanner, lastCol);
    ws.getCell(rBanner, 1).value = 'BẢNG 3: THỐNG KÊ ĐĂNG KÝ SANG TÊN THEO TỈNH THÀNH (THACO AUTO)';
    styleCell(ws.getCell(rBanner, 1), { bg: PAL.PEACH_BANNER, fg: PAL.NAVY, bold: true, size: 12, align: 'left', border: gridBorder(medBorder(), medBorder(), medBorder(), medBorder()) });
    ws.getRow(rBanner).height = 26;

    const rH1 = startRow + 1;
    const rH2 = startRow + 2;
    ws.mergeCells(rH1, 1, rH2, 1);
    ws.getCell(rH1, 1).value = 'CÔNG TY TỈNH THÀNH';
    styleCell(ws.getCell(rH1, 1), { bg: PAL.NAVY, fg: PAL.WHITE, bold: true, size: 10, align: 'center', border: gridBorder(medBorder(), medBorder(), medBorder(), thinBorder(PAL.WHITE)) });
    styleCell(ws.getCell(rH2, 1), { bg: PAL.NAVY, fg: PAL.WHITE, bold: true, size: 10, align: 'center', border: gridBorder(medBorder(), medBorder(), medBorder(), thinBorder(PAL.WHITE)) });
    ws.getRow(rH1).height = 22;
    ws.getRow(rH2).height = 26;

    const brandLabels = ['KIA', 'MAZDA', 'PEUGEOT', 'BMW - MINI', 'THACO AUTO'];
    periods.forEach((pd, pIdx) => {
      const c0 = pStart(pIdx);
      const hdrBg = pd.isYtd ? PAL.NAVY : (pd.isQuarter ? PAL.STEEL_DARK : PAL.STEEL);
      ws.mergeCells(rH1, c0, rH1, c0 + 4);
      ws.getCell(rH1, c0).value = pd.isYtd ? `NĂM ${year}` : pd.label.toUpperCase();
      for (let j = 0; j < 5; j++) {
        styleCell(ws.getCell(rH1, c0 + j), { bg: hdrBg, fg: PAL.WHITE, bold: true, size: 10, align: 'center', border: gridBorder(medBorder(), thinBorder(PAL.WHITE), thinBorder(PAL.WHITE), thinBorder(PAL.WHITE)) });
        styleCell(ws.getCell(rH2, c0 + j), { bg: hdrBg, fg: PAL.WHITE, bold: true, size: 8.5, align: 'center', border: gridBorder(thinBorder(PAL.WHITE), medBorder(), thinBorder(PAL.WHITE), j === 4 && pd.isYtd ? medBorder() : thinBorder(PAL.WHITE)) });
        ws.getCell(rH2, c0 + j).value = brandLabels[j];
      }
    });

    const periodVals = periods.map(pd => AG.resolveTable3Values(periodBuckets[pd.id]));
    const keys = ['KIA', 'MAZDA', 'PEUGEOT', 'BMW_MINI', 'THACO'];

    let curRow = rH2 + 1;
    const regionTotalRows = [];

    C.TABLE3_REGIONS.forEach(reg => {
      const coTotalRows = [];
      reg.companies.forEach(co => {
        const coRow = curRow++;
        coTotalRows.push(coRow);
        const provStart = curRow;
        const provRows = co.provinces.map(p => ({ p, rNum: curRow++ }));
        const provEnd = curRow - 1;

        // Province rows
        provRows.forEach(({ p, rNum }) => {
          ws.getRow(rNum).height = 18;
          ws.getCell(rNum, 1).value = p;
          styleCell(ws.getCell(rNum, 1), { bg: PAL.WHITE, size: 9, align: 'left', border: gridBorder(thinBorder(), thinBorder(), medBorder(), thinBorder()) });
          periods.forEach((pd, pIdx) => {
            const c0 = pStart(pIdx);
            const pv = periodVals[pIdx].provVals[p] || { KIA: 0, MAZDA: 0, PEUGEOT: 0, BMW_MINI: 0, THACO: 0 };
            const numBg = pd.isYtd ? 'FFEEF2FF' : (pd.isQuarter ? 'FFF1F5F9' : PAL.WHITE);
            keys.forEach((k, j) => {
              const cell = ws.getCell(rNum, c0 + j);
              if (j === 4) {
                cell.value = { formula: `SUM(${colLetter(c0)}${rNum}:${colLetter(c0 + 3)}${rNum})`, result: pv.THACO };
              } else if (pd.isQuarter || pd.isYtd) {
                const src = pd.isYtd ? [3, 7, 11, 15] : pd.months.map(m => periods.findIndex(x => x.id === `M${m}`));
                cell.value = { formula: src.map(si => `${colLetter(pStart(si) + j)}${rNum}`).join('+'), result: pv[k] };
              } else {
                cell.value = pv[k];
              }
              styleCell(cell, { bg: numBg, bold: j === 4 || pd.isQuarter || pd.isYtd, size: 9, align: 'right', numFmt: '#,##0', border: gridBorder(thinBorder(), thinBorder(), thinBorder(), j === 4 ? (pd.isYtd ? medBorder() : thinBorder(PAL.STEEL)) : thinBorder()) });
            });
          });
        });

        // Company subtotal row (above its provinces, matching user format)
        ws.getRow(coRow).height = 20;
        ws.getCell(coRow, 1).value = co.label;
        styleCell(ws.getCell(coRow, 1), { bg: PAL.LIGHT_BLUE, fg: PAL.NAVY, bold: true, size: 9.5, align: 'left', border: gridBorder(thinBorder(), thinBorder(), medBorder(), thinBorder()) });
        periods.forEach((pd, pIdx) => {
          const c0 = pStart(pIdx);
          const cv = periodVals[pIdx].companyVals[co.id];
          keys.forEach((k, j) => {
            const cell = ws.getCell(coRow, c0 + j);
            cell.value = { formula: `SUM(${colLetter(c0 + j)}${provStart}:${colLetter(c0 + j)}${provEnd})`, result: cv[k] };
            styleCell(cell, { bg: PAL.LIGHT_BLUE, fg: PAL.NAVY, bold: true, size: 9, align: 'right', numFmt: '#,##0', border: gridBorder(thinBorder(), thinBorder(), thinBorder(), j === 4 ? (pd.isYtd ? medBorder() : thinBorder(PAL.STEEL)) : thinBorder()) });
          });
        });
      });

      // Region subtotal row (MIỀN BẮC / MIỀN NAM)
      const regRow = curRow++;
      regionTotalRows.push(regRow);
      ws.getRow(regRow).height = 22;
      ws.getCell(regRow, 1).value = reg.label;
      styleCell(ws.getCell(regRow, 1), { bg: PAL.PEACH_REGION, fg: PAL.NAVY, bold: true, size: 10, align: 'left', border: gridBorder(thinBorder(PAL.STEEL), thinBorder(PAL.STEEL), medBorder(), thinBorder()) });
      periods.forEach((pd, pIdx) => {
        const c0 = pStart(pIdx);
        const rv = periodVals[pIdx].regionVals[reg.id];
        keys.forEach((k, j) => {
          const cell = ws.getCell(regRow, c0 + j);
          cell.value = { formula: coTotalRows.map(rn => `${colLetter(c0 + j)}${rn}`).join('+'), result: rv[k] };
          styleCell(cell, { bg: PAL.PEACH_REGION, fg: PAL.NAVY, bold: true, size: 9.5, align: 'right', numFmt: '#,##0', border: gridBorder(thinBorder(PAL.STEEL), thinBorder(PAL.STEEL), thinBorder(), j === 4 ? (pd.isYtd ? medBorder() : thinBorder(PAL.STEEL)) : thinBorder()) });
        });
      });
    });

    // TỔNG CỘNG row
    const grandRow = curRow;
    ws.getRow(grandRow).height = 25;
    ws.getCell(grandRow, 1).value = 'TỔNG CỘNG';
    styleCell(ws.getCell(grandRow, 1), { bg: PAL.RED_TOTAL, fg: PAL.NAVY, bold: true, size: 10.5, align: 'left', border: gridBorder(medBorder(), medBorder(), medBorder(), thinBorder()) });
    periods.forEach((pd, pIdx) => {
      const c0 = pStart(pIdx);
      const gv = periodVals[pIdx].grand;
      keys.forEach((k, j) => {
        const cell = ws.getCell(grandRow, c0 + j);
        cell.value = { formula: regionTotalRows.map(rn => `${colLetter(c0 + j)}${rn}`).join('+'), result: gv[k] };
        styleCell(cell, { bg: PAL.RED_TOTAL, fg: PAL.NAVY, bold: true, size: 10, align: 'right', numFmt: '#,##0', border: gridBorder(medBorder(), medBorder(), thinBorder(), j === 4 ? (pd.isYtd ? medBorder() : thinBorder(PAL.STEEL)) : thinBorder()) });
      });
    });

    ws.getColumn(1).width = Math.max(ws.getColumn(1).width || 0, 26);
    for (let c = 2; c <= lastCol; c++) {
      if (!ws.getColumn(c).width || ws.getColumn(c).width < 10) ws.getColumn(c).width = 10;
    }
    return grandRow + 1;
  }

  async function exportThreeTablesReport({ year, filters, plateFilter, monthRecords }) {
    if (!global.ExcelJS) throw new Error('Không tìm thấy thư viện ExcelJS.');
    const activeFilters = AG.normalizeFilters(filters || plateFilter);
    const { periods } = AG.buildYearPeriodBuckets(monthRecords, activeFilters);

    const wb = new global.ExcelJS.Workbook();
    wb.creator = 'THACO AUTO Analytics';
    wb.created = new Date();
    wb.calcProperties.fullCalcOnLoad = true;

    // Sheet 1: Combined exact template format
    const wsAll = wb.addWorksheet('BaoCao_TongHop', { properties: { tabColor: { argb: PAL.NAVY } } });
    let nextRow = writeCorpTitle(wsAll, `BÁO CÁO PHÂN TÍCH ĐĂNG KÝ & SANG TÊN XE DU LỊCH NĂM ${year}`, 54);
    nextRow = writeTable1(wsAll, nextRow, periods);
    nextRow += 1;
    nextRow = writeTable2(wsAll, nextRow, periods);
    nextRow += 1;
    writeTable3(wsAll, nextRow, periods, year);
    applySheetPrintSetup(wsAll, 86);
    wsAll.views = [{ state: 'frozen', xSplit: 1, ySplit: 0 }];

    // Sheet 2: Bảng 1 standalone
    const ws1 = wb.addWorksheet('Bang1_ThuongHieu', { properties: { tabColor: { argb: PAL.STEEL } } });
    const r1 = writeCorpTitle(ws1, `BẢNG 1: ĐĂNG KÝ MỚI & SANG TÊN THEO THƯƠNG HIỆU (${year})`, 54);
    writeTable1(ws1, r1, periods);
    applySheetPrintSetup(ws1, 54);
    ws1.views = [{ state: 'frozen', xSplit: 3, ySplit: r1 + 3 }];

    // Sheet 3: Bảng 2 standalone
    const ws2 = wb.addWorksheet('Bang2_DongXe', { properties: { tabColor: { argb: PAL.KIA_RED } } });
    const r2 = writeCorpTitle(ws2, `BẢNG 2: ĐĂNG KÝ SANG TÊN THEO DÒNG XE THACO AUTO (${year})`, 35);
    writeTable2(ws2, r2, periods);
    applySheetPrintSetup(ws2, 35);
    ws2.views = [{ state: 'frozen', xSplit: 1, ySplit: r2 + 2 }];

    // Sheet 4: Bảng 3 standalone
    const ws3 = wb.addWorksheet('Bang3_TinhThanh', { properties: { tabColor: { argb: PAL.MAZDA_DARK } } });
    const r3 = writeCorpTitle(ws3, `BẢNG 3: ĐĂNG KÝ SANG TÊN THEO TỈNH THÀNH (${year})`, 86);
    writeTable3(ws3, r3, periods, year);
    applySheetPrintSetup(ws3, 86);
    ws3.views = [{ state: 'frozen', xSplit: 1, ySplit: r3 + 2 }];

    const buffer = await wb.xlsx.writeBuffer();
    const slug = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').replace(/[^a-zA-Z0-9]+/g, '').slice(0, 20);
    const parts = [];
    if (activeFilters.company !== 'ALL' && C.COMPANY_BY_ID && C.COMPANY_BY_ID[activeFilters.company]) {
      parts.push(slug(C.COMPANY_BY_ID[activeFilters.company].label.replace('THACO AUTO ', 'CTY_')));
    }
    if (activeFilters.newProvince !== 'ALL') parts.push(slug(activeFilters.newProvince));
    if (activeFilters.oldProvince !== 'ALL') parts.push(slug(activeFilters.oldProvince));
    if (activeFilters.usageType === 'WHITE') parts.push('KhongKD');
    else if (activeFilters.usageType === 'YELLOW') parts.push('KinhDoanh');
    else if (activeFilters.usageType === 'BLUE') parts.push('BienXanh');
    if (activeFilters.fuel === 'GASOLINE') parts.push('Xang');
    else if (activeFilters.fuel === 'DIESEL') parts.push('Dau');
    else if (activeFilters.fuel === 'EV') parts.push('Dien');
    else if (activeFilters.fuel === 'HYBRID') parts.push('Hybrid');
    const safeFilter = parts.length ? parts.join('_') : 'TatCa';
    const fileName = `BaoCao_SangTen_THACO_${year}_${safeFilter}.xlsx`;
    downloadBlob(buffer, fileName, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    return fileName;
  }

  // Styled cleaned raw export via ExcelJS (used for datasets <= 30,000 rows; larger files use fast Worker SheetJS)
  async function exportRawStyledExcelJS({ headers, rows, fileName }) {
    const wb = new global.ExcelJS.Workbook();
    wb.creator = 'THACO AUTO Analytics';
    const ws = wb.addWorksheet('DuLieu_DaXuLy', { properties: { tabColor: { argb: PAL.NAVY } } });

    const hdrRow = ws.addRow(headers);
    hdrRow.height = 28;
    hdrRow.eachCell(cell => {
      styleCell(cell, { bg: PAL.NAVY, fg: PAL.WHITE, bold: true, size: 9.5, align: 'center', border: gridBorder(medBorder(), medBorder(), thinBorder(PAL.STEEL), thinBorder(PAL.STEEL)) });
    });

    const noteIdx = headers.length - 1;
    const newProvIdx = headers.indexOf('TỈNH THÀNH MỚI');
    const oldProvIdx = headers.indexOf('TỈNH THÀNH CŨ');
    const typeIdx = headers.indexOf('Loại xe');
    const brandIdx = headers.indexOf('Nhãn hiệu');

    rows.forEach((r, idx) => {
      const er = ws.addRow(r);
      const note = String(r[noteIdx] || '');
      const hasImputed = note.includes('Bổ sung');
      const needsReview = note.includes('CẦN RÀ SOÁT');
      if (idx % 2 === 1 && !hasImputed && !needsReview) {
        er.eachCell(c => { c.fill = fill(PAL.ZEBRA); });
      }
      if (newProvIdx >= 0) er.getCell(newProvIdx + 1).fill = fill('FFF0F7FF');
      if (oldProvIdx >= 0) er.getCell(oldProvIdx + 1).fill = fill('FFF0F7FF');
      if (hasImputed && typeIdx >= 0 && note.includes('Loại xe')) er.getCell(typeIdx + 1).fill = fill(PAL.ICE_SUBTLE);
      if (hasImputed && brandIdx >= 0 && note.includes('Nhãn hiệu')) er.getCell(brandIdx + 1).fill = fill(PAL.ICE_SUBTLE);
      if (needsReview) er.getCell(noteIdx + 1).fill = fill('FFFFF2CC');
    });

    ws.columns = headers.map(h => {
      const lh = h.toLowerCase();
      if (lh.includes('địa chỉ')) return { width: 42 };
      if (lh.includes('tỉnh thành')) return { width: 18 };
      if (lh.includes('trạng thái xử lý')) return { width: 32 };
      if (lh.includes('trạng thái')) return { width: 22 };
      if (lh.includes('số loại')) return { width: 24 };
      if (lh.includes('số khung')) return { width: 20 };
      if (lh === 'stt') return { width: 8 };
      return { width: 15 };
    });
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: headers.length } };
    ws.views = [{ state: 'frozen', xSplit: 0, ySplit: 1 }];

    const buffer = await wb.xlsx.writeBuffer();
    downloadBlob(buffer, fileName, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  }

  function downloadBlob(data, fileName, mime) {
    const blob = new Blob([data], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 1000);
  }

  global.THACO_EXCEL_EXPORT = {
    exportThreeTablesReport,
    exportRawStyledExcelJS,
    downloadBlob
  };
})(typeof self !== 'undefined' ? self : window);
