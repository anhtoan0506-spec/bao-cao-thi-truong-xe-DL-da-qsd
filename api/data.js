// /api/data — Cloud Sync & Server-Side Regional Company Isolation
const {
  getEncryptedJson,
  putEncryptedJson,
  deleteBlob
} = require('./_lib/blob');
const {
  requireAuth,
  requireAdmin,
  getAllowedOldProvinceSet,
  readJsonBody
} = require('./_lib/auth');

const INDEX_BLOB = 'thaco-data/index.json.enc';
const RULES_BLOB = 'thaco-data/rules.json.enc';
const monthBlobPath = id => `thaco-data/months/${id}.json.enc`;

function filterMonthForUser(monthRec, allowedProvSet) {
  if (!allowedProvSet) return monthRec; // ADMIN sees everything
  const rawFacts = Array.isArray(monthRec.facts) ? monthRec.facts : [];
  const filteredFacts = [];
  let carNew = 0;
  let carTransfer = 0;
  for (let i = 0; i < rawFacts.length; i++) {
    const tup = rawFacts[i];
    // tup[4] = oldProvince
    if (!allowedProvSet.has(tup[4])) continue;
    filteredFacts.push(tup);
    if (tup[0] === 'NEW') carNew += tup[8];
    else if (tup[0] === 'TRANSFER') carTransfer += tup[8];
  }
  return {
    id: monthRec.id,
    year: monthRec.year,
    month: monthRec.month,
    schemaVersion: monthRec.schemaVersion,
    fileName: monthRec.fileName,
    uploadedAt: monthRec.uploadedAt,
    facts: filteredFacts,
    stats: {
      totalRows: carNew + carTransfer,
      carNew,
      carTransfer,
      reviewCount: 0
    }
  };
}

module.exports = async function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const action = url.searchParams.get('action') || '';

  try {
    if (req.method === 'GET' && action === 'months') {
      const user = await requireAuth(req, res);
      if (!user) return;
      const allowedProvSet = getAllowedOldProvinceSet(user);
      const index = (await getEncryptedJson(INDEX_BLOB)) || { months: [] };
      const list = Array.isArray(index.months) ? index.months : [];
      const loaded = await Promise.all(list.map(item => getEncryptedJson(monthBlobPath(item.id))));
      const months = loaded
        .filter(Boolean)
        .map(m => filterMonthForUser(m, allowedProvSet))
        .sort((a, b) => (a.year - b.year) || (a.month - b.month));
      return res.status(200).json({ months });
    }

    if (req.method === 'GET' && action === 'rules') {
      const admin = await requireAdmin(req, res);
      if (!admin) return;
      const data = (await getEncryptedJson(RULES_BLOB)) || { rules: [] };
      return res.status(200).json({ rules: data.rules || [] });
    }

    if (req.method === 'POST' && action === 'publish_month') {
      const admin = await requireAdmin(req, res);
      if (!admin) return;
      const body = await readJsonBody(req);
      if (!body || !body.id || !Array.isArray(body.facts)) {
        return res.status(400).json({ error: 'Thiếu dữ liệu tổng hợp tháng (id / facts).' });
      }
      const id = String(body.id).replace(/[^0-9-]/g, '');
      const monthPayload = {
        id,
        year: Number(body.year),
        month: Number(body.month),
        schemaVersion: Number(body.schemaVersion || 4),
        fileName: String(body.fileName || ''),
        uploadedAt: body.uploadedAt || new Date().toISOString(),
        publishedBy: admin.username,
        stats: body.stats || {},
        facts: body.facts
      };
      await putEncryptedJson(monthBlobPath(id), monthPayload);

      const index = (await getEncryptedJson(INDEX_BLOB)) || { months: [] };
      const entries = (index.months || []).filter(x => x.id !== id);
      entries.push({ id, year: monthPayload.year, month: monthPayload.month });
      entries.sort((a, b) => (a.year - b.year) || (a.month - b.month));
      await putEncryptedJson(INDEX_BLOB, { months: entries });

      return res.status(200).json({ ok: true, id, factCount: monthPayload.facts.length });
    }

    if (req.method === 'POST' && action === 'save_rules') {
      const admin = await requireAdmin(req, res);
      if (!admin) return;
      const body = await readJsonBody(req);
      const rules = Array.isArray(body.rules) ? body.rules : [];
      await putEncryptedJson(RULES_BLOB, { rules, updatedAt: new Date().toISOString() });
      return res.status(200).json({ ok: true, count: rules.length });
    }

    if (req.method === 'DELETE') {
      const admin = await requireAdmin(req, res);
      if (!admin) return;
      const id = String(url.searchParams.get('id') || '').replace(/[^0-9-]/g, '');
      if (!id) return res.status(400).json({ error: 'Thiếu id tháng.' });
      await deleteBlob(monthBlobPath(id));
      const index = (await getEncryptedJson(INDEX_BLOB)) || { months: [] };
      index.months = (index.months || []).filter(x => x.id !== id);
      await putEncryptedJson(INDEX_BLOB, index);
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Phương thức hoặc hành động không hợp lệ.' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Lỗi máy chủ.' });
  }
};
