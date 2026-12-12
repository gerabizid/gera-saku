// Gera Saku (by Project GERA) — All-in-One Business & POS Toolkit untuk UMKM
// Data operasional: localStorage per akun. Supabase: login (Auth) & status langganan (tabel gera_saku_users).
import React, { useState, useEffect, useRef, createContext, useContext } from 'react';
import { createPortal } from 'react-dom';
import { RealtimeClient } from '@supabase/realtime-js';
import {
  Home, Wallet, FileText, Calculator, User, Settings, Sun, Moon, Lock,
  Plus, Minus, Trash2, X, Pencil, Download, Upload, Printer, MessageCircle,
  ChevronLeft, ChevronRight, Coffee, Store, Play, QrCode, Copy, ArrowUpCircle, ClipboardList,
  ShoppingCart, Check, LogOut, Eye, EyeOff,
} from 'lucide-react';

/* ───────────────────────── Konstanta & util ───────────────────────── */
const KEY_DEMO = 'gera_saku_demo';
const KEY_SESSION = 'gera_saku_session';
const KEY_THEME = 'gera_saku_theme';
const KEY_ACCOUNTS = 'gera_saku_accounts'; // hash password untuk masuk saat offline
const KEY_LEGACY = 'gera_saku_user'; // data versi sebelum ada akun
const dataKey = (username, branch = 'main') => (branch === 'main' ? `gera_saku_data_${username}` : `gera_saku_data_${username}__${branch}`);
const KEY_BRANCH = (u) => `gera_saku_branch_${u}`; // cabang yang terakhir dibuka
const KEY_BRANCHES = (u) => `gera_saku_branches_${u}`; // daftar cabang (selain toko utama)
const KEY_KASIR = (u) => `gera_saku_kasir_${u}`; // waktu OTP Mode Kasir terakhir lolos
const KASIR_GRACE = 12 * 3600 * 1000; // muat ulang halaman tidak minta OTP lagi selama 12 jam
const SLOT_FREE = 1, SLOT_PRO = 5; // toko utama dihitung 1 slot; Free tanpa cabang
const SLOT_ADDON_PRICE = 15000; // per slot tambahan per 30 hari, diaktifkan Admin
const ADMIN_WA = '628111303098';
const DEV_PIN = import.meta.env.VITE_DEV_PIN || '130398';
const SECRET_SALT = import.meta.env.VITE_SECRET_SALT || 'PROJECT_GERA_2026_SECRET';
const PROMO_TOTAL = 100, PRICE_PROMO = 'Rp 9.800', PRICE_NORMAL = 'Rp 29.000';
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
const pinHashOf = (u, pin) => sha(`gera-saku:${u}:${pin}`);
const pinOk = async (profile, u, pin) => (profile.pinHash ? (await pinHashOf(u, pin)) === profile.pinHash : pin === profile.ownerPin);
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
  profile: { businessName: '', ownerName: '', whatsapp: '', bankAccount: '', ownerPin: '0000', shopWhatsapp: '', pinHash: '', pinDirty: false },
  proExpiresAt: '', usedKeys: [], pendingKeys: [], extraSlots: { n: 0, until: '' },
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
      shopWhatsapp: str(p.shopWhatsapp),
      pinHash: /^[0-9a-f]{64}$/.test(str(p.pinHash)) ? p.pinHash : '',
      pinDirty: p.pinDirty === true,
    },
    proExpiresAt: r.proExpiresAt ? iso(r.proExpiresAt) : '',
    extraSlots: { n: Math.min(20, Math.max(0, Math.floor(Number(obj(r.extraSlots).n)) || 0)), until: obj(r.extraSlots).until ? iso(obj(r.extraSlots).until) : '' },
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
    if (key === KEY_DEMO && (isV1(parsed) || !arr(parsed.products)[0]?.ingredients || !arr(parsed.transactions).some((t) => t.id === 'demoV'))) return demoData(); // demo lama dibuat ulang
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
  /* Kelengkapan untuk dokumentasi/screenshot: semua fitur terisi. Demo punya kunci sendiri, tidak menyentuh data toko asli. */
  d.proExpiresAt = ago(-20); // Pro aktif agar logo & branding invoice tampil
  d.customBranding.logo = '/logo.png'; // logo asli di public/
  d.customBranding.invoiceNote = 'Pembayaran via transfer BCA. Terima kasih atas kepercayaannya!';
  const p6 = d.products[0];
  d.transactions.push({ id: 'demoV', date: ago(0, 9), cashier: 'Sari', items: [{ id: 'demoVi', productId: p6.id, name: p6.name, qty: 2, price: p6.price, hpp: p6.hpp }], total: p6.price * 2, method: 'Tunai', shiftId: '', voided: true, voidReason: 'Pelanggan batal pesan' });
  d.logs.unshift({ id: 'l2', date: ago(0, 9), cashier: 'Sari', action: 'Void transaksi', item: `${p6.name} x2`, amount: p6.price * 2, reason: 'Pelanggan batal pesan' });
  d.cashflow.push({ id: 'cfg', date: ago(1, 8), type: 'out', amount: 180000, hpp: 0, note: 'Belanja susu & roti', method: 'Transfer', source: 'manual', refId: '' });
  d.cashflow.push({ id: 'cfl', date: ago(3, 18), type: 'out', amount: 250000, hpp: 0, note: 'Listrik & air', method: 'Tunai', source: 'manual', refId: '' });
  d.receivables.push({ id: 'r2', date: ago(6), name: 'Bu Rina', whatsapp: '081200000002', amount: 85000, hpp: 32000, note: 'Kasbon catering arisan', paid: false, invoiceId: '' });
  d.invoices = [
    { id: 'inv1', number: 'INV-DEMO-001', date: ago(2), customer: 'Pak Budi', whatsapp: '081200000001', items: [{ id: 'ii1', productId: 'p1', name: 'Kopi Susu Gera', qty: 5, price: 18000, hpp: 7000 }, { id: 'ii2', productId: 'p4', name: 'Toast Coklat Keju', qty: 2, price: 20000, hpp: 9000 }], total: 130000, paid: false, note: 'Pesanan rapat', dp: 50000, quote: false },
    { id: 'inv2', number: 'INV-DEMO-002', date: ago(5), customer: 'Bu Rina', whatsapp: '081200000002', items: [{ id: 'ii3', productId: 'p5', name: 'Toast Telur Smoked Beef', qty: 3, price: 28000, hpp: 12000 }], total: 84000, paid: true, note: '', dp: 0, quote: false },
  ];
  d.shiftHistory = [{ id: 'sh1', cashier: 'Sari', openingCash: 200000, openedAt: ago(1, 7), closedAt: ago(1, 21), cashSales: 142000, expected: 342000, counted: 342000, diff: 0 }];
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
/* Metrik penggunaan anonim (hanya penghitung, tanpa identitas). Fire-and-forget: tidak pernah memblokir atau melempar error.
   Mode Demo, akun lokal tanpa server, dan perangkat offline tidak mengirim apa pun. */
let metricAuth = null; // diisi komponen root agar helper ini bisa dipanggil dari mana saja
function trackMetric(event, amount = 0, isDemo = false, session = metricAuth) {
  if (isDemo || !SB_READY || !session || session.demo || !session.token) return; // Demo: berhenti sebelum menyentuh Supabase
  try {
    freshSession(session)
      .then((s) => post('/rest/v1/rpc/track_gera_metric', { p_event: event, p_amount: Math.round(Number(amount) || 0) }, s.token))
      .catch(() => {}); // offline/lambat: dilewati; shortcut: event yang terlewat tidak dikirim ulang
  } catch { /* abaikan */ }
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
/* PIN & cabang: permintaan terpisah agar akun yang belum menjalankan supabase-cabang.sql tidak terganggu */
async function fetchPin(s) {
  const r = await sbFetch(`/rest/v1/gera_saku_users?user_id=eq.${encodeURIComponent(s.userId)}&select=pin_hash`, { token: s.token });
  return r.ok ? str(r.json?.[0]?.pin_hash) : null; // null = server belum mendukung
}
const pushPin = async (s, hash) => (await sbFetch(`/rest/v1/gera_saku_users?user_id=eq.${encodeURIComponent(s.userId)}`, {
  method: 'PATCH', token: s.token, headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ pin_hash: hash }),
})).ok;
/* Slot cabang tambahan (diatur Admin di server). null = kolom belum ada */
async function fetchExtra(s) {
  const r = await sbFetch(`/rest/v1/gera_saku_users?user_id=eq.${encodeURIComponent(s.userId)}&select=extra_branch_slots,extra_slots_expires_at`, { token: s.token });
  return r.ok ? { n: Number(r.json?.[0]?.extra_branch_slots) || 0, until: str(r.json?.[0]?.extra_slots_expires_at) } : null;
}
const mainName = (d, branch, u) => (branch === 'main' ? d.profile.businessName : loadData(dataKey(u, 'main'))?.profile.businessName) || 'Toko utama';
const extraActive = (d) => (new Date(d.extraSlots?.until || 0).getTime() > Date.now() ? d.extraSlots.n : 0);
async function fetchBranches(s) {
  const r = await sbFetch('/rest/v1/gera_saku_branches?select=id,name&order=created_at.asc', { token: s.token });
  if (r.ok && Array.isArray(r.json)) return r.json.map((b) => ({ id: str(b.id), name: str(b.name, 'Cabang') }));
  if (r.status === 404 || /PGRST205|42P01/.test(errText(r))) return null; // server belum menjalankan supabase-cabang.sql
  throw new Error(errText(r)); // gangguan sementara: jangan simpulkan apa-apa
}
async function insertRow(s, p) {
  const r = await post('/rest/v1/gera_saku_users', profileRow(s, p), s.token, { Prefer: 'return=minimal' });
  return r.ok || r.status === 409;
}
const updateRow = (s, p) => sbFetch(`/rest/v1/gera_saku_users?user_id=eq.${encodeURIComponent(s.userId)}`, {
  method: 'PATCH', token: s.token, headers: { Prefer: 'return=minimal' },
  body: JSON.stringify({ business_name: p.businessName, owner_name: p.ownerName, whatsapp: p.whatsapp }),
});
/* is_pro hanya bisa diubah server lewat fungsi ini, setelah kode diverifikasi ulang */
async function serverActivate(s, key) {
  const r = await post('/rest/v1/rpc/gera_saku_activate', { p_key: key }, s.token);
  if (!r.ok) throw new Error(errText(r));
  return r.json; // tanggal kedaluwarsa, atau null jika kode ditolak
}
const HEALED = new Set(); // sekali per sesi aplikasi per akun
const addDays = (current) => new Date(Math.max(Date.now(), new Date(current || 0).getTime()) + 30 * DAY).toISOString();

/* ───────────────────────── File helpers ───────────────────────── */
function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
/* Kompres gambar agar localStorage tidak cepat penuh */
const readImage = (file, max = 600) => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(file), i = new Image();
  i.onload = () => {
    const s = Math.min(1, max / Math.max(i.width, i.height)), c = document.createElement('canvas');
    c.width = Math.round(i.width * s); c.height = Math.round(i.height * s);
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url); resolve(c.toDataURL('image/jpeg', 0.82));
  };
  i.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Bukan gambar')); };
  i.src = url;
});
const readBackup = async (file) => {
  const raw = JSON.parse(await file.text());
  if (!looksLikeBackup(raw)) throw new Error('bukan cadangan');
  return { next: migrate(raw), username: str(raw.username) };
};
const csvCell = (v) => {
  let s = String(v ?? '');
  if (typeof v === 'string' && /^[=+\-@]/.test(s)) s = "'" + s; // cegah formula injection di Excel
  return `"${s.replace(/"/g, '""')}"`;
};

/* ───────────────────────── UI dasar ───────────────────────── */
function Logo({ size = 36, src = '/logo.png' }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [src]);
  return broken
    ? <Store size={size} className="shrink-0 text-[var(--text)]" aria-label="Gera Saku" />
    : <img src={src} alt="Gera Saku" style={{ width: size, height: size }} className="shrink-0 object-contain" onError={() => setBroken(true)} />;
}
const Ctx = createContext(null);
const useApp = () => useContext(Ctx);

const inputCls = 'w-full appearance-none rounded-xl border border-[var(--line)] bg-[var(--field)] text-[var(--text)] px-3 py-2.5 text-sm tabular-nums outline-none placeholder:text-[var(--muted)] focus:border-[var(--accent)]';
const cardCls = 'rounded-xl border border-[var(--line)] bg-[var(--card)] p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]';

function Btn({ children, variant = 'primary', className = '', ...props }) {
  const v = {
    primary: 'bg-[var(--accent)] text-[var(--on-accent)]',
    ghost: 'border border-[var(--line)] bg-[var(--card)] text-[var(--text)]',
    danger: 'bg-red-500 text-white',
  }[variant];
  return <button type="button" {...props} className={`inline-flex items-center justify-center gap-1.5 min-h-11 rounded-xl px-3 py-2.5 text-sm font-semibold active:scale-[0.98] transition-all duration-150 disabled:opacity-40 ${v} ${className}`}>{children}</button>;
}
const Field = ({ label, children }) => <label className="block text-xs font-semibold text-[var(--muted)] space-y-1"><span>{label}</span>{children}</label>;
function PasswordInput(props) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={show ? 'text' : 'password'} className="pr-12" />
      <button type="button" aria-label={show ? 'Sembunyikan sandi' : 'Tampilkan sandi'} aria-pressed={show} onClick={() => setShow((v) => !v)} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-[var(--muted)]">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
    </div>
  );
}
const Input = (props) => <input {...props} className={`${inputCls} ${props.className || ''}`} />;
const Money = ({ value, onChange, ...props }) => <Input type="number" inputMode="numeric" min="0" value={value} onChange={(e) => onChange(e.target.value)} {...props} />;
const ProBadge = () => <span className="whitespace-nowrap rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-bold text-slate-900">🔒 PRO</span>;
const Empty = ({ icon: Icon, title, hint }) => (
  <div className="flex flex-col items-center gap-1 rounded-xl border border-dashed border-[var(--line)] px-4 py-8 text-center">
    <Icon size={28} className="text-[var(--muted)]" />
    <p className="text-sm font-semibold">{title}</p>
    <p className="text-xs text-[var(--muted)]">{hint}</p>
  </div>
);
function Modal({ title, onClose, children, z = 'z-40' }) {
  return (
    <div className={`fixed inset-0 ${z} flex items-end justify-center bg-black/50 md:items-center md:p-6`} onClick={onClose}>
      <div role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()} className="flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-2xl border-t border-[var(--line)] md:max-w-lg md:rounded-2xl md:border bg-[var(--card)] text-[var(--text)]">
        <div className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-[var(--muted)] opacity-30 md:hidden" />
        <div className="flex items-center justify-between px-5 py-3">
          <h3 className="font-bold tracking-tight">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Tutup"><X size={20} /></button>
        </div>
        <div className="space-y-3 overflow-y-auto px-5 pb-6">{children}</div>
      </div>
    </div>
  );
}
function FileBtn({ accept, onFile, children, className = '', locked, onLocked }) {
  const ref = useRef(null);
  return (
    <>
      <Btn variant="ghost" className={className} onClick={() => (locked ? onLocked() : ref.current.click())}>{children}{locked && <ProBadge />}</Btn>
      <input ref={ref} type="file" accept={accept} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f); }} />
    </>
  );
}

/* ───────────────────────── Dokumen cetak ───────────────────────── */
function DocHeader({ data, title }) {
  const b = data.customBranding;
  return (
    <div style={{ textAlign: 'center', marginBottom: 12 }}>
      {proActive(data) && b.logo && <img src={b.logo} alt="" style={{ height: 64, margin: '0 auto 6px' }} />}
      <div style={{ fontSize: 18, fontWeight: 800 }}>{data.profile.businessName}</div>
      <div>WA {data.profile.whatsapp || '-'}</div>
      <div style={{ fontWeight: 700, marginTop: 6 }}>{title}</div>
    </div>
  );
}
const Watermark = ({ data }) => (proActive(data) ? null : <div style={{ textAlign: 'center', marginTop: 16, fontSize: 10, color: '#666' }}>{WATERMARK}</div>);
function Table({ head, rows }) {
  const cell = { border: '1px solid #bbb', padding: '4px 6px', textAlign: 'left', verticalAlign: 'top' };
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', margin: '8px 0' }}>
      <thead><tr>{head.map((h) => <th key={h} style={cell}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} style={cell}>{c}</td>)}</tr>)}</tbody>
    </table>
  );
}
/* Diskon tidak disimpan terpisah: total transaksi sudah final, selisih terhadap harga item = diskon (ikut tersinkron tanpa kolom baru) */
const subtotalOf = (t) => t.items.reduce((s, i) => s + i.qty * i.price, 0);
const discountOf = (t) => Math.max(0, subtotalOf(t) - t.total);
const Receipt = ({ data, trx }) => (
  <div style={{ maxWidth: 300, margin: '0 auto' }}>
    <DocHeader data={data} title="STRUK PEMBAYARAN" />
    <div>{fmtDate(trx.date)} · Kasir: {trx.cashier}</div>
    <Table head={['Item', 'Qty', 'Total']} rows={trx.items.map((i) => [i.name, i.qty, rp(i.qty * i.price)])} />
    {discountOf(trx) > 0 && <><div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Subtotal</span><span>{rp(subtotalOf(trx))}</span></div><div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Diskon</span><span>-{rp(discountOf(trx))}</span></div></>}
    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}><span>TOTAL ({trx.method})</span><span>{rp(trx.total)}</span></div>
    <div style={{ textAlign: 'center', marginTop: 12 }}>{proActive(data) ? data.customBranding.receiptGreeting : 'Terima kasih sudah belanja!'}</div>
    <Watermark data={data} />
  </div>
);
const InvoiceDoc = ({ data, inv }) => (
  <div>
    <DocHeader data={data} title={`${inv.quote ? 'PENAWARAN' : 'INVOICE'} ${inv.number}`} />
    <div>Kepada: <b>{inv.customer}</b> {inv.whatsapp && `(${inv.whatsapp})`}</div>
    <div>Tanggal: {fmtDate(inv.date)}</div>
    {!inv.quote && <div>Status: <b>{inv.paid ? 'LUNAS' : 'BELUM LUNAS'}</b></div>}
    <Table head={['Item', 'Qty', 'Harga', 'Subtotal']} rows={inv.items.map((i) => [i.name, i.qty, rp(i.price), rp(i.qty * i.price)])} />
    <div style={{ textAlign: 'right', fontSize: 16, fontWeight: 800 }}>Total: {rp(inv.total)}</div>
    {!inv.paid && inv.dp > 0 && <div style={{ textAlign: 'right' }}>Dibayar {rp(inv.dp)} · Sisa {rp(inv.total - inv.dp)}</div>}
    {!inv.paid && data.profile.bankAccount && <div style={{ marginTop: 8 }}>Pembayaran ke: {data.profile.bankAccount}</div>}
    {inv.note && <div style={{ marginTop: 8 }}>Catatan: {inv.note}</div>}
    {proActive(data) && data.customBranding.invoiceNote && <div style={{ marginTop: 8 }}>{data.customBranding.invoiceNote}</div>}
    <Watermark data={data} />
  </div>
);

/* ───────────────────────── Sinkron multi-perangkat (transaksi, arus kas, log) ───────────────────────── */
const parseJson = (v) => { try { return typeof v === 'string' ? JSON.parse(v) : v; } catch { return null; } };
const SYNC = [
  {
    key: 'transactions', table: 'gera_saku_transactions',
    toRow: (t) => ({ id: t.id, created_at: iso(t.date), cashier: t.cashier, items: t.items, total: t.total, method: t.method, shift_id: t.shiftId, voided: t.voided, void_reason: t.voidReason }),
    fromRow: (r) => ({ id: str(r.id), date: iso(r.created_at), cashier: str(r.cashier), items: arr(parseJson(r.items)), total: num(r.total), method: str(r.method, 'Tunai'), shiftId: str(r.shift_id), voided: r.voided === true, voidReason: str(r.void_reason) }),
  },
  {
    key: 'cashflow', table: 'gera_saku_cashflow',
    toRow: (c) => ({ id: c.id, created_at: iso(c.date), type: c.type, amount: c.amount, hpp: c.hpp, note: c.note, method: c.method, source: c.source, ref_id: c.refId }),
    fromRow: (r) => ({ id: str(r.id), date: iso(r.created_at), type: r.type === 'out' ? 'out' : 'in', amount: num(r.amount), hpp: num(r.hpp), note: str(r.note), method: str(r.method, 'Tunai'), source: str(r.source, 'manual'), refId: str(r.ref_id) }),
  },
  {
    key: 'logs', table: 'gera_saku_logs',
    toRow: (l) => ({ id: l.id, created_at: iso(l.date), cashier: l.cashier, action: l.action, item: l.item, amount: l.amount, reason: l.reason }),
    fromRow: (r) => ({ id: str(r.id), date: iso(r.created_at), cashier: str(r.cashier), action: str(r.action), item: str(r.item), amount: num(r.amount), reason: str(r.reason) }),
  },
];
// Urutan kunci jsonb tidak dijaga Postgres, jadi bandingkan lewat bentuk kanonik
const canon = (v) => (Array.isArray(v) ? `[${v.map(canon)}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canon(v[k])}`)}}` : JSON.stringify(v));
// shortcut: hash 32-bit cukup untuk mendeteksi perubahan baris; tabrakan (sangat jarang) = satu perubahan tidak terkirim, naikkan ke hash lebih panjang bila perlu
const h32 = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
const sigCache = new WeakMap();
const sigOf = (spec, row) => { let h = sigCache.get(row); if (h === undefined || h.spec !== spec) { h = { spec, v: h32(canon(spec.toRow(row))) }; sigCache.set(row, h); } return h.v; };
/* Data master per cabang (menu, kategori, piutang, invoice, target, profil usaha). Foto menu & logo tidak ikut agar hemat kuota. */
const masterOf = (d) => ({
  profile: { businessName: d.profile.businessName, ownerName: d.profile.ownerName, whatsapp: d.profile.whatsapp, bankAccount: d.profile.bankAccount, shopWhatsapp: d.profile.shopWhatsapp },
  categories: d.categories, products: d.products.map(({ image, ...p }) => p), receivables: d.receivables, invoices: d.invoices, target: d.target,
  brand: { receiptGreeting: d.customBranding.receiptGreeting, invoiceNote: d.customBranding.invoiceNote, accent: d.customBranding.accent },
});
const sigMaster = (d) => h32(JSON.stringify(masterOf(d)));
const applyMaster = (d, m) => {
  const o = obj(m), local = new Map(d.products.map((p) => [p.id, p.image]));
  const out = migrate({
    ...d, ...o, profile: { ...d.profile, ...obj(o.profile) },
    products: arr(o.products).map((p) => ({ ...p, image: local.get(p.id) || '' })),
    customBranding: { ...d.customBranding, ...obj(o.brand) },
  });
  if (d.forcePro !== undefined) out.forcePro = d.forcePro; // QA switcher tetap lokal
  return out;
};
const byNewest = (a, b) => new Date(b.date) - new Date(a.date);
const chunks = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));
const syncMapKey = (userId, branch = 'main') => `gera_saku_sync_${userId}${branch === 'main' ? '' : `_${branch}`}`;

async function pullTable(s, spec) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const r = await sbFetch(`/rest/v1/${spec.table}?select=*${s.bc ? `&branch_id=eq.${encodeURIComponent(s.branch)}` : ''}&order=created_at.desc,id.asc&limit=1000&offset=${from}`, { token: s.token });
    if (!r.ok) throw new Error(errText(r));
    rows.push(...r.json);
    if (r.json.length < 1000) break;
  }
  return rows.map(spec.fromRow);
}
/* Gabung data server ke data lokal. `known` = baris yang pernah tersinkron di perangkat ini. */
function mergeRows(spec, local, server, known) {
  const out = new Map(server.map((r) => [r.id, r]));
  for (const l of local) {
    if (out.has(l.id)) { if (known[l.id] !== undefined && known[l.id] !== sigOf(spec, l)) out.set(l.id, l); } // perubahan lokal belum terkirim menang
    else if (known[l.id] === undefined) out.set(l.id, l); // belum pernah terkirim: pertahankan, nanti diunggah
    // pernah tersinkron tapi sudah tidak ada di server: dihapus dari perangkat lain
  }
  return [...out.values()].sort(byNewest);
}
async function pushTable(s, spec, local, map) {
  const ids = new Set(local.map((r) => r.id));
  const up = local.filter((r) => map[r.id] !== sigOf(spec, r));
  const del = Object.keys(map).filter((id) => !ids.has(id));
  for (const part of chunks(up, 200)) {
    const r = await sbFetch(`/rest/v1/${spec.table}?on_conflict=store_id,id`, {
      method: 'POST', token: s.token, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(part.map((row) => ({ store_id: s.userId, ...(s.bc ? { branch_id: s.branch } : {}), ...spec.toRow(row) }))),
    });
    if (!r.ok) throw new Error(errText(r));
    part.forEach((row) => { map[row.id] = sigOf(spec, row); });
  }
  for (const part of chunks(del, 100)) {
    const list = part.map((id) => `"${id.replace(/"/g, '\\"')}"`).join(',');
    const r = await sbFetch(`/rest/v1/${spec.table}?store_id=eq.${s.userId}&id=in.(${encodeURIComponent(list)})`, { method: 'DELETE', token: s.token, headers: { Prefer: 'return=minimal' } });
    if (!r.ok) throw new Error(errText(r));
    part.forEach((id) => { delete map[id]; });
  }
}

/* ───────────────────────── Keamanan & monetisasi ───────────────────────── */
function VoidModal({ request, onCancel }) {
  const [reason, setReason] = useState('');
  const submit = (r) => { if (r.trim().length >= 3) request.apply(r.trim()); };
  return (
    <Modal title="Alasan Pembatalan / Void" onClose={onCancel} z="z-50">
      <p className="text-sm">{request.action}: <b>{request.item}</b> ({rp(request.amount)})</p>
      <div className="grid gap-2">
        {['Salah Input Kasir', 'Pembeli Batal', 'Stok Habis'].map((r) => <Btn key={r} variant="ghost" onClick={() => submit(r)}>{r}</Btn>)}
      </div>
      <Field label="Alasan Wajib (min. 3 karakter)"><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Tulis alasan…" /></Field>
      <Btn variant="danger" className="w-full" disabled={reason.trim().length < 3} onClick={() => submit(reason)}>Proses Void</Btn>
    </Modal>
  );
}

/* ---------- Pemilihan mode, OTP Kasir, cabang ---------- */
const OTP_WINDOW = 5 * 60 * 1000;
const fmtClock = (ms) => { const t = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

function ModeSelect({ onOwner, onKasir }) {
  const { data, account, rpc, cloud, branch, branches, isDemo, logout } = useApp();
  const [view, setView] = useState('pick'); // pick | owner | kasir
  const [pin, setPin] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [asked, setAsked] = useState(0);
  const [busy, setBusy] = useState(false);
  const [who, setWho] = useState('');
  const [, tick] = useState(0);
  useEffect(() => { if (!asked) return undefined; const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t); }, [asked]);
  const left = asked ? asked + OTP_WINDOW - Date.now() : 0;
  const shop = data.profile.businessName + (branch !== 'main' ? ` · ${branches.find((b) => b.id === branch)?.name || ''}` : '');
  const typePin = async (v) => {
    const clean = v.replace(/\D/g, '').slice(0, 4);
    setPin(clean); setError('');
    if (clean.length === 4) {
      if (await pinOk(data.profile, account, clean)) onOwner();
      else { setError('PIN salah'); setPin(''); }
    }
  };
  const request = async () => {
    setBusy(true); setError('');
    try {
      const r = await rpc('gera_saku_otp_request', { p_branch: branch, p_who: who.trim().slice(0, 40) });
      if (!r.ok) throw new Error(/Terlalu banyak/.test(str(r.json?.message)) ? 'Terlalu banyak permintaan. Tunggu beberapa menit.' : /PGRST202|404/.test(errText(r)) ? 'OTP belum aktif di server (jalankan supabase-cabang.sql)' : 'Gagal meminta OTP');
      setAsked(Date.now());
      return true;
    } catch (e) { setError(e instanceof TypeError ? 'Butuh koneksi internet untuk meminta OTP' : e.message); return false; }
    finally { setBusy(false); }
  };
  const ping = async (number) => {
    if (waNumber(number).length < 10) return setError('Nomor WhatsApp belum diisi di Profil Owner');
    if (!asked && !(await request())) return;
    openWa(number, `Halo Owner ${shop}, kasir ${who.trim() || ''} minta kode OTP Mode Kasir (berlaku 5 menit). Mohon bacakan kode dari menu Profil > Permintaan OTP Kasir.`.replace('kasir  minta', 'kasir minta'));
  };
  const verify = async () => {
    setBusy(true); setError('');
    try {
      const r = await rpc('gera_saku_otp_verify', { p_code: code });
      if (r.ok && r.json === true) onKasir();
      else setError('Kode salah atau kedaluwarsa');
    } catch { setError('Butuh koneksi internet untuk verifikasi OTP'); }
    setBusy(false);
  };
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-3 overflow-y-auto p-6">
      <div className="text-center">
        <h1 className="text-xl font-bold">{shop}</h1>
        <p className="text-sm text-[var(--muted)]">Pilih cara masuk</p>
      </div>
      {view === 'pick' && (
        <>
          <button type="button" onClick={() => setView('owner')} className={`${cardCls} w-full text-left`}>
            <p className="font-bold">Mode Owner</p><p className="text-xs text-[var(--muted)]">Semua fitur: laporan, menu, pengaturan. Pakai PIN.</p>
          </button>
          <button type="button" onClick={() => (cloud ? setView('kasir') : onKasir())} className={`${cardCls} w-full text-left`}>
            <p className="font-bold">Mode Kasir</p><p className="text-xs text-[var(--muted)]">Hanya jualan. {cloud ? 'Pakai kode OTP dari Owner.' : 'Tanpa OTP (akun lokal).'}</p>
          </button>
          {!isDemo && <button type="button" className="text-xs underline text-[var(--muted)]" onClick={logout}>Keluar akun</button>}
        </>
      )}
      {view === 'owner' && (
        <div className={`${cardCls} space-y-3`}>
          <Field label="PIN Owner"><Input type="password" inputMode="numeric" autoFocus value={pin} onChange={(e) => typePin(e.target.value)} className="text-center text-2xl tracking-[0.6em]" aria-label="PIN Owner" /></Field>
          {error && <p className="text-center text-sm text-red-500">{error}</p>}
          <Btn variant="ghost" className="w-full" onClick={() => { setView('pick'); setError(''); setPin(''); }}>Kembali</Btn>
        </div>
      )}
      {view === 'kasir' && (
        <div className={`${cardCls} space-y-3`}>
          <Field label="Nama kasir (opsional)"><Input value={who} maxLength={40} onChange={(e) => setWho(e.target.value)} /></Field>
          <Btn className="w-full" disabled={busy} onClick={() => ping(data.profile.whatsapp)}><MessageCircle size={16} />Minta OTP ke WhatsApp Owner</Btn>
          {waNumber(data.profile.shopWhatsapp).length >= 10 && <Btn variant="ghost" className="w-full" disabled={busy} onClick={() => ping(data.profile.shopWhatsapp)}>Minta lewat WhatsApp Toko</Btn>}
          <p className="text-xs text-[var(--muted)]">Owner membuka Profil, lalu membacakan kode 6 digit. Kode berlaku 5 menit, sekali pakai.{asked && left > 0 ? ` Sisa ${fmtClock(left)}.` : ''}</p>
          <Field label="Kode OTP"><Input inputMode="numeric" maxLength={6} value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, '')); setError(''); }} className="text-center text-2xl tracking-[0.4em]" aria-label="Kode OTP" /></Field>
          {error && <p className="text-sm text-red-500">{error}</p>}
          <Btn className="w-full" disabled={busy || code.length !== 6} onClick={verify}>Masuk Mode Kasir</Btn>
          <Btn variant="ghost" className="w-full" onClick={() => { setView('pick'); setError(''); setCode(''); }}>Kembali</Btn>
        </div>
      )}
    </div>
  );
}

/* Owner melihat kode OTP yang diminta kasir (butuh PIN ulang) */
/* Pilih outlet untuk shift kasir (hanya Pro aktif dengan cabang) */
function BranchPick({ onDone }) {
  const { data, branch, branches, switchBranch, account } = useApp();
  const rows = [{ id: 'main', name: mainName(data, branch, account) }, ...branches];
  const open = (id) => (id === branch ? data.shift : loadData(dataKey(account, id))?.shift);
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-3 overflow-y-auto p-6">
      <div className="text-center"><h1 className="text-xl font-bold">Jaga cabang mana?</h1><p className="text-sm text-[var(--muted)]">Transaksi shift ini tercatat di cabang yang dipilih.</p></div>
      {rows.map((b) => (
        <button key={b.id} type="button" onClick={() => { switchBranch(b.id); onDone(); }} className={`${cardCls} w-full text-left`}>
          <p className="font-bold">{b.name}{b.id === 'main' ? ' (utama)' : ''}</p>
          {open(b.id) && <p className="text-xs text-[var(--muted)]">Shift berjalan: {open(b.id).cashier}</p>}
        </button>
      ))}
    </div>
  );
}

function OtpPeek() {
  const { data, account, rpc, toast, cloud } = useApp();
  const [open, setOpen] = useState(false);
  const [pin, setPin] = useState('');
  const [res, setRes] = useState(null);
  const [, tick] = useState(0);
  useEffect(() => { if (!res) return undefined; const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t); }, [res]);
  if (!cloud) return null;
  const left = res?.expires ? new Date(res.expires).getTime() - Date.now() : 0;
  const look = async (v) => {
    const clean = v.replace(/\D/g, '').slice(0, 4);
    setPin(clean);
    if (clean.length !== 4) return;
    if (!(await pinOk(data.profile, account, clean))) { setPin(''); return toast('PIN salah'); }
    try {
      const hash = await pinHashOf(account, clean);
      const r = await rpc('gera_saku_otp_peek', { p_pin_hash: hash });
      const row = Array.isArray(r.json) ? r.json[0] : r.json;
      if (!r.ok) throw new Error('x');
      setRes(row?.code ? { code: row.code, expires: row.expires_at, who: str(row.who) } : { none: true });
    } catch { toast('Gagal mengambil OTP. Cek koneksi & supabase-cabang.sql'); }
    setPin('');
  };
  return (
    <div className={`${cardCls} space-y-2`}>
      <p className="text-sm font-bold">Permintaan OTP Kasir</p>
      {!open ? <Btn variant="ghost" className="w-full" onClick={() => setOpen(true)}>Lihat Kode OTP</Btn> : (
        <>
          {!res && <Field label="Masukkan ulang PIN Owner"><Input type="password" inputMode="numeric" maxLength={4} value={pin} onChange={(e) => look(e.target.value)} aria-label="PIN untuk lihat OTP" /></Field>}
          {res?.none && <p className="text-sm text-[var(--muted)]">Tidak ada permintaan OTP aktif.</p>}
          {res?.code && (left > 0
            ? <div className="text-center"><p className="text-3xl font-bold tracking-[0.3em]" data-testid="otp-code">{res.code}</p><p className="text-xs text-[var(--muted)]">{res.who ? `Diminta oleh ${res.who} · ` : ''}sisa {fmtClock(left)}</p></div>
            : <p className="text-sm text-[var(--muted)]">Kode sudah kedaluwarsa.</p>)}
          {res && <Btn variant="ghost" className="w-full" onClick={() => { setRes(null); setOpen(false); }}>Tutup</Btn>}
        </>
      )}
    </div>
  );
}

function BranchCard() {
  const { branch, branches, slotMax, slotUsed, switchBranch, addBranch, removeBranch, isPro, openUpgrade, data, toast, cloud, account } = useApp();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const full = slotUsed >= slotMax;
  const add = async () => {
    setBusy(true); setError('');
    const err = await addBranch(name);
    setBusy(false);
    if (err) return setError(err);
    setName(''); toast('Cabang ditambahkan');
  };
  const rows = [{ id: 'main', name: `${mainName(data, branch, account)} (utama)` }, ...branches];
  return (
    <div className={`${cardCls} space-y-2`}>
      <div className="flex items-center justify-between"><p className="text-sm font-bold">Toko & Cabang</p><span className="text-xs font-bold" data-testid="slot-usage">Slot {slotUsed}/{slotMax}</span></div>
      {isPro && extraActive(data) > 0 && <p className="text-xs text-[var(--muted)]">Termasuk {extraActive(data)} slot tambahan s/d {fmtDay(data.extraSlots.until)}.</p>}
      {rows.map((b) => (
        <div key={b.id} className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-sm">{b.name}</span>
          {b.id === branch ? <span className="text-xs font-bold text-[var(--muted)]">Aktif</span> : <Btn variant="ghost" onClick={() => switchBranch(b.id)}>Buka</Btn>}
          {b.id !== 'main' && <button type="button" aria-label={`Hapus ${b.name}`} className="p-2 text-red-500" onClick={() => window.confirm(`Hapus cabang "${b.name}" dari perangkat ini? Data di server tidak dihapus.`) && removeBranch(b.id)}><Trash2 size={14} /></button>}
        </div>
      ))}
      {full ? (
        <div className="space-y-2">
          <p className="text-xs text-[var(--muted)]">{isPro ? `Slot penuh. Hapus satu cabang atau beli slot tambahan ${rp(SLOT_ADDON_PRICE)} / slot / 30 hari.` : `Paket Free hanya toko utama. Upgrade Juragan Pro untuk ${SLOT_PRO} slot cabang. Jika Pro berakhir, cabang tetap ada tetapi tidak bisa menambah.`}</p>
          {!isPro && <Btn className="w-full" onClick={openUpgrade}>Upgrade / Perpanjang</Btn>}
          {isPro && <Btn className="w-full" onClick={() => openWa(ADMIN_WA, `Halo Admin Gera Saku, saya mau tambah slot cabang (${rp(SLOT_ADDON_PRICE)}/slot/30 hari).\nUsername: ${account}\nUsaha: ${data.profile.businessName}\nJumlah slot: `)}><MessageCircle size={16} />Beli Slot Tambahan via WA</Btn>}
        </div>
      ) : (
        <div className="space-y-2">
          <Field label="Nama cabang baru"><Input value={name} maxLength={60} onChange={(e) => { setName(e.target.value); setError(''); }} /></Field>
          <Btn className="w-full" disabled={busy || !name.trim()} onClick={add}>Tambah Cabang</Btn>
        </div>
      )}
      {error && <p className="text-sm text-red-500">{error}</p>}
      {!cloud && <p className="text-xs text-[var(--muted)]">Akun lokal: cabang hanya tersimpan di perangkat ini.</p>}
    </div>
  );
}

function PinModal({ onClose, onSuccess }) {
  const { data, update, toast, account } = useApp();
  const [pin, setPin] = useState('');
  const [help, setHelp] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const type = async (v) => {
    const clean = v.replace(/\D/g, '').slice(0, 4);
    setPin(clean); setError('');
    if (clean.length === 4) {
      if (await pinOk(data.profile, account, clean)) onSuccess();
      else { setError('PIN salah'); setPin(''); }
    }
  };
  const reset = async () => {
    if (code.trim().toUpperCase() !== (await resetCodeFor(account))) return setError('Kode reset tidak valid');
    const pinHash = await pinHashOf(account, '0000');
    update((d) => ({ ...d, profile: { ...d.profile, ownerPin: '0000', pinHash, pinDirty: true } }));
    toast('PIN Owner di-reset ke 0000. Segera ganti di Profil.');
    setHelp(false); setError(''); setCode('');
  };
  return (
    <Modal title={help ? 'Lupa PIN Owner' : 'Masukkan PIN Owner'} onClose={onClose} z="z-50">
      {!help ? (
        <>
          <Input type="password" inputMode="numeric" autoFocus value={pin} onChange={(e) => type(e.target.value)} className="text-center text-2xl tracking-[0.6em]" aria-label="PIN Owner" />
          {error && <p className="text-center text-sm text-red-500">{error}</p>}
          <button type="button" className="w-full text-xs underline text-[var(--muted)]" onClick={() => { setHelp(true); setError(''); }}>Lupa PIN Owner?</button>
        </>
      ) : (
        <>
          <Btn className="w-full" onClick={() => openWa(ADMIN_WA, `Halo Admin Gera Saku, saya lupa PIN Owner.\nUsername: ${account}\nUsaha: ${data.profile.businessName}`)}><MessageCircle size={16} />Minta Kode Reset ke Admin via WA</Btn>
          <Field label="Kode Reset Admin (RST-...)"><Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="RST-XXXX" /></Field>
          {error && <p className="text-sm text-red-500">{error}</p>}
          <Btn variant="ghost" className="w-full" onClick={reset}>Reset PIN ke 0000</Btn>
        </>
      )}
    </Modal>
  );
}

/* Sisa kuota promo dari server (fungsi gera_saku_promo_left). null = belum/tidak tersedia -> tidak menjanjikan harga apa pun */
let promoCache = { at: 0, left: null };
function usePromoLeft() {
  const [left, setLeft] = useState(promoCache.left);
  useEffect(() => {
    if (!SB_READY || Date.now() - promoCache.at < 600000) return undefined; // cache 10 menit: hemat query
    let alive = true;
    sbFetch('/rest/v1/rpc/gera_saku_promo_left', { method: 'POST', body: '{}' }).then((r) => {
      const n = Number(r.json);
      if (!r.ok || r.json === null || !Number.isFinite(n)) return;
      promoCache = { at: Date.now(), left: Math.min(PROMO_TOTAL, Math.max(0, n)) };
      if (alive) setLeft(promoCache.left);
    }).catch(() => {});
    return () => { alive = false; };
  }, []);
  return left;
}
const priceOf = (left) => (left == null ? '' : left > 0 ? PRICE_PROMO : PRICE_NORMAL);
const renewMessage = (account, business, left) => `Halo Admin Gera Saku, saya mau aktivasi / perpanjang Juragan Pro ${left == null ? '(mohon info harga terbaru)' : `(${left > 0 ? 'promo ' : ''}${priceOf(left)}/bulan)`} untuk Username: ${account} — Usaha: ${business}`;

function UpgradeModal({ onClose }) {
  const { data, account, activate } = useApp();
  const [key, setKey] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const left = usePromoLeft();
  const submit = async () => {
    setBusy(true);
    const problem = await activate(key);
    setBusy(false);
    if (problem) setError(problem); else onClose();
  };
  return (
    <Modal title="Upgrade Juragan Pro" onClose={onClose} z="z-50">
      <div className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-4">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold text-[var(--muted)]">Juragan Pro</p>
          {left != null && <span className="rounded-md bg-[var(--text)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--card)]">{left > 0 ? `Promo ${PROMO_TOTAL} Toko · sisa ${left}` : `Kuota promo ${PROMO_TOTAL} toko penuh`}</span>}
        </div>
        {left == null
          ? <p className="text-sm font-semibold">Harga terbaru dikonfirmasi lewat WhatsApp</p>
          : <p className="text-2xl font-bold tracking-tight tabular-nums">{priceOf(left)} <span className="text-sm">/ Bulan (30 Hari)</span></p>}
      </div>
      <ul className="space-y-1 text-sm">
        {['Kategori & menu tanpa batas', 'Foto QRIS toko di kasir', 'Foto produk', 'Export Excel & cetak laporan PDF', 'Tagih piutang 1-klik via WA', 'Simulasi harga aplikasi online', 'Progress BEP harian', 'Logo usaha, salam struk, warna tema & tanpa watermark'].map((x) => (
          <li key={x} className="flex items-center gap-2"><Check size={14} />{x}</li>
        ))}
      </ul>
      <Btn className="w-full !py-3.5" onClick={() => openWa(ADMIN_WA, renewMessage(account, data.profile.businessName, left))}><MessageCircle size={16} />Aktivasi / Perpanjang via WhatsApp</Btn>
      <Field label="Masukkan License Key (GERAPRO-...)"><Input value={key} onChange={(e) => { setKey(e.target.value); setError(''); }} placeholder="GERAPRO-YYMM-XXXX-XXXX" /></Field>
      {error && <p className="text-sm text-red-500">{error}</p>}
      <Btn variant="ghost" className="w-full" disabled={busy || !key.trim()} onClick={submit}>{busy ? 'Memeriksa…' : 'Aktifkan'}</Btn>
    </Modal>
  );
}

function HelpModal({ onClose, onSecret }) {
  const guide = [
    ['Buka shift', 'Beranda → Buka Mode Kasir → isi Nama Kasir & Modal Awal Laci.'],
    ['Hitung HPP & BEP', 'Tab HPP → buat kategori → tambah menu beserta bahan bakunya. Segmen Balik Modal menghitung target porsi harian.'],
    ['Pindah HP', 'Di HP lama: Profil → Simpan Cadangan Data. Di HP baru: masuk akun yang sama → Profil → Pulihkan Data Toko.'],
    ['Kunci kasir', 'Profil → Kunci Layar ke Mode Kasir. Karyawan hanya bisa jualan.'],
  ];
  return (
    <Modal title="Dokumentasi & Support" onClose={onClose}>
      {guide.map(([t, d]) => <div key={t} className={cardCls}><p className="text-sm font-bold">{t}</p><p className="text-xs text-[var(--muted)]">{d}</p></div>)}
      <Btn className="w-full" onClick={() => openWa(ADMIN_WA, 'Halo Admin Gera Saku, saya butuh bantuan.')}><MessageCircle size={16} />WhatsApp Support</Btn>
      <p className="text-center"><SecretTag onUnlock={onSecret} /></p>
    </Modal>
  );
}

/* ───────────────────────── Developer Console ───────────────────────── */
function DevConsole({ data, update, toast, onClose }) {
  const [ok, setOk] = useState(false);
  const [pin, setPin] = useState('');
  const [licUser, setLicUser] = useState('');
  const [period, setPeriod] = useState(yymm(0));
  const [license, setLicense] = useState('');
  const [rstUser, setRstUser] = useState('');
  const [rst, setRst] = useState('');
  const [status, setStatus] = useState(SB_READY ? 'Mengecek…' : 'Offline Fallback (env belum diisi)');
  useEffect(() => {
    if (!ok || !SB_READY) return;
    sbFetch('/rest/v1/gera_saku_users?select=user_id&limit=1')
      .then((r) => setStatus(r.ok ? 'Connected' : `Offline Fallback (HTTP ${r.status}: ${errText(r).trim()})`))
      .catch(() => setStatus('Offline Fallback (jaringan)'));
  }, [ok]);
  useEffect(() => { const u = normUser(licUser); if (u) licenseFor(u, period).then(setLicense); else setLicense(''); }, [licUser, period]);
  useEffect(() => { const u = normUser(rstUser); if (u) resetCodeFor(u).then(setRst); else setRst(''); }, [rstUser]);

  if (!ok) {
    return (
      <Modal title="PIN Developer" onClose={onClose} z="z-[60]">
        <Input type="password" inputMode="numeric" autoFocus value={pin} aria-label="PIN Developer"
          onChange={(e) => { const v = e.target.value; setPin(v); if (v === DEV_PIN) setOk(true); }} className="text-center text-xl tracking-[0.4em]" />
      </Modal>
    );
  }
  const copy = (t) => navigator.clipboard?.writeText(t).then(() => toast('Disalin'), () => toast('Gagal menyalin'));
  let chars = 0;
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); chars += k.length + (localStorage.getItem(k) || '').length; }
  const kb = chars / 1024;
  const inject = () => {
    update((d) => {
      const trx = [], cash = [], logs = [];
      for (let i = 0; i < 20; i++) {
        const date = new Date(Date.now() - i * 5 * 3600000).toISOString(), id = uid() + i, total = 10000 + (i % 5) * 5000;
        trx.push({ id, date, cashier: 'QA', items: [{ id: id + 'i', productId: '', name: `Dummy ${i + 1}`, qty: 1, price: total, hpp: total / 2 }], total, method: 'Tunai', shiftId: '', voided: false, voidReason: '' });
        cash.push({ id: 'c' + id, date, type: 'in', amount: total, hpp: total / 2, note: `Dummy ${i + 1}`, method: 'Tunai', source: 'pos', refId: id });
        logs.push({ id: 'l' + id, date, cashier: 'QA', action: 'Void', item: `Dummy ${i + 1}`, amount: total, reason: 'Stress test' });
      }
      return { ...d, transactions: [...trx, ...d.transactions], cashflow: [...cash, ...d.cashflow], logs: [...logs, ...d.logs] };
    });
    toast('20 transaksi & log void dummy ditambahkan');
  };
  const hardReset = () => {
    if (!window.confirm('Hapus SEMUA data Gera Saku di perangkat ini? Tidak bisa dibatalkan.')) return;
    Object.keys(localStorage).filter((k) => k.startsWith('gera_saku')).forEach((k) => localStorage.removeItem(k));
    window.location.reload();
  };
  const title = 'text-sm font-bold tracking-tight';
  return (
    <Modal title="Project GERA — Developer Console" onClose={onClose} z="z-[60]">
      <section className={`${cardCls} space-y-2`}>
        <h4 className={title}>1. Monthly License Key Generator</h4>
        <Input value={licUser} onChange={(e) => setLicUser(e.target.value)} placeholder="Username pembeli" />
        <select className={inputCls} value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Periode">
          {[-1, 0, 1].map((o) => <option key={o} value={yymm(o)}>Periode {yymm(o)}</option>)}
        </select>
        {license && (
          <>
            <code className="block text-center text-sm font-bold">{license}</code>
            <div className="grid grid-cols-2 gap-2">
              <Btn variant="ghost" onClick={() => copy(license)}><Copy size={14} />Salin Kode</Btn>
              <Btn variant="ghost" onClick={() => copy(`Terima kasih! License Key Juragan Pro (30 hari) untuk username ${normUser(licUser)}: ${license}`)}>Salin Pesan WA</Btn>
            </div>
          </>
        )}
      </section>
      <section className={`${cardCls} space-y-2`}>
        <h4 className={title}>2. PIN Reset Code Generator</h4>
        <Input value={rstUser} onChange={(e) => setRstUser(e.target.value)} placeholder="Username user" />
        {rst && <Btn variant="ghost" className="w-full" onClick={() => copy(rst)}><Copy size={14} />{rst}</Btn>}
      </section>
      {!data && <p className="text-xs text-[var(--muted)]">Alat 3–4 dan Inject aktif setelah masuk ke toko.</p>}
      {data && (
        <>
          <section className={`${cardCls} space-y-2`}>
            <h4 className={title}>3. QA Mode Switcher ({proActive(data) ? 'Pro' : 'Free'})</h4>
            <div className="grid grid-cols-3 gap-2">
              <Btn variant="ghost" onClick={() => update((d) => ({ ...d, forcePro: false }))}>Force Free</Btn>
              <Btn onClick={() => update((d) => ({ ...d, forcePro: true }))}>Force Pro</Btn>
              <Btn variant="ghost" onClick={() => update(({ forcePro, ...d }) => d)}>Normal</Btn>
            </div>
          </section>
          <section className={`${cardCls} space-y-2`}>
            <h4 className={title}>4. PIN Owner Inspector</h4>
            <p className="text-sm">PIN aktif: <b>{data.profile.ownerPin}</b></p>
            <Btn variant="ghost" className="w-full" onClick={() => update((d) => ({ ...d, profile: { ...d.profile, ownerPin: '0000' } }))}>Reset ke 0000</Btn>
          </section>
        </>
      )}
      <section className={`${cardCls} space-y-2`}>
        <h4 className={title}>5. Stress-Test & Data Injector</h4>
        <Btn variant="ghost" className="w-full" disabled={!data} onClick={inject}>Inject 20 Transaksi & Log Void Dummy</Btn>
        <Btn variant="danger" className="w-full" onClick={hardReset}>Hard Reset LocalStorage</Btn>
      </section>
      <section className={`${cardCls} space-y-2`}>
        <h4 className={title}>6. Storage & Supabase Monitor</h4>
        <p className="break-words text-sm">Supabase: <b>{status}</b></p>
        <p className="text-sm tabular-nums">localStorage: {kb.toFixed(1)} KB / ±5120 KB ({((kb / 5120) * 100).toFixed(1)}%)</p>
        <Btn variant="ghost" className="w-full" onClick={() => download('gera-debug.json', JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('gera_saku') && k !== KEY_SESSION && k !== KEY_ACCOUNTS).map((k) => [k, localStorage.getItem(k)])), null, 2), 'application/json')}><Download size={14} />Download Raw Debug JSON</Btn>
      </section>
    </Modal>
  );
}

function SecretTag({ onUnlock }) {
  const ref = useRef({ n: 0, t: 0 });
  const tap = () => {
    const now = Date.now(), c = ref.current;
    c.n = now - c.t < 1500 ? c.n + 1 : 1; c.t = now;
    if (c.n >= 7) { c.n = 0; onUnlock(); }
  };
  return <span onClick={tap} className="select-none text-xs font-semibold text-[var(--muted)]">by Project GERA</span>;
}

/* ───────────────────────── Layar penuh: Mode Kasir ───────────────────────── */
const receiptText = (data, t) => `*${data.profile.businessName}*\n${fmtDate(t.date)} · Kasir ${t.cashier}\n${t.items.map((i) => `${i.qty}x ${i.name} ${rp(i.qty * i.price)}`).join('\n')}${discountOf(t) > 0 ? `\nSubtotal: ${rp(subtotalOf(t))}\nDiskon: -${rp(discountOf(t))}` : ''}\nTotal: ${rp(t.total)} (${t.method})\n${proActive(data) ? data.customBranding.receiptGreeting : `Terima kasih sudah belanja!\n_${WATERMARK}_`}`;

/* Label outlet yang sedang dijaga; nama cabang dikunci ke shift saat dibuka */
function BranchTag({ shift }) {
  const { branch, branches, data } = useApp();
  const name = shift?.branchName || (branch === 'main' ? data.profile.businessName : branches.find((b) => b.id === branch)?.name) || data.profile.businessName;
  if (!branches.length && branch === 'main') return null; // satu toko saja: tidak perlu label
  return <span data-testid="branch-tag" className="min-w-0 truncate rounded-full bg-[var(--line)] px-3 py-1 text-xs font-bold">Cabang: {name}</span>;
}

function KasirScreen({ onBack, startRecap }) {
  const { data, update, toast, askVoid, requirePro, print, isPro, branch, branches, isDemo } = useApp();
  const [view, setView] = useState('sell');
  const [cat, setCat] = useState('all');
  const [cartOpen, setCartOpen] = useState(false);
  const [pay, setPay] = useState(null);
  const [received, setReceived] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [closing, setClosing] = useState(Boolean(startRecap && data.shift && !data.cart.length));
  const [counted, setCounted] = useState('');
  const [disc, setDisc] = useState({ mode: 'rp', v: '' }); // diskon manual keranjang (belum disimpan sampai bayar)
  const [form, setForm] = useState({ cashier: '', opening: '' });
  const { shift, cart } = data;
  useEffect(() => { if (!cart.length) setDisc((x) => (x.v ? { ...x, v: '' } : x)); }, [cart.length]);
  const back = <button type="button" onClick={onBack} className="flex min-h-11 items-center gap-1 text-sm font-bold"><ChevronLeft size={18} />Beranda</button>;

  if (!shift) {
    const valid = form.cashier.trim() && form.opening !== '' && num(form.opening) >= 0;
    return (
      <>
        <header className="flex items-center border-b border-[var(--line)] bg-[var(--card)] px-4 py-2">{back}<span className="ml-auto"><BranchTag /></span></header>
        <main className="flex-1 overflow-y-auto p-4">
          <div className={`${cardCls} space-y-3`}>
            <h2 className="font-bold">Buka Shift</h2>
            <Field label="Nama Kasir"><Input value={form.cashier} onChange={(e) => setForm({ ...form, cashier: e.target.value })} /></Field>
            <Field label="Modal Awal Laci"><Money value={form.opening} onChange={(v) => setForm({ ...form, opening: v })} /></Field>
            <Btn className="w-full" disabled={!valid} onClick={() => update((d) => ({ ...d, shift: { id: uid(), cashier: form.cashier.trim(), openingCash: pos(form.opening), openedAt: new Date().toISOString(), branchId: branch, branchName: branch === 'main' ? d.profile.businessName : branches.find((b) => b.id === branch)?.name || '' } }))}><Play size={16} />Mulai Shift</Btn>
          </div>
        </main>
      </>
    );
  }

  const products = isPro ? data.products : data.products.slice(0, FREE_PRODUCTS);
  const lockedCount = data.products.length - products.length;
  const shown = products.filter((p) => cat === 'all' || p.categoryId === cat);
  const subtotal = cart.reduce((s, i) => s + i.qty * i.price, 0);
  /* diskon dibatasi 0..subtotal, jadi total akhir tidak pernah negatif */
  const pctVal = Math.min(100, num(disc.v));
  const discount = Math.min(subtotal, disc.mode === 'pct' ? Math.round((subtotal * pctVal) / 100) : num(disc.v));
  const total = subtotal - discount;
  const count = cart.reduce((s, i) => s + i.qty, 0);
  const shiftTrx = data.transactions.filter((t) => t.shiftId === shift.id);
  const cashSales = shiftTrx.filter((t) => !t.voided && t.method === 'Tunai').reduce((s, t) => s + t.total, 0);
  const expected = shift.openingCash + cashSales;
  const by = (m) => shiftTrx.filter((t) => !t.voided && t.method === m).reduce((s, t) => s + t.total, 0);
  const todays = data.transactions.filter((t) => isToday(t.date) || t.shiftId === shift.id);
  const diff = pos(counted) - expected;

  const add = (p) => update((d) => {
    const found = d.cart.find((i) => i.productId === p.id && i.price === p.price);
    return { ...d, cart: found ? d.cart.map((i) => (i === found ? { ...i, qty: i.qty + 1 } : i)) : [...d.cart, { id: uid(), productId: p.id, name: p.name, qty: 1, price: p.price, hpp: p.hpp }] };
  });
  const reduce = (item, all) => {
    const qty = all ? item.qty : 1;
    askVoid({ action: all ? 'Hapus item' : 'Kurangi item', item: `${item.name} x${qty}`, amount: item.price * qty }, (d) => ({
      ...d, cart: d.cart.map((i) => (i.id === item.id ? { ...i, qty: i.qty - qty } : i)).filter((i) => i.qty > 0),
    }));
  };
  const resetCart = () => askVoid({ action: 'Reset keranjang', item: cart.map((i) => `${i.name} x${i.qty}`).join(', '), amount: subtotal }, (d) => ({ ...d, cart: [] }));
  const voidTrx = (t) => askVoid({ action: 'Void transaksi', item: t.items.map((i) => `${i.name} x${i.qty}`).join(', '), amount: t.total }, (d, reason) => ({
    ...d,
    transactions: d.transactions.map((x) => (x.id === t.id ? { ...x, voided: true, voidReason: reason } : x)),
    cashflow: d.cashflow.filter((c) => c.refId !== t.id),
  }));

  const checkout = (method) => {
    const trx = { id: uid(), date: new Date().toISOString(), cashier: shift.cashier, items: cart, total, method, shiftId: shift.id, voided: false, voidReason: '' };
    trackMetric('transaction', total, isDemo);
    update((d) => ({
      ...d, cart: [],
      transactions: [trx, ...d.transactions],
      cashflow: [{ id: uid(), date: trx.date, type: 'in', amount: total, hpp: cart.reduce((s, i) => s + i.qty * i.hpp, 0), note: `Penjualan: ${cart.map((i) => `${i.name} x${i.qty}`).join(', ')}${discount > 0 ? ` (diskon ${rp(discount)} dari ${rp(subtotal)})` : ''}`, method, source: 'pos', refId: trx.id }, ...d.cashflow],
    }));
    setPay(null); setCartOpen(false); setReceived(''); setDisc({ mode: disc.mode, v: '' }); setReceipt(trx);
  };
  const closeShift = () => {
    // Rekap WA hanya angka omzet; modal & selisih cukup tercatat di aplikasi
    openWa(data.profile.whatsapp, `REKAP SHIFT ${data.profile.businessName}\nKasir: ${shift.cashier}\n${fmtDate(shift.openedAt)} - ${fmtDate(Date.now())}\nTransaksi: ${shiftTrx.filter((t) => !t.voided).length}\nOmzet Tunai: ${rp(cashSales)}\nOmzet QRIS: ${rp(by('QRIS'))}\nOmzet Transfer: ${rp(by('Transfer'))}\nTotal Omzet: ${rp(cashSales + by('QRIS') + by('Transfer'))}`);
    update((d) => ({
      ...d, shift: null,
      shiftHistory: [{ ...shift, closedAt: new Date().toISOString(), cashSales, expected, counted: pos(counted), diff }, ...d.shiftHistory],
      logs: [{ id: uid(), date: new Date().toISOString(), cashier: shift.cashier, action: 'Tutup shift', item: `Uang fisik ${rp(pos(counted))}`, amount: Math.abs(diff), reason: diff === 0 ? 'Kas pas' : `Selisih ${diff > 0 ? 'lebih' : 'kurang'} ${rp(Math.abs(diff))}` }, ...d.logs],
    }));
    setClosing(false); toast('Shift ditutup'); onBack();
  };

  const cartBody = (
    <>
          {cart.map((i) => (
            <div key={i.id} className="flex items-center gap-2 text-sm">
              <div className="min-w-0 flex-1"><p className="truncate font-semibold">{i.name}</p><p className="text-xs tabular-nums text-[var(--muted)]">{rp(i.price)}</p></div>
              <button type="button" aria-label="Kurangi" onClick={() => reduce(i)} className="rounded-lg border border-[var(--line)] p-1.5"><Minus size={14} /></button>
              <span className="w-6 text-center tabular-nums">{i.qty}</span>
              <button type="button" aria-label="Tambah" onClick={() => update((d) => ({ ...d, cart: d.cart.map((x) => (x.id === i.id ? { ...x, qty: x.qty + 1 } : x)) }))} className="rounded-lg border border-[var(--line)] p-1.5"><Plus size={14} /></button>
              <button type="button" aria-label="Hapus" onClick={() => reduce(i, true)} className="p-1.5 text-red-500"><Trash2 size={16} /></button>
            </div>
          ))}
          {cart.length > 0 && (
            <div className="space-y-1.5 border-t border-[var(--line)] pt-2 text-sm">
              <div className="flex justify-between tabular-nums text-[var(--muted)]"><span>Subtotal</span><span>{rp(subtotal)}</span></div>
              <div className="flex items-center gap-2">
                <span className="shrink-0 text-xs font-semibold">Diskon</span>
                <div className="flex shrink-0 overflow-hidden rounded-lg border border-[var(--line)] text-xs font-bold">
                  {[['rp', 'Rp'], ['pct', '%']].map(([m, l]) => <button type="button" key={m} aria-pressed={disc.mode === m} onClick={() => setDisc({ mode: m, v: '' })} className={`min-h-9 px-3 ${disc.mode === m ? 'bg-[var(--text)] text-[var(--card)]' : ''}`}>{l}</button>)}
                </div>
                <Input aria-label="Nilai diskon" inputMode="numeric" placeholder="0" className="min-w-0 !py-1.5 text-right" value={disc.v} onChange={(e) => setDisc({ ...disc, v: e.target.value.replace(/\D/g, '').slice(0, disc.mode === 'pct' ? 3 : 9) })} />
              </div>
              {discount > 0 && <div className="flex justify-between tabular-nums text-emerald-600"><span>Potongan{disc.mode === 'pct' ? ` (${pctVal}%)` : ''}</span><span>-{rp(discount)}</span></div>}
            </div>
          )}
          <div className="flex justify-between border-t border-[var(--line)] pt-2 text-lg font-bold tabular-nums"><span>Total</span><span>{rp(total)}</span></div>
          <div className="grid grid-cols-3 gap-2">
            <Btn onClick={() => setPay('Tunai')}>Tunai</Btn>
            <Btn variant="ghost" className="!flex-col" onClick={() => requirePro(() => setPay('QRIS'))}><span className="flex items-center gap-1"><QrCode size={14} />QRIS</span>{!isPro && <ProBadge />}</Btn>
            <Btn variant="ghost" onClick={() => setPay('Transfer')}>Transfer</Btn>
          </div>
          <Btn variant="ghost" className="w-full !text-red-500" onClick={resetCart}>Reset Keranjang</Btn>
    </>
  );

  return (
    <>
      <header className="flex items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--card)] px-4 py-2">
        {back}
        <BranchTag shift={shift} />
        <Btn variant="ghost" className="!text-xs" onClick={() => (cart.length ? toast('Selesaikan atau void keranjang dulu') : (setCounted(''), setClosing(true)))}><MessageCircle size={14} />Kirim Rekapan Shift</Btn>
      </header>
      <div className="flex gap-1 p-3 pb-0">
        {[['sell', 'Jualan'], ['history', 'Riwayat Hari Ini']].map(([v, l]) => (
          <button type="button" key={v} onClick={() => setView(v)} className={`min-h-10 flex-1 rounded-full text-sm font-bold ${view === v ? 'bg-[var(--text)] text-[var(--card)]' : 'border border-[var(--line)] bg-[var(--card)] text-[var(--muted)]'}`}>{l}</button>
        ))}
      </div>
      <main className="flex-1 overflow-y-auto p-3 md:p-5">
      <div className="mx-auto w-full max-w-6xl">
      {view === 'sell' ? (
      <div className="flex gap-2 pb-20 md:gap-4 md:pb-0">
      <div className="flex min-w-0 flex-1 gap-2 md:gap-4">
        <aside className="w-24 shrink-0 space-y-1.5 md:w-32">
          {[{ id: 'all', name: 'Semua' }, ...data.categories].map((c) => (
            <button type="button" key={c.id} onClick={() => setCat(c.id)} className={`w-full break-words rounded-xl border px-2 py-3 text-xs font-semibold ${cat === c.id ? 'border-transparent bg-[var(--text)] text-[var(--card)]' : 'border-[var(--line)] bg-[var(--card)]'}`}>{c.name}</button>
          ))}
        </aside>
        <div className="min-w-0 flex-1">
          {shown.length === 0 ? <Empty icon={Coffee} title="Belum ada menu" hint="Owner menambah menu di tab HPP." /> : (
            <div className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3 xl:grid-cols-4">
              {shown.map((p) => (
                <button type="button" key={p.id} onClick={() => add(p)} className={`${cardCls} text-left active:scale-[0.98] transition-all duration-150`}>
                  {isPro && p.image ? <img src={p.image} alt="" className="mb-1.5 aspect-square w-full rounded-xl object-cover" /> : <div className="mb-1.5 flex aspect-[2/1] items-center justify-center rounded-xl bg-[var(--bg)]"><Coffee size={20} className="text-[var(--muted)]" /></div>}
                  <p className="text-xs font-semibold leading-tight">{p.name}</p>
                  <p className="text-sm font-bold tabular-nums">{rp(p.price)}</p>
                </button>
              ))}
            </div>
          )}
          {lockedCount > 0 && <button type="button" onClick={() => requirePro(() => {})} className="mt-2 w-full text-xs">{lockedCount} menu terkunci <ProBadge /></button>}
        </div>
      </div>
      <aside className={`${cardCls} hidden w-80 shrink-0 space-y-3 self-start md:sticky md:top-0 md:block md:max-h-[calc(100dvh-9rem)] md:overflow-y-auto lg:w-96`}>
        <h2 className="font-bold tracking-tight">Keranjang</h2>
        {cart.length ? cartBody : <p className="py-8 text-center text-sm text-[var(--muted)]">Pilih menu untuk mulai transaksi.</p>}
      </aside>
      </div>
      ) : (
        <div className="space-y-2 md:grid md:grid-cols-2 md:gap-3 md:space-y-0 xl:grid-cols-3">
          {todays.length === 0 && <Empty icon={FileText} title="Belum ada transaksi" hint="Transaksi hari ini tampil di sini." />}
          {todays.map((t) => (
            <div key={t.id} className={`${cardCls} space-y-2 text-xs`}>
              <div className="flex justify-between gap-2"><b>{fmtDate(t.date)} · {t.method}</b><b className="tabular-nums">{rp(t.total)}</b></div>
              <p className="text-[var(--muted)]">{t.items.map((i) => `${i.name} x${i.qty}`).join(', ')}</p>
              {discountOf(t) > 0 && <p className="text-emerald-600">Diskon -{rp(discountOf(t))} dari {rp(subtotalOf(t))}</p>}
              {t.voided ? <p className="text-red-500">VOID: {t.voidReason}</p> : (
                <div className="grid grid-cols-2 gap-2">
                  <Btn variant="ghost" className="!text-xs" onClick={() => openWa('', receiptText(data, t))}><MessageCircle size={14} />Kirim Ulang Struk</Btn>
                  <Btn variant="danger" className="!text-xs" onClick={() => voidTrx(t)}>Void Transaksi</Btn>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      </div>
      </main>

      {view === 'sell' && count > 0 && (
        <div className="absolute inset-x-3 bottom-3 z-10 md:hidden">
          <Btn className="w-full !justify-between !py-3.5" onClick={() => setCartOpen(true)}><span className="flex items-center gap-2"><ShoppingCart size={18} />{count} item</span><span className="tabular-nums">{rp(total)}</span></Btn>
        </div>
      )}

      {cartOpen && cart.length > 0 && (
        <Modal title="Keranjang" z="z-40 md:hidden" onClose={() => setCartOpen(false)}>
          {cartBody}
        </Modal>
      )}

      {pay && cart.length > 0 && (
        <Modal title={`Bayar ${pay}`} onClose={() => setPay(null)}>
          <p className="text-center text-3xl font-bold tracking-tight tabular-nums">{rp(total)}</p>
          {pay === 'Tunai' && (
            <>
              <Field label="Uang diterima (kosongkan = uang pas)"><Money value={received} onChange={setReceived} /></Field>
              {received !== '' && <p className={`text-center text-sm tabular-nums ${num(received) < total ? 'text-red-500' : ''}`}>{num(received) < total ? `Kurang ${rp(total - num(received))}` : `Kembalian ${rp(num(received) - total)}`}</p>}
            </>
          )}
          {pay === 'QRIS' && (data.qrisImage ? <img src={data.qrisImage} alt="QRIS Toko" className="mx-auto max-h-80 rounded-xl bg-white p-2" /> : <Empty icon={QrCode} title="Foto QRIS belum diunggah" hint="Unggah di tab Profil." />)}
          {pay === 'Transfer' && <p className={`${cardCls} text-center text-sm`}>{data.profile.bankAccount || 'No. rekening belum diisi (Profil).'}</p>}
          <Btn className="w-full" disabled={(pay === 'Tunai' && received !== '' && num(received) < total) || (pay === 'QRIS' && !data.qrisImage)} onClick={() => checkout(pay)}>Pembayaran Diterima</Btn>
        </Modal>
      )}

      {receipt && (
        <Modal title="Transaksi Berhasil" onClose={() => setReceipt(null)}>
          <div className="rounded-xl bg-white p-3 text-xs text-black"><Receipt data={data} trx={receipt} /></div>
          <Btn className="w-full" onClick={() => print(<Receipt data={data} trx={receipt} />)}><Printer size={16} />Cetak Struk</Btn>
          <Btn variant="ghost" className="w-full" onClick={() => openWa('', receiptText(data, receipt))}><MessageCircle size={16} />Kirim Struk ke WA</Btn>
        </Modal>
      )}

      {closing && (
        <Modal title="Rekapan Shift" onClose={() => setClosing(false)}>
          <div className="space-y-1 text-sm tabular-nums">
            {[['Omzet Tunai', cashSales], ['Omzet QRIS', by('QRIS')], ['Omzet Transfer', by('Transfer')], ['Modal Awal', shift.openingCash]].map(([l, v]) => <p key={l} className="flex justify-between"><span>{l}</span><b>{rp(v)}</b></p>)}
            <p className="flex justify-between border-t border-[var(--line)] pt-1"><span>Uang seharusnya di laci</span><b>{rp(expected)}</b></p>
          </div>
          <Field label="Uang fisik di laci"><Money type="text" placeholder="0" value={counted} onChange={(v) => setCounted(v.replace(/\D/g, ''))} className="appearance-none" /></Field>
          {counted !== '' && <p className={`text-center font-bold ${diff === 0 ? 'text-emerald-500' : 'text-red-500'}`}>{diff === 0 ? 'Pas ✓' : `Selisih ${diff > 0 ? 'lebih' : 'kurang'} ${rp(Math.abs(diff))}`}</p>}
          <Btn className="w-full" disabled={counted === ''} onClick={closeShift}><MessageCircle size={16} />Kirim ke Owner & Tutup Shift</Btn>
        </Modal>
      )}
    </>
  );
}

/* ───────────────────────── Tab 1: Beranda ───────────────────────── */
function BerandaTab() {
  const { data, unlocked, isPro, requirePro, openCashier, goOwner, toast } = useApp();
  const today = data.transactions.filter((t) => !t.voided && isToday(t.date));
  const omzet = today.reduce((s, t) => s + t.total, 0);
  const { profit } = todayStats(data);
  const bep = bepStats(data);
  const sold = new Map();
  today.forEach((t) => t.items.forEach((i) => sold.set(i.name, (sold.get(i.name) || 0) + i.qty)));
  const top = [...sold].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const steps = [['Buat kategori', data.categories.length > 0], ['Tambah menu & resep HPP', data.products.length > 0], ['Catat transaksi pertama', data.transactions.length > 0]];
  const isEmpty = !data.transactions.length;
  const actions = [
    ['Catat Keluar', ArrowUpCircle, () => goOwner('saku', 'expense')],
    ['Buat Invoice', FileText, () => goOwner('invoice')],
    ['Hitung HPP', Calculator, () => goOwner('hpp')],
    ['Rekap Shift', ClipboardList, () => (data.shift ? openCashier(true) : (toast('Buka shift dulu'), openCashier()))],
  ];
  return (
    <div className="space-y-4 lg:grid lg:grid-cols-3 lg:items-start lg:gap-4 lg:space-y-0">
      <div className="lg:col-span-3">
        <h1 className="text-xl font-bold tracking-tight">Halo, {data.shift ? `Kasir ${data.shift.cashier}` : data.profile.ownerName} 👋</h1>
        <p className="text-sm text-[var(--muted)]">{data.profile.businessName}</p>
      </div>
      <div className="space-y-4 rounded-xl border border-[var(--line)] bg-[var(--hero)] p-5 text-white lg:col-span-2">
        <div><p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Omzet Hari Ini</p><p className="mt-1 text-4xl font-bold tracking-tight tabular-nums">{rp(omzet)}</p></div>
        <div className="flex gap-8 border-t border-white/10 pt-3 text-sm">
          <div><p className="text-[11px] uppercase tracking-wider text-slate-400">Transaksi</p><b className="tabular-nums">{today.length}</b></div>
          {unlocked && <div><p className="text-[11px] uppercase tracking-wider text-slate-400">Laba Bersih</p><b className="tabular-nums text-emerald-400">{rp(profit)}</b></div>}
        </div>
        <Btn className="w-full !py-4 !text-base" onClick={() => openCashier()}><ShoppingCart size={20} />Buka Mode Kasir</Btn>
      </div>
      <div className="grid grid-cols-4 gap-2 lg:grid-cols-2 lg:gap-4">
        {actions.map(([l, Icon, run]) => (
          <button type="button" key={l} onClick={run} className="flex flex-col items-center gap-1.5 text-[11px] font-semibold active:scale-[0.98] transition-all duration-150">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--card)]"><Icon size={20} strokeWidth={1.75} /></span><span className="text-[var(--muted)]">{l}</span>
          </button>
        ))}
      </div>
      {unlocked && isEmpty && (
        <div className={`${cardCls} space-y-2`}>
          <h3 className="text-sm font-bold tracking-tight">Checklist Mulai Usaha</h3>
          {steps.map(([l, done]) => (
            <button type="button" key={l} onClick={() => (l.startsWith('Catat') ? openCashier() : goOwner('hpp'))} className="flex w-full items-center gap-2 text-left text-sm">
              <span className={`flex h-5 w-5 items-center justify-center rounded-full border border-[var(--line)] ${done ? 'bg-[var(--accent)] text-[var(--on-accent)]' : ''}`}>{done && <Check size={12} />}</span>{l}
            </button>
          ))}
        </div>
      )}
      {unlocked && !isEmpty && (
        <>
          <div className={`${cardCls} space-y-2`}>
            <h3 className="flex items-center gap-2 text-sm font-bold tracking-tight">Progres Target Harian {!isPro && <ProBadge />}</h3>
            <Progress value={isPro && bep.portions ? bep.sold / bep.portions : 0} onClick={isPro ? undefined : () => requirePro(() => {})} />
            {isPro && <p className="text-xs tabular-nums text-[var(--muted)]">{bep.portions ? `${bep.sold} dari ${bep.portions} porsi` : 'Isi biaya operasional di HPP → Balik Modal.'}</p>}
          </div>
          <div className={`${cardCls} space-y-1`}>
            <h3 className="text-sm font-bold tracking-tight">Top 3 Menu Hari Ini</h3>
            {top.length === 0 && <p className="text-xs text-[var(--muted)]">Belum ada penjualan hari ini.</p>}
            {top.map(([n, q], i) => <p key={n} className="flex justify-between text-sm"><span>{i + 1}. {n}</span><b className="tabular-nums">{q}x</b></p>)}
          </div>
        </>
      )}
    </div>
  );
}

/* ───────────────────────── Tab 2: Saku ───────────────────────── */
const PERIODS = { today: 'Hari ini', 7: '7 hari', 30: '30 hari', all: 'Semua' };
/* Periode bulanan dikodekan 'm:YYYY-MM' (waktu lokal) */
const monthKey = (d) => { const x = new Date(d); return `m:${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; };
const shiftMonth = (k, n) => { const [y, m] = k.slice(2).split('-').map(Number); return monthKey(new Date(y, m - 1 + n, 1)); };
const monthName = (k) => { const [y, m] = k.slice(2).split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }); };
const periodName = (p) => (p.startsWith('m:') ? monthName(p) : PERIODS[p]);
/* Bulan Ini, Bulan Lalu, lalu bulan lain yang punya data (terbaru dulu) */
const monthOptions = (data) => {
  const now = monthKey(Date.now()), last = shiftMonth(now, -1);
  const seen = new Set([...data.cashflow, ...data.logs].map((x) => monthKey(x.date)));
  return [now, last, ...[...seen].filter((k) => k !== now && k !== last).sort().reverse()];
};
const monthLabel = (k) => (k === monthKey(Date.now()) ? 'Bulan Ini' : k === shiftMonth(monthKey(Date.now()), -1) ? 'Bulan Lalu' : monthName(k).replace(/^(\S{3})\S*/, '$1'));
const inPeriod = (date, p) => p === 'all' || (p.startsWith('m:') ? monthKey(date) === p : p === 'today' ? isToday(date) : Date.now() - new Date(date) <= Number(p) * 86400000);
const fmtFull = (d) => new Date(d).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

function PagedList({ title, items, period, render, emptyHint }) {
  const { requirePro, isPro } = useApp();
  const [size, setSize] = useState(5);
  const [page, setPage] = useState(1);
  const per = isPro ? size : 5;
  const list = items.filter((x) => inPeriod(x.date, period)).sort((a, b) => b.date.localeCompare(a.date));
  const pages = Math.max(1, Math.ceil(list.length / per));
  const cur = Math.min(page, pages);
  const start = Math.max(1, Math.min(cur - 1, pages - 2));
  const nums = Array.from({ length: Math.min(3, pages) }, (_, i) => start + i);
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold tracking-tight">{title}</h3>
        <div className="flex items-center gap-1 text-xs">
          {[5, 10].map((n) => (
            <button type="button" key={n} onClick={() => (n === 10 ? requirePro(() => { setSize(10); setPage(1); }) : (setSize(5), setPage(1)))} className={`rounded-lg border border-[var(--line)] px-2 py-1 ${per === n ? 'bg-[var(--text)] text-[var(--card)]' : ''}`}>{n}{n === 10 && !isPro && ' 🔒'}</button>
          ))}
        </div>
      </div>
      {list.length === 0 ? <Empty icon={FileText} title="Belum ada data" hint={emptyHint} /> : list.slice((cur - 1) * per, cur * per).map(render)}
      {pages > 1 && (
        <nav className="flex items-center justify-center gap-1">
          <button type="button" aria-label="Sebelumnya" disabled={cur === 1} onClick={() => setPage(cur - 1)} className="p-1.5 disabled:opacity-30"><ChevronLeft size={16} /></button>
          {nums.map((n) => <button type="button" key={n} onClick={() => setPage(n)} className={`h-7 w-7 rounded-lg text-xs ${n === cur ? 'bg-[var(--text)] text-[var(--card)]' : 'border border-[var(--line)]'}`}>{n}</button>)}
          <button type="button" aria-label="Berikutnya" disabled={cur === pages} onClick={() => setPage(cur + 1)} className="p-1.5 disabled:opacity-30"><ChevronRight size={16} /></button>
        </nav>
      )}
    </section>
  );
}

/* Tandai piutang lunas: masuk kas + sinkron status invoice */
const settle = (d, r, method) => ({
  ...d,
  receivables: d.receivables.map((x) => (x.id === r.id ? { ...x, paid: true } : x)),
  invoices: d.invoices.map((x) => (x.id === r.invoiceId ? { ...x, paid: true } : x)),
  cashflow: [{ id: uid(), date: new Date().toISOString(), type: 'in', amount: r.amount, hpp: r.hpp || 0, note: `Pelunasan ${r.name}`, method, source: r.invoiceId ? 'invoice' : 'piutang', refId: r.invoiceId || r.id }, ...d.cashflow],
});
const statsOf = (rows) => {
  const omzet = rows.filter((c) => c.type === 'in' && c.source !== 'manual').reduce((s, c) => s + c.amount, 0);
  const hpp = rows.filter((c) => c.type === 'in').reduce((s, c) => s + c.hpp, 0);
  const out = rows.filter((c) => c.type === 'out').reduce((s, c) => s + c.amount, 0);
  return { omzet, profit: omzet - hpp - out, net: rows.reduce((s, c) => s + (c.type === 'in' ? c.amount : -c.amount), 0) };
};
const todayStats = (data) => statsOf(data.cashflow.filter((c) => isToday(c.date)));

function SakuTab() {
  const { data, update, requirePro, print, toast, isPro, intent, setIntent } = useApp();
  const [period, setPeriod] = useState('all');
  const [pick, setPick] = useState(null); // 'csv' | 'pdf': dialog pilih periode laporan
  const [modal, setModal] = useState(intent === 'expense' ? 'cash' : null);
  const [f, setF] = useState({ type: 'out', amount: '', note: '', method: 'Tunai', name: '', whatsapp: '' });
  useEffect(() => { if (intent) setIntent(''); }, [intent]); // eslint-disable-line react-hooks/exhaustive-deps
  const { omzet, profit } = todayStats(data);
  const balance = data.cashflow.reduce((s, c) => s + (c.type === 'in' ? c.amount : -c.amount), 0);
  const unpaid = data.receivables.filter((r) => !r.paid);
  const debt = unpaid.reduce((s, r) => s + r.amount, 0);
  const rows = data.cashflow.filter((c) => inPeriod(c.date, period));
  const logs = data.logs.filter((l) => inPeriod(l.date, period));

  const open = (m) => { setF({ type: 'out', amount: '', note: '', method: 'Tunai', name: '', whatsapp: '' }); setModal(m); };
  const save = () => {
    const base = { id: uid(), date: new Date().toISOString(), amount: pos(f.amount), hpp: 0 };
    if (modal === 'cash') update((d) => ({ ...d, cashflow: [{ ...base, type: f.type, note: f.note.trim() || '-', method: f.method, source: 'manual', refId: '' }, ...d.cashflow] }));
    else update((d) => ({ ...d, receivables: [{ ...base, name: f.name.trim(), whatsapp: f.whatsapp, note: f.note, paid: false, invoiceId: '' }, ...d.receivables] }));
    setModal(null); toast('Tersimpan');
  };
  /* Ekspor memakai periode pilihan di dialog (p), terpisah dari filter layar */
  const exportCsv = (p) => {
    const r = data.cashflow.filter((c) => inPeriod(c.date, p)), lg = data.logs.filter((l) => inPeriod(l.date, p));
    const lines = [
      [`Laporan Gera Saku - ${periodName(p)}`, data.profile.businessName],
      [], ['ARUS KAS'], ['Waktu', 'Tipe', 'Keterangan', 'Metode', 'Nominal'], ...r.map((c) => [fmtFull(c.date), c.type === 'in' ? 'Masuk' : 'Keluar', c.note, c.method, c.amount]),
      [], ['LOG VOID'], ['Waktu', 'Kasir', 'Aksi', 'Item', 'Nominal', 'Alasan'], ...lg.map((l) => [fmtFull(l.date), l.cashier, l.action, l.item, l.amount, l.reason]),
      [], ['PIUTANG BELUM LUNAS (per hari ini)'], ['Nama', 'Nominal', 'Catatan'], ...unpaid.map((x) => [x.name, x.amount, x.note]),
    ];
    const tag = p === 'all' ? `semua-${dayKey(Date.now())}` : p.slice(2);
    download(`laporan-gera-saku-${tag}.csv`, '﻿' + lines.map((l) => l.map(csvCell).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
  };
  const printReport = (p) => {
    const r = data.cashflow.filter((c) => inPeriod(c.date, p)), lg = data.logs.filter((l) => inPeriod(l.date, p)), st = statsOf(r);
    print(
      <div>
        <DocHeader data={data} title={`LAPORAN KEUANGAN${p === 'all' ? ' (SEMUA)' : ` — ${periodName(p).toUpperCase()}`}`} />
        <Table head={['Kas Bersih Periode', 'Omzet', 'Laba Riil', 'Piutang (saat ini)']} rows={[[rp(st.net), rp(st.omzet), rp(st.profit), rp(debt)]]} />
        <b>Arus Kas</b>
        <Table head={['Waktu', 'Keterangan', 'Metode', 'Masuk', 'Keluar']} rows={r.map((c) => [fmtFull(c.date), c.note, c.method, c.type === 'in' ? rp(c.amount) : '', c.type === 'out' ? rp(c.amount) : ''])} />
        <b>Log Void</b>
        <Table head={['Waktu', 'Kasir', 'Item', 'Nominal', 'Alasan']} rows={lg.map((l) => [fmtFull(l.date), l.cashier, `${l.action}: ${l.item}`, rp(l.amount), l.reason])} />
        <Watermark data={data} />
      </div>
    );
  };
  const runExport = (p) => { const k = pick; setPick(null); requirePro(() => (k === 'csv' ? exportCsv(p) : printReport(p))); };

  return (
    <div className="space-y-4 lg:grid lg:grid-cols-3 lg:items-start lg:gap-4 lg:space-y-0">
      <div className="grid grid-cols-2 gap-2 lg:col-span-3 lg:grid-cols-4 lg:gap-4">
        {[['Saldo Saku Bersih', balance], ['Omzet Hari Ini', omzet], ['Laba Riil Hari Ini', profit], ['Total Piutang', debt]].map(([l, v]) => (
          <div key={l} className={cardCls}><p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">{l}</p><p className="text-lg font-bold tracking-tight tabular-nums">{rp(v)}</p></div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2 lg:col-span-3 lg:grid-cols-4">
        <Btn onClick={() => open('cash')}><Plus size={14} />Catat Kas</Btn>
        <Btn variant="ghost" onClick={() => open('debt')}><Plus size={14} />Catat Piutang</Btn>
        <Btn variant="ghost" onClick={() => setPick('csv')}><Download size={14} />Excel (.CSV){!isPro && <ProBadge />}</Btn>
        <Btn variant="ghost" onClick={() => setPick('pdf')}><Printer size={14} />PDF{!isPro && <ProBadge />}</Btn>
      </div>

      <section className="space-y-2 lg:col-start-3 lg:row-start-3">
        <h3 className="text-sm font-bold tracking-tight">Piutang Belum Lunas</h3>
        {unpaid.length === 0 && <Empty icon={Wallet} title="Tidak ada piutang" hint="Semua tagihan sudah beres." />}
        {unpaid.map((r) => (
          <div key={r.id} className={`${cardCls} space-y-2 text-xs`}>
            <div className="flex justify-between gap-2"><div><p className="font-semibold">{r.name}</p><p className="text-[var(--muted)]">{fmtDate(r.date)} {r.note && `· ${r.note}`}</p></div><b className="tabular-nums">{rp(r.amount)}</b></div>
            <div className="grid grid-cols-3 gap-1">
              <Btn variant="ghost" className="!py-1.5 !text-xs" onClick={() => requirePro(() => (r.whatsapp ? openWa(r.whatsapp, `Halo Kak ${r.name}, semoga sehat selalu. Kami dari ${data.profile.businessName} izin mengingatkan tagihan sebesar ${rp(r.amount)}${r.note ? ` (${r.note})` : ''}.${data.profile.bankAccount ? ` Pembayaran bisa ke ${data.profile.bankAccount}.` : ''} Terima kasih banyak 🙏`) : toast('Nomor WA pelanggan kosong')))}>Tagih WA{!isPro && ' 🔒'}</Btn>
              <Btn className="!py-1.5 !text-xs" onClick={() => update((d) => settle(d, r, 'Tunai'))}>Lunas Tunai</Btn>
              <Btn className="!py-1.5 !text-xs" onClick={() => update((d) => settle(d, r, 'Transfer'))}>Lunas Transfer</Btn>
            </div>
          </div>
        ))}
      </section>

      <div className="space-y-4 lg:col-span-2 lg:col-start-1 lg:row-start-3">
      <div className="flex gap-1">
        {['today', '7', '30', 'all'].map((p) => <button type="button" key={p} onClick={() => setPeriod(p)} className={`flex-1 rounded-xl border border-[var(--line)] py-1.5 text-xs font-semibold ${period === p ? 'bg-[var(--text)] text-[var(--card)]' : ''}`}>{PERIODS[p]}</button>)}
        <select aria-label="Pilih bulan" value={period.startsWith('m:') ? period : ''} onChange={(e) => e.target.value && setPeriod(e.target.value)} className={`min-w-0 flex-1 appearance-none rounded-xl border border-[var(--line)] bg-[var(--card)] px-1 py-1.5 text-center text-xs font-semibold ${period.startsWith('m:') ? '!bg-[var(--text)] !text-[var(--card)]' : ''}`}>
          <option value="" disabled>Bulan…</option>
          {monthOptions(data).map((k) => <option key={k} value={k}>{monthLabel(k)}</option>)}
        </select>
      </div>
      <PagedList key={'k' + period} title="Riwayat Arus Kas" items={data.cashflow} period={period} emptyHint="Penjualan & kas manual muncul di sini." render={(c) => (
        <div key={c.id} className={`${cardCls} flex justify-between gap-2 text-xs`}>
          <div className="min-w-0"><p className="truncate font-semibold">{c.note}</p><p className="text-[var(--muted)]">{fmtDate(c.date)} · {c.method}</p></div>
          <b className={`shrink-0 tabular-nums ${c.type === 'in' ? 'text-emerald-500' : 'text-red-500'}`}>{c.type === 'in' ? '+' : '-'}{rp(c.amount)}</b>
        </div>
      )} />
      <PagedList key={'l' + period} title="Log Aktivitas / Void" items={data.logs} period={period} emptyHint="Setiap void tercatat otomatis." render={(l) => (
        <div key={l.id} className={`${cardCls} text-xs`}>
          <div className="flex justify-between gap-2"><b>{l.action}: {l.item}</b><span className="shrink-0 tabular-nums">{rp(l.amount)}</span></div>
          <p className="text-[var(--muted)]">{fmtDate(l.date)} · {l.cashier}</p>
          <p className="text-amber-500">Alasan: {l.reason}</p>
        </div>
      )} />
      </div>

      {pick && (
        <Modal title={pick === 'csv' ? 'Ekspor Excel (.CSV)' : 'Cetak Laporan PDF'} onClose={() => setPick(null)}>
          <p className="text-xs text-[var(--muted)]">Pilih periode laporan.</p>
          <div className="grid grid-cols-2 gap-2">
            {monthOptions(data).map((k) => <Btn key={k} variant={k === monthKey(Date.now()) ? 'primary' : 'ghost'} className="!py-2 !text-xs" onClick={() => runExport(k)}>{monthLabel(k)}</Btn>)}
            <Btn variant="ghost" className="!py-2 !text-xs" onClick={() => runExport('all')}>Semua Data</Btn>
          </div>
        </Modal>
      )}
      {modal && (
        <Modal title={modal === 'cash' ? 'Catat Kas' : 'Catat Piutang'} onClose={() => setModal(null)}>
          {modal === 'cash' ? (
            <div className="grid grid-cols-2 gap-2">
              <select className={inputCls} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="out">Keluar</option><option value="in">Masuk</option></select>
              <select className={inputCls} value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}><option>Tunai</option><option>Transfer</option></select>
            </div>
          ) : (
            <>
              <Field label="Nama pelanggan"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
              <Field label="No. WA"><Input inputMode="tel" value={f.whatsapp} onChange={(e) => setF({ ...f, whatsapp: e.target.value })} /></Field>
            </>
          )}
          <Field label="Nominal"><Money value={f.amount} onChange={(v) => setF({ ...f, amount: v })} /></Field>
          <Field label="Keterangan"><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
          <Btn className="w-full" disabled={!(num(f.amount) > 0) || (modal === 'debt' && !f.name.trim())} onClick={save}>Simpan</Btn>
        </Modal>
      )}
    </div>
  );
}

/* ───────────────────────── Tab 3: Invoice ───────────────────────── */
function InvoiceTab() {
  const { data, update, toast, print, isPro } = useApp();
  const blank = { customer: '', whatsapp: '', note: '', paid: false, items: [] };
  const [f, setF] = useState(blank);
  const [manual, setManual] = useState({ name: '', price: '', qty: '1' });
  const total = f.items.reduce((s, i) => s + i.qty * i.price, 0);
  const addItem = (item) => setF((x) => ({ ...x, items: [...x.items, { id: uid(), ...item }] }));

  const save = () => {
    const date = new Date().toISOString();
    const inv = { id: uid(), number: `INV-${dayKey(date).replace(/-/g, '')}-${String(data.invoices.length + 1).padStart(3, '0')}`, date, customer: f.customer.trim(), whatsapp: f.whatsapp, items: f.items, total, paid: f.paid, note: f.note };
    const hpp = f.items.reduce((s, i) => s + i.qty * i.hpp, 0);
    update((d) => ({
      ...d,
      invoices: [inv, ...d.invoices],
      cashflow: inv.paid ? [{ id: uid(), date, type: 'in', amount: total, hpp, note: `${inv.number} ${inv.customer}`, method: 'Transfer', source: 'invoice', refId: inv.id }, ...d.cashflow] : d.cashflow,
      receivables: inv.paid ? d.receivables : [{ id: uid(), date, name: inv.customer, whatsapp: inv.whatsapp, amount: total, hpp, note: inv.number, paid: false, invoiceId: inv.id }, ...d.receivables],
    }));
    setF(blank); toast(inv.paid ? 'Invoice lunas masuk Saku' : 'Invoice masuk Piutang');
  };

  return (
    <div className="space-y-3 md:grid md:grid-cols-5 md:items-start md:gap-4 md:space-y-0">
      <div className={`${cardCls} space-y-2 md:col-span-2`}>
        <h2 className="font-bold">Buat Invoice / Penawaran</h2>
        <Input placeholder="Nama pelanggan" value={f.customer} onChange={(e) => setF({ ...f, customer: e.target.value })} />
        <Input placeholder="No. WA (opsional)" inputMode="tel" value={f.whatsapp} onChange={(e) => setF({ ...f, whatsapp: e.target.value })} />
        <select className={inputCls} value="" onChange={(e) => { const p = data.products.find((x) => x.id === e.target.value); if (p) addItem({ productId: p.id, name: p.name, price: p.price, hpp: p.hpp, qty: 1 }); }}>
          <option value="">+ Tambah dari menu HPP…</option>
          {(isPro ? data.products : data.products.slice(0, FREE_PRODUCTS)).map((p) => <option key={p.id} value={p.id}>{p.name} — {rp(p.price)}</option>)}
        </select>
        <div className="flex gap-1">
          <Input placeholder="Item manual" value={manual.name} onChange={(e) => setManual({ ...manual, name: e.target.value })} />
          <Money placeholder="Harga" className="!w-24" value={manual.price} onChange={(v) => setManual({ ...manual, price: v })} />
          <Money placeholder="Qty" className="!w-16" value={manual.qty} onChange={(v) => setManual({ ...manual, qty: v })} />
          <Btn aria-label="Tambah item manual" disabled={!manual.name.trim() || !(num(manual.qty) > 0)} onClick={() => { addItem({ productId: '', name: manual.name.trim(), price: pos(manual.price), hpp: 0, qty: pos(manual.qty) }); setManual({ name: '', price: '', qty: '1' }); }}><Plus size={14} /></Btn>
        </div>
        {f.items.map((i) => (
          <div key={i.id} className="flex items-center justify-between gap-2 text-sm">
            <span className="min-w-0 flex-1 truncate">{i.name} × {i.qty}</span><span className="tabular-nums">{rp(i.qty * i.price)}</span>
            <button type="button" aria-label="Hapus" onClick={() => setF({ ...f, items: f.items.filter((x) => x.id !== i.id) })} className="text-red-500"><Trash2 size={14} /></button>
          </div>
        ))}
        <p className="flex justify-between font-bold tabular-nums"><span>Total</span><span>{rp(total)}</span></p>
        <Input placeholder="Catatan invoice" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
        <div className="grid grid-cols-2 gap-2">
          <Btn variant={f.paid ? 'ghost' : 'primary'} onClick={() => setF({ ...f, paid: false })}>Belum Lunas</Btn>
          <Btn variant={f.paid ? 'primary' : 'ghost'} onClick={() => setF({ ...f, paid: true })}>Lunas</Btn>
        </div>
        <Btn className="w-full" disabled={!f.customer.trim() || !f.items.length || total <= 0} onClick={save}>Simpan Invoice</Btn>
      </div>
      <div className="space-y-2 md:col-span-3">
      {data.invoices.length === 0 && <Empty icon={FileText} title="Belum ada invoice" hint="Invoice tersimpan tampil di sini." />}
      {data.invoices.map((inv) => (
        <div key={inv.id} className={`${cardCls} flex items-center justify-between gap-2 text-xs`}>
          <div className="min-w-0">
            <p className="truncate font-semibold">{inv.number} · {inv.customer}</p>
            <p className="tabular-nums">{rp(inv.total)} · <span className={inv.paid ? 'text-emerald-500' : 'text-amber-500'}>{inv.quote ? 'Penawaran' : inv.paid ? 'Lunas' : 'Belum Lunas'}</span></p>
          </div>
          <Btn variant="ghost" className="!py-1.5 !text-xs" onClick={() => print(<InvoiceDoc data={data} inv={inv} />)}><Printer size={14} />PDF</Btn>
        </div>
      ))}
      </div>
    </div>
  );
}

/* ───────────────────────── Tab 4: HPP & Balik Modal ───────────────────────── */
function bepStats(data) {
  const t = data.target;
  const priced = data.products.filter((p) => p.price > 0);
  const profit = priced.length ? priced.reduce((s, p) => s + p.price - p.hpp, 0) / priced.length : 0;
  const days = Math.min(31, Math.max(1, t.workDays || 1));
  const portions = profit > 0 && t.fixedCost > 0 ? Math.ceil(t.fixedCost / days / profit) : 0;
  const monthly = t.planPortions * days * profit - t.fixedCost;
  const months = t.capital > 0 && monthly > 0 ? Math.ceil((t.capital / monthly) * 10) / 10 : 0;
  const sold = data.transactions.filter((x) => !x.voided && isToday(x.date)).reduce((s, x) => s + x.items.reduce((a, i) => a + i.qty, 0), 0);
  return { profit, portions, monthly, months, sold };
}
const Progress = ({ value, onClick }) => (
  <div onClick={onClick} className="h-3 overflow-hidden rounded-full bg-[var(--bg)]"><div className="h-full bg-[var(--accent)] transition-all" style={{ width: `${Math.min(100, value * 100)}%` }} /></div>
);
const newIngredient = () => ({ id: uid(), name: '', buyPrice: '', buyQty: '', unit: 'gram', useQty: '' });

function MenuForm({ initial, onClose }) {
  const { data, update, toast, requirePro, isPro, isDemo } = useApp();
  const [form, setForm] = useState(() => ({
    ...initial,
    ingredients: initial.ingredients.length ? initial.ingredients : initial.hpp > 0
      ? [{ ...newIngredient(), name: 'HPP sebelumnya', buyPrice: initial.hpp, buyQty: 1, unit: 'porsi', useQty: 1 }]
      : [newIngredient()],
  }));
  const hpp = hppOf(form.ingredients);
  const setRow = (id, key, value) => setForm((f) => ({ ...f, ingredients: f.ingredients.map((x) => (x.id === id ? { ...x, [key]: value } : x)) }));
  const complete = form.ingredients.every((i) => i.name.trim() && num(i.buyQty) > 0 && num(i.useQty) > 0 && i.buyPrice !== '');
  const save = () => {
    const p = { id: form.id || uid(), name: form.name.trim(), categoryId: form.categoryId, hpp, price: pos(form.price), image: form.image, ingredients: form.ingredients.map(migrateIngredient) };
    if (!form.id) trackMetric('product_added', 0, isDemo);
    update((d) => ({ ...d, products: form.id ? d.products.map((x) => (x.id === p.id ? p : x)) : [...d.products, p] }));
    toast('Menu tersimpan'); onClose();
  };
  return (
    <Modal title={form.id ? 'Edit Menu' : 'Menu Baru'} onClose={onClose}>
      <Field label="Nama menu"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
      <Field label="Kategori"><select className={inputCls} value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>{data.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
      <h4 className="text-sm font-bold">Bahan Baku</h4>
      {form.ingredients.map((i, n) => (
        <div key={i.id} className={`${cardCls} space-y-2 !p-3`}>
          <div className="flex gap-2">
            <Input placeholder="Nama bahan" aria-label={`Nama bahan ${n + 1}`} value={i.name} onChange={(e) => setRow(i.id, 'name', e.target.value)} />
            {form.ingredients.length > 1 && <button type="button" aria-label={`Hapus bahan ${n + 1}`} className="text-red-500" onClick={() => setForm({ ...form, ingredients: form.ingredients.filter((x) => x.id !== i.id) })}><Trash2 size={16} /></button>}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Field label="Harga beli"><Money value={i.buyPrice} onChange={(v) => setRow(i.id, 'buyPrice', v)} /></Field>
            <Field label="Isi beli"><Money value={i.buyQty} onChange={(v) => setRow(i.id, 'buyQty', v)} /></Field>
            <Field label="Satuan"><Input value={i.unit} onChange={(e) => setRow(i.id, 'unit', e.target.value)} /></Field>
          </div>
          <Field label={`Dipakai per porsi (${i.unit || 'satuan'})`}><Money value={i.useQty} onChange={(v) => setRow(i.id, 'useQty', v)} /></Field>
          <p className="text-right text-xs tabular-nums text-[var(--muted)]">Biaya {rp(hppOf([i]))}</p>
        </div>
      ))}
      <Btn variant="ghost" className="w-full" onClick={() => setForm({ ...form, ingredients: [...form.ingredients, newIngredient()] })}><Plus size={14} />Tambah Bahan</Btn>
      <p className="flex justify-between text-sm font-bold tabular-nums"><span>HPP per porsi</span><span>{rp(hpp)}</span></p>
      <Field label="Harga jual"><Money value={form.price} onChange={(v) => setForm({ ...form, price: v })} /></Field>
      {num(form.price) > 0 && <p className={`text-xs tabular-nums ${num(form.price) < hpp ? 'text-red-500' : 'text-[var(--muted)]'}`}>Laba per porsi {rp(num(form.price) - hpp)}</p>}
      {isPro && form.image && <img src={form.image} alt="" className="mx-auto h-24 rounded-xl" />}
      <FileBtn className="w-full" accept="image/*" locked={!isPro} onLocked={() => requirePro(() => {})} onFile={(f) => readImage(f, 400).then((image) => setForm((x) => ({ ...x, image })), () => toast('File gambar tidak valid'))}><Upload size={14} />Upload Foto Produk</FileBtn>
      <Btn className="w-full" disabled={!form.name.trim() || !(num(form.price) > 0) || !complete} onClick={save}>Simpan Menu</Btn>
    </Modal>
  );
}

function MenuSegment() {
  const { data, update, toast, requirePro, isPro, isDemo } = useApp();
  const [form, setForm] = useState(null);
  const [catForm, setCatForm] = useState(null);
  const [pct, setPct] = useState('10');
  const [onlineId, setOnlineId] = useState('');
  const commission = Math.min(90, Math.max(10, num(pct) || 10));
  const online = data.products.find((p) => p.id === onlineId) || data.products[0];
  const onlinePrice = online ? Math.ceil(online.price / (1 - commission / 100) / 500) * 500 : 0;
  const catFull = !isPro && data.categories.length >= FREE_CATEGORIES;
  const menuFull = !isPro && data.products.length >= FREE_PRODUCTS;

  const saveCategory = () => {
    const name = catForm.name.trim();
    if (data.categories.some((c) => c.id !== catForm.id && c.name.toLowerCase() === name.toLowerCase())) return toast('Kategori sudah ada');
    update((d) => ({ ...d, categories: catForm.id ? d.categories.map((c) => (c.id === catForm.id ? { ...c, name } : c)) : [...d.categories, { id: uid(), name }] }));
    setCatForm(null);
  };
  return (
    <div className="cols-md space-y-3 md:space-y-0">
      <Btn className="w-full" onClick={() => (catFull ? requirePro(() => {}) : setCatForm({ id: '', name: '' }))}><Plus size={14} />Buat Kategori Baru{catFull && <ProBadge />}</Btn>
      {!isPro && <p className="text-center text-xs text-[var(--muted)]">Free: {data.categories.length}/{FREE_CATEGORIES} kategori · {data.products.length}/{FREE_PRODUCTS} menu</p>}
      {data.categories.length === 0 && <Empty icon={Calculator} title="Belum ada kategori" hint="Buat kategori dulu, lalu isi menu." />}
      {data.categories.map((c) => {
        const items = data.products.filter((p) => p.categoryId === c.id);
        return (
          <details key={c.id} open className={cardCls}>
            <summary className="cursor-pointer font-bold">📁 {c.name} <span className="text-xs font-normal text-[var(--muted)]">({items.length})</span></summary>
            <div className="mt-2 space-y-2">
              {items.map((p) => (
                <div key={p.id} className="flex items-center gap-3 border-t border-[var(--line)] pt-2 text-xs">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{p.name}</p>
                    <p className="tabular-nums text-[var(--muted)]">HPP {rp(p.hpp)} · Jual {rp(p.price)} · Margin {p.price ? Math.round(((p.price - p.hpp) / p.price) * 100) : 0}%</p>
                  </div>
                  <button type="button" aria-label={`Edit menu ${p.name}`} onClick={() => setForm(p)}><Pencil size={16} /></button>
                  <button type="button" aria-label={`Hapus menu ${p.name}`} className="text-red-500" onClick={() => window.confirm(`Hapus menu ${p.name}?`) && (trackMetric('product_removed', 0, isDemo), update((d) => ({ ...d, products: d.products.filter((x) => x.id !== p.id) })))}><Trash2 size={16} /></button>
                </div>
              ))}
              <div className="flex gap-1">
                <Btn variant="ghost" className="flex-1 !text-xs" onClick={() => (menuFull ? requirePro(() => {}) : setForm({ id: '', name: '', categoryId: c.id, hpp: 0, price: '', image: '', ingredients: [] }))}><Plus size={12} />Menu{menuFull && <ProBadge />}</Btn>
                <Btn variant="ghost" aria-label={`Ubah kategori ${c.name}`} onClick={() => setCatForm(c)}><Pencil size={12} /></Btn>
                <Btn variant="ghost" aria-label={`Hapus kategori ${c.name}`} onClick={() => (items.length ? toast('Pindahkan/hapus menu di kategori ini dulu') : update((d) => ({ ...d, categories: d.categories.filter((x) => x.id !== c.id) })))}><Trash2 size={12} /></Btn>
              </div>
            </div>
          </details>
        );
      })}
      <div className={`${cardCls} space-y-2`}>
        <h3 className="flex items-center gap-2 text-sm font-bold tracking-tight">Harga Jual Aplikasi Online {!isPro && <ProBadge />}</h3>
        {!isPro ? <Btn variant="ghost" className="w-full" onClick={() => requirePro(() => {})}>Buka Simulasi</Btn> : !online ? <p className="text-xs text-[var(--muted)]">Tambahkan menu dulu.</p> : (
          <>
            <select className={inputCls} value={online.id} onChange={(e) => setOnlineId(e.target.value)}>{data.products.map((p) => <option key={p.id} value={p.id}>{p.name} — {rp(p.price)}</option>)}</select>
            <Field label="Komisi aplikasi (%) — minimal 10"><Input type="number" min={10} max={90} value={pct} onChange={(e) => setPct(e.target.value)} onBlur={() => setPct(String(commission))} /></Field>
            <div className="grid grid-cols-4 gap-1">{[10, 15, 20, 25].map((n) => <Btn key={n} variant={commission === n ? 'primary' : 'ghost'} onClick={() => setPct(String(n))}>{n}%</Btn>)}</div>
            <p className="text-center text-2xl font-bold tracking-tight tabular-nums">{rp(onlinePrice)}</p>
            <p className="text-center text-xs tabular-nums text-[var(--muted)]">Diterima bersih {rp(onlinePrice * (1 - commission / 100))} · Laba {rp(onlinePrice * (1 - commission / 100) - online.hpp)}</p>
          </>
        )}
      </div>
      {catForm && (
        <Modal title={catForm.id ? 'Ubah Kategori' : 'Kategori Baru'} onClose={() => setCatForm(null)}>
          <Input autoFocus placeholder="Nama kategori" value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} />
          <Btn className="w-full" disabled={!catForm.name.trim()} onClick={saveCategory}>Simpan</Btn>
        </Modal>
      )}
      {form && <MenuForm initial={form} onClose={() => setForm(null)} />}
    </div>
  );
}

function BepSegment() {
  const { data, update, requirePro, isPro } = useApp();
  const t = data.target;
  const set = (k, v) => update((d) => ({ ...d, target: { ...d.target, [k]: pos(v) } }));
  const s = bepStats(data);
  return (
    <div className="cols-md space-y-3 md:space-y-0">
      <div className={`${cardCls} space-y-2`}>
        <Field label="Modal awal usaha"><Money value={t.capital || ''} onChange={(v) => set('capital', v)} /></Field>
        <Field label="Biaya operasional bulanan"><Money value={t.fixedCost || ''} onChange={(v) => set('fixedCost', v)} /></Field>
        <Field label="Hari buka per bulan"><Money max="31" value={t.workDays || ''} onChange={(v) => set('workDays', v)} /></Field>
        <Field label="Rencana porsi terjual per hari"><Money value={t.planPortions || ''} onChange={(v) => set('planPortions', v)} /></Field>
      </div>
      {s.profit <= 0 ? <Empty icon={Calculator} title="Belum bisa dihitung" hint="Tambahkan menu dengan laba positif di Kalkulator & Menu." /> : (
        <div className="grid grid-cols-2 gap-2">
          {[['Rata-rata laba / porsi', rp(s.profit)], ['Target impas / hari', s.portions ? `${s.portions} porsi` : '-'], ['Laba bersih / bulan', t.planPortions ? rp(s.monthly) : '-'], ['Estimasi balik modal', s.months ? `${s.months} bulan` : '-']].map(([l, v]) => (
            <div key={l} className={cardCls}><p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">{l}</p><p className="font-bold tracking-tight tabular-nums">{v}</p></div>
          ))}
        </div>
      )}
      <div className={`${cardCls} space-y-2`}>
        <h3 className="flex items-center gap-2 text-sm font-bold tracking-tight">Live Progress Hari Ini {!isPro && <ProBadge />}</h3>
        <Progress value={isPro && s.portions ? s.sold / s.portions : 0} onClick={isPro ? undefined : () => requirePro(() => {})} />
        {isPro && <p className="text-xs tabular-nums">{s.sold} dari {s.portions || 0} porsi {s.portions && s.sold >= s.portions ? '· impas tercapai ✓' : ''}</p>}
      </div>
    </div>
  );
}

function HppTab() {
  const [seg, setSeg] = useState('menu');
  return (
    <div className="space-y-3">
      <div className="flex gap-1 rounded-xl border border-[var(--line)] bg-[var(--field)] p-1">
        {[['menu', 'Kalkulator & Menu'], ['bep', 'Balik Modal (BEP)']].map(([v, l]) => (
          <button type="button" key={v} onClick={() => setSeg(v)} className={`min-h-10 flex-1 rounded-xl text-xs font-bold ${seg === v ? 'bg-[var(--card)] text-[var(--text)] shadow-[0_1px_2px_rgba(15,23,42,0.08)]' : 'text-[var(--muted)]'}`}>{l}</button>
        ))}
      </div>
      {seg === 'menu' ? <MenuSegment /> : <BepSegment />}
    </div>
  );
}

/* ───────────────────────── Tab 5: Profil ───────────────────────── */
function ProfilTab() {
  const { data, update, toast, requirePro, isPro, account, isDemo, lock, logout, wipe, syncProfile, openUpgrade } = useApp();
  const promoLeft = usePromoLeft();
  const [p, setP] = useState(data.profile);
  const [pin, setPin] = useState('');
  const [wiping, setWiping] = useState(false);
  const [wipePin, setWipePin] = useState('');
  const b = data.customBranding;
  const brand = (patch) => update((d) => ({ ...d, customBranding: { ...d.customBranding, ...patch } }));
  const upgrade = () => requirePro(() => {});
  const upload = (file, apply) => readImage(file).then(apply, () => toast('File gambar tidak valid'));
  const backup = () => download(`cadangan-gera-saku-${dayKey(Date.now())}.json`, JSON.stringify({ app: 'GERA SAKU', username: account, data }, null, 2), 'application/json');
  const save = async () => {
    if (!p.businessName.trim()) return toast('Nama Usaha wajib diisi');
    if (pin && !/^\d{4}$/.test(pin)) return toast('PIN harus 4 digit');
    const profile = { ...p, businessName: isPro ? data.profile.businessName : p.businessName.trim(), ownerPin: pin || data.profile.ownerPin };
    if (pin) { profile.pinHash = await pinHashOf(account, pin); profile.pinDirty = true; }
    update((d) => ({ ...d, profile }));
    syncProfile(profile);
    setPin(''); toast('Profil tersimpan');
  };
  const restore = async (file) => {
    try {
      const { next, username } = await readBackup(file);
      if (!window.confirm(`Timpa data saat ini dengan cadangan "${next.profile.businessName}"?`)) return;
      // Masa aktif Pro melekat pada akun, bukan pada file cadangan
      const mine = username === account;
      const merged = {
        ...next,
        proExpiresAt: mine ? later(data.proExpiresAt, next.proExpiresAt) : data.proExpiresAt,
        usedKeys: [...new Set([...data.usedKeys, ...(mine ? next.usedKeys : [])])],
        pendingKeys: data.pendingKeys,
      };
      if (isPro) merged.profile = { ...next.profile, businessName: data.profile.businessName };
      update(() => merged); setP(merged.profile); toast('Data toko dipulihkan');
    } catch { toast('File cadangan tidak valid'); }
  };
  return (
    <div className="cols-md space-y-3 md:space-y-0">
      <div className={`${cardCls} space-y-3`}>
        <div className="flex items-center justify-between gap-2">
          <div><p className="text-sm font-bold">{isDemo ? 'Mode Demo' : `@${account}`}</p>
            <p className="text-xs text-[var(--muted)]">{isPro ? (data.proExpiresAt && daysLeft(data) ? `Juragan Pro · sisa ${daysLeft(data)} hari (s/d ${fmtDay(data.proExpiresAt)})` : 'Juragan Pro') : 'Paket Free'}</p></div>
          {isPro && <span className="rounded-full bg-amber-400 px-2 py-1 text-[10px] font-bold text-slate-900">PRO</span>}
        </div>
        <Btn className="w-full" onClick={() => openWa(ADMIN_WA, renewMessage(account, data.profile.businessName, promoLeft))}><MessageCircle size={16} />{isPro ? 'Perpanjang' : 'Aktivasi'} via WA</Btn>
        <Btn variant="ghost" className="w-full" onClick={openUpgrade}>{isPro ? 'Masukkan License Key' : 'Lihat Juragan Pro'}</Btn>
        <Btn variant="ghost" className="w-full" onClick={lock}><Lock size={16} />Kunci Layar ke Mode Kasir</Btn>
      </div>
      {!isDemo && <BranchCard />}
      {!isDemo && <OtpPeek />}
      <div className={`${cardCls} space-y-3`}>
        <Field label={isPro ? 'Nama Usaha 🔒' : 'Nama Usaha'}><Input readOnly={isPro} value={p.businessName} onChange={(e) => setP({ ...p, businessName: e.target.value })} /></Field>
        {isPro && <p className="text-xs text-[var(--muted)]">Terikat Lisensi Pro — hubungi Admin WA untuk ganti nama usaha.</p>}
        {[['ownerName', 'Nama Pemilik'], ['whatsapp', 'Nomor WhatsApp'], ['bankAccount', 'No. Rekening']].map(([k, l]) => (
          <Field key={k} label={l}><Input value={p[k]} onChange={(e) => setP({ ...p, [k]: e.target.value })} /></Field>
        ))}
        {!isDemo && <Field label="Nomor WhatsApp Toko (penerima OTP cadangan)"><Input inputMode="tel" value={p.shopWhatsapp} onChange={(e) => setP({ ...p, shopWhatsapp: e.target.value })} /></Field>}
        <Field label="Ubah PIN Owner (kosongkan jika tetap)"><Input type="password" inputMode="numeric" maxLength={4} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} /></Field>
        <Btn className="w-full" onClick={save}>Simpan Profil</Btn>
      </div>
      <div className={`${cardCls} space-y-2`}>
        {data.qrisImage && <img src={data.qrisImage} alt="QRIS" className="mx-auto h-28 rounded-xl bg-white p-1" />}
        <FileBtn className="w-full" accept="image/*" locked={!isPro} onLocked={upgrade} onFile={(f) => upload(f, (v) => update((d) => ({ ...d, qrisImage: v })))}><QrCode size={14} />Upload Foto QRIS</FileBtn>
        {isPro && b.logo && <img src={b.logo} alt="Logo" className="mx-auto h-16 rounded-xl" />}
        <FileBtn className="w-full" accept="image/*" locked={!isPro} onLocked={upgrade} onFile={(f) => upload(f, (logo) => brand({ logo }))}><Upload size={14} />Upload Logo Usaha</FileBtn>
        {isPro ? (
          <>
            <Field label="Salam struk"><Input value={b.receiptGreeting} onChange={(e) => brand({ receiptGreeting: e.target.value })} /></Field>
            <Field label="Catatan invoice"><Input value={b.invoiceNote} onChange={(e) => brand({ invoiceNote: e.target.value })} /></Field>
            <Field label="Warna tema"><input type="color" value={b.accent} onChange={(e) => brand({ accent: e.target.value })} className="block h-10 w-full" /></Field>
          </>
        ) : <Btn variant="ghost" className="w-full" onClick={upgrade}>Salam Struk & Warna Tema <ProBadge /></Btn>}
      </div>
      <div className={`${cardCls} space-y-2`}>
        <Btn variant="ghost" className="w-full" onClick={backup}><Download size={14} />Simpan Cadangan Data</Btn>
        {!isDemo && <FileBtn className="w-full" accept=".json,application/json" onFile={restore}><Upload size={14} />Pulihkan Data Toko</FileBtn>}
      </div>
      <Btn variant="ghost" className="w-full" onClick={logout}><LogOut size={16} />{isDemo ? 'Keluar dari Demo' : 'Keluar Akun'}</Btn>
      {!isDemo && <Btn variant="danger" className="w-full" onClick={() => { setWipePin(''); setWiping(true); }}><Trash2 size={16} />Hapus Toko & Reset Data Lokal</Btn>}
      {wiping && (
        <Modal title="Hapus Toko di Perangkat Ini?" onClose={() => setWiping(false)}>
          <p className="text-sm text-red-500">Semua menu, transaksi, dan kas di perangkat ini akan hilang permanen. Simpan cadangan dulu. Akun Anda di server tidak dihapus.</p>
          <Btn variant="ghost" className="w-full" onClick={backup}><Download size={14} />Simpan Cadangan Data</Btn>
          <Field label="Masukkan ulang PIN Owner"><Input type="password" inputMode="numeric" maxLength={4} value={wipePin} onChange={(e) => setWipePin(e.target.value.replace(/\D/g, ''))} /></Field>
          <Btn variant="danger" className="w-full" disabled={wipePin.length !== 4} onClick={async () => (await pinOk(data.profile, account, wipePin) ? wipe() : toast('PIN salah'))}>Hapus Permanen</Btn>
        </Modal>
      )}
    </div>
  );
}

/* ───────────────────────── Gerbang masuk: Login / Daftar / Demo ───────────────────────── */
const passHash = (u, password) => sha(`${SECRET_SALT}:PW:${u}:${password}`);
const rememberAccount = async (u, password) => {
  const all = readJson(KEY_ACCOUNTS, {});
  all[u] = await passHash(u, password);
  localStorage.setItem(KEY_ACCOUNTS, JSON.stringify(all));
};

function Gate({ onDemo, onEnter, onSecret }) {
  const [tab, setTab] = useState('login');
  const [f, setF] = useState({ username: '', password: '', businessName: '', ownerName: '', whatsapp: '', ownerPin: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => { setF((x) => ({ ...x, [k]: e.target.value })); setError(''); };
  const u = normUser(f.username);

  const login = async () => {
    const key = dataKey(u);
    const local = async () => {
      if (readJson(KEY_ACCOUNTS, {})[u] !== (await passHash(u, f.password))) throw new Error(SB_READY ? 'Tidak ada koneksi internet. Masuk offline hanya untuk akun yang pernah masuk di HP ini.' : 'Username atau password salah');
      onEnter({ username: u }, loadData(key) || defaultData());
    };
    if (!SB_READY) return local();
    let session, row = null;
    try {
      session = await authSignIn(u, f.password);
      row = await fetchRow(session).catch(() => null);
    } catch (e) {
      if (e instanceof TypeError) return local(); // fetch gagal = offline
      throw e;
    }
    await rememberAccount(u, f.password);
    const stored = loadData(key);
    const data = stored || defaultData();
    const serverPin = await fetchPin(session).catch(() => null); // PIN Owner sama di semua perangkat
    if (row) {
      if (!stored) data.profile = { ...data.profile, businessName: row.business_name, ownerName: row.owner_name, whatsapp: row.whatsapp };
      if (row.is_pro) data.proExpiresAt = later(data.proExpiresAt, row.pro_expires_at || '');
    } else if (!stored) data.profile = { ...data.profile, businessName: 'Usaha Saya', ownerName: u };
    if (serverPin) data.profile = { ...data.profile, pinHash: serverPin, pinDirty: false };
    onEnter(session, data, { needPin: !stored && !serverPin });
  };

  const register = async () => {
    const profile = { businessName: f.businessName.trim(), ownerName: f.ownerName.trim(), whatsapp: f.whatsapp.trim(), bankAccount: '', ownerPin: f.ownerPin };
    if (!/^[a-z0-9._@-]{3,60}$/.test(u)) throw new Error('Username 3–60 karakter: huruf, angka, titik, strip');
    if (f.password.length < 6) throw new Error('Password minimal 6 karakter');
    if (!profile.businessName || !profile.ownerName) throw new Error('Nama Usaha dan Nama Pemilik wajib diisi');
    if (waNumber(profile.whatsapp).length < 10 || profile.whatsapp.length > 20) throw new Error('Nomor WhatsApp tidak valid');
    if (!/^\d{4}$/.test(profile.ownerPin)) throw new Error('PIN Owner harus 4 digit');
    let session = { username: u };
    if (SB_READY) {
      session = await authSignUp(u, f.password).catch((e) => { throw e instanceof TypeError ? new Error('Daftar akun butuh koneksi internet') : e; });
      await insertRow(session, profile).catch(() => false); // diulang otomatis saat aplikasi dibuka
      trackMetric('store_registered', 0, false, session);
    } else if (readJson(KEY_ACCOUNTS, {})[u]) throw new Error(NAME_TAKEN);
    await rememberAccount(u, f.password);
    profile.pinHash = await pinHashOf(u, profile.ownerPin); profile.pinDirty = true; // terkirim ke server oleh efek sinkron
    onEnter(session, { ...defaultData(), profile }, { owner: true });
  };

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    try { await (tab === 'login' ? login() : register()); }
    catch (err) { setError(err.message); }
    setBusy(false);
  };

  return (
    <div className="mx-auto w-full max-w-md flex-1 overflow-y-auto p-6">
      <div className="mb-6 mt-4 text-center">
        <div className="mx-auto mb-3 w-16"><Logo size={64} /></div>
        <h1 className="text-3xl font-bold tracking-tight">Gera Saku</h1>
        <p className="text-sm text-[var(--muted)]">Kasir, keuangan & HPP dalam satu saku.</p>
      </div>
      <div className="mb-4 flex gap-1 rounded-xl border border-[var(--line)] bg-[var(--field)] p-1">
        {[['login', 'Masuk Akun'], ['register', 'Daftar Usaha Baru']].map(([v, l]) => (
          <button type="button" key={v} onClick={() => { setTab(v); setError(''); }} className={`min-h-10 flex-1 rounded-xl text-sm font-bold ${tab === v ? 'bg-[var(--card)] text-[var(--text)] shadow-[0_1px_2px_rgba(15,23,42,0.08)]' : 'text-[var(--muted)]'}`}>{l}</button>
        ))}
      </div>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Username"><Input autoCapitalize="none" autoComplete="username" value={f.username} onChange={(e) => { setF((x) => ({ ...x, username: e.target.value.toLowerCase().replace(/\s+/g, '') })); setError(''); }} /></Field>
        <Field label="Password"><PasswordInput autoComplete={tab === 'login' ? 'current-password' : 'new-password'} value={f.password} onChange={set('password')} /></Field>
        {tab === 'register' && (
          <>
            <Field label="Nama Usaha"><Input value={f.businessName} onChange={set('businessName')} /></Field>
            <Field label="Nama Pemilik"><Input value={f.ownerName} onChange={set('ownerName')} /></Field>
            <Field label="Nomor WhatsApp"><Input inputMode="tel" value={f.whatsapp} onChange={set('whatsapp')} /></Field>
            <Field label="PIN Owner 4 Digit"><Input type="password" inputMode="numeric" maxLength={4} value={f.ownerPin} onChange={(e) => setF((x) => ({ ...x, ownerPin: e.target.value.replace(/\D/g, '') }))} /></Field>
          </>
        )}
        {error && <p role="alert" className="text-sm text-red-500">{error}</p>}
        <button type="submit" disabled={busy || !u || !f.password} className="w-full rounded-xl bg-[var(--accent)] py-3.5 text-sm font-bold text-[var(--on-accent)] disabled:opacity-40">{busy ? 'Memproses…' : tab === 'login' ? 'Masuk' : 'Daftar'}</button>
      </form>
      <div className="mt-6 border-t border-[var(--line)] pt-4">
        <Btn variant="ghost" className="w-full" onClick={onDemo}><Play size={16} />Coba Mode Demo</Btn>
      </div>
      <p className="mt-4 text-center"><SecretTag onUnlock={onSecret} /></p>
    </div>
  );
}

/* Setelah masuk di perangkat baru: pindahkan data lama, atau buat PIN Owner */
function SetupModal({ legacy, needPin, onImport, onSkipImport, onPin }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const input = <Input type="password" inputMode="numeric" maxLength={4} value={pin} onChange={(e) => { setPin(e.target.value.replace(/\D/g, '')); setError(''); }} aria-label="PIN 4 digit" className="text-center text-xl tracking-[0.5em]" />;
  if (legacy) {
    return (
      <Modal title="Data toko lama ditemukan" onClose={onSkipImport} z="z-50">
        <p className="text-sm">Pindahkan data <b>{legacy.profile.businessName}</b> ke akun ini? Masukkan PIN Owner toko tersebut.</p>
        {input}
        {error && <p className="text-sm text-red-500">{error}</p>}
        <Btn className="w-full" disabled={pin.length !== 4} onClick={() => (pin === legacy.profile.ownerPin ? onImport() : setError('PIN salah'))}>Pindahkan Data</Btn>
        <Btn variant="ghost" className="w-full" onClick={onSkipImport}>Lewati</Btn>
      </Modal>
    );
  }
  if (!needPin) return null;
  return (
    <Modal title="Buat PIN Owner perangkat ini" onClose={() => {}} z="z-50">
      {input}
      <Btn className="w-full" disabled={pin.length !== 4} onClick={() => onPin(pin)}>Simpan PIN</Btn>
    </Modal>
  );
}

/* ───────────────────────── Root ───────────────────────── */
const TABS = [
  { id: 'beranda', label: 'Beranda', icon: Home, View: BerandaTab },
  { id: 'saku', label: 'Saku', icon: Wallet, View: SakuTab },
  { id: 'invoice', label: 'Invoice', icon: FileText, View: InvoiceTab },
  { id: 'hpp', label: 'HPP', icon: Calculator, View: HppTab },
  { id: 'profil', label: 'Profil', icon: User, View: ProfilTab },
];

const branchesOf = (u) => arr(readJson(KEY_BRANCHES(u), [])).filter((b) => b && typeof b.id === 'string').map((b) => ({ id: b.id, name: str(b.name, 'Cabang') }));
function boot() {
  const s = readJson(KEY_SESSION, null);
  if (s?.demo) return { auth: s, data: loadData(KEY_DEMO) || demoData(), branch: 'main', branches: [], mode: 'owner' };
  const branches = s?.username ? branchesOf(s.username) : [];
  const last = s?.username ? localStorage.getItem(KEY_BRANCH(s.username)) : '';
  const branch = branches.some((b) => b.id === last) ? last : 'main';
  const data = s?.username ? loadData(dataKey(s.username, branch)) : null;
  if (!data) return { auth: null, data: null, branch: 'main', branches: [], mode: null };
  const kasirAt = Number(localStorage.getItem(KEY_KASIR(s.username)));
  return { auth: s, data, branch, branches, mode: Date.now() - kasirAt < KASIR_GRACE ? 'kasir' : null };
}
const legacyFor = (username) => (localStorage.getItem(`${KEY_LEGACY}_claimed`) || localStorage.getItem(dataKey(username)) ? null : loadData(KEY_LEGACY));

function GeraSaku() {
  const [state, setState] = useState(boot);
  const [mode, setMode] = useState(() => state.mode); // null = belum memilih Mode Owner / Mode Kasir
  const [theme, setTheme] = useState(() => localStorage.getItem(KEY_THEME) || 'light');
  const [unlocked, setUnlocked] = useState(() => Boolean(state.auth?.demo));
  const [tab, setTab] = useState('beranda');
  const [cashier, setCashier] = useState(null);
  const [intent, setIntent] = useState('');
  const [setup, setSetup] = useState({ legacy: null, needPin: false });
  const [pinThen, setPinThen] = useState(null);
  // Pilih cabang tiap masuk Mode Kasir (termasuk muat ulang dalam masa tenggang OTP), kecuali sudah ada shift berjalan di cabang aktif
  const [picking, setPicking] = useState(() => Boolean(state.mode === 'kasir' && state.data && !state.auth?.demo && proActive(state.data) && state.branches.length && !state.data.shift));
  const [upgrade, setUpgrade] = useState(false);
  const [voidReq, setVoidReq] = useState(null);
  const [help, setHelp] = useState(false);
  const [dev, setDev] = useState(false);
  const [toastMsg, setToast] = useState('');
  const [printJob, setPrintJob] = useState(null);
  const [, setTick] = useState(0);
  const { auth, data, branch, branches } = state;
  metricAuth = auth;
  const dataRef = useRef(data), authRef = useRef(auth), sync = useRef(null);
  dataRef.current = data; authRef.current = auth;
  const isDemo = Boolean(auth?.demo);
  const account = isDemo ? 'demo' : auth?.username || '';
  const isPro = data ? proActive(data) : false;

  const toast = (m) => setToast(m);
  const update = (fn) => setState((s) => (s.data ? { ...s, data: fn(s.data) } : s));
  const branchRef = useRef(branch);
  branchRef.current = branch;
  const slotMax = isPro ? SLOT_PRO + extraActive(data) : SLOT_FREE;
  // Pro habis: shift baru selalu di toko utama; cabang lama dan histori tetap utuh, shift yang masih berjalan boleh diselesaikan
  useEffect(() => { if (mode === 'kasir' && !isDemo && !isPro && branch !== 'main' && !data?.shift) switchBranch('main'); }); // eslint-disable-line react-hooks/exhaustive-deps
  const slotUsed = 1 + branches.length;

  /* Cabang: tiap cabang punya dokumen data lokal sendiri; masa Pro, PIN, dan branding melekat pada akun */
  const saveBranches = (list) => { try { localStorage.setItem(KEY_BRANCHES(authRef.current.username), JSON.stringify(list)); } catch { /* penyimpanan penuh */ } };
  const switchBranch = (id) => {
    const cur = dataRef.current, a = authRef.current;
    if (!cur || !a?.username || id === branchRef.current) return;
    const meta = branches.find((b) => b.id === id);
    const base = loadData(dataKey(a.username, id)) || { ...defaultData(), profile: { ...cur.profile, businessName: meta?.name || cur.profile.businessName, bankAccount: '' } };
    const next = {
      ...base, proExpiresAt: cur.proExpiresAt, extraSlots: cur.extraSlots, usedKeys: cur.usedKeys, pendingKeys: cur.pendingKeys, customBranding: cur.customBranding,
      profile: { ...base.profile, ownerPin: cur.profile.ownerPin, pinHash: cur.profile.pinHash, pinDirty: cur.profile.pinDirty },
    };
    try { localStorage.setItem(KEY_BRANCH(a.username), id); } catch { /* penyimpanan penuh */ }
    setCashier(null); setTab('beranda');
    setState((st) => ({ ...st, branch: id, data: next }));
  };
  const setBranchList = (list) => {
    if (!authRef.current?.username) return;
    saveBranches(list);
    setState((st) => ({ ...st, branches: list }));
    if (branchRef.current !== 'main' && !list.some((b) => b.id === branchRef.current)) switchBranch('main'); // cabang dihapus dari perangkat lain
  };
  /* Mengembalikan pesan error, atau '' jika berhasil */
  const addBranch = async (rawName) => {
    const name = rawName.trim().slice(0, 60);
    if (!name) return 'Nama cabang wajib diisi';
    if (slotUsed >= slotMax) return isPro ? `Slot penuh (${slotUsed}/${slotMax}). Hapus satu cabang untuk menambah yang baru.` : `Cabang butuh Juragan Pro (${SLOT_PRO} slot).`;
    const id = uid();
    if (SB_READY && auth.token) {
      try {
        const r = await post('/rest/v1/gera_saku_branches', { id, name }, (await freshSession(auth)).token, { Prefer: 'return=minimal' });
        if (!r.ok) return /Slot cabang penuh/.test(str(r.json?.message)) ? `Slot penuh di server (${str(r.json.message).replace(/^.*?: /, '')}). Perpanjang Juragan Pro atau hapus cabang.` : /PGRST205|42P01/.test(errText(r)) || r.status === 404 ? 'Fitur cabang belum aktif di server (jalankan supabase-cabang.sql)' : `Gagal menambah cabang: ${str(r.json?.message).trim() || r.status}`;
      } catch { return 'Menambah cabang butuh koneksi internet'; }
    } else if (SB_READY) return 'Menambah cabang butuh koneksi internet';
    const list = [...branches, { id, name }];
    saveBranches(list); setState((st) => ({ ...st, branches: list }));
    return '';
  };
  const removeBranch = async (id) => {
    if (id === 'main') return;
    if (SB_READY && auth.token) {
      try { await sbFetch(`/rest/v1/gera_saku_branches?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', token: (await freshSession(auth)).token }); }
      catch { return toast('Menghapus cabang butuh koneksi internet'); }
    }
    if (branch === id) switchBranch('main');
    const list = branches.filter((b) => b.id !== id);
    saveBranches(list); setState((st) => ({ ...st, branches: list }));
    localStorage.removeItem(dataKey(account, id)); // data di server tidak dihapus
    toast('Cabang dihapus dari perangkat ini');
  };
  const rpc = async (fn, body) => {
    const cur = authRef.current, fresh = await freshSession(cur);
    if (fresh !== cur) setState((st) => ({ ...st, auth: fresh }));
    return post(`/rest/v1/rpc/${fn}`, body, fresh.token);
  };

  useEffect(() => { if (!toastMsg) return; const t = setTimeout(() => setToast(''), 3000); return () => clearTimeout(t); }, [toastMsg]);
  useEffect(() => { localStorage.setItem(KEY_THEME, theme); }, [theme]);
  useEffect(() => {
    if (!auth || !data) return;
    try {
      localStorage.setItem(isDemo ? KEY_DEMO : dataKey(auth.username, branch), JSON.stringify(data));
      localStorage.setItem(KEY_SESSION, JSON.stringify(auth));
    } catch { toast('Penyimpanan penuh! Simpan cadangan lalu hapus foto.'); }
  }, [auth, data, branch]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (printJob) { const t = setTimeout(() => window.print(), 250); return () => clearTimeout(t); } }, [printJob]);
  // Cek kedaluwarsa Pro secara berkala saat aplikasi dibiarkan terbuka
  useEffect(() => { const t = setInterval(() => setTick((n) => n + 1), 60000); return () => clearInterval(t); }, []);

  /* Sinkron latar belakang: baris profil, kode tertunda, status Pro */
  const syncKey = SB_READY && auth?.token ? auth.username : '';
  useEffect(() => {
    if (!syncKey) return;
    let alive = true;
    const run = async () => {
      try {
        const session = await freshSession(auth);
        if (session !== auth && alive) setState((s) => ({ ...s, auth: session }));
        /* Baris profil harus ada dulu, kalau tidak kode tertunda gagal terus dan masa berlaku tetap null */
        let row = await fetchRow(session);
        if (!row) { await insertRow(session, data.profile); row = await fetchRow(session); }
        /* PIN Owner satu kesatuan antar perangkat: server menyimpan hash, perangkat mengikutinya */
        const serverPin = await fetchPin(session).catch(() => null);
        if (serverPin !== null && alive) {
          const pr = dataRef.current.profile;
          if (pr.pinDirty && pr.pinHash) { if (await pushPin(session, pr.pinHash)) update((d) => ({ ...d, profile: { ...d.profile, pinDirty: false } })); }
          else if (serverPin) { if (serverPin !== pr.pinHash) update((d) => ({ ...d, profile: { ...d.profile, pinHash: serverPin } })); }
          else if (pr.pinHash || pr.ownerPin !== '0000') { // server belum punya: kirim PIN perangkat ini (PIN bawaan 0000 tidak pernah dikirim otomatis)
            const hash = pr.pinHash || (await pinHashOf(auth.username, pr.ownerPin));
            if (await pushPin(session, hash)) update((d) => ({ ...d, profile: { ...d.profile, pinHash: hash, pinDirty: false } }));
          }
        }
        const ex = await fetchExtra(session).catch(() => null);
        if (ex && alive) update((d) => (d.extraSlots?.n === ex.n && d.extraSlots?.until === ex.until ? d : { ...d, extraSlots: ex }));
        let rejected = false;
        for (const key of data.pendingKeys) {
          if (!(await serverActivate(session, key))) rejected = true;
          if (alive) update((d) => ({ ...d, pendingKeys: d.pendingKeys.filter((k) => k !== key) }));
        }
        if (data.pendingKeys.length) row = await fetchRow(session);
        const serverDate = row?.is_pro && row.pro_expires_at ? row.pro_expires_at : '';
        /* Kode ditolak server: Pro lokal tanpa dukungan server dibatalkan (data transaksi tidak disentuh) */
        if (alive && rejected) update((d) => ({ ...d, proExpiresAt: serverDate }));
        else if (alive && serverDate) update((d) => ({ ...d, proExpiresAt: later(d.proExpiresAt, serverDate) }));
        /* Semua akun: Pro aktif di HP tetapi server kosong/habis (aktivasi lama) -> kirim ulang kode terakhir agar server mengisi 30 hari */
        else if (alive && !serverDate && !HEALED.has(auth.userId) && proActive(data) && data.forcePro === undefined) {
          HEALED.add(auth.userId);
          for (const k of data.usedKeys.slice(-3).reverse()) {
            const server = await serverActivate(session, k).catch(() => null);
            if (server) { update((d) => ({ ...d, proExpiresAt: later(d.proExpiresAt, server) })); break; }
          }
        }
      } catch { /* offline: pakai data perangkat */ }
    };
    run();
    window.addEventListener('online', run);
    return () => { alive = false; window.removeEventListener('online', run); };
  }, [syncKey]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Sinkron transaksi / arus kas / log antar perangkat. Mode Demo tidak punya userId, jadi tidak pernah ikut. */
  const storeId = SB_READY && !isDemo && auth?.token ? auth.userId || '' : '';
  useEffect(() => {
    if (!storeId) return undefined;
    const st = { alive: true, ready: false, busy: false, again: false, bc: undefined, stateOk: false, meta: readJson(`gera_saku_state_${storeId}_${branch}`, { at: '', sig: '' }), map: { transactions: {}, cashflow: {}, logs: {}, ...readJson(syncMapKey(storeId, branch), {}) } };
    sync.current = st;
    const saveMap = () => { try { localStorage.setItem(syncMapKey(storeId, branch), JSON.stringify(st.map)); } catch { /* penyimpanan penuh */ } };
    const saveMeta = () => { try { localStorage.setItem(`gera_saku_state_${storeId}_${branch}`, JSON.stringify(st.meta)); } catch { /* penyimpanan penuh */ } };
    const session = async () => {
      const cur = authRef.current;
      const next = await freshSession(cur);
      if (next !== cur && st.alive) setState((x) => (x.auth?.userId === next.userId ? { ...x, auth: next } : x));
      return next;
    };
    /* Dukungan cabang di server (kolom branch_id) dideteksi sekali; daftar cabang diperbarui sekalian */
    const detect = async () => {
      const s0 = await session();
      const list = await fetchBranches(s0);
      st.bc = st.bc || list !== null;
      if (list) setBranchList(list);
      return { ...s0, branch, bc: st.bc };
    };
    const pullState = async (s) => {
      if (!s.bc) return;
      const r = await sbFetch(`/rest/v1/gera_saku_state?branch_id=eq.${encodeURIComponent(branch)}&select=doc,updated_at`, { token: s.token });
      if (!r.ok) return; // tabel belum ada: data master tetap lokal
      st.stateOk = true;
      const row = r.json?.[0];
      if (!row || row.updated_at === st.meta.at) return;
      // shortcut: terakhir-menang per dokumen; perubahan menu yang belum terkirim di perangkat lain kalah dari versi server. Pecah per tabel bila sering bentrok.
      const base = dataRef.current, next = applyMaster(base, row.doc);
      dataRef.current = next;
      update((d) => (d === base ? next : applyMaster(d, row.doc)));
      st.meta = { at: row.updated_at, sig: sigMaster(next) }; saveMeta();
    };
    const pushState = async (s) => {
      if (!s.bc || !st.stateOk || !dataRef.current) return;
      const d = dataRef.current, sig = sigMaster(d);
      if (sig === st.meta.sig) return;
      // shortcut: batas 400 KB per dokumen agar storage Supabase kecil; di atas itu data master tetap lokal (pecah per tabel bila perlu)
      if (JSON.stringify(masterOf(d)).length > 400000) return;
      const r = await sbFetch('/rest/v1/gera_saku_state?on_conflict=store_id,branch_id', {
        method: 'POST', token: s.token, headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify({ branch_id: branch, doc: masterOf(d) }),
      });
      if (!r.ok) throw new Error(errText(r));
      st.meta = { at: str(r.json?.[0]?.updated_at, st.meta.at), sig }; saveMeta();
    };
    const pull = async () => {
      const s = await detect();
      const fetched = await Promise.all(SYNC.map((sp) => pullTable(s, sp)));
      if (!st.alive) return;
      const known = {};
      SYNC.forEach((sp, i) => {
        known[sp.key] = st.map[sp.key];
        st.map[sp.key] = Object.fromEntries(fetched[i].map((r) => [r.id, sigOf(sp, r)]));
      });
      const merge = (d) => { const next = { ...d }; SYNC.forEach((sp, i) => { next[sp.key] = mergeRows(sp, d[sp.key], fetched[i], known[sp.key]); }); return next; };
      const base = dataRef.current, merged = base && merge(base);
      if (!merged) return;
      dataRef.current = merged; // push berikutnya harus melihat hasil gabungan, bukan data sebelum digabung
      update((d) => (d === base ? merged : merge(d)));
      saveMap();
      await pullState(s);
    };
    const push = async () => {
      if (!st.ready) return;
      if (st.busy) { st.again = true; return; }
      st.busy = true;
      try {
        do {
          st.again = false;
          const s = { ...(await session()), branch, bc: st.bc };
          if (!st.alive || !dataRef.current) return;
          for (const sp of SYNC) await pushTable(s, sp, dataRef.current[sp.key], st.map[sp.key]);
          saveMap();
        } while (st.again && st.alive);
      } catch { /* offline: dicoba lagi saat ada perubahan, layar aktif, atau online */ } finally { st.busy = false; }
    };
    let inflight = null;
    const refresh = () => {
      inflight ||= (async () => { try { await pull(); st.ready = true; await push(); await pushState({ ...(await session()), branch, bc: st.bc }); } catch { /* offline */ } finally { inflight = null; } })();
      return inflight;
    };
    st.push = push;
    st.pushMaster = async () => { if (!st.ready) return; try { await pushState({ ...(await session()), branch, bc: st.bc }); } catch { /* offline: dicoba lagi */ } };

    const onEvent = (sp) => (p) => {
      if (!st.alive) return;
      const m = st.map[sp.key];
      if (p.eventType === 'DELETE') {
        const id = p.old?.id;
        if (id === undefined || !(id in m)) return; // hanya baris yang kita kenal
        delete m[id]; saveMap();
        update((d) => ({ ...d, [sp.key]: d[sp.key].filter((r) => r.id !== id) }));
        return;
      }
      if (st.bc && str(p.new?.branch_id, 'main') !== branch) return; // baris milik cabang lain
      const row = sp.fromRow(p.new || {});
      if (!row.id || m[row.id] === sigOf(sp, row)) return; // gema dari perubahan sendiri
      m[row.id] = sigOf(sp, row); saveMap();
      update((d) => ({ ...d, [sp.key]: [row, ...d[sp.key].filter((r) => r.id !== row.id)].sort(byNewest) }));
    };
    const rt = new RealtimeClient(`${SB_URL.replace(/^http/, 'ws')}/realtime/v1`, { params: { apikey: SB_KEY } });
    // Token akun harus terpasang SEBELUM join, kalau tidak Realtime menganggap anon dan RLS menyembunyikan semua baris
    const setToken = async () => { let token = authRef.current?.token; try { token = (await session()).token; } catch { /* offline */ } if (token) await rt.setAuth(token); };
    const channel = rt.channel(`gera-saku-${storeId}-${branch}`);
    SYNC.forEach((sp) => channel.on('postgres_changes', { event: '*', schema: 'public', table: sp.table, filter: `store_id=eq.${storeId}` }, onEvent(sp)));
    setToken().then(async () => {
      if (!st.alive) return;
      // Tabel data master hanya didaftarkan bila server mendukung, supaya channel tidak gagal bergabung
      try { await detect(); } catch { /* gangguan sementara: refresh() mengulang deteksi */ }
      if (st.bc) channel.on('postgres_changes', { event: '*', schema: 'public', table: 'gera_saku_state', filter: `store_id=eq.${storeId}` }, (p) => {
        if (st.alive && str(p.new?.branch_id) === branch && p.new?.updated_at !== st.meta.at) session().then((s0) => pullState({ ...s0, branch, bc: st.bc })).catch(() => {});
      });
      if (st.alive) channel.subscribe((status) => { if (status === 'SUBSCRIBED') refresh(); }); // sambung/sambung ulang = ambil ulang agar tidak ada yang terlewat
    });
    refresh();
    const tokenTimer = setInterval(() => setToken(), 20 * 60 * 1000); // JWT Supabase berlaku 1 jam
    const wake = () => { if (document.visibilityState === 'visible') { setToken(); refresh(); } };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    return () => {
      st.alive = false; sync.current = null; clearInterval(tokenTimer);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
      rt.removeChannel(channel); rt.disconnect();
    };
  }, [storeId, branch]); // eslint-disable-line react-hooks/exhaustive-deps
  // Kirim perubahan lokal (transaksi baru, void, hapus) ke server
  useEffect(() => {
    const st = sync.current;
    if (!st?.ready) return undefined;
    const t = setTimeout(st.push, 400);
    return () => clearTimeout(t);
  }, [data?.transactions, data?.cashflow, data?.logs]);
  useEffect(() => {
    const st = sync.current;
    if (!st?.ready) return undefined;
    const t = setTimeout(() => st.pushMaster?.(), 1500);
    return () => clearTimeout(t);
  }, [data?.categories, data?.products, data?.receivables, data?.invoices, data?.target, data?.profile, data?.customBranding]);

  /* Mengembalikan pesan error, atau '' jika berhasil */
  const activate = async (input) => {
    if (isDemo) return 'Daftar akun dulu untuk mengaktifkan Pro';
    const key = await checkLicense(account, input);
    if (!key) return 'License Key tidak valid untuk username ini atau periodenya sudah lewat';
    if (data.usedKeys.includes(key)) return 'License Key ini sudah dipakai';
    let expires = addDays(data.proExpiresAt), pending = false;
    if (SB_READY) {
      try {
        const session = await freshSession(auth);
        let server;
        try { server = await serverActivate(session, key); } catch (e) {
          if (e instanceof TypeError) throw e;
          await insertRow(session, data.profile); // baris profil belum ada (mis. daftar saat offline)
          server = await serverActivate(session, key);
        }
        if (!server) return 'License Key ditolak server (sudah dipakai)';
        expires = later(server, data.proExpiresAt);
      } catch (e) {
        if (!(e instanceof TypeError)) return `Gagal menyimpan masa berlaku ke server: ${str(e.message).trim() || 'coba lagi'}`;
        pending = true; // offline: dikirim otomatis saat online
      }
    }
    update(({ forcePro, ...d }) => ({ ...d, proExpiresAt: expires, usedKeys: [...d.usedKeys, key], pendingKeys: pending ? [...d.pendingKeys, key] : d.pendingKeys }));
    toast(`Juragan Pro aktif sampai ${fmtDay(expires)} 🎉`);
    return '';
  };
  const syncProfile = async (profile) => {
    if (!syncKey) return;
    try { await updateRow(await freshSession(auth), profile); } catch { /* dicoba lagi saat simpan berikutnya */ }
  };

  const reset = () => { setCashier(null); setTab('beranda'); setPinThen(null); setUpgrade(false); setVoidReq(null); setHelp(false); setSetup({ legacy: null, needPin: false }); };
  const enter = (session, next, { needPin = false, owner = false } = {}) => {
    reset(); setUnlocked(Boolean(session.demo));
    const legacy = session.demo ? null : legacyFor(session.username);
    setSetup({ legacy, needPin });
    setMode(session.demo || needPin || owner || legacy ? 'owner' : null); // pengaturan awal (PIN / data lama) hanya untuk Owner
    const list = session.demo ? [] : branchesOf(session.username);
    setState({ auth: session, data: next, branch: 'main', branches: list });
    if (!session.demo) try { localStorage.setItem(KEY_BRANCH(session.username), 'main'); } catch { /* penyimpanan penuh */ }
  };
  const logout = () => {
    localStorage.removeItem(KEY_SESSION);
    if (account) localStorage.removeItem(KEY_KASIR(account));
    setMode(null);
    if (isDemo) localStorage.removeItem(KEY_DEMO);
    reset(); setState({ auth: null, data: null, branch: 'main', branches: [] });
  };
  const wipe = () => {
    branchesOf(account).forEach((b) => localStorage.removeItem(dataKey(account, b.id)));
    [KEY_BRANCHES(account), KEY_BRANCH(account)].forEach((k) => localStorage.removeItem(k));
    localStorage.removeItem(dataKey(account));
    if (localStorage.getItem(`${KEY_LEGACY}_claimed`) === account) [KEY_LEGACY, `${KEY_LEGACY}_v1`].forEach((k) => localStorage.removeItem(k));
    const all = readJson(KEY_ACCOUNTS, {});
    if (SB_READY) { delete all[account]; localStorage.setItem(KEY_ACCOUNTS, JSON.stringify(all)); }
    logout();
  };
  const lock = () => { setUnlocked(false); setTab('beranda'); };

  const requireOwner = (fn) => (unlocked ? fn() : setPinThen(() => fn));
  const requirePro = (fn) => (isPro ? fn() : setUpgrade(true));
  const goTab = (id, why = '') => { const go = () => { setIntent(why); setTab(id); }; return id === 'beranda' ? go() : requireOwner(go); };
  const askVoid = (info, apply) => setVoidReq({
    ...info,
    apply: (reason) => {
      update((d) => ({ ...apply(d, reason), logs: [{ id: uid(), date: new Date().toISOString(), cashier: d.shift?.cashier || 'Owner', ...info, reason }, ...d.logs] }));
      if (info.action === 'Void transaksi') trackMetric('void', info.amount, isDemo);
      setVoidReq(null); toast('Void tercatat di log');
    },
  });
  const print = (node) => setPrintJob({ node, n: Date.now() });

  const dark = theme === 'dark';
  const accent = isPro ? data.customBranding.accent : DEFAULT_ACCENT;
  const vars = {
    '--accent': accent, '--on-accent': textOn(accent),
    '--bg': dark ? '#0B0F17' : '#F8FAFC', '--card': dark ? '#131B28' : '#FFFFFF',
    '--field': dark ? '#0B0F17' : '#F1F5F9', '--hero': dark ? '#131B28' : '#0F172A',
    '--text': dark ? '#F8FAFC' : '#0F172A', '--muted': dark ? '#94A3B8' : '#64748B',
    '--line': dark ? '#1E293B' : '#E2E8F0',
    colorScheme: theme,
  };
  const themeBtn = <button type="button" aria-label="Ganti tema" onClick={() => setTheme(dark ? 'light' : 'dark')} className="rounded-lg p-2 text-[var(--muted)]">{dark ? <Sun size={18} /> : <Moon size={18} />}</button>;
  const gear = <button type="button" aria-label="Bantuan" onClick={() => setHelp(true)} className="rounded-lg p-2 text-[var(--muted)]"><Settings size={18} /></button>;
  const active = TABS.find((t) => t.id === (unlocked ? tab : 'beranda')) || TABS[0];
  const View = active.View;
  const context = {
    data, update, toast, askVoid, requirePro, print, isPro, account, isDemo, unlocked, intent, setIntent, activate, syncProfile, logout, wipe, lock,
    branch, branches, slotMax, slotUsed, switchBranch, addBranch, removeBranch, rpc, cloud: SB_READY,
    openCashier: (recap = false) => setCashier({ recap }),
    goOwner: goTab,
    openUpgrade: () => setUpgrade(true),
  };

  return (
    <Ctx.Provider value={context}>
      <style>{`html,body{overflow-x:hidden}@media(min-width:768px){.cols-md{column-count:2;column-gap:1rem}.cols-md>*{break-inside:avoid;margin-bottom:.75rem}}button:not(:disabled){transition:transform .15s,background-color .15s,opacity .15s}button:not(:disabled):active{transform:scale(.98)}#gera-print{display:none}@media print{body>*:not(#gera-print){display:none!important}#gera-print{display:block!important;color:#000;background:#fff;font:12px system-ui,sans-serif;padding:8px}}`}</style>
      <div style={vars} className="min-h-[100dvh] bg-slate-900 text-[var(--text)] tabular-nums md:bg-[var(--bg)]">
        <div className="relative mx-auto flex h-[100dvh] w-full max-w-md flex-col overflow-hidden bg-[var(--bg)] md:max-w-none">
          {!data ? (
            <>
              <div className="flex justify-end gap-2 p-3 pb-0">{themeBtn}{gear}</div>
              <Gate onSecret={() => setDev(true)} onEnter={enter} onDemo={() => enter({ demo: true }, loadData(KEY_DEMO) || demoData())} />
            </>
          ) : !mode ? (
            <>
              <div className="flex justify-end gap-2 p-3 pb-0">{themeBtn}{gear}</div>
              <ModeSelect onOwner={() => { setUnlocked(true); setMode('owner'); }} onKasir={() => { setUnlocked(false); setMode('kasir'); setPicking(isPro && branches.length > 0 && !data.shift); /* Free/kedaluwarsa: efek di bawah mengarahkan ke toko utama */ try { localStorage.setItem(KEY_KASIR(account), String(Date.now())); } catch { /* penyimpanan penuh */ } }} />
            </>
          ) : picking ? (
            <BranchPick onDone={() => setPicking(false)} />
          ) : (
            <>
              {isDemo && !cashier && (
                <div className="flex items-center justify-between gap-2 bg-amber-400 px-4 py-1.5 text-xs font-semibold text-slate-900">
                  <span>Mode Demo (PIN 1234)</span>
                  <button type="button" className="underline" onClick={logout}>Keluar / Buat akun</button>
                </div>
              )}
              {cashier ? <KasirScreen startRecap={cashier.recap} onBack={() => setCashier(null)} /> : (
                <>
                  <header className="flex items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--card)] px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Logo size={28} src={isPro && data.customBranding.logo ? data.customBranding.logo : '/logo.png'} />
                      <p className="font-bold tracking-tight">Gera Saku</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {isPro
                        ? <span className="rounded-lg border border-[var(--line)] bg-[var(--field)] px-2.5 py-1 text-[11px] font-bold tracking-widest text-[var(--text)]">PRO</span>
                        : <button type="button" onClick={() => setUpgrade(true)} className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-bold tracking-tight text-[var(--on-accent)]">Upgrade Pro</button>}
                      {themeBtn}{gear}
                    </div>
                  </header>
                  <div className="flex min-h-0 flex-1 flex-col md:flex-row">
                  <main className="min-w-0 flex-1 overflow-y-auto p-4 md:p-6"><div className="mx-auto w-full max-w-6xl"><View /></div></main>
                  <nav className="grid grid-cols-5 border-t border-[var(--line)] bg-[var(--card)] md:order-first md:flex md:w-52 md:shrink-0 md:flex-col md:gap-1 md:border-r md:border-t-0 md:p-3">
                    {TABS.map((t) => {
                      const Icon = t.icon, on = active.id === t.id;
                      return (
                        <button type="button" key={t.id} onClick={() => goTab(t.id)} className={`relative flex flex-col items-center gap-1 pb-2 pt-2.5 text-[11px] font-semibold md:flex-row md:gap-3 md:rounded-xl md:px-3 md:py-2.5 md:text-sm ${on ? 'text-[var(--text)] md:bg-[var(--field)]' : 'text-[var(--muted)] md:hover:bg-[var(--field)]'}`}>
                          {on && <span className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-[var(--accent)] md:inset-x-auto md:inset-y-2 md:left-0 md:h-auto md:w-1" />}
                          <Icon size={20} strokeWidth={on ? 2.25 : 1.75} />{t.label}
                        </button>
                      );
                    })}
                  </nav>
                  </div>
                </>
              )}
              {voidReq && <VoidModal request={voidReq} onCancel={() => setVoidReq(null)} />}
              {pinThen && <PinModal onClose={() => setPinThen(null)} onSuccess={() => { setUnlocked(true); pinThen(); setPinThen(null); }} />}
              {upgrade && <UpgradeModal onClose={() => setUpgrade(false)} />}
              <SetupModal key={account} legacy={setup.legacy} needPin={setup.needPin}
                onImport={() => {
                  localStorage.setItem(`${KEY_LEGACY}_claimed`, account);
                  update((d) => ({ ...setup.legacy, proExpiresAt: d.proExpiresAt, usedKeys: d.usedKeys, pendingKeys: d.pendingKeys, profile: { ...setup.legacy.profile, whatsapp: setup.legacy.profile.whatsapp || d.profile.whatsapp } }));
                  setSetup({ legacy: null, needPin: false }); toast('Data lama dipindahkan');
                }}
                onSkipImport={() => setSetup((s) => ({ ...s, legacy: null }))}
                onPin={async (ownerPin) => { const pinHash = await pinHashOf(account, ownerPin); update((d) => ({ ...d, profile: { ...d.profile, ownerPin, pinHash, pinDirty: true } })); setSetup({ legacy: null, needPin: false }); }} />
            </>
          )}
          {help && <HelpModal onClose={() => setHelp(false)} onSecret={() => { setHelp(false); setDev(true); }} />}
          {dev && <DevConsole data={data} update={update} toast={toast} onClose={() => setDev(false)} />}
          {toastMsg && <div role="status" className="pointer-events-none absolute inset-x-4 top-16 z-[70] md:mx-auto md:max-w-sm rounded-xl bg-slate-800 px-3 py-2 text-center text-xs font-semibold text-white">{toastMsg}</div>}
        </div>
      </div>
      {printJob && createPortal(<div id="gera-print" key={printJob.n}>{printJob.node}</div>, document.body)}
    </Ctx.Provider>
  );
}

class ErrorBoundary extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div style={{ padding: 24, fontFamily: 'system-ui', textAlign: 'center' }}>
        <h2>Terjadi kesalahan</h2>
        <p>Data Anda masih tersimpan di perangkat ini.</p>
        <button type="button" onClick={() => { localStorage.removeItem(KEY_SESSION); window.location.reload(); }}>Kembali ke halaman depan</button>
      </div>
    );
  }
}

export default function App() {
  return <ErrorBoundary><GeraSaku /></ErrorBoundary>;
}
