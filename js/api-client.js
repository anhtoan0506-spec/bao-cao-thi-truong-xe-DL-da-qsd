// Cloud API & Auth Client (auto-detects Vercel /api vs Local server.ps1 offline mode)
(function (global) {
  'use strict';

  async function reqJson(url, opts = {}) {
    const res = await fetch(url, {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
      ...opts
    });
    let data = null;
    const ct = res.headers.get('content-type') || '';
    if (ct.includes('application/json')) {
      data = await res.json();
    }
    return { status: res.status, ok: res.ok, data };
  }

  async function detectSession() {
    try {
      const r = await reqJson('/api/auth?action=me', { method: 'GET' });
      if (r.status === 404 || r.status === 405 || r.status === 501) {
        // Local PowerShell static server (no /api backend)
        return { cloudMode: false, user: { username: 'local', displayName: 'Nội bộ', role: 'ADMIN', allowedCompanies: [] } };
      }
      if (r.status === 401) {
        return { cloudMode: true, user: null };
      }
      if (r.ok && r.data && r.data.user) {
        return { cloudMode: true, user: r.data.user };
      }
      return { cloudMode: true, user: null, error: (r.data && r.data.error) || `HTTP ${r.status}` };
    } catch {
      return { cloudMode: false, user: { username: 'local', displayName: 'Nội bộ', role: 'ADMIN', allowedCompanies: [] } };
    }
  }

  async function login(username, password) {
    const r = await reqJson('/api/auth?action=login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });
    if (!r.ok) throw new Error((r.data && r.data.error) || 'Đăng nhập thất bại.');
    return r.data.user;
  }

  async function logout() {
    await reqJson('/api/auth?action=logout', { method: 'POST', body: '{}' });
  }

  async function changePassword(oldPassword, newPassword) {
    const r = await reqJson('/api/auth?action=change_password', {
      method: 'POST',
      body: JSON.stringify({ oldPassword, newPassword })
    });
    if (!r.ok) throw new Error((r.data && r.data.error) || 'Đổi mật khẩu thất bại.');
    return true;
  }

  async function listUsers() {
    const r = await reqJson('/api/users', { method: 'GET' });
    if (!r.ok) throw new Error((r.data && r.data.error) || 'Không tải được danh sách tài khoản.');
    return r.data.users || [];
  }

  async function saveUser(userObj) {
    const r = await reqJson('/api/users', {
      method: 'POST',
      body: JSON.stringify(userObj)
    });
    if (!r.ok) throw new Error((r.data && r.data.error) || 'Không lưu được tài khoản.');
    return r.data.users || [];
  }

  async function deleteUser(username) {
    const r = await reqJson(`/api/users?username=${encodeURIComponent(username)}`, { method: 'DELETE' });
    if (!r.ok) throw new Error((r.data && r.data.error) || 'Không xóa được tài khoản.');
    return r.data.users || [];
  }

  async function fetchCloudMonths() {
    const r = await reqJson('/api/data?action=months', { method: 'GET' });
    if (!r.ok) throw new Error((r.data && r.data.error) || 'Không tải được dữ liệu Cloud.');
    return r.data.months || [];
  }

  async function fetchCloudRules() {
    const r = await reqJson('/api/data?action=rules', { method: 'GET' });
    if (!r.ok) throw new Error((r.data && r.data.error) || 'Không tải được quy tắc.');
    return r.data.rules || [];
  }

  async function publishCloudMonth(meta) {
    const r = await reqJson('/api/data?action=publish_month', {
      method: 'POST',
      body: JSON.stringify({
        id: meta.id,
        year: meta.year,
        month: meta.month,
        schemaVersion: meta.schemaVersion,
        fileName: meta.fileName,
        uploadedAt: meta.uploadedAt,
        stats: meta.stats,
        facts: meta.facts
      })
    });
    if (!r.ok) throw new Error((r.data && r.data.error) || 'Không đồng bộ được dữ liệu lên Cloud.');
    return r.data;
  }

  async function deleteCloudMonth(id) {
    const r = await reqJson(`/api/data?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!r.ok) throw new Error((r.data && r.data.error) || 'Không xóa được tháng trên Cloud.');
    return true;
  }

  async function saveCloudRules(rules) {
    const r = await reqJson('/api/data?action=save_rules', {
      method: 'POST',
      body: JSON.stringify({ rules })
    });
    if (!r.ok) throw new Error((r.data && r.data.error) || 'Không lưu được quy tắc lên Cloud.');
    return true;
  }

  global.THACO_API = {
    detectSession,
    login,
    logout,
    changePassword,
    listUsers,
    saveUser,
    deleteUser,
    fetchCloudMonths,
    fetchCloudRules,
    publishCloudMonth,
    deleteCloudMonth,
    saveCloudRules
  };
})(typeof self !== 'undefined' ? self : window);
