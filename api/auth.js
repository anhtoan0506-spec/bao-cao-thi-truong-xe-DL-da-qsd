// /api/auth — Login, Logout, Session Check & Password Change
const {
  hashPassword,
  verifyPassword,
  setSessionCookie,
  clearSessionCookie,
  loadUsersStore,
  saveUsersStore,
  sanitizeUser,
  requireAuth,
  readJsonBody
} = require('./_lib/auth');

module.exports = async function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const action = url.searchParams.get('action') || '';

  try {
    if (req.method === 'GET' && action === 'me') {
      const user = await requireAuth(req, res);
      if (!user) return;
      return res.status(200).json({ user: sanitizeUser(user) });
    }

    if (req.method === 'POST' && action === 'login') {
      const body = await readJsonBody(req);
      const username = String(body.username || '').trim().toLowerCase();
      const password = String(body.password || '');
      if (!username || !password) {
        return res.status(400).json({ error: 'Vui lòng nhập tên đăng nhập và mật khẩu.' });
      }
      const store = await loadUsersStore();
      const user = store.users.find(u => u.username === username);
      if (!user || !verifyPassword(password, user.passwordHash)) {
        return res.status(401).json({ error: 'Tên đăng nhập hoặc mật khẩu không đúng.' });
      }
      if (user.active === false) {
        return res.status(403).json({ error: 'Tài khoản này đã bị tạm khóa bởi Admin.' });
      }
      setSessionCookie(res, user);
      return res.status(200).json({ user: sanitizeUser(user) });
    }

    if (req.method === 'POST' && action === 'logout') {
      clearSessionCookie(res);
      return res.status(200).json({ ok: true });
    }

    if (req.method === 'POST' && action === 'change_password') {
      const user = await requireAuth(req, res);
      if (!user) return;
      const body = await readJsonBody(req);
      const oldPassword = String(body.oldPassword || '');
      const newPassword = String(body.newPassword || '');
      if (newPassword.length < 6) {
        return res.status(400).json({ error: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
      }
      const store = await loadUsersStore();
      const target = store.users.find(u => u.username === user.username);
      if (!target || !verifyPassword(oldPassword, target.passwordHash)) {
        return res.status(400).json({ error: 'Mật khẩu hiện tại không đúng.' });
      }
      target.passwordHash = hashPassword(newPassword);
      target.updatedAt = new Date().toISOString();
      await saveUsersStore(store);
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Phương thức hoặc hành động không hợp lệ.' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Lỗi máy chủ.' });
  }
};
