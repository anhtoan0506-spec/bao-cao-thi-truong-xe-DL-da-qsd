// Comprehensive WMI (VIN prefix) & Model Keyword Knowledge Base for Vietnam Vehicles
(function (global) {
  'use strict';

  // First 3 characters of Số khung (VIN) -> default brand (and optional hint type)
  const WMI_MAP = {
    // VinFast (Vietnam)
    'RLN': { brand: 'VINFAST', type: 'Ô tô con' },
    'RLL': { brand: 'VINFAST', type: 'Ô tô con' },
    'RNX': { brand: 'VINFAST', type: 'Tải VAN' },

    // KIA (THACO + Import)
    'RNY': { brand: 'KIA', type: 'Ô tô con' },
    'RNH': { brand: 'KIA', type: 'Ô tô tải' },
    'KNA': { brand: 'KIA', type: 'Ô tô con' },
    'KNB': { brand: 'KIA', type: 'Ô tô con' },
    'KNC': { brand: 'KIA', type: 'Ô tô tải' },
    'KNE': { brand: 'KIA', type: 'Ô tô con' },
    'KNM': { brand: 'KIA', type: 'Ô tô con' },

    // Mazda (THACO + Import)
    'RN2': { brand: 'MAZDA', type: 'Ô tô con' },
    'MM7': { brand: 'MAZDA', type: 'Ô tô con' },
    'MM8': { brand: 'MAZDA', type: 'Ô tô con' },
    'JMZ': { brand: 'MAZDA', type: 'Ô tô con' },
    'JM6': { brand: 'MAZDA', type: 'Ô tô con' },
    'JM7': { brand: 'MAZDA', type: 'Ô tô con' },
    'JM1': { brand: 'MAZDA', type: 'Ô tô con' },
    'JMM': { brand: 'MAZDA', type: 'Ô tô con' },

    // Peugeot (THACO + Import)
    'RRL': { brand: 'PEUGEOT', type: 'Ô tô con' },
    'VF3': { brand: 'PEUGEOT', type: 'Ô tô con' },
    'VR3': { brand: 'PEUGEOT', type: 'Ô tô con' },

    // BMW / MINI
    'WBA': { brand: 'BMW', type: 'Ô tô con' },
    'WBS': { brand: 'BMW', type: 'Ô tô con' },
    'WBY': { brand: 'BMW', type: 'Ô tô con' },
    '5UX': { brand: 'BMW', type: 'Ô tô con' },
    '4US': { brand: 'BMW', type: 'Ô tô con' },
    'WMW': { brand: 'MINI', type: 'Ô tô con' },

    // Jeep / RAM
    '1C4': { brand: 'JEEP', type: 'Ô tô con' },
    '1J4': { brand: 'JEEP', type: 'Ô tô con' },
    '1J8': { brand: 'JEEP', type: 'Ô tô con' },
    '1C6': { brand: 'RAM', type: 'Tải pickup cabin kép' },

    // Toyota / Lexus
    'RL4': { brand: 'TOYOTA', type: 'Ô tô con' },
    'MHF': { brand: 'TOYOTA', type: 'Ô tô con' },
    'MHK': { brand: 'TOYOTA', type: 'Ô tô con' },
    'MR2': { brand: 'TOYOTA', type: 'Ô tô con' },
    'MR0': { brand: 'TOYOTA', type: 'Tải pickup cabin kép' },
    'MR1': { brand: 'TOYOTA', type: 'Ô tô con' },
    'JTD': { brand: 'TOYOTA', type: 'Ô tô con' },
    'JTE': { brand: 'TOYOTA', type: 'Ô tô con' },
    'JTK': { brand: 'TOYOTA', type: 'Ô tô con' },
    'JTM': { brand: 'TOYOTA', type: 'Ô tô con' },
    'JTN': { brand: 'TOYOTA', type: 'Ô tô con' },
    'JTJ': { brand: 'LEXUS', type: 'Ô tô con' },
    'JTH': { brand: 'LEXUS', type: 'Ô tô con' },
    '2T2': { brand: 'LEXUS', type: 'Ô tô con' },

    // Honda
    'RLH': { brand: 'HONDA', type: 'Ô tô con' },
    'MRH': { brand: 'HONDA', type: 'Ô tô con' },
    'JHM': { brand: 'HONDA', type: 'Ô tô con' },
    '1HG': { brand: 'HONDA', type: 'Ô tô con' },
    '2HG': { brand: 'HONDA', type: 'Ô tô con' },
    '5FN': { brand: 'HONDA', type: 'Ô tô con' },

    // Hyundai (also note RLU used by Skoda CKD at TC Motor -> disambiguated by model!)
    'RLU': { brand: 'HYUNDAI', type: 'Ô tô con' },
    'MF3': { brand: 'HYUNDAI', type: 'Ô tô con' },
    'KMH': { brand: 'HYUNDAI', type: 'Ô tô con' },
    'KM8': { brand: 'HYUNDAI', type: 'Ô tô con' },
    'KMF': { brand: 'HYUNDAI', type: 'Ô tô tải' },
    'KMX': { brand: 'HYUNDAI', type: 'Ô tô con' },

    // Skoda
    'TMB': { brand: 'SKODA', type: 'Ô tô con' },

    // Mitsubishi
    'RLA': { brand: 'MITSUBISHI', type: 'Ô tô con' },
    'MK2': { brand: 'MITSUBISHI', type: 'Ô tô con' },
    'MMB': { brand: 'MITSUBISHI', type: 'Ô tô con' },
    'MMT': { brand: 'MITSUBISHI', type: 'Tải pickup cabin kép' },
    'JMB': { brand: 'MITSUBISHI', type: 'Ô tô con' },
    'JA4': { brand: 'MITSUBISHI', type: 'Ô tô con' },

    // Ford
    'RL0': { brand: 'FORD', type: 'Ô tô con' },
    'RL2': { brand: 'FORD', type: 'Tải pickup cabin kép' },
    'MNC': { brand: 'FORD', type: 'Ô tô con' },
    'MNB': { brand: 'FORD', type: 'Tải pickup cabin kép' },
    '1FA': { brand: 'FORD', type: 'Ô tô con' },
    '1FM': { brand: 'FORD', type: 'Ô tô con' },
    '1FT': { brand: 'FORD', type: 'Tải pickup cabin kép' },
    'WF0': { brand: 'FORD', type: 'Ô tô con' },

    // Mercedes-Benz
    'RLM': { brand: 'MERCEDES-BENZ', type: 'Ô tô con' },
    'WDD': { brand: 'MERCEDES-BENZ', type: 'Ô tô con' },
    'W1K': { brand: 'MERCEDES-BENZ', type: 'Ô tô con' },
    'W1N': { brand: 'MERCEDES-BENZ', type: 'Ô tô con' },
    'WDB': { brand: 'MERCEDES-BENZ', type: 'Ô tô con' },
    'WDC': { brand: 'MERCEDES-BENZ', type: 'Ô tô con' },
    '4JG': { brand: 'MERCEDES-BENZ', type: 'Ô tô con' },

    // Suzuki
    'MA3': { brand: 'SUZUKI', type: 'Ô tô con' },
    'JS3': { brand: 'SUZUKI', type: 'Ô tô con' },
    'JS2': { brand: 'SUZUKI', type: 'Ô tô con' },
    'JSA': { brand: 'SUZUKI', type: 'Ô tô con' },
    'MHY': { brand: 'SUZUKI', type: 'Ô tô con' },

    // Nissan / Isuzu / Subaru / Daihatsu
    'MNT': { brand: 'NISSAN', type: 'Ô tô con' },
    'JN1': { brand: 'NISSAN', type: 'Ô tô con' },
    'MP1': { brand: 'ISUZU', type: 'Tải pickup cabin kép' },
    'JF1': { brand: 'SUBARU', type: 'Ô tô con' },
    'JF2': { brand: 'SUBARU', type: 'Ô tô con' },
    'MM6': { brand: 'SUBARU', type: 'Ô tô con' },

    // European Luxury & Mainstream
    'WAU': { brand: 'AUDI', type: 'Ô tô con' },
    'WUA': { brand: 'AUDI', type: 'Ô tô con' },
    'WVW': { brand: 'VOLKSWAGEN', type: 'Ô tô con' },
    'WVG': { brand: 'VOLKSWAGEN', type: 'Ô tô con' },
    'LSV': { brand: 'VOLKSWAGEN', type: 'Ô tô con' },
    'WP0': { brand: 'PORSCHE', type: 'Ô tô con' },
    'WP1': { brand: 'PORSCHE', type: 'Ô tô con' },
    'YV1': { brand: 'VOLVO', type: 'Ô tô con' },
    'YV4': { brand: 'VOLVO', type: 'Ô tô con' },
    'LVY': { brand: 'VOLVO', type: 'Ô tô con' },
    'SAL': { brand: 'LAND ROVER', type: 'Ô tô con' },
    'SAJ': { brand: 'JAGUAR', type: 'Ô tô con' },
    'SCB': { brand: 'BENTLEY', type: 'Ô tô con' },
    'ZAM': { brand: 'MASERATI', type: 'Ô tô con' },
    'ZFF': { brand: 'FERRARI', type: 'Ô tô con' },
    'SCA': { brand: 'ROLLS-ROYCE', type: 'Ô tô con' },
    'ZHW': { brand: 'LAMBORGHINI', type: 'Ô tô con' },
    'SCF': { brand: 'ASTON MARTIN', type: 'Ô tô con' },

    // Chinese brands (BYD, Geely, Lynk&Co, MG, Omoda, Jaecoo, Chery, Wuling, GAC, Haval...)
    'LGX': { brand: 'BYD', type: 'Ô tô con' },
    'LC0': { brand: 'BYD', type: 'Ô tô con' },
    'LB3': { brand: 'GEELY', type: 'Ô tô con' },
    'L6T': { brand: 'LYNK&CO', type: 'Ô tô con' },
    'MML': { brand: 'MG', type: 'Ô tô con' },
    'LSJ': { brand: 'MG', type: 'Ô tô con' },
    'RXA': { brand: 'JAECOO', type: 'Ô tô con' },
    'LVV': { brand: 'CHERY', type: 'Ô tô con' },
    'LNN': { brand: 'CHERY', type: 'Ô tô con' },
    'LZW': { brand: 'WULING', type: 'Ô tô con' },
    'LK6': { brand: 'WULING', type: 'Ô tô con' },
    'LMG': { brand: 'GAC', type: 'Ô tô con' },
    'LGW': { brand: 'HAVAL', type: 'Ô tô con' },
    'LDP': { brand: 'DONGFENG', type: 'Ô tô con' },
    'LFV': { brand: 'FAW', type: 'Ô tô con' },
    'LNB': { brand: 'BAIC', type: 'Ô tô con' },

    // GM / Chevrolet / Daewoo
    'RLLG': { brand: 'CHEVROLET', type: 'Ô tô con' },
    'KL1': { brand: 'CHEVROLET', type: 'Ô tô con' },
    'KL7': { brand: 'CHEVROLET', type: 'Ô tô con' },
    'MMM': { brand: 'CHEVROLET', type: 'Ô tô con' },

    // Construction Machinery & Heavy Trucks (CRITICAL so blank brand/type on machines never pollutes Ô tô con!)
    'KMT': { brand: 'KOMATSU', type: 'Máy đào bánh xích' },
    'DHK': { brand: 'DOOSAN', type: 'Máy đào bánh lốp' },
    'HCM': { brand: 'HITACHI', type: 'Máy đào bánh xích' },
    'HHE': { brand: 'HITACHI', type: 'Máy đào bánh xích' },
    'VCE': { brand: 'VOLVO', type: 'Xe lu rung' },
    'HHK': { brand: 'HYUNDAI', type: 'Máy đào bánh xích' },
    'SYK': { brand: 'SANY', type: 'Máy đào bánh xích' },
    'SYS': { brand: 'SANY', type: 'Máy đào bánh xích' },
    'XUG': { brand: 'XCMG', type: 'Xe lu rung' },
    'LZZ': { brand: 'CNHTC', type: 'Đầu kéo' },
    'RRG': { brand: 'KCT', type: 'SMRM tải chở container' },
    'L5E': { brand: 'YUNLI', type: 'SMRM tải chở container' },
    'CAT': { brand: 'CATERPILLAR', type: 'Máy đào bánh xích' },
    'KOB': { brand: 'KOBELCO', type: 'Máy đào bánh xích' },
    'ZMT': { brand: 'SHANTUI', type: 'Máy ủi' }
  };

  // Model keyword rules (checked in order; regex matches normalized uppercase Số loại)
  const MODEL_RULES = [
    // VinFast
    { re: /\bEC\s*VAN\b/, brand: 'VINFAST', type: 'Tải VAN', fuel: 'EV' },
    { re: /\b(VF\s*[356789]|VF\s*E34|VF\s*MPV\s*7|LIMO\s*GREEN|MINIO\s*GREEN|HERIO\s*GREEN|NERIO\s*GREEN)\b/, brand: 'VINFAST', type: 'Ô tô con', fuel: 'EV' },
    { re: /\b(LUX\s*A|LUX\s*SA|FADIL|PRESIDENT)\b/, brand: 'VINFAST', type: 'Ô tô con', fuel: 'ICE' },

    // Suzuki
    { re: /\bEECO\b/, brand: 'SUZUKI', type: 'Tải VAN' },
    { re: /\b(JIMNY|XL7|ERTIGA|SWIFT|CIAZ|CELERIO|VITARA)\b/, brand: 'SUZUKI', type: 'Ô tô con' },
    { re: /\b(CARRY\s*PRO|SUPER\s*CARRY|BLIND\s*VAN)\b/, brand: 'SUZUKI', type: 'Tải VAN' },

    // Skoda (disambiguate RLU WMI from Hyundai!)
    { re: /\b(KUSHAQ|SLAVIA|KAROQ|KODIAQ|OCTAVIA|SUPERB|SCALA|KAMIQ)\b/, brand: 'SKODA', type: 'Ô tô con' },

    // Geely / Lynk&Co
    { re: /\b(EX2|EX5|COOLRAY|MONJARO|OKAVANGO|STARRAY|EMGRAND)\b/, brand: 'GEELY', type: 'Ô tô con' },
    { re: /LYNK\s*&?\s*CO/, brand: 'LYNK&CO', type: 'Ô tô con' },

    // Omoda / Jaecoo / BYD / MG
    { re: /\bOMODA\b/, brand: 'OMODA', type: 'Ô tô con' },
    { re: /\bJAECOO\b/, brand: 'JAECOO', type: 'Ô tô con' },
    { re: /\b(ATTO\s*[23]|DOLPHIN|SEALION|BYD\s*M6|SEAL|HAN|TANG)\b/, brand: 'BYD', type: 'Ô tô con' },
    { re: /\b(ZS|MG\s*5|MG5|MG\s*4|MG4|RX5|HS|G50|MG\s*7|CYBERSTER)\b/, brand: 'MG', type: 'Ô tô con' },

    // Toyota
    { re: /\bHILUX\b/, brand: 'TOYOTA', type: 'Tải pickup cabin kép' },
    { re: /\b(YARIS\s*CROSS|COROLLA\s*CROSS|INNOVA\s*CROSS|INNOVA|VELOZ|AVANZA|VIOS|CAMRY|RAIZE|FORTUNER|WIGO|LAND\s*CRUISER|ALPHARD|COROLLA\s*ALTIS|ALTIS|YARIS|PRADO)\b/, brand: 'TOYOTA', type: 'Ô tô con' },

    // Honda
    { re: /\b(CITY|CR[\-\s]?V|HR[\-\s]?V|CIVIC|BR[\-\s]?V|ACCORD|BRIO|JAZZ)\b/, brand: 'HONDA', type: 'Ô tô con' },

    // Mitsubishi
    { re: /\bTRITON\b/, brand: 'MITSUBISHI', type: 'Tải pickup cabin kép' },
    { re: /\b(XFORCE|XPANDER|DESTINATOR|ATTRAGE|OUTLANDER|PAJERO\s*SPORT|PAJERO|MIRAGE)\b/, brand: 'MITSUBISHI', type: 'Ô tô con' },

    // Ford
    { re: /\bRANGER\b/, brand: 'FORD', type: 'Tải pickup cabin kép' },
    { re: /\bTRANSIT\b/, brand: 'FORD', type: 'Ô tô khách' },
    { re: /\b(TERRITORY|EVEREST|EXPLORER|ECOSPORT|MUSTANG|TOURNEO|FOCUS|FIESTA)\b/, brand: 'FORD', type: 'Ô tô con' },

    // Hyundai
    { re: /\b(PORTER|MIGHTY|SOLATI|UNIVERSE|COUNTY)\b/, brand: 'HYUNDAI', type: 'Ô tô tải' },
    { re: /\b(CRETA|STARGAZER|TUCSON|SANTA\s*FE|SANTAFE|ACCENT|ELANTRA|CUSTO|CUSTIN|VENUE|PALISADE|IONIQ|I10|GRAND\s*I10|KONA|SONATA|AVANTE)\b/, brand: 'HYUNDAI', type: 'Ô tô con' },

    // KIA
    { re: /\b(FRONTIER|K200|K250|K3000|BONGO)\b/, brand: 'KIA', type: 'Ô tô tải' },
    { re: /\b(MORNING|PICANTO|SOLUTO|CERATO|K3|K5|OPTIMA|SONET|SELTOS|CARENS|RONDO|SPORTAGE|SORENTO|CARNIVAL|SEDONA|RIO|EV6)\b/, brand: 'KIA', type: 'Ô tô con' },

    // Mazda
    { re: /\bBT[\-\s]?50\b/, brand: 'MAZDA', type: 'Tải pickup cabin kép' },
    { re: /\b(MAZDA\s*[236]|CX[\-\s]*(3|5|8|30|60|90)|MX[\-\s]*5)\b/, brand: 'MAZDA', type: 'Ô tô con' },

    // Peugeot / BMW / MINI / Jeep / RAM
    { re: /\b(2008|3008|408|5008|TRAVELLER)\b/, brand: 'PEUGEOT', type: 'Ô tô con' },
    { re: /\b(WRANGLER|GRAND\s*CHEROKEE|GLADIATOR)\b/, brand: 'JEEP', type: 'Ô tô con' },
    { re: /\b(COOPER|COUNTRYMAN|CLUBMAN|ACEMAN)\b/, brand: 'MINI', type: 'Ô tô con' },

    // Isuzu / Nissan / Chevrolet
    { re: /\b(D[\-\s]?MAX)\b/, brand: 'ISUZU', type: 'Tải pickup cabin kép' },
    { re: /\b(MU[\-\s]?X)\b/, brand: 'ISUZU', type: 'Ô tô con' },
    { re: /\bNAVARA\b/, brand: 'NISSAN', type: 'Tải pickup cabin kép' },
    { re: /\b(ALMERA|TERRA|KICKS|X[\-\s]?TRAIL)\b/, brand: 'NISSAN', type: 'Ô tô con' },
    { re: /\bCOLORADO\b/, brand: 'CHEVROLET', type: 'Tải pickup cabin kép' },

    // Construction Equipment
    { re: /^(PC|DX|ZX|EC|SK|SH|EX|SY|HX)\d+/, brand: '', type: 'Máy đào bánh xích' },
    { re: /\bROBEX\b/, brand: 'HYUNDAI', type: 'Máy đào bánh xích' },
    { re: /\bZD\d+/, brand: 'SHANTUI', type: 'Máy ủi' }
  ];

  global.VIN_RULES = { WMI_MAP, MODEL_RULES };
})(typeof self !== 'undefined' ? self : window);
