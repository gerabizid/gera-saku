// Gera Saku (by Project GERA) — All-in-One Business & POS Toolkit untuk UMKM
// Data operasional: localStorage per akun. Supabase: login (Auth) & status langganan (tabel gera_saku_users).
import React, { useState, useEffect, useRef, createContext, useContext } from 'react';
import { createPortal } from 'react-dom';
import {
  Home, Wallet, FileText, Calculator, User, Settings, Sun, Moon, Lock,
  Plus, Minus, Trash2, X, Pencil, Download, Upload, Printer, MessageCircle,
  ChevronLeft, ChevronRight, Coffee, Store, Play, QrCode, Copy, ArrowUpCircle, ClipboardList,
  ShoppingCart, Check, LogOut,
} from 'lucide-react';

/* ───────────────────────── Konstanta & util ───────────────────────── */
const KEY_DEMO = 'gera_saku_demo';
const KEY_SESSION = 'gera_saku_session';
const KEY_THEME = 'gera_saku_theme';
const KEY_ACCOUNTS = 'gera_saku_accounts'; // hash password untuk masuk saat offline
const KEY_LEGACY = 'gera_saku_user'; // data versi sebelum ada akun
const dataKey = (username) => `gera_saku_data_${username}`;
const ADMIN_WA = '628111303098';
const DEV_PIN = import.meta.env.VITE_DEV_PIN || '130398';
const SECRET_SALT = import.meta.env.VITE_SECRET_SALT || 'PROJECT_GERA_2026_SECRET';
const PRICE = 'Rp 9.800';
const DAY = 86400000;
const FREE_CATEGORIES = 2;
const FREE_PRODUCTS = 5;
const DEFAULT_ACCENT = '#61E3FC';
const WATERMARK = 'Powered by Gera Saku by Project GERA';

const SB_URL = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const SB_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
const SB_READY = Boolean(SB_URL && SB_KEY);

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const rp = (n) => (n < 0 ? '-' : '') + 'Rp ' + Math.abs(Math.round(Number(n) || 0)).toLocaleString('id-ID');
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const pos = (v) => Math.max(0, num(v));
const str = (v, d = '') => (typeof v === 'string' || typeof v === 'number' ? String(v) : d);
const arr = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const img = (v) => (typeof v === 'string' && v.startsWith('data:image/') ? v : '');
const iso = (v) => { const d = new Date(v || Date.now()); return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString(); };
const dayKey = (d) => new Date(d).toLocaleDateString('en-CA');
const isToday = (d) => dayKey(d) === dayKey(Date.now());
const fmtDate = (d) => new Date(d).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
const fmtDay = (d) => new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
const waNumber = (n) => { const d = str(n).replace(/\D/g, ''); return d.startsWith('0') ? '62' + d.slice(1) : d.startsWith('8') ? '62' + d : d; };
const waLink = (n, text) => `https://wa.me/${waNumber(n)}?text=${encodeURIComponent(text)}`;
const openWa = (n, text) => window.open(waLink(n, text), '_blank', 'noopener');
const textOn = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 140 ? '#0F172A' : '#ffffff';
};
const readJson = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };

/* Username → email tersembunyi untuk Supabase Auth */
const normUser = (s) => str(s).toLowerCase().replace(/\s+/g, '').replace(/@gerasaku\.id$/, '');
const emailOf = (u) => (u.includes('@') ? u : `${u}@gerasaku.id`);

/* Hash SHA-256 (sama persis dengan fungsi di supabase.sql) */
async function sha(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const hash4 = async (text) => (await sha(text)).slice(0, 4).toUpperCase();
const yymm = (offset = 0) => {
  const d = new Date(), m = new Date(d.getFullYear(), d.getMonth() + offset, 1);
  return String(m.getFullYear()).slice(2) + String(m.getMonth() + 1).padStart(2, '0');
};
const userTag = (u) => u.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4).padEnd(4, 'X');
const licenseFor = async (u, period) => `GERAPRO-${period}-${userTag(u)}-${await hash4(`${SECRET_SALT}:${u}:${period}`)}`;
const resetCodeFor = async (u) => `RST-${await hash4(`${SECRET_SALT}:RST:${u}`)}`;
/* Periode kode hanya berlaku bulan lalu, bulan ini, atau bulan depan */
async function checkLicense(u, input) {
  const key = str(input).trim().toUpperCase();
  const period = key.split('-')[1];
  if (![yymm(-1), yymm(0), yymm(1)].includes(period)) return null;
  return key === (await licenseFor(u, period)) ? key : null;
}
const proActive = (d) => d.forcePro ?? new Date(d.proExpiresAt || 0).getTime() > Date.now();
const daysLeft = (d) => Math.max(0, Math.ceil((new Date(d.proExpiresAt || 0).getTime() - Date.now()) / DAY));
const later = (a, b) => (new Date(a || 0) > new Date(b || 0) ? a : b);

/* ───────────────────────── Model data & migrasi ───────────────────────── */
const defaultData = () => ({
  version: 2,
  profile: { businessName: '', ownerName: '', whatsapp: '', bankAccount: '', ownerPin: '0000' },
  proExpiresAt: '', usedKeys: [], pendingKeys: [],
  qrisImage: '',
  customBranding: { logo: '', receiptGreeting: 'Terima kasih sudah belanja!', invoiceNote: '', accent: DEFAULT_ACCENT },
  categories: [], products: [], cart: [], transactions: [], cashflow: [], receivables: [], invoices: [], logs: [],
  shift: null, shiftHistory: [],
  target: { fixedCost: 0, capital: 0, workDays: 26, planPortions: 0 },
  pendingSync: false,
});

const migrateItem = (i) => ({
  id: str(i.id) || uid(), productId: str(i.productId), name: str(i.name, 'Item'),
  qty: pos(i.qty ?? i.quantity ?? 1), price: pos(i.price), hpp: pos(i.hpp),
});

/* Format Gera Saku v1 (field Indonesia: usaha, produk, kas, trx, log) → field v2 */
const isV1 = (r) => Boolean(r && (r.profile?.usaha !== undefined || Array.isArray(r.produk) || Array.isArray(r.trx)));
const unwrap = (r) => (r && r.data && typeof r.data === 'object' ? r.data : r); // file backup v1 dibungkus { app, data }
function fromV1(r) {
  const p = obj(r.profile);
  const at = (tgl, jam) => iso(tgl ? `${tgl}T${jam || '12:00'}:00` : undefined);
  const method = (m) => ({ qris: 'QRIS', transfer: 'Transfer' }[m] || 'Tunai');
  const item = (i) => ({ id: uid(), productId: str(i.id), name: i.nama, qty: i.qty, price: i.harga, hpp: i.hpp });
  const trx = new Map(arr(r.trx).map((t) => [t.id, t]));
  return {
    profile: { businessName: p.usaha, ownerName: p.pemilik, bankAccount: p.rek, ownerPin: p.pin, whatsapp: p.whatsapp },
    products: arr(r.produk).map((x) => ({ id: x.id, name: x.nama, hpp: x.hpp, price: x.harga })),
    transactions: arr(r.trx).map((t) => ({ id: t.id, date: at(t.tgl, t.jam), items: arr(t.items).map(item), total: t.total, method: method(t.metode) })),
    cashflow: arr(r.kas).map((k) => {
      const t = trx.get(k.trxId), ket = str(k.ket);
      return {
        id: k.id, date: at(k.tgl, t?.jam), type: k.tipe, amount: k.nominal, note: ket, method: method(t?.metode), refId: k.trxId,
        hpp: t ? pos(t.total - t.laba) : 0,
        source: t ? 'pos' : /^(DP )?Invoice/.test(ket) ? 'invoice' : ket.startsWith('Pelunasan') ? 'piutang' : 'manual',
      };
    }),
    receivables: arr(r.piutang).map((x) => ({ id: x.id, name: x.nama, whatsapp: x.wa, amount: x.nominal, paid: x.lunas, invoiceId: x.invId, note: [x.ket, x.tempo && `jatuh tempo ${x.tempo}`].filter(Boolean).join(' · ') })),
    invoices: arr(r.invoice).map((x) => ({
      id: x.id, number: x.no, date: at(x.tgl), customer: x.klien, whatsapp: x.wa, items: arr(x.items).map(item), total: x.total,
      paid: x.status === 'lunas', dp: x.dp, quote: x.status === 'quotation',
    })),
    logs: arr(r.log).map((l) => ({ id: l.id, date: at(l.tgl), action: l.aksi, item: l.detail })),
    legacy: { bahan: arr(r.bahan), produk: arr(r.produk), skenario: arr(r.skenario) }, // belum ada layarnya di v2, tetap disimpan
  };
}

const migrateIngredient = (i) => ({ id: str(i.id) || uid(), name: str(i.name), buyPrice: pos(i.buyPrice), buyQty: pos(i.buyQty) || 1, unit: str(i.unit, 'pcs'), useQty: pos(i.useQty) });
const hppOf = (list) => Math.round(list.reduce((s, i) => s + (pos(i.buyQty) ? (pos(i.buyPrice) / pos(i.buyQty)) * pos(i.useQty) : 0), 0));

/* Resep versi pertama (pustaka bahan + resep) → ingredients per menu */
function oldRecipe(legacy, productId) {
  const p = arr(legacy.produk).find((x) => x.id === productId);
  if (!p) return [];
  const rows = arr(p.resep).map((r) => {
    const b = arr(legacy.bahan).find((x) => x.id === r.bid);
    return b ? { name: b.nama, buyPrice: b.harga, buyQty: b.qty, unit: b.satuan, useQty: r.qty } : null;
  }).filter(Boolean);
  if (num(p.extra) > 0) rows.push({ name: 'Kemasan / lainnya', buyPrice: p.extra, buyQty: 1, unit: 'porsi', useQty: 1 });
  return rows;
}

/* Menerima data versi lama/tidak lengkap dan selalu mengembalikan struktur yang aman */
function migrate(input) {
  const unwrapped = unwrap(input);
  const raw = isV1(unwrapped) ? fromV1(unwrapped) : unwrapped;
  const r = obj(raw), d = defaultData(), p = obj(r.profile || r.store), b = obj(r.customBranding), t = obj(r.target);
  const pick = (...v) => v.find((x) => x !== undefined && x !== null && x !== '');
  const pin = str(pick(p.ownerPin, p.pin, r.ownerPin, r.pin));
  const accent = str(b.accent);

  const categories = (Array.isArray(r.categories) ? r.categories : [])
    .map((c) => (typeof c === 'string' ? { id: c, name: c } : c && typeof c === 'object' ? { id: str(c.id) || uid(), name: str(c.name, 'Umum') } : null))
    .filter(Boolean);
  const general = () => {
    let c = categories.find((x) => x.name.toLowerCase() === 'umum');
    if (!c) { c = { id: 'cat-umum', name: 'Umum' }; categories.push(c); }
    return c.id;
  };
  const products = arr(r.products || r.menus || r.menu).map((x) => {
    const ref = str(x.categoryId || x.category);
    const cat = categories.find((c) => c.id === ref || c.name === ref);
    const list = arr(x.ingredients).length ? arr(x.ingredients) : oldRecipe(obj(r.legacy), x.id);
    return { id: str(x.id) || uid(), name: str(x.name, 'Menu'), categoryId: cat ? cat.id : general(), hpp: pos(x.hpp ?? x.cost), price: pos(x.price ?? x.sellPrice), image: img(x.image), ingredients: list.map(migrateIngredient) };
  });

  return {
    ...d,
    legacy: obj(r.legacy),
    profile: {
      businessName: str(pick(p.businessName, p.business_name, p.name, r.businessName, r.business_name), 'Usaha Saya'),
      ownerName: str(pick(p.ownerName, p.owner_name, p.owner, r.ownerName), 'Owner'),
      whatsapp: str(pick(p.whatsapp, p.phone, r.whatsapp)),
      bankAccount: str(pick(p.bankAccount, p.rekening, r.bankAccount)),
      ownerPin: /^\d{4}$/.test(pin) ? pin : '0000',
    },
    proExpiresAt: r.proExpiresAt ? iso(r.proExpiresAt) : '',
    usedKeys: Array.isArray(r.usedKeys) ? r.usedKeys.filter((k) => typeof k === 'string') : [],
    pendingKeys: Array.isArray(r.pendingKeys) ? r.pendingKeys.filter((k) => typeof k === 'string') : [],
    qrisImage: img(r.qrisImage || p.qrisImage),
    customBranding: {
      logo: img(b.logo),
      receiptGreeting: str(b.receiptGreeting, d.customBranding.receiptGreeting),
      invoiceNote: str(b.invoiceNote),
      accent: /^#[0-9a-f]{6}$/i.test(accent) ? accent : DEFAULT_ACCENT,
    },
    categories,
    products,
    cart: arr(r.cart).map(migrateItem),
    transactions: arr(r.transactions).map((x) => ({
      id: str(x.id) || uid(), date: iso(x.date || x.createdAt), cashier: str(x.cashier, '-'), items: arr(x.items).map(migrateItem),
      total: pos(x.total), method: str(x.method, 'Tunai'), shiftId: str(x.shiftId), voided: x.voided === true, voidReason: str(x.voidReason),
    })),
    cashflow: arr(r.cashflow || r.cash || r.kas).map((x) => ({
      id: str(x.id) || uid(), date: iso(x.date), type: x.type === 'out' || x.type === 'keluar' ? 'out' : 'in', amount: pos(x.amount),
      hpp: pos(x.hpp), note: str(x.note || x.description, '-'), method: str(x.method, 'Tunai'), source: str(x.source, 'manual'), refId: str(x.refId),
    })),
    receivables: arr(r.receivables || r.piutang || r.debts).map((x) => ({
      id: str(x.id) || uid(), date: iso(x.date), name: str(x.name || x.customer, 'Pelanggan'), whatsapp: str(x.whatsapp || x.phone),
      amount: pos(x.amount), hpp: pos(x.hpp), note: str(x.note), paid: x.paid === true, invoiceId: str(x.invoiceId),
    })),
    invoices: arr(r.invoices).map((x) => ({
      id: str(x.id) || uid(), number: str(x.number, 'INV'), date: iso(x.date), customer: str(x.customer, 'Pelanggan'),
      whatsapp: str(x.whatsapp), items: arr(x.items).map(migrateItem), total: pos(x.total), paid: x.paid === true, note: str(x.note), dp: pos(x.dp), quote: x.quote === true,
    })),
    logs: arr(r.logs || r.voidLogs).map((x) => ({
      id: str(x.id) || uid(), date: iso(x.date), cashier: str(x.cashier, '-'), action: str(x.action, 'Void'),
      item: str(x.item, '-'), amount: pos(x.amount), reason: str(x.reason || x.voidReason, '-'),
    })),
    shift: r.shift && typeof r.shift === 'object' ? { id: str(r.shift.id) || uid(), cashier: str(r.shift.cashier, 'Kasir'), openingCash: pos(r.shift.openingCash), openedAt: iso(r.shift.openedAt) } : null,
    shiftHistory: arr(r.shiftHistory),
    target: { fixedCost: pos(t.fixedCost), capital: pos(t.capital), workDays: Math.min(31, Math.max(1, num(t.workDays) || 26)), planPortions: pos(t.planPortions) },
    pendingSync: r.pendingSync === true,
  };
}

const looksLikeBackup = (x) => { const r = unwrap(x); return Boolean(r && typeof r === 'object' && ['profile', 'products', 'menus', 'transactions', 'businessName', 'cashflow', 'kas'].some((k) => k in r)); };

function loadData(key) {
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (key === KEY_DEMO && (isV1(parsed) || !arr(parsed.products)[0]?.ingredients)) return demoData(); // demo lama dibuat ulang
    return migrate(parsed);
  } catch { localStorage.setItem(key + '_corrupt', raw); return null; } // jangan buang data rusak
}

function demoData() {
  const d = defaultData();
  const ago = (days, h = 10) => { const x = new Date(); x.setDate(x.getDate() - days); x.setHours(h, 15, 0, 0); return x.toISOString(); };
  d.profile = { businessName: 'Gera Kopi & Toast', ownerName: 'Gera', whatsapp: '081234567890', bankAccount: 'BCA 1234567890 a.n. Gera', ownerPin: '1234' };
  d.categories = [{ id: 'c1', name: 'Kopi' }, { id: 'c2', name: 'Toast' }];
  const I = (name, buyPrice, buyQty, unit, useQty) => ({ id: uid(), name, buyPrice, buyQty, unit, useQty });
  const P = (id, name, categoryId, price, ingredients) => ({ id, name, categoryId, price, ingredients, hpp: hppOf(ingredients), image: '' });
  const kopi = (g) => I('Biji kopi', 180000, 1000, 'gram', g), susu = (ml) => I('Susu UHT', 18000, 1000, 'ml', ml), cup = I('Cup & sedotan', 40000, 50, 'pcs', 1), roti = I('Roti tawar', 16000, 10, 'lembar', 2);
  d.products = [
    P('p1', 'Kopi Susu Gera', 'c1', 18000, [kopi(18), susu(120), I('Gula aren', 30000, 1000, 'ml', 25), cup]),
    P('p2', 'Americano', 'c1', 15000, [kopi(18), cup]),
    P('p3', 'Cappuccino', 'c1', 22000, [kopi(18), susu(180), cup]),
    P('p4', 'Toast Coklat Keju', 'c2', 20000, [roti, I('Selai coklat', 45000, 500, 'gram', 30), I('Keju slice', 20000, 10, 'lembar', 1)]),
    P('p5', 'Toast Telur Smoked Beef', 'c2', 28000, [roti, I('Telur', 28000, 16, 'butir', 1), I('Smoked beef', 55000, 20, 'lembar', 2)]),
  ];
  for (let i = 0; i < 8; i++) {
    const p = d.products[i % 5], qty = 1 + (i % 3), id = 'demo' + i, date = ago(i % 4, 8 + i);
    d.transactions.push({ id, date, cashier: 'Sari', items: [{ id: id + 'i', productId: p.id, name: p.name, qty, price: p.price, hpp: p.hpp }], total: p.price * qty, method: i % 3 ? 'Tunai' : 'Transfer', shiftId: '', voided: false, voidReason: '' });
    d.cashflow.push({ id: 'cf' + i, date, type: 'in', amount: p.price * qty, hpp: p.hpp * qty, note: `Penjualan ${p.name}`, method: i % 3 ? 'Tunai' : 'Transfer', source: 'pos', refId: id });
  }
  d.cashflow.push({ id: 'cfm', date: ago(0, 7), type: 'out', amount: 35000, hpp: 0, note: 'Beli es batu & gas', method: 'Tunai', source: 'manual', refId: '' });
  d.cashflow.push({ id: 'cfa', date: ago(10), type: 'in', amount: 1500000, hpp: 0, note: 'Setoran modal', method: 'Transfer', source: 'manual', refId: '' });
  d.receivables = [{ id: 'r1', date: ago(2), name: 'Pak Budi', whatsapp: '081200000001', amount: 120000, hpp: 50000, note: 'Pesanan rapat', paid: false, invoiceId: '' }];
  d.logs = [{ id: 'l1', date: ago(1), cashier: 'Sari', action: 'Kurangi item', item: 'Americano x1', amount: 15000, reason: 'Salah Input Kasir' }];
  d.target = { fixedCost: 3000000, capital: 15000000, workDays: 26, planPortions: 30 };
  return d;
}

/* ───────────────────────── Supabase REST & Auth (tanpa library) ───────────────────────── */
async function sbFetch(path, { token, headers, ...opts } = {}) {
  const res = await fetch(`${SB_URL}${path}`, {
    ...opts,
    headers: { apikey: SB_KEY, Authorization: `Bearer ${token || SB_KEY}`, 'Content-Type': 'application/json', ...headers },
  });
  const body = await res.text();
  let json = null;
  try { json = body ? JSON.parse(body) : null; } catch { /* bukan JSON */ }
  return { ok: res.ok, status: res.status, json };
}
const errText = (r) => str(r.json?.error_code || r.json?.code) + ' ' + str(r.json?.msg || r.json?.message || r.json?.error_description);
const post = (path, body, token, headers) => sbFetch(path, { method: 'POST', body: JSON.stringify(body), token, headers });
const toSession = (u, j) => ({ username: u, token: j.access_token, refresh: j.refresh_token, userId: j.user?.id, expires: Date.now() + (j.expires_in || 3600) * 1000 });

const NAME_TAKEN = 'Username sudah digunakan pengguna lain, silakan coba kombinasi lain';
async function authSignUp(u, password) {
  const r = await post('/auth/v1/signup', { email: emailOf(u), password });
  if (!r.ok) throw new Error(/already|exists/i.test(errText(r)) ? NAME_TAKEN : `Pendaftaran gagal: ${errText(r).trim()}`);
  if (!r.json?.access_token) {
    if (r.json?.identities && r.json.identities.length === 0) throw new Error(NAME_TAKEN);
    throw new Error('Pendaftaran belum aktif: matikan "Confirm email" di Supabase (Authentication).');
  }
  return toSession(u, r.json);
}
async function authSignIn(u, password) {
  const r = await post('/auth/v1/token?grant_type=password', { email: emailOf(u), password });
  if (!r.ok) throw new Error(r.status === 400 ? 'Username atau password salah' : `Gagal masuk: ${errText(r).trim()}`);
  return toSession(u, r.json);
}
async function freshSession(s) {
  if (!s.refresh || s.expires - Date.now() > 60000) return s;
  const r = await post('/auth/v1/token?grant_type=refresh_token', { refresh_token: s.refresh });
  return r.ok ? toSession(s.username, r.json) : s;
}
const profileRow = (s, p) => ({ user_id: s.userId, username: s.username, business_name: p.businessName, owner_name: p.ownerName, whatsapp: p.whatsapp });
async function fetchRow(s) {
  const r = await sbFetch(`/rest/v1/gera_saku_users?user_id=eq.${encodeURIComponent(s.userId)}&select=business_name,owner_name,whatsapp,is_pro,pro_expires_at`, { token: s.token });
  if (!r.ok) throw new Error(errText(r));
  return r.json?.[0] || null;
}
async function insertRow(s, p) {
  const r = await post('/rest/v1/gera_saku_users', profileRow(s, p), s.token, { Prefer: 'return=minimal' });
  return r.ok || r.status === 409;
}
const updateRow = (s, p) => sbFetch(`/rest/v1/gera_saku_users?user_id=eq.${encodeURIComponent(s.userId)}`, {
  method: 'PATCH', token: s.token, headers: { Prefer: 'return=minimal' },
  body: JSON.stringify({ business_name: p.businessName, owner_name: p.ownerName, whatsapp: p.whatsapp }),
});
/* is_pro
