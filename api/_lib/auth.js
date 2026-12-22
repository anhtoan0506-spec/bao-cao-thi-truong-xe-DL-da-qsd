// Zero-dependency Session Auth, Password Hashing & 21-Company Scope Enforcement
const crypto = require('crypto');
const { getEncryptedJson, putEncryptedJson } = require('./blob');

const USERS_BLOB = 'thaco-auth/users.json.enc';
const COOKIE_NAME = 'thaco_session';
const SESSION_TTL_SEC = 60 * 60 * 24 * 7; // 7 days

// Canonical 21 THACO AUTO companies -> constituent old provinces (must match js/constants.js)
const COMPANY_PROVINCES = {
  CO_HN: ['HÀ NỘI', 'NINH BÌNH', 'HÀ NAM', 'NAM ĐỊNH'],
  CO_TH: ['THANH HÓA'],
  CO_NA: ['NGHỆ AN', 'HÀ TĨNH'],
  CO_HP: ['HẢI PHÒNG', 'HẢI DƯƠNG'],
  CO_BN: ['BẮC NINH', 'LẠNG SƠN', 'CAO BẰNG', 'BẮC GIANG'],
  CO_HY: ['HƯNG YÊN', 'THÁI BÌNH'],
  CO_PT: ['PHÚ THỌ', 'VĨNH PHÚC', 'LÀO CAI', 'HÒA BÌNH', 'LAI CHÂU', 'YÊN BÁI'],
  CO_QN: ['QUẢNG NINH'],
  CO_TN: ['THÁI NGUYÊN', 'BẮC KẠN', 'TUYÊN QUANG', 'HÀ GIANG'],
  CO_SL: ['SƠN LA', 'ĐIỆN BIÊN'],
  CO_HCM: ['HỒ CHÍ MINH', 'BÌNH DƯƠNG', 'BÀ RỊA - VŨNG TÀU', 'LONG AN', 'TÂY NINH'],
  CO_HUE: ['HUẾ', 'QUẢNG BÌNH', 'QUẢNG TRỊ'],
  CO_DN: ['ĐÀ NẴNG', 'QUẢNG NAM', 'QUẢNG NGÃI'],
  CO_DNAI: ['ĐỒNG NAI', 'BÌNH PHƯỚC'],
  CO_LD: ['LÂM ĐỒNG', 'BÌNH THUẬN'],
  CO_GL: ['GIA LAI', 'BÌNH ĐỊNH', 'KON TUM'],
  CO_DL: ['ĐẮK LẮK', 'ĐẮK NÔNG'],
  CO_KH: ['KHÁNH HÒA', 'PHÚ YÊN', 'NINH THUẬN'],
  CO_DT: ['TIỀN GIANG', 'BẾN TRE', 'ĐỒNG THÁP', 'TRÀ VINH'],
  CO_CT: ['CẦN THƠ', 'HẬU GIANG', 'SÓC TRĂNG', 'BẠC LIÊU', 'VĨNH LONG', 'CÀ MAU'],
  CO_AG: ['AN GIANG', 'KIÊN GIANG']
};

function getAuthSecret() {
  return process.env.AUTH_SECRET || process.env.BLOB_READ_WRITE_TOKEN || 'thaco-auto-dev-secret-change-me';
}

function hashPassword(password, saltHex) {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, expectedHex] = stored.split(':');
  const actualBuf = crypto.scryptSync(String(password), salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function signToken(payloadObj) {
  const payload = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getAuthSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', getAuthSecret()).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const obj = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!obj || !obj.exp || obj.exp < Math.floor(Date.now() / 1000)) return null;
    return obj;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const raw = req.headers.cookie || '';
  const out = {};
  raw.split(';').forEach(part => {
    const idx = part.indexOf('=');
    if (idx > 0) {
      out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  });
  return out;
}

function setSessionCookie(res, user) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SEC;
  const token = signToken({
    u: user.username,
    r: user.role,
    c: user.allowedCompanies || [],
    exp
  });
  const secureFlag = process.env.VERCEL ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Path=/; Max-Age=${SESSION_TTL_SEC}; SameSite=Lax${secureFlag}`);
}

function clearSessionCookie(res) {
  const secureFlag = process.env.VERCEL ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax${secureFlag}`);
}

async function loadUsersStore() {
  let store = await getEncryptedJson(USERS_BLOB);
  if (!store || !Array.isArray(store.users) || store.users.length === 0) {
    const adminUser = (process.env.ADMIN_USERNAME || 'admin').toLowerCase().trim();
    const adminPass = process.env.ADMIN_PASSWORD || 'ThacoAuto@2026';
    store = {
      users: [
        {
          username: adminUser,
          displayName: 'Quản trị viên (Admin)',
          role: 'ADMIN',
          allowedCompanies: [],
          passwordHash: hashPassword(adminPass),
          active: true,
          createdAt: new Date().toISOString()
        }
      ]
    };
    await putEncryptedJson(USERS_BLOB, store);
  }
  return store;
}

async function saveUsersStore(store) {
  await putEncryptedJson(USERS_BLOB, store);
}

function sanitizeUser(u) {
  return {
    username: u.username,
    displayName: u.displayName || u.username,
    role: u.role,
    allowedCompanies: Array.isArray(u.allowedCompanies) ? u.allowedCompanies : [],
    active: u.active !== false,
    createdAt: u.createdAt || null
  };
}

async function getAuthenticatedUser(req) {
  const cookies = parseCookies(req);
  const tok = verifyToken(cookies[COOKIE_NAME]);
  if (!tok || !tok.u) return null;
  const store = await loadUsersStore();
  const user = store.users.find(x => x.username === tok.u && x.active !== false);
  return user || null;
}

async function requireAuth(req, res) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: 'Chưa đăng nhập hoặc phiên đã hết hạn.' });
    return null;
  }
  return user;
}

async function requireAdmin(req, res) {
  const user = await requireAuth(req, res);
  if (!user) return null;
  if (user.role !== 'ADMIN') {
    res.status(403).json({ error: 'Chỉ tài khoản Admin mới có quyền thực hiện thao tác này.' });
    return null;
  }
  return user;
}

function getAllowedOldProvinceSet(user) {
  if (!user || user.role === 'ADMIN') return null; // null = unrestricted
  const set = new Set();
  (user.allowedCompanies || []).forEach(cid => {
    const provs = COMPANY_PROVINCES[cid];
    if (provs) provs.forEach(p => set.add(p));
  });
  return set;
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => {
      try {
        const str = Buffer.concat(chunks).toString('utf8');
        resolve(str ? JSON.parse(str) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

module.exports = {
  COMPANY_PROVINCES,
  hashPassword,
  verifyPassword,
  setSessionCookie,
  clearSessionCookie,
  loadUsersStore,
  saveUsersStore,
  sanitizeUser,
  requireAuth,
  requireAdmin,
  getAllowedOldProvinceSet,
  readJsonBody
};
