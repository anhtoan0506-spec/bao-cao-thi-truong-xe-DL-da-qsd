// THACO AUTO Analytics - Domain Constants & Report Definitions
(function (global) {
  'use strict';

  const PREMIUM_OTHER_BRANDS = new Set([
    'PORSCHE', 'LAND ROVER', 'JAGUAR', 'BENTLEY', 'MASERATI', 'FERRARI',
    'ROLLS-ROYCE', 'LAMBORGHINI', 'ASTON MARTIN', 'MCLAREN', 'CADILLAC',
    'LINCOLN', 'INFINITI', 'ACURA', 'ALFA ROMEO', 'GENESIS', 'LOTUS',
    'BUGATTI', 'POLESTAR', 'MAYBACH', 'MORGAN', 'KOENIGSEGG', 'PAGANI'
  ]);

  // Exact Bảng 1 rows matching the user's Excel template
  const TABLE1_ROWS = [
    { id: 'GRP_PREMIUM', label: 'NHÓM PREMIUM', groupLabel: 'THƯƠNG HIỆU PREMIUM', kind: 'subtotal', isThaco: false, sumOf: ['JEEP_RAM', 'BMW', 'MINI', 'MERCEDES', 'LEXUS', 'AUDI', 'PREMIUM_OTHER'] },
    { id: 'JEEP_RAM', label: 'JEEP & RAM', kind: 'brand', isThaco: true, bg: '#FFF2CC' },
    { id: 'BMW', label: 'BMW', kind: 'brand', isThaco: true, bg: '#FFF2CC' },
    { id: 'MINI', label: 'MINI', kind: 'brand', isThaco: true, bg: '#FFF2CC' },
    { id: 'MERCEDES', label: 'MERCEDES-BENZ', kind: 'brand', isThaco: false },
    { id: 'LEXUS', label: 'LEXUS', kind: 'brand', isThaco: false },
    { id: 'AUDI', label: 'AUDI', kind: 'brand', isThaco: false },
    { id: 'PREMIUM_OTHER', label: 'Xe khác', kind: 'brand', isThaco: false },

    { id: 'GRP_NEAR_MAINSTREAM', label: 'NEAR MAINSTREAM', groupLabel: 'THƯƠNG HIỆU MAINSTREAM', kind: 'subtotal', isThaco: false, sumOf: ['VOLVO', 'MAZDA_PREMIUM', 'VOLKSWAGEN', 'PEUGEOT'] },
    { id: 'VOLVO', label: 'VOLVO', kind: 'brand', isThaco: false },
    { id: 'MAZDA_PREMIUM', label: 'MAZDA PREMIUM', kind: 'brand', isThaco: true, bg: '#111827', fg: '#FFFFFF' },
    { id: 'VOLKSWAGEN', label: 'VOLKSWAGEN', kind: 'brand', isThaco: false },
    { id: 'PEUGEOT', label: 'PEUGEOT', kind: 'brand', isThaco: false, isThacoOverride: true },

    { id: 'GRP_MAINSTREAM', label: 'NHÓM XE MAINSTREAM', kind: 'subtotal', isThaco: false, sumOf: ['TOYOTA', 'MAZDA', 'MITSUBISHI', 'HONDA', 'FORD', 'KIA', 'HYUNDAI', 'SKODA', 'VINFAST', 'GRP_CHINESE', 'SUZUKI', 'SUBARU', 'MAINSTREAM_OTHER'] },
    { id: 'TOYOTA', label: 'TOYOTA', kind: 'brand', isThaco: false },
    { id: 'MAZDA', label: 'MAZDA', kind: 'brand', isThaco: true, bg: '#111827', fg: '#FFFFFF' },
    { id: 'MITSUBISHI', label: 'MITSUBISHI', kind: 'brand', isThaco: false },
    { id: 'HONDA', label: 'HONDA', kind: 'brand', isThaco: false },
    { id: 'FORD', label: 'FORD', kind: 'brand', isThaco: false },
    { id: 'KIA', label: 'KIA', kind: 'brand', isThaco: true, bg: '#C0504D', fg: '#FFFFFF' },
    { id: 'HYUNDAI', label: 'HYUNDAI', kind: 'brand', isThaco: false },
    { id: 'SKODA', label: 'SKODA', kind: 'brand', isThaco: false },
    { id: 'VINFAST', label: 'VINFAST', kind: 'brand', isThaco: false },

    { id: 'GRP_CHINESE', label: 'Xe Trung Quốc', kind: 'subtotal_sub', isThaco: false, bg: '#DAE1F8', sumOf: ['BYD', 'CHERY_TOTAL', 'TASCO_TOTAL', 'MG'] },
    { id: 'BYD', label: 'BYD', kind: 'brand', isThaco: false },
    { id: 'OMODA', label: 'OMODA', parent: 'CHERY', kind: 'subbrand', isThaco: false },
    { id: 'JAECOO', label: 'JAECOO', parent: 'CHERY', kind: 'subbrand', isThaco: false },
    { id: 'CHERY_TOTAL', label: 'Tổng', parent: 'CHERY', kind: 'subbrand_total', isThaco: false, bg: '#DAE1F8', sumOf: ['OMODA', 'JAECOO'] },
    { id: 'GEELY', label: 'GEELY', parent: 'TASCO', kind: 'subbrand', isThaco: false },
    { id: 'LYNK_CO', label: 'LYNK&CO', parent: 'TASCO', kind: 'subbrand', isThaco: false },
    { id: 'TASCO_TOTAL', label: 'Tổng', parent: 'TASCO', kind: 'subbrand_total', isThaco: false, bg: '#DAE1F8', sumOf: ['GEELY', 'LYNK_CO'] },
    { id: 'MG', label: 'MG', kind: 'brand', isThaco: false },

    { id: 'SUZUKI', label: 'SUZUKI', kind: 'brand', isThaco: false },
    { id: 'SUBARU', label: 'SUBARU', kind: 'brand', isThaco: false },
    { id: 'MAINSTREAM_OTHER', label: 'Xe khác', kind: 'brand', isThaco: false },

    // Bottom Summary Rows
    { id: 'TOTAL_MARKET', label: 'Tổng DLTT (Bao gồm xe điện)', kind: 'grand_total', bg: '#425E91', fg: '#FFFFFF', sumOf: ['GRP_PREMIUM', 'GRP_NEAR_MAINSTREAM', 'GRP_MAINSTREAM'] },
    { id: 'TOTAL_THACO', label: 'THACO AUTO', kind: 'thaco_total', bg: '#0A2C5C', fg: '#FFFFFF', sumOf: ['JEEP_RAM', 'BMW', 'MINI', 'MAZDA_PREMIUM', 'PEUGEOT', 'MAZDA', 'KIA'] },
    { id: 'FUEL_ICE', label: 'Xe động cơ đốt trong', kind: 'fuel', bg: '#F8F9FC' },
    { id: 'FUEL_EV', label: 'Xe điện', kind: 'fuel', bg: '#F8F9FC' },
    { id: 'FUEL_HYBRID', label: 'Xe Hybrid', kind: 'fuel', bg: '#F8F9FC' }
  ];
  // Fix PEUGEOT isThaco flag
  TABLE1_ROWS.forEach(r => { if (r.id === 'PEUGEOT') r.isThaco = true; });

  // Exact Bảng 2 rows matching the user's Excel template
  const TABLE2_GROUPS = [
    {
      id: 'KIA',
      totalId: 'TOTAL_KIA',
      totalLabel: 'TỔNG KIA',
      models: [
        { id: 'KIA_MORNING', label: 'MORNING' },
        { id: 'KIA_SOLUTO', label: 'SOLUTO' },
        { id: 'KIA_K3', label: 'K3/CERATO' },
        { id: 'KIA_K5', label: 'K5/OPTIMA' },
        { id: 'KIA_SONET', label: 'SONET' },
        { id: 'KIA_SELTOS', label: 'SELTOS' },
        { id: 'KIA_CARENS', label: 'CARENS' },
        { id: 'KIA_SPORTAGE', label: 'SPORTAGE' },
        { id: 'KIA_SORENTO', label: 'SORENTO' },
        { id: 'KIA_CARNIVAL', label: 'CARNIVAL/SEDONA' },
        { id: 'KIA_OTHER', label: 'KIA (khác)' }
      ]
    },
    {
      id: 'MAZDA',
      totalId: 'TOTAL_MAZDA',
      totalLabel: 'TỔNG MAZDA',
      models: [
        { id: 'MAZDA_2', label: 'Mazda2' },
        { id: 'MAZDA_3', label: 'Mazda3' },
        { id: 'MAZDA_6', label: 'Mazda6' },
        { id: 'MAZDA_CX3', label: 'Mazda CX-3' },
        { id: 'MAZDA_CX30', label: 'Mazda CX-30' },
        { id: 'MAZDA_CX5', label: 'Mazda CX-5' },
        { id: 'MAZDA_CX8', label: 'Mazda CX-8' },
        { id: 'MAZDA_OTHER', label: 'MAZDA (KHÁC)' }
      ]
    },
    {
      id: 'PEUGEOT',
      totalId: 'TOTAL_PG',
      totalLabel: 'TỔNG PG',
      note: 'Bao gồm JEEP & RAM cộng dồn vào PG (KHÁC)',
      models: [
        { id: 'PG_2008', label: '2008' },
        { id: 'PG_3008', label: '3008' },
        { id: 'PG_5008', label: '5008' },
        { id: 'PG_408', label: '408' },
        { id: 'PG_TRAVELLER', label: 'TRAVELLER' },
        { id: 'PG_OTHER', label: 'PG (KHÁC)' }
      ]
    },
    {
      id: 'BMW',
      totalId: 'TOTAL_BMW',
      totalLabel: 'TỔNG BMW',
      note: 'Bao gồm MINI cộng dồn vào BMW (KHÁC)',
      models: [
        { id: 'BMW_3', label: '3 Series' },
        { id: 'BMW_4', label: '4 Series' },
        { id: 'BMW_5', label: '5 Series' },
        { id: 'BMW_6', label: '6 Series' },
        { id: 'BMW_7', label: '7 Series' },
        { id: 'BMW_X3', label: 'X3' },
        { id: 'BMW_X4', label: 'X4' },
        { id: 'BMW_X5', label: 'X5' },
        { id: 'BMW_X6', label: 'X6' },
        { id: 'BMW_X7', label: 'X7' },
        { id: 'BMW_Z4', label: 'Z4' },
        { id: 'BMW_OTHER', label: 'BMW (KHÁC)' }
      ]
    }
  ];

  // Exact Bảng 3 structure: 2 regions, 21 THACO regional companies, 63 old provinces
  const TABLE3_REGIONS = [
    {
      id: 'NORTH',
      label: 'MIỀN BẮC',
      companies: [
        { id: 'CO_HN', label: 'THACO AUTO HÀ NỘI', provinces: ['HÀ NỘI', 'NINH BÌNH', 'HÀ NAM', 'NAM ĐỊNH'] },
        { id: 'CO_TH', label: 'THACO AUTO THANH HÓA', provinces: ['THANH HÓA'] },
        { id: 'CO_NA', label: 'THACO AUTO NGHỆ AN', provinces: ['NGHỆ AN', 'HÀ TĨNH'] },
        { id: 'CO_HP', label: 'THACO AUTO HẢI PHÒNG', provinces: ['HẢI PHÒNG', 'HẢI DƯƠNG'] },
        { id: 'CO_BN', label: 'THACO AUTO BẮC NINH', provinces: ['BẮC NINH', 'LẠNG SƠN', 'CAO BẰNG', 'BẮC GIANG'] },
        { id: 'CO_HY', label: 'THACO AUTO HƯNG YÊN', provinces: ['HƯNG YÊN', 'THÁI BÌNH'] },
        { id: 'CO_PT', label: 'THACO AUTO PHÚ THỌ', provinces: ['PHÚ THỌ', 'VĨNH PHÚC', 'LÀO CAI', 'HÒA BÌNH', 'LAI CHÂU', 'YÊN BÁI'] },
        { id: 'CO_QN', label: 'THACO AUTO QUẢNG NINH', provinces: ['QUẢNG NINH'] },
        { id: 'CO_TN', label: 'THACO AUTO THÁI NGUYÊN', provinces: ['THÁI NGUYÊN', 'BẮC KẠN', 'TUYÊN QUANG', 'HÀ GIANG'] },
        { id: 'CO_SL', label: 'THACO AUTO SƠN LA', provinces: ['SƠN LA', 'ĐIỆN BIÊN'] }
      ]
    },
    {
      id: 'SOUTH',
      label: 'MIỀN NAM',
      companies: [
        { id: 'CO_HCM', label: 'THACO AUTO TPHCM', provinces: ['HỒ CHÍ MINH', 'BÌNH DƯƠNG', 'BÀ RỊA - VŨNG TÀU', 'LONG AN', 'TÂY NINH'] },
        { id: 'CO_HUE', label: 'THACO AUTO HUẾ', provinces: ['HUẾ', 'QUẢNG BÌNH', 'QUẢNG TRỊ'] },
        { id: 'CO_DN', label: 'THACO AUTO ĐÀ NẴNG', provinces: ['ĐÀ NẴNG', 'QUẢNG NAM', 'QUẢNG NGÃI'] },
        { id: 'CO_DNAI', label: 'THACO AUTO ĐỒNG NAI', provinces: ['ĐỒNG NAI', 'BÌNH PHƯỚC'] },
        { id: 'CO_LD', label: 'THACO AUTO LÂM ĐỒNG', provinces: ['LÂM ĐỒNG', 'BÌNH THUẬN'] },
        { id: 'CO_GL', label: 'THACO AUTO GIA LAI', provinces: ['GIA LAI', 'BÌNH ĐỊNH', 'KON TUM'] },
        { id: 'CO_DL', label: 'THACO AUTO ĐẮK LẮK', provinces: ['ĐẮK LẮK', 'ĐẮK NÔNG'] },
        { id: 'CO_KH', label: 'THACO AUTO KHÁNH HÒA', provinces: ['KHÁNH HÒA', 'PHÚ YÊN', 'NINH THUẬN'] },
        { id: 'CO_DT', label: 'THACO AUTO ĐỒNG THÁP', provinces: ['TIỀN GIANG', 'BẾN TRE', 'ĐỒNG THÁP', 'TRÀ VINH'] },
        { id: 'CO_CT', label: 'THACO AUTO CẦN THƠ', provinces: ['CẦN THƠ', 'HẬU GIANG', 'SÓC TRĂNG', 'BẠC LIÊU', 'VĨNH LONG', 'CÀ MAU'] },
        { id: 'CO_AG', label: 'THACO AUTO AN GIANG', provinces: ['AN GIANG', 'KIÊN GIANG'] }
      ]
    }
  ];

  // Reverse lookup: old province -> company id, plus flat list of 21 companies
  const OLD_PROV_TO_COMPANY = {};
  const COMPANIES_FLAT = [];
  const COMPANY_BY_ID = {};
  TABLE3_REGIONS.forEach(reg => {
    reg.companies.forEach(co => {
      COMPANIES_FLAT.push({ id: co.id, label: co.label, region: reg.id, provinces: co.provinces });
      COMPANY_BY_ID[co.id] = co;
      co.provinces.forEach(p => { OLD_PROV_TO_COMPANY[p] = co.id; });
    });
  });

  // License plate 2-digit prefix -> canonical old province (matching Bảng 3)
  const PLATE_PREFIX_TO_OLD = {
    '11': 'CAO BẰNG',
    '12': 'LẠNG SƠN',
    '14': 'QUẢNG NINH',
    '15': 'HẢI PHÒNG', '16': 'HẢI PHÒNG',
    '17': 'THÁI BÌNH',
    '18': 'NAM ĐỊNH',
    '19': 'PHÚ THỌ',
    '20': 'THÁI NGUYÊN',
    '21': 'YÊN BÁI',
    '22': 'TUYÊN QUANG',
    '23': 'HÀ GIANG',
    '24': 'LÀO CAI',
    '25': 'LAI CHÂU',
    '26': 'SƠN LA',
    '27': 'ĐIỆN BIÊN',
    '28': 'HÒA BÌNH',
    '29': 'HÀ NỘI', '30': 'HÀ NỘI', '31': 'HÀ NỘI', '32': 'HÀ NỘI', '33': 'HÀ NỘI', '40': 'HÀ NỘI',
    '34': 'HẢI DƯƠNG',
    '35': 'NINH BÌNH',
    '36': 'THANH HÓA',
    '37': 'NGHỆ AN',
    '38': 'HÀ TĨNH',
    '41': 'HỒ CHÍ MINH',
    '43': 'ĐÀ NẴNG',
    '47': 'ĐẮK LẮK',
    '48': 'ĐẮK NÔNG',
    '49': 'LÂM ĐỒNG',
    '50': 'HỒ CHÍ MINH', '51': 'HỒ CHÍ MINH', '52': 'HỒ CHÍ MINH', '53': 'HỒ CHÍ MINH',
    '54': 'HỒ CHÍ MINH', '55': 'HỒ CHÍ MINH', '56': 'HỒ CHÍ MINH', '57': 'HỒ CHÍ MINH',
    '58': 'HỒ CHÍ MINH', '59': 'HỒ CHÍ MINH',
    '60': 'ĐỒNG NAI',
    '61': 'BÌNH DƯƠNG',
    '62': 'LONG AN',
    '63': 'TIỀN GIANG',
    '64': 'VĨNH LONG',
    '65': 'CẦN THƠ',
    '66': 'ĐỒNG THÁP',
    '67': 'AN GIANG',
    '68': 'KIÊN GIANG',
    '69': 'CÀ MAU',
    '70': 'TÂY NINH',
    '71': 'BẾN TRE',
    '72': 'BÀ RỊA - VŨNG TÀU',
    '73': 'QUẢNG BÌNH',
    '74': 'QUẢNG TRỊ',
    '75': 'HUẾ',
    '76': 'QUẢNG NGÃI',
    '77': 'BÌNH ĐỊNH',
    '78': 'PHÚ YÊN',
    '79': 'KHÁNH HÒA',
    '81': 'GIA LAI',
    '82': 'KON TUM',
    '83': 'SÓC TRĂNG',
    '84': 'TRÀ VINH',
    '85': 'NINH THUẬN',
    '86': 'BÌNH THUẬN',
    '88': 'VĨNH PHÚC',
    '89': 'HƯNG YÊN',
    '90': 'HÀ NAM',
    '92': 'QUẢNG NAM',
    '93': 'BÌNH PHƯỚC',
    '94': 'BẠC LIÊU',
    '95': 'HẬU GIANG',
    '97': 'BẮC KẠN',
    '98': 'BẮC GIANG',
    '99': 'BẮC NINH'
  };

  const PLATE_COLOR_FILTERS = [
    { id: 'ALL', label: 'Tất cả màu biển' },
    { id: 'WHITE', label: 'Biển trắng (Không KD)' },
    { id: 'YELLOW', label: 'Biển vàng (Kinh doanh)' },
    { id: 'BLUE', label: 'Biển xanh (Cơ quan)' }
  ];

  const VEHICLE_USAGE_FILTERS = [
    { id: 'ALL', label: 'Tất cả loại hình' },
    { id: 'WHITE', label: 'Không kinh doanh (Biển trắng)' },
    { id: 'YELLOW', label: 'Kinh doanh dịch vụ (Biển vàng)' },
    { id: 'BLUE', label: 'Xe cơ quan (Biển xanh)' }
  ];

  const FUEL_FILTERS = [
    { id: 'ALL', label: 'Tất cả nhiên liệu' },
    { id: 'GASOLINE', label: 'Xăng' },
    { id: 'DIESEL', label: 'Dầu' },
    { id: 'EV', label: 'Điện' },
    { id: 'HYBRID', label: 'Hybrid' }
  ];

  // Time columns definition for full-year template
  const PERIOD_DEFS = [
    { id: 'M1', label: 'Tháng 1', months: [1] },
    { id: 'M2', label: 'Tháng 2', months: [2] },
    { id: 'M3', label: 'Tháng 3', months: [3] },
    { id: 'Q1', label: 'Quý I', months: [1, 2, 3], isQuarter: true },
    { id: 'M4', label: 'Tháng 4', months: [4] },
    { id: 'M5', label: 'Tháng 5', months: [5] },
    { id: 'M6', label: 'Tháng 6', months: [6] },
    { id: 'Q2', label: 'Quý II', months: [4, 5, 6], isQuarter: true },
    { id: 'M7', label: 'Tháng 7', months: [7] },
    { id: 'M8', label: 'Tháng 8', months: [8] },
    { id: 'M9', label: 'Tháng 9', months: [9] },
    { id: 'Q3', label: 'Quý III', months: [7, 8, 9], isQuarter: true },
    { id: 'M10', label: 'Tháng 10', months: [10] },
    { id: 'M11', label: 'Tháng 11', months: [11] },
    { id: 'M12', label: 'Tháng 12', months: [12] },
    { id: 'Q4', label: 'Quý IV', months: [10, 11, 12], isQuarter: true },
    { id: 'YTD', label: 'Lũy kế năm', months: [1,2,3,4,5,6,7,8,9,10,11,12], isYtd: true }
  ];

  global.THACO_CONSTANTS = {
    MFG_YEAR_MIN: 2020,
    MFG_YEAR_MAX: 2026,
    SCHEMA_VERSION: 4,
    PREMIUM_OTHER_BRANDS,
    TABLE1_ROWS,
    TABLE2_GROUPS,
    TABLE3_REGIONS,
    COMPANIES_FLAT,
    COMPANY_BY_ID,
    OLD_PROV_TO_COMPANY,
    PLATE_PREFIX_TO_OLD,
    PLATE_COLOR_FILTERS,
    VEHICLE_USAGE_FILTERS,
    FUEL_FILTERS,
    PERIOD_DEFS,
    TABLE3_BRAND_COLS: [
      { id: 'KIA', label: 'KIA' },
      { id: 'MAZDA', label: 'MAZDA' },
      { id: 'PEUGEOT', label: 'PEUGEOT' },
      { id: 'BMW_MINI', label: 'BMW - MINI' },
      { id: 'THACO', label: 'THACO AUTO' }
    ]
  };
})(typeof self !== 'undefined' ? self : window);
