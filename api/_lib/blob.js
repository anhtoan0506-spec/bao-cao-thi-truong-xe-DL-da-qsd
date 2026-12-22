// Zero-dependency Encrypted Vercel Blob Storage Helper (AES-256-GCM + Gzip)
const crypto = require('crypto');
const zlib = require('zlib');

const BLOB_API = 'https://blob.vercel-storage.com';

function getToken() {
  const t = process.env.BLOB_READ_WRITE_TOKEN;
  if (!t) throw new Error('Thiếu biến môi trường BLOB_READ_WRITE_TOKEN trên Vercel.');
  return t;
}

function getEncKey() {
  const secret = process.env.AUTH_SECRET || process.env.BLOB_READ_WRITE_TOKEN || 'thaco-auto-fallback-key';
  return crypto.createHash('sha256').update(String(secret)).digest();
}

function encryptBuffer(buf) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncKey(), iv);
  const enc = Buffer.concat([cipher.update(buf), cipher.final()]);
  const tag = cipher.getAuthTag();
  // Format: Magic "TH1" (3 bytes) + IV (12) + Tag (16) + Ciphertext
  return Buffer.concat([Buffer.from('TH1'), iv, tag, enc]);
}

function decryptBuffer(buf) {
  if (buf.length > 31 && buf.subarray(0, 3).toString('utf8') === 'TH1') {
    const iv = buf.subarray(3, 15);
    const tag = buf.subarray(15, 31);
    const enc = buf.subarray(31);
    const decipher = crypto.createDecipheriv('aes-256-gcm', getEncKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(enc), decipher.final()]);
  }
  return buf;
}

async function listBlobs(prefix) {
  const token = getToken();
  const url = `${BLOB_API}?prefix=${encodeURIComponent(prefix)}&limit=1000`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) throw new Error(`Blob list error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.blobs || [];
}

async function findBlobUrl(pathname) {
  const blobs = await listBlobs(pathname);
  const exact = blobs.find(b => b.pathname === pathname);
  return exact ? exact.url : null;
}

async function putEncryptedJson(pathname, obj) {
  const token = getToken();
  const gz = zlib.gzipSync(Buffer.from(JSON.stringify(obj), 'utf8'));
  const payload = encryptBuffer(gz);
  const res = await fetch(`${BLOB_API}/${pathname}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/octet-stream',
      'x-add-random-suffix': '0',
      'x-cache-control-max-age': '0'
    },
    body: payload
  });
  if (!res.ok) throw new Error(`Blob put error ${res.status}: ${await res.text()}`);
  return res.json();
}

async function getEncryptedJsonFromUrl(url) {
  if (!url) return null;
  const sep = url.includes('?') ? '&' : '?';
  const res = await fetch(`${url}${sep}t=${Date.now()}`, { cache: 'no-store' });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Blob get error ${res.status}`);
  const rawBuf = Buffer.from(await res.arrayBuffer());
  const dec = decryptBuffer(rawBuf);
  const jsonBuf = zlib.gunzipSync(dec);
  return JSON.parse(jsonBuf.toString('utf8'));
}

async function getEncryptedJson(pathname) {
  const url = await findBlobUrl(pathname);
  return getEncryptedJsonFromUrl(url);
}

async function deleteBlob(pathname) {
  const url = await findBlobUrl(pathname);
  if (!url) return false;
  const token = getToken();
  const res = await fetch(`${BLOB_API}/delete`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ urls: [url] })
  });
  return res.ok;
}

module.exports = {
  listBlobs,
  putEncryptedJson,
  getEncryptedJson,
  getEncryptedJsonFromUrl,
  deleteBlob
};
