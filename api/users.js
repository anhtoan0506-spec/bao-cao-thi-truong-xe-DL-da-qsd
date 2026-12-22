// /api/users — Admin-only User & Regional Company Permission Management
const {
  COMPANY_PROVINCES,
  hashPassword,
  loadUsersStore,
  saveUsersStore,
  sanitizeUser,
  requireAdmin,
  readJsonBody
} = require('./_lib/auth');

module.exports = async function handler(req, res) {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const store = await loadUsersStore();

    if (req.method === 'GET') {
      return res.status(200).json({ users: store.users.map(sanitizeUser) });
    }

    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      const username = String(body.username || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
      const displayName = String(body.displayName || '').trim() || username;
      const role = body.role === 'ADMIN' ? 'ADMIN' : 'COMPANY';
      const active = body.active !== false;
      const allowedCompanies = role === 'ADMIN'
        ? []
        : (Array.isArray(body.allowedCompanies) ? body.allowedCompanies.filter(c => !!COMPANY_PROVINCES[c]) : []);

      if (!username || username.length < 3) {
        return res.status(400).json({ error: 'Tên đăng nhập phải từ 3 ký tự trở lên (chữ thường, số, ., _, -).' });
      }
      if (role === 'COMPANY' && allowedCompanies.length === 0) {
        return res.status(400).json({ error: 'Tài khoản Công ty tỉnh thành phải được gán ít nhất 1 Công ty.' });
      }

      const existingIdx = store.users.findIndex(u => u.username === username);
      if (existingIdx >= 0) {
        // Update existing user
        const cur = store.users[existingIdx];
        if (cur.username === admin.username && (role !== 'ADMIN' || !active)) {
          return res.status(400).json({ error: 'Không thể tự hạ quyền hoặc khóa tài khoản Admin đang đăng nhập.' });
        }
        cur.displayName = displayName;
        cur.role = role;
        cur.allowedCompanies = allowedCompanies;
        cur.active = active;
        if (body.password && String(body.password).length > 0) {
          if (String(body.password).length < 6) {
            return res.status(400).json({ error: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
          }
          cur.passwordHash = hashPassword(body.password);
        }
        cur.updatedAt = new Date().toISOString();
      } else {
        // Create new user
        const password = String(body.password || '');
        if (password.length < 6) {
          return res.status(400).json({ error: 'Mật khẩu cho tài khoản mới phải có ít nhất 6 ký tự.' });
        }
        store.users.push({
          username,
          displayName,
          role,
          allowedCompanies,
          passwordHash: hashPassword(password),
          active,
          createdAt: new Date().toISOString()
        });
      }

      await saveUsersStore(store);
      return res.status(200).json({ users: store.users.map(sanitizeUser) });
    }

    if (req.method === 'DELETE') {
      const url = new URL(req.url, 'http://localhost');
      const username = String(url.searchParams.get('username') || '').trim().toLowerCase();
      if (!username) return res.status(400).json({ error: 'Thiếu username.' });
      if (username === admin.username) {
        return res.status(400).json({ error: 'Không thể xóa tài khoản Admin đang đăng nhập.' });
      }
      const next = store.users.filter(u => u.username !== username);
      if (!next.some(u => u.role === 'ADMIN' && u.active !== false)) {
        return res.status(400).json({ error: 'Hệ thống phải còn ít nhất 1 tài khoản Admin hoạt động.' });
      }
      store.users = next;
      await saveUsersStore(store);
      return res.status(200).json({ users: store.users.map(sanitizeUser) });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Lỗi máy chủ.' });
  }
};
