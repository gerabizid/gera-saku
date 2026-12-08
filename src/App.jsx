// Gera Saku (by Project GERA) — All-in-One Business & POS Toolkit untuk UMKM
// Data operasional: 100% localStorage. Supabase: hanya pendaftaran & status Pro (opsional).
import React, { useState, useEffect, useRef, createContext, useContext } from 'react';
import { createPortal } from 'react-dom';
import {
  ShoppingCart, Wallet, FileText, Calculator, Target, Settings, Sun, Moon, Lock, Unlock,
  Plus, Minus, Trash2, X, Pencil, Download, Upload, Printer, MessageCircle,
  ChevronLeft, ChevronRight, Coffee, Store, Play, QrCode, Copy,
} from 'lucide-react';

/* ───────────────────────── Konstanta & util ───────────────────────── */
const KEY_USER = 'gera_saku_user';
const KEY_DEMO = 'gera_saku_demo';
const KEY_SESSION = 'gera_saku_session';
const KEY_THEME = 'gera_saku_theme';
const ADMIN_WA = '628111303098';
const DEV_PIN = '130398';
const SALT_PRO = 'GERA::PRO::s4ku-2026';
const SALT_RST = 'GERA::RST::s4ku-2026';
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
const waNumber = (n) => { const d = str(n).replace(/\D/g, ''); return d.startsWith('0') ? '62' + d.slice(1) : d.startsWith('8') ? '62' + d : d; };
const waLink = (n, text) => `https://wa.me/${waNumber(n)}?text=${encodeURIComponent(text)}`;
const openWa = (n, text) => window.open(waLink(n, text), '_blank', 'noopener');
const textOn = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 140 ? '#0f172a' : '#ffffff';
};

/* Hash deterministik (FNV-1a) untuk License Key & Reset Code, terikat Nama Usaha */
const normName = (s) => str(s).trim().toLowerCase().replace(/\s+/g, ' ');
function hash4(input) {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) { h ^= input.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36).toUpperCase().padStart(4, '0').slice(-4);
}
const licenseFor = (name) => {
  const letters = str(name).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4).padEnd(4, 'X');
  return `GERAPRO-${letters}-${hash4(SALT_PRO + normName(name))}`;
};
const resetCodeFor = (name) => `RST-${hash4(SALT_RST + normName(name))}`;
const sameCode = (a, b) => str(a).trim().toUpperCase() === b;

/* ───────────────────────── Model data & migrasi ───────────────────────── */
const defaultData = () => ({
  version: 2,
  profile: { businessName: '', ownerName: '', whatsapp: '', bankAccount: '', ownerPin: '0000' },
  isPro: false,
  qrisImage: '',
  customBranding: { logo: '', receiptGreeting: 'Terima kasih sudah belanja!', invoiceNote: '', accent: DEFAULT_ACCENT, tabLabels: {} },
  categories: [], products: [], cart: [], transactions: [], cashflow: [], receivables: [], invoices: [], logs: [],
  shift: null, shiftHistory: [],
  target: { fixedCost: 0, capital: 0, targetProfit: 0, workDays: 26 },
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
    return { id: str(x.id) || uid(), name: str(x.name, 'Menu'), categoryId: cat ? cat.id : general(), hpp: pos(x.hpp ?? x.cost), price: pos(x.price ?? x.sellPrice), image: img(x.image) };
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
    isPro: r.isPro === true,
    qrisImage: img(r.qrisImage || p.qrisImage),
    customBranding: {
      logo: img(b.logo),
      receiptGreeting: str(b.receiptGreeting, d.customBranding.receiptGreeting),
      invoiceNote: str(b.invoiceNote),
      accent: /^#[0-9a-f]{6}$/i.test(accent) ? accent : DEFAULT_ACCENT,
      tabLabels: obj(b.tabLabels),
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
    target: { fixedCost: pos(t.fixedCost), capital: pos(t.capital), targetProfit: pos(t.targetProfit), workDays: Math.min(31, Math.max(1, num(t.workDays) || 26)) },
    pendingSync: r.pendingSync === true,
  };
}

const looksLikeBackup = (x) => { const r = unwrap(x); return Boolean(r && typeof r === 'object' && ['profile', 'products', 'menus', 'transactions', 'businessName', 'cashflow', 'kas'].some((k) => k in r)); };

function loadData(key) {
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (isV1(parsed)) {
      if (key === KEY_DEMO) return demoData(); // demo lama cukup dibuat ulang
      if (!localStorage.getItem(key + '_v1')) localStorage.setItem(key + '_v1', raw); // salinan asli sebelum ditimpa
    }
    return migrate(parsed);
  } catch { localStorage.setItem(key + '_corrupt', raw); return null; } // jangan buang data rusak
}

function demoData() {
  const d = defaultData();
  const ago = (days, h = 10) => { const x = new Date(); x.setDate(x.getDate() - days); x.setHours(h, 15, 0, 0); return x.toISOString(); };
  d.profile = { businessName: 'Gera Kopi & Toast', ownerName: 'Gera', whatsapp: '081234567890', bankAccount: 'BCA 1234567890 a.n. Gera', ownerPin: '1234' };
  d.categories = [{ id: 'c1', name: 'Kopi' }, { id: 'c2', name: 'Toast' }];
  const P = (id, name, categoryId, hpp, price) => ({ id, name, categoryId, hpp, price, image: '' });
  d.products = [P('p1', 'Kopi Susu Gera', 'c1', 7000, 18000), P('p2', 'Americano', 'c1', 4000, 15000), P('p3', 'Cappuccino', 'c1', 8000, 22000), P('p4', 'Toast Coklat Keju', 'c2', 9000, 20000), P('p5', 'Toast Telur Smoked Beef', 'c2', 13000, 28000)];
  for (let i = 0; i < 8; i++) {
    const p = d.products[i % 5], qty = 1 + (i % 3), id = 'demo' + i, date = ago(i % 4, 8 + i);
    d.transactions.push({ id, date, cashier: 'Sari', items: [{ id: id + 'i', productId: p.id, name: p.name, qty, price: p.price, hpp: p.hpp }], total: p.price * qty, method: i % 3 ? 'Tunai' : 'Transfer', shiftId: '', voided: false, voidReason: '' });
    d.cashflow.push({ id: 'cf' + i, date, type: 'in', amount: p.price * qty, hpp: p.hpp * qty, note: `Penjualan ${p.name}`, method: i % 3 ? 'Tunai' : 'Transfer', source: 'pos', refId: id });
  }
  d.cashflow.push({ id: 'cfm', date: ago(0, 7), type: 'out', amount: 35000, hpp: 0, note: 'Beli es batu & gas', method: 'Tunai', source: 'manual', refId: '' });
  d.cashflow.push({ id: 'cfa', date: ago(10), type: 'in', amount: 1500000, hpp: 0, note: 'Setoran modal', method: 'Transfer', source: 'manual', refId: '' });
  d.receivables = [{ id: 'r1', date: ago(2), name: 'Pak Budi', whatsapp: '081200000001', amount: 120000, hpp: 50000, note: 'Pesanan rapat', paid: false, invoiceId: '' }];
  d.logs = [{ id: 'l1', date: ago(1), cashier: 'Sari', action: 'Kurangi item', item: 'Americano x1', amount: 15000, reason: 'Salah Input Kasir' }];
  d.target = { fixedCost: 3000000, capital: 15000000, targetProfit: 4000000, workDays: 26 };
  return d;
}

/* ───────────────────────── Supabase REST (non-blocking, aman offline) ───────────────────────── */
const sbFetch = (path, opts = {}) => fetch(`${SB_URL}/rest/v1/${path}`, {
  ...opts,
  headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json', ...opts.headers },
});
async function sbRegister(p) {
  if (!SB_READY) return false;
  try {
    const res = await sbFetch('gera_saku_users', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ business_name: p.businessName, owner_name: p.ownerName, whatsapp: p.whatsapp }) });
    return res.ok || res.status === 409; // 409 = sudah terdaftar
  } catch { return false; }
}
async function sbCheckPro(p) {
  if (!SB_READY) return false;
  try {
    // Lewat RPC (lihat supabase.sql) agar anon key tidak bisa membaca daftar seluruh user
    const res = await sbFetch('rpc/gera_saku_check_pro', { method: 'POST', body: JSON.stringify({ p_business_name: p.businessName, p_whatsapp: p.whatsapp }) });
    return res.ok && (await res.json()) === true;
  } catch { return false; }
}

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
  if (!looksLikeBackup(raw)) throw new Error('bukan backup');
  return migrate(raw);
};
const csvCell = (v) => {
  let s = String(v ?? '');
  if (typeof v === 'string' && /^[=+\-@]/.test(s)) s = "'" + s; // cegah formula injection di Excel
  return `"${s.replace(/"/g, '""')}"`;
};

/* ───────────────────────── UI dasar ───────────────────────── */
const Ctx = createContext(null);
const useApp = () => useContext(Ctx);

const inputCls = 'w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] text-[var(--text)] px-3 py-2.5 text-sm outline-none focus:border-[var(--accent)]';
const cardCls = 'rounded-2xl border border-[var(--line)] bg-[var(--card)] p-3';

function Btn({ children, variant = 'primary', className = '', ...props }) {
  const v = {
    primary: 'bg-[var(--accent)] text-[var(--on-accent)]',
    ghost: 'border border-[var(--line)] bg-[var(--card)]',
    danger: 'bg-red-500 text-white',
  }[variant];
  return <button type="button" {...props} className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-semibold active:scale-95 disabled:opacity-40 ${v} ${className}`}>{children}</button>;
}
const Field = ({ label, children }) => <label className="block text-xs font-semibold text-[var(--muted)] space-y-1"><span>{label}</span>{children}</label>;
const Input = (props) => <input {...props} className={`${inputCls} ${props.className || ''}`} />;
const Money = ({ value, onChange, ...props }) => <Input type="number" inputMode="numeric" min="0" value={value} onChange={(e) => onChange(e.target.value)} {...props} />;
const ProBadge = () => <span className="whitespace-nowrap rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-bold text-slate-900">🔒 PRO</span>;
const Empty = ({ icon: Icon, title, hint }) => (
  <div className="flex flex-col items-center gap-1 rounded-2xl border border-dashed border-[var(--line)] px-4 py-8 text-center">
    <Icon size={28} className="text-[var(--muted)]" />
    <p className="text-sm font-semibold">{title}</p>
    <p className="text-xs text-[var(--muted)]">{hint}</p>
  </div>
);
function Modal({ title, onClose, children, z = 'z-40' }) {
  return (
    <div className={`fixed inset-0 ${z} flex items-end justify-center bg-black/60 sm:items-center sm:p-4`}>
      <div className="flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-2xl border border-[var(--line)] bg-[var(--card)] text-[var(--text)] sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
          <h3 className="font-bold">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Tutup"><X size={20} /></button>
        </div>
        <div className="space-y-3 overflow-y-auto p-4">{children}</div>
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
      {data.isPro && b.logo && <img src={b.logo} alt="" style={{ height: 64, margin: '0 auto 6px' }} />}
      <div style={{ fontSize: 18, fontWeight: 800 }}>{data.profile.businessName}</div>
      <div>WA {data.profile.whatsapp || '-'}</div>
      <div style={{ fontWeight: 700, marginTop: 6 }}>{title}</div>
    </div>
  );
}
const Watermark = ({ data }) => (data.isPro ? null : <div style={{ textAlign: 'center', marginTop: 16, fontSize: 10, color: '#666' }}>{WATERMARK}</div>);
function Table({ head, rows }) {
  const cell = { border: '1px solid #bbb', padding: '4px 6px', textAlign: 'left', verticalAlign: 'top' };
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', margin: '8px 0' }}>
      <thead><tr>{head.map((h) => <th key={h} style={cell}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} style={cell}>{c}</td>)}</tr>)}</tbody>
    </table>
  );
}
const Receipt = ({ data, trx }) => (
  <div style={{ maxWidth: 300, margin: '0 auto' }}>
    <DocHeader data={data} title="STRUK PEMBAYARAN" />
    <div>{fmtDate(trx.date)} · Kasir: {trx.cashier}</div>
    <Table head={['Item', 'Qty', 'Total']} rows={trx.items.map((i) => [i.name, i.qty, rp(i.qty * i.price)])} />
    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}><span>TOTAL ({trx.method})</span><span>{rp(trx.total)}</span></div>
    <div style={{ textAlign: 'center', marginTop: 12 }}>{data.isPro ? data.customBranding.receiptGreeting : 'Terima kasih sudah belanja!'}</div>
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
    {data.isPro && data.customBranding.invoiceNote && <div style={{ marginTop: 8 }}>{data.customBranding.invoiceNote}</div>}
    <Watermark data={data} />
  </div>
);

/* ───────────────────────── Modal keamanan & monetisasi ───────────────────────── */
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

function PinModal({ onClose, onSuccess }) {
  const { data, update, toast } = useApp();
  const [pin, setPin] = useState('');
  const [help, setHelp] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const { businessName, ownerName, ownerPin } = data.profile;
  const type = (v) => {
    const clean = v.replace(/\D/g, '').slice(0, 4);
    setPin(clean); setError('');
    if (clean.length === 4) {
      if (clean === ownerPin) onSuccess();
      else { setError('PIN salah'); setPin(''); }
    }
  };
  const reset = () => {
    if (!sameCode(code, resetCodeFor(businessName))) return setError('Kode reset tidak valid');
    update((d) => ({ ...d, profile: { ...d.profile, ownerPin: '0000' } }));
    toast('PIN Owner di-reset ke 0000. Segera ganti di Pengaturan.');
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
          <Btn className="w-full" onClick={() => openWa(ADMIN_WA, `Halo Admin Project GERA, saya lupa PIN Owner.\nNama Usaha: ${businessName}\nNama Pemilik: ${ownerName}\nMohon Kode Reset.`)}><MessageCircle size={16} />Minta Kode Reset ke Admin via WA</Btn>
          <Field label="Masukkan Kode Reset dari Admin (RST-...)"><Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="RST-XXXX" /></Field>
          {error && <p className="text-sm text-red-500">{error}</p>}
          <Btn variant="ghost" className="w-full" onClick={reset}>Reset PIN ke 0000</Btn>
        </>
      )}
    </Modal>
  );
}

function UpgradeModal({ onClose }) {
  const { data, update, toast } = useApp();
  const [key, setKey] = useState('');
  const [error, setError] = useState('');
  const { businessName, ownerName } = data.profile;
  const activate = () => {
    if (!sameCode(key, licenseFor(businessName))) return setError('License Key tidak cocok dengan Nama Usaha ini');
    update((d) => ({ ...d, isPro: true }));
    toast('Juragan Pro aktif 🎉'); onClose();
  };
  return (
    <Modal title="Upgrade Juragan Pro" onClose={onClose} z="z-50">
      <ul className="list-disc space-y-0.5 pl-5 text-xs text-[var(--muted)]">
        {['Unlimited kategori & menu', 'QRIS & foto produk', 'Export Excel & laporan PDF', 'Tagih piutang via WA', 'Harga aplikasi online & progress BEP', 'Tanpa watermark, logo & kustomisasi penuh'].map((x) => <li key={x}>{x}</li>)}
      </ul>
      <Btn className="w-full" onClick={() => openWa(ADMIN_WA, `Halo Admin, saya mau upgrade Juragan Pro.\nNama Usaha: ${businessName}\nNama Pemilik: ${ownerName}`)}><MessageCircle size={16} />Upgrade via WhatsApp</Btn>
      <Field label="Masukkan License Key (GERAPRO-...)"><Input value={key} onChange={(e) => { setKey(e.target.value); setError(''); }} placeholder="GERAPRO-XXXX-XXXX" /></Field>
      {error && <p className="text-sm text-red-500">{error}</p>}
      <Btn variant="ghost" className="w-full" onClick={activate}>Aktifkan</Btn>
    </Modal>
  );
}

/* ───────────────────────── Developer Console ───────────────────────── */
function DevConsole({ data, update, toast, onClose }) {
  const [ok, setOk] = useState(false);
  const [pin, setPin] = useState('');
  const [licName, setLicName] = useState('');
  const [rstName, setRstName] = useState('');
  const [status, setStatus] = useState(SB_READY ? 'Mengecek…' : 'Offline Fallback (env belum diisi)');
  useEffect(() => {
    if (!ok || !SB_READY) return;
    sbFetch('rpc/gera_saku_check_pro', { method: 'POST', body: JSON.stringify({ p_business_name: '__ping__', p_whatsapp: '' }) })
      .then((r) => setStatus(r.ok ? 'Connected' : `Offline Fallback (HTTP ${r.status})`))
      .catch(() => setStatus('Offline Fallback (jaringan)'));
  }, [ok]);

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
  const H = ({ children }) => <h4 className="text-sm font-bold">{children}</h4>;
  return (
    <Modal title="Project GERA — Developer Console" onClose={onClose} z="z-[60]">
      <section className={`${cardCls} space-y-2`}>
        <H>1. License Key Generator</H>
        <Input value={licName} onChange={(e) => setLicName(e.target.value)} placeholder="Nama Usaha pembeli" />
        {licName.trim() && (
          <>
            <code className="block text-center font-bold">{licenseFor(licName)}</code>
            <div className="grid grid-cols-2 gap-2">
              <Btn variant="ghost" onClick={() => copy(licenseFor(licName))}><Copy size={14} />Salin Kode</Btn>
              <Btn variant="ghost" onClick={() => copy(`Terima kasih! License Key Juragan Pro untuk ${licName.trim()}: ${licenseFor(licName)}`)}>Salin Pesan WA</Btn>
            </div>
          </>
        )}
      </section>
      <section className={`${cardCls} space-y-2`}>
        <H>2. PIN Reset Code Generator</H>
        <Input value={rstName} onChange={(e) => setRstName(e.target.value)} placeholder="Nama Usaha user" />
        {rstName.trim() && <Btn variant="ghost" className="w-full" onClick={() => copy(resetCodeFor(rstName))}><Copy size={14} />{resetCodeFor(rstName)}</Btn>}
      </section>
      {!data && <p className="text-xs text-[var(--muted)]">Alat 3–5 (selain Hard Reset) aktif setelah masuk ke toko.</p>}
      {data && (
        <>
          <section className={`${cardCls} space-y-2`}>
            <H>3. QA Mode Switcher ({data.isPro ? 'Pro' : 'Free'})</H>
            <div className="grid grid-cols-2 gap-2">
              <Btn variant="ghost" onClick={() => update((d) => ({ ...d, isPro: false }))}>Force Free</Btn>
              <Btn onClick={() => update((d) => ({ ...d, isPro: true }))}>Force Pro</Btn>
            </div>
          </section>
          <section className={`${cardCls} space-y-2`}>
            <H>4. PIN Owner Inspector</H>
            <p className="text-sm">PIN aktif: <b>{data.profile.ownerPin}</b></p>
            <Btn variant="ghost" className="w-full" onClick={() => update((d) => ({ ...d, profile: { ...d.profile, ownerPin: '0000' } }))}>Reset ke 0000</Btn>
          </section>
        </>
      )}
      <section className={`${cardCls} space-y-2`}>
        <H>5. Stress-Test & Data Injector</H>
        <Btn variant="ghost" className="w-full" disabled={!data} onClick={inject}>Inject 20 Transaksi & Log Void Dummy</Btn>
        <Btn variant="danger" className="w-full" onClick={() => { if (window.confirm('Hapus SEMUA data Gera Saku di perangkat ini? Tidak bisa dibatalkan.')) { [KEY_USER, KEY_DEMO, KEY_SESSION, KEY_THEME, KEY_USER + '_corrupt', KEY_USER + '_v1'].forEach((k) => localStorage.removeItem(k)); window.location.reload(); } }}>Hard Reset LocalStorage</Btn>
      </section>
      <section className={`${cardCls} space-y-2`}>
        <H>6. Storage & Supabase Monitor</H>
        <p className="text-sm">Supabase: <b>{status}</b></p>
        <p className="text-sm tabular-nums">localStorage: {kb.toFixed(1)} KB / ±5120 KB ({((kb / 5120) * 100).toFixed(1)}%)</p>
        <Btn variant="ghost" className="w-full" onClick={() => download('gera-debug.json', JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('gera_saku')).map((k) => [k, localStorage.getItem(k)])), null, 2), 'application/json')}><Download size={14} />Download Raw Debug JSON</Btn>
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
  return <span onClick={tap} className="select-none text-[10px] font-semibold text-[var(--muted)]">by Project GERA</span>;
}

/* ───────────────────────── Tab 1: Kasir ───────────────────────── */
function KasirTab() {
  const { data, update, toast, askVoid, requirePro, print } = useApp();
  const [cat, setCat] = useState('all');
  const [cartOpen, setCartOpen] = useState(false);
  const [pay, setPay] = useState(null);
  const [received, setReceived] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [closing, setClosing] = useState(false);
  const [history, setHistory] = useState(false);
  const [counted, setCounted] = useState('');
  const [form, setForm] = useState({ cashier: '', opening: '' });
  const { shift, cart } = data;

  if (!shift) {
    const valid = form.cashier.trim() && form.opening !== '' && num(form.opening) >= 0;
    return (
      <div className="space-y-3">
        <div className={`${cardCls} space-y-3`}>
          <h2 className="font-bold">Buka Shift</h2>
          <Field label="Nama Kasir"><Input value={form.cashier} onChange={(e) => setForm({ ...form, cashier: e.target.value })} /></Field>
          <Field label="Modal Awal Uang di Laci"><Money value={form.opening} onChange={(v) => setForm({ ...form, opening: v })} /></Field>
          <Btn className="w-full" disabled={!valid} onClick={() => update((d) => ({ ...d, shift: { id: uid(), cashier: form.cashier.trim(), openingCash: pos(form.opening), openedAt: new Date().toISOString() } }))}><Play size={16} />Mulai Shift</Btn>
        </div>
      </div>
    );
  }

  const products = data.isPro ? data.products : data.products.slice(0, FREE_PRODUCTS);
  const lockedCount = data.products.length - products.length;
  const shown = products.filter((p) => cat === 'all' || p.categoryId === cat);
  const total = cart.reduce((s, i) => s + i.qty * i.price, 0);
  const count = cart.reduce((s, i) => s + i.qty, 0);
  const shiftTrx = data.transactions.filter((t) => t.shiftId === shift.id);
  const cashSales = shiftTrx.filter((t) => !t.voided && t.method === 'Tunai').reduce((s, t) => s + t.total, 0);
  const expected = shift.openingCash + cashSales;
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
  const resetCart = () => askVoid({ action: 'Reset keranjang', item: cart.map((i) => `${i.name} x${i.qty}`).join(', '), amount: total }, (d) => ({ ...d, cart: [] }));
  const voidTrx = (t) => askVoid({ action: 'Void transaksi', item: t.items.map((i) => `${i.name} x${i.qty}`).join(', '), amount: t.total }, (d, reason) => ({
    ...d,
    transactions: d.transactions.map((x) => (x.id === t.id ? { ...x, voided: true, voidReason: reason } : x)),
    cashflow: d.cashflow.filter((c) => c.refId !== t.id),
  }));

  const checkout = (method) => {
    const trx = { id: uid(), date: new Date().toISOString(), cashier: shift.cashier, items: cart, total, method, shiftId: shift.id, voided: false, voidReason: '' };
    update((d) => ({
      ...d, cart: [],
      transactions: [trx, ...d.transactions],
      cashflow: [{ id: uid(), date: trx.date, type: 'in', amount: total, hpp: cart.reduce((s, i) => s + i.qty * i.hpp, 0), note: `Penjualan: ${cart.map((i) => `${i.name} x${i.qty}`).join(', ')}`, method, source: 'pos', refId: trx.id }, ...d.cashflow],
    }));
    setPay(null); setCartOpen(false); setReceived(''); setReceipt(trx);
  };
  const closeShift = () => {
    const rekap = `REKAP SHIFT ${data.profile.businessName}\nKasir: ${shift.cashier}\nBuka: ${fmtDate(shift.openedAt)}\nTutup: ${fmtDate(Date.now())}\nTransaksi: ${shiftTrx.filter((t) => !t.voided).length} (void ${shiftTrx.filter((t) => t.voided).length})\nModal Awal: ${rp(shift.openingCash)}\nPenjualan Tunai: ${rp(cashSales)}\nEkspektasi Laci: ${rp(expected)}\nUang Fisik: ${rp(pos(counted))}\nSelisih: ${rp(diff)}`;
    openWa(data.profile.whatsapp, rekap);
    update((d) => ({ ...d, shift: null, shiftHistory: [{ ...shift, closedAt: new Date().toISOString(), cashSales, expected, counted: pos(counted), diff }, ...d.shiftHistory] }));
    toast('Shift ditutup');
  };

  return (
    <>
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="truncate text-xs text-[var(--muted)]">Kasir: <b className="text-[var(--text)]">{shift.cashier}</b> · Modal {rp(shift.openingCash)}</p>
        <div className="flex gap-1">
          <Btn variant="ghost" className="!py-1.5 !text-xs" onClick={() => setHistory(true)}>Riwayat</Btn>
          <Btn variant="ghost" className="!py-1.5 !text-xs" onClick={() => (cart.length ? toast('Selesaikan atau void keranjang dulu') : (setCounted(''), setClosing(true)))}>Tutup Shift</Btn>
        </div>
      </div>

      <div className="flex gap-2 pb-20">
        <aside className="w-24 shrink-0 space-y-1.5">
          {[{ id: 'all', name: 'Semua' }, ...data.categories].map((c) => (
            <button type="button" key={c.id} onClick={() => setCat(c.id)} className={`w-full break-words rounded-xl border px-2 py-3 text-xs font-semibold ${cat === c.id ? 'border-transparent bg-[var(--accent)] text-[var(--on-accent)]' : 'border-[var(--line)] bg-[var(--card)]'}`}>{c.name}</button>
          ))}
        </aside>
        <div className="min-w-0 flex-1">
          {shown.length === 0 ? <Empty icon={Coffee} title="Belum ada menu" hint="Tambahkan kategori & menu di tab HPP." /> : (
            <div className="grid grid-cols-2 gap-2">
              {shown.map((p) => (
                <button type="button" key={p.id} onClick={() => add(p)} className={`${cardCls} text-left active:scale-95`}>
                  {data.isPro && p.image ? <img src={p.image} alt="" className="mb-1.5 aspect-square w-full rounded-xl object-cover" /> : <div className="mb-1.5 flex aspect-[2/1] items-center justify-center rounded-xl bg-[var(--bg)]"><Coffee size={20} className="text-[var(--muted)]" /></div>}
                  <p className="text-xs font-semibold leading-tight">{p.name}</p>
                  <p className="text-sm font-bold tabular-nums">{rp(p.price)}</p>
                </button>
              ))}
            </div>
          )}
          {lockedCount > 0 && <button type="button" onClick={() => requirePro(() => {})} className="mt-2 w-full text-xs">{lockedCount} menu terkunci <ProBadge /></button>}
        </div>
      </div>

      {count > 0 && (
        <div className="absolute inset-x-3 bottom-20 z-10">
          <Btn className="w-full !justify-between !py-3 shadow-xl" onClick={() => setCartOpen(true)}><span className="flex items-center gap-2"><ShoppingCart size={18} />{count} item</span><span className="tabular-nums">{rp(total)}</span></Btn>
        </div>
      )}

      {cartOpen && cart.length > 0 && (
        <Modal title="Keranjang" onClose={() => setCartOpen(false)}>
          {cart.map((i) => (
            <div key={i.id} className="flex items-center gap-2 text-sm">
              <div className="min-w-0 flex-1"><p className="truncate font-semibold">{i.name}</p><p className="text-xs tabular-nums text-[var(--muted)]">{rp(i.price)}</p></div>
              <button type="button" aria-label="Kurangi" onClick={() => reduce(i)} className="rounded-lg border border-[var(--line)] p-1.5"><Minus size={14} /></button>
              <span className="w-6 text-center tabular-nums">{i.qty}</span>
              <button type="button" aria-label="Tambah" onClick={() => update((d) => ({ ...d, cart: d.cart.map((x) => (x.id === i.id ? { ...x, qty: x.qty + 1 } : x)) }))} className="rounded-lg border border-[var(--line)] p-1.5"><Plus size={14} /></button>
              <button type="button" aria-label="Hapus" onClick={() => reduce(i, true)} className="p-1.5 text-red-500"><Trash2 size={16} /></button>
            </div>
          ))}
          <div className="flex justify-between border-t border-[var(--line)] pt-2 text-lg font-bold tabular-nums"><span>Total</span><span>{rp(total)}</span></div>
          <div className="grid grid-cols-3 gap-2">
            <Btn onClick={() => setPay('Tunai')}>Tunai</Btn>
            <Btn variant="ghost" className="!flex-col" onClick={() => requirePro(() => setPay('QRIS'))}><span className="flex items-center gap-1"><QrCode size={14} />QRIS</span>{!data.isPro && <ProBadge />}</Btn>
            <Btn variant="ghost" onClick={() => setPay('Transfer')}>Transfer</Btn>
          </div>
          <Btn variant="ghost" className="w-full !text-red-500" onClick={resetCart}>Reset Keranjang</Btn>
        </Modal>
      )}

      {pay && cart.length > 0 && (
        <Modal title={`Bayar ${pay}`} onClose={() => setPay(null)}>
          <p className="text-center text-3xl font-extrabold tabular-nums">{rp(total)}</p>
          {pay === 'Tunai' && (
            <>
              <Field label="Uang diterima (kosongkan = uang pas)"><Money value={received} onChange={setReceived} /></Field>
              {received !== '' && <p className={`text-center text-sm tabular-nums ${num(received) < total ? 'text-red-500' : ''}`}>{num(received) < total ? `Kurang ${rp(total - num(received))}` : `Kembalian ${rp(num(received) - total)}`}</p>}
            </>
          )}
          {pay === 'QRIS' && (data.qrisImage ? <img src={data.qrisImage} alt="QRIS Toko" className="mx-auto max-h-80 rounded-2xl bg-white p-2" /> : <Empty icon={QrCode} title="Foto QRIS belum diunggah" hint="Unggah di Pengaturan Owner." />)}
          {pay === 'Transfer' && <p className={`${cardCls} text-center text-sm`}>{data.profile.bankAccount || 'No. rekening belum diisi (Pengaturan Owner).'}</p>}
          <Btn className="w-full" disabled={(pay === 'Tunai' && received !== '' && num(received) < total) || (pay === 'QRIS' && !data.qrisImage)} onClick={() => checkout(pay)}>Pembayaran Diterima</Btn>
        </Modal>
      )}

      {receipt && (
        <Modal title="Transaksi Berhasil" onClose={() => setReceipt(null)}>
          <div className="rounded-2xl bg-white p-3 text-xs text-black"><Receipt data={data} trx={receipt} /></div>
          <Btn className="w-full" onClick={() => print(<Receipt data={data} trx={receipt} />)}><Printer size={16} />Cetak Struk</Btn>
        </Modal>
      )}

      {history && (
        <Modal title="Transaksi Shift Ini" onClose={() => setHistory(false)}>
          {shiftTrx.length === 0 && <Empty icon={FileText} title="Belum ada transaksi" hint="Transaksi shift ini tampil di sini." />}
          {shiftTrx.map((t) => (
            <div key={t.id} className={`${cardCls} flex items-center justify-between gap-2 text-xs`}>
              <div className="min-w-0">
                <p className="truncate font-semibold">{t.items.map((i) => `${i.name} x${i.qty}`).join(', ')}</p>
                <p className="tabular-nums text-[var(--muted)]">{fmtDate(t.date)} · {t.method} · {rp(t.total)}</p>
                {t.voided && <p className="text-red-500">VOID: {t.voidReason}</p>}
              </div>
              {!t.voided && <Btn variant="danger" className="!py-1.5 !text-xs" onClick={() => voidTrx(t)}>Void</Btn>}
            </div>
          ))}
        </Modal>
      )}

      {closing && (
        <Modal title="Tutup Shift" onClose={() => setClosing(false)}>
          <div className="space-y-1 text-sm tabular-nums">
            <p className="flex justify-between"><span>Modal Awal</span><b>{rp(shift.openingCash)}</b></p>
            <p className="flex justify-between"><span>Penjualan Tunai</span><b>{rp(cashSales)}</b></p>
            <p className="flex justify-between border-t border-[var(--line)] pt-1"><span>Ekspektasi Uang Laci</span><b>{rp(expected)}</b></p>
          </div>
          <Field label="Uang fisik di laci"><Money value={counted} onChange={setCounted} /></Field>
          {counted !== '' && <p className={`text-center font-bold ${diff === 0 ? 'text-emerald-500' : 'text-red-500'}`}>{diff === 0 ? 'Pas ✓' : `Selisih ${diff > 0 ? 'lebih' : 'kurang'} ${rp(Math.abs(diff))}`}</p>}
          <Btn className="w-full" disabled={counted === ''} onClick={closeShift}><MessageCircle size={16} />Tutup & Kirim Rekap WA</Btn>
        </Modal>
      )}
    </>
  );
}

/* ───────────────────────── Tab 2: Kas & Piutang ───────────────────────── */
const PERIODS = { today: 'Hari ini', 7: '7 hari', 30: '30 hari', all: 'Semua' };
const inPeriod = (date, p) => p === 'all' || (p === 'today' ? isToday(date) : Date.now() - new Date(date) <= Number(p) * 86400000);

function PagedList({ title, items, period, render, emptyHint }) {
  const { data, requirePro } = useApp();
  const [size, setSize] = useState(5);
  const [page, setPage] = useState(1);
  const per = data.isPro ? size : 5;
  const list = items.filter((x) => inPeriod(x.date, period)).sort((a, b) => b.date.localeCompare(a.date));
  const pages = Math.max(1, Math.ceil(list.length / per));
  const cur = Math.min(page, pages);
  const start = Math.max(1, Math.min(cur - 1, pages - 2));
  const nums = Array.from({ length: Math.min(3, pages) }, (_, i) => start + i);
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold">{title}</h3>
        <div className="flex items-center gap-1 text-xs">
          {[5, 10].map((n) => (
            <button type="button" key={n} onClick={() => (n === 10 ? requirePro(() => { setSize(10); setPage(1); }) : (setSize(5), setPage(1)))} className={`rounded-lg border border-[var(--line)] px-2 py-1 ${per === n ? 'bg-[var(--accent)] text-[var(--on-accent)]' : ''}`}>{n}{n === 10 && !data.isPro && ' 🔒'}</button>
          ))}
        </div>
      </div>
      {list.length === 0 ? <Empty icon={FileText} title="Belum ada data" hint={emptyHint} /> : list.slice((cur - 1) * per, cur * per).map(render)}
      {pages > 1 && (
        <nav className="flex items-center justify-center gap-1">
          <button type="button" aria-label="Sebelumnya" disabled={cur === 1} onClick={() => setPage(cur - 1)} className="p-1.5 disabled:opacity-30"><ChevronLeft size={16} /></button>
          {nums.map((n) => <button type="button" key={n} onClick={() => setPage(n)} className={`h-7 w-7 rounded-lg text-xs ${n === cur ? 'bg-[var(--accent)] text-[var(--on-accent)]' : 'border border-[var(--line)]'}`}>{n}</button>)}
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
const todayStats = (data) => {
  const rows = data.cashflow.filter((c) => isToday(c.date));
  const omzet = rows.filter((c) => c.type === 'in' && c.source !== 'manual').reduce((s, c) => s + c.amount, 0);
  const hpp = rows.filter((c) => c.type === 'in').reduce((s, c) => s + c.hpp, 0);
  const out = rows.filter((c) => c.type === 'out').reduce((s, c) => s + c.amount, 0);
  return { omzet, profit: omzet - hpp - out };
};

function KasTab() {
  const { data, update, requirePro, print, toast } = useApp();
  const [period, setPeriod] = useState('all');
  const [modal, setModal] = useState(null);
  const [f, setF] = useState({ type: 'out', amount: '', note: '', method: 'Tunai', name: '', whatsapp: '' });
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
  const exportCsv = () => {
    const lines = [
      ['ARUS KAS'], ['Waktu', 'Tipe', 'Keterangan', 'Metode', 'Nominal'], ...rows.map((c) => [fmtDate(c.date), c.type === 'in' ? 'Masuk' : 'Keluar', c.note, c.method, c.amount]),
      [], ['LOG VOID'], ['Waktu', 'Kasir', 'Aksi', 'Item', 'Nominal', 'Alasan'], ...logs.map((l) => [fmtDate(l.date), l.cashier, l.action, l.item, l.amount, l.reason]),
      [], ['PIUTANG BELUM LUNAS'], ['Nama', 'Nominal', 'Catatan'], ...unpaid.map((r) => [r.name, r.amount, r.note]),
    ];
    download(`laporan-${dayKey(Date.now())}.csv`, '﻿' + lines.map((l) => l.map(csvCell).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
  };
  const printReport = () => print(
    <div>
      <DocHeader data={data} title={`LAPORAN KEUANGAN (${PERIODS[period]})`} />
      <Table head={['Saldo Bersih', 'Omzet Hari Ini', 'Laba Riil Hari Ini', 'Total Piutang']} rows={[[rp(balance), rp(omzet), rp(profit), rp(debt)]]} />
      <b>Arus Kas</b>
      <Table head={['Waktu', 'Keterangan', 'Metode', 'Masuk', 'Keluar']} rows={rows.map((c) => [fmtDate(c.date), c.note, c.method, c.type === 'in' ? rp(c.amount) : '', c.type === 'out' ? rp(c.amount) : ''])} />
      <b>Log Void</b>
      <Table head={['Waktu', 'Kasir', 'Item', 'Nominal', 'Alasan']} rows={logs.map((l) => [fmtDate(l.date), l.cashier, `${l.action}: ${l.item}`, rp(l.amount), l.reason])} />
      <Watermark data={data} />
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        {[['Saldo Bersih', balance], ['Omzet Hari Ini', omzet], ['Laba Riil Hari Ini', profit], ['Total Piutang', debt]].map(([l, v]) => (
          <div key={l} className={cardCls}><p className="text-xs text-[var(--muted)]">{l}</p><p className="text-lg font-extrabold tabular-nums">{rp(v)}</p></div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Btn onClick={() => open('cash')}><Plus size={14} />Catat Kas</Btn>
        <Btn variant="ghost" onClick={() => open('debt')}><Plus size={14} />Catat Piutang</Btn>
        <Btn variant="ghost" onClick={() => requirePro(exportCsv)}><Download size={14} />Excel (.CSV){!data.isPro && <ProBadge />}</Btn>
        <Btn variant="ghost" onClick={() => requirePro(printReport)}><Printer size={14} />PDF{!data.isPro && <ProBadge />}</Btn>
      </div>

      <section className="space-y-2">
        <h3 className="text-sm font-bold">Piutang Belum Lunas</h3>
        {unpaid.length === 0 && <Empty icon={Wallet} title="Tidak ada piutang" hint="Semua tagihan sudah beres." />}
        {unpaid.map((r) => (
          <div key={r.id} className={`${cardCls} space-y-2 text-xs`}>
            <div className="flex justify-between gap-2"><div><p className="font-semibold">{r.name}</p><p className="text-[var(--muted)]">{fmtDate(r.date)} {r.note && `· ${r.note}`}</p></div><b className="tabular-nums">{rp(r.amount)}</b></div>
            <div className="grid grid-cols-3 gap-1">
              <Btn variant="ghost" className="!py-1.5 !text-xs" onClick={() => requirePro(() => (r.whatsapp ? openWa(r.whatsapp, `Halo Kak ${r.name}, semoga sehat selalu. Kami dari ${data.profile.businessName} izin mengingatkan tagihan sebesar ${rp(r.amount)}${r.note ? ` (${r.note})` : ''}.${data.profile.bankAccount ? ` Pembayaran bisa ke ${data.profile.bankAccount}.` : ''} Terima kasih banyak 🙏`) : toast('Nomor WA pelanggan kosong')))}>Tagih WA{!data.isPro && ' 🔒'}</Btn>
              <Btn className="!py-1.5 !text-xs" onClick={() => update((d) => settle(d, r, 'Tunai'))}>Lunas Tunai</Btn>
              <Btn className="!py-1.5 !text-xs" onClick={() => update((d) => settle(d, r, 'Transfer'))}>Lunas Transfer</Btn>
            </div>
          </div>
        ))}
      </section>

      <div className="flex gap-1">
        {['today', '7', '30', 'all'].map((p) => <button type="button" key={p} onClick={() => setPeriod(p)} className={`flex-1 rounded-xl border border-[var(--line)] py-1.5 text-xs font-semibold ${period === p ? 'bg-[var(--accent)] text-[var(--on-accent)]' : ''}`}>{PERIODS[p]}</button>)}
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
  const { data, update, toast, print } = useApp();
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
    setF(blank); toast(inv.paid ? 'Invoice lunas masuk Kas' : 'Invoice masuk Piutang');
  };

  return (
    <div className="space-y-3">
      <div className={`${cardCls} space-y-2`}>
        <h2 className="font-bold">Buat Invoice / Penawaran</h2>
        <Input placeholder="Nama pelanggan" value={f.customer} onChange={(e) => setF({ ...f, customer: e.target.value })} />
        <Input placeholder="No. WA (opsional)" inputMode="tel" value={f.whatsapp} onChange={(e) => setF({ ...f, whatsapp: e.target.value })} />
        <select className={inputCls} value="" onChange={(e) => { const p = data.products.find((x) => x.id === e.target.value); if (p) addItem({ productId: p.id, name: p.name, price: p.price, hpp: p.hpp, qty: 1 }); }}>
          <option value="">+ Tambah dari produk HPP…</option>
          {(data.isPro ? data.products : data.products.slice(0, FREE_PRODUCTS)).map((p) => <option key={p.id} value={p.id}>{p.name} — {rp(p.price)}</option>)}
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
  );
}

/* ───────────────────────── Tab 4: HPP & Menu ───────────────────────── */
function HppTab() {
  const { data, update, toast, requirePro } = useApp();
  const [form, setForm] = useState(null);
  const [catForm, setCatForm] = useState(null);
  const [pct, setPct] = useState('10');
  const [onlineId, setOnlineId] = useState('');
  const commission = Math.min(90, Math.max(10, num(pct) || 10));
  const onlineProduct = data.products.find((p) => p.id === onlineId) || data.products[0];
  const onlinePrice = onlineProduct ? Math.ceil(onlineProduct.price / (1 - commission / 100) / 500) * 500 : 0;

  const newCategory = () => {
    if (!data.isPro && data.categories.length >= FREE_CATEGORIES) return requirePro(() => {});
    setCatForm({ id: '', name: '' });
  };
  const saveCategory = () => {
    const name = catForm.name.trim();
    if (data.categories.some((c) => c.id !== catForm.id && c.name.toLowerCase() === name.toLowerCase())) return toast('Kategori sudah ada');
    update((d) => ({ ...d, categories: catForm.id ? d.categories.map((c) => (c.id === catForm.id ? { ...c, name } : c)) : [...d.categories, { id: uid(), name }] }));
    setCatForm(null);
  };
  const newProduct = (categoryId) => {
    if (!data.isPro && data.products.length >= FREE_PRODUCTS) return requirePro(() => {});
    setForm({ id: '', name: '', categoryId, hpp: '', price: '', image: '', parts: [] });
  };
  const partsTotal = form ? form.parts.reduce((s, p) => s + pos(p.cost), 0) : 0;
  const hpp = form ? (form.parts.length ? partsTotal : pos(form.hpp)) : 0;
  const saveProduct = () => {
    const p = { id: form.id || uid(), name: form.name.trim(), categoryId: form.categoryId, hpp, price: pos(form.price), image: form.image };
    update((d) => ({ ...d, products: form.id ? d.products.map((x) => (x.id === p.id ? p : x)) : [...d.products, p] }));
    setForm(null); toast('Menu tersimpan');
  };

  return (
    <div className="space-y-3">
      <Btn className="w-full" onClick={newCategory}><Plus size={14} />Buat Kategori Baru{!data.isPro && data.categories.length >= FREE_CATEGORIES && <ProBadge />}</Btn>
      {!data.isPro && <p className="text-center text-xs text-[var(--muted)]">Free: {data.categories.length}/{FREE_CATEGORIES} kategori · {data.products.length}/{FREE_PRODUCTS} menu</p>}
      {data.categories.length === 0 && <Empty icon={Calculator} title="Belum ada kategori" hint="Buat kategori dulu, lalu isi menu." />}
      {data.categories.map((c) => {
        const items = data.products.filter((p) => p.categoryId === c.id);
        return (
          <details key={c.id} open className={cardCls}>
            <summary className="cursor-pointer font-bold">📁 {c.name} <span className="text-xs font-normal text-[var(--muted)]">({items.length})</span></summary>
            <div className="mt-2 space-y-2">
              {items.map((p) => (
                <div key={p.id} className="flex items-center gap-2 border-t border-[var(--line)] pt-2 text-xs">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{p.name}</p>
                    <p className="tabular-nums text-[var(--muted)]">HPP {rp(p.hpp)} · Jual {rp(p.price)} · Margin {p.price ? Math.round(((p.price - p.hpp) / p.price) * 100) : 0}%</p>
                  </div>
                  <button type="button" aria-label="Edit menu" onClick={() => setForm({ ...p, parts: [] })}><Pencil size={15} /></button>
                  <button type="button" aria-label="Hapus menu" className="text-red-500" onClick={() => window.confirm(`Hapus menu ${p.name}?`) && update((d) => ({ ...d, products: d.products.filter((x) => x.id !== p.id) }))}><Trash2 size={15} /></button>
                </div>
              ))}
              <div className="flex gap-1">
                <Btn variant="ghost" className="flex-1 !py-1.5 !text-xs" onClick={() => newProduct(c.id)}><Plus size={12} />Menu{!data.isPro && data.products.length >= FREE_PRODUCTS && <ProBadge />}</Btn>
                <Btn variant="ghost" className="!py-1.5 !text-xs" onClick={() => setCatForm(c)}><Pencil size={12} /></Btn>
                <Btn variant="ghost" className="!py-1.5 !text-xs" onClick={() => (items.length ? toast('Pindahkan/hapus menu di kategori ini dulu') : update((d) => ({ ...d, categories: d.categories.filter((x) => x.id !== c.id) })))}><Trash2 size={12} /></Btn>
              </div>
            </div>
          </details>
        );
      })}

      <div className={`${cardCls} space-y-2`}>
        <h3 className="flex items-center gap-2 font-bold">Harga Jual Aplikasi Online {!data.isPro && <ProBadge />}</h3>
        {!data.isPro ? <Btn variant="ghost" className="w-full" onClick={() => requirePro(() => {})}>Buka Simulasi</Btn> : !onlineProduct ? <p className="text-xs text-[var(--muted)]">Tambahkan menu dulu.</p> : (
          <>
            <select className={inputCls} value={onlineProduct.id} onChange={(e) => setOnlineId(e.target.value)}>{data.products.map((p) => <option key={p.id} value={p.id}>{p.name} — {rp(p.price)}</option>)}</select>
            <Field label="Komisi aplikasi (%) — minimal 10"><Input type="number" min={10} max={90} value={pct} onChange={(e) => setPct(e.target.value)} onBlur={() => setPct(String(commission))} /></Field>
            <div className="grid grid-cols-4 gap-1">{[10, 15, 20, 25].map((n) => <Btn key={n} variant={commission === n ? 'primary' : 'ghost'} className="!py-1.5" onClick={() => setPct(String(n))}>{n}%</Btn>)}</div>
            <p className="text-center text-2xl font-extrabold tabular-nums">{rp(onlinePrice)}</p>
            <p className="text-center text-xs tabular-nums text-[var(--muted)]">Diterima bersih {rp(onlinePrice * (1 - commission / 100))} · Laba {rp(onlinePrice * (1 - commission / 100) - onlineProduct.hpp)}</p>
          </>
        )}
      </div>

      {catForm && (
        <Modal title={catForm.id ? 'Ubah Kategori' : 'Kategori Baru'} onClose={() => setCatForm(null)}>
          <Input autoFocus placeholder="Nama kategori" value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} />
          <Btn className="w-full" disabled={!catForm.name.trim()} onClick={saveCategory}>Simpan</Btn>
        </Modal>
      )}
      {form && (
        <Modal title={form.id ? 'Edit Menu' : 'Menu Baru'} onClose={() => setForm(null)}>
          <Field label="Nama menu"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Kategori"><select className={inputCls} value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>{data.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          {form.parts.map((p, i) => (
            <div key={i} className="flex gap-1">
              <Input placeholder="Bahan" value={p.name} onChange={(e) => setForm({ ...form, parts: form.parts.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} />
              <Money placeholder="Biaya" className="!w-28" value={p.cost} onChange={(v) => setForm({ ...form, parts: form.parts.map((x, j) => (j === i ? { ...x, cost: v } : x)) })} />
            </div>
          ))}
          <button type="button" className="text-xs underline" onClick={() => setForm({ ...form, parts: [...form.parts, { name: '', cost: '' }] })}>+ Hitung HPP dari rincian bahan</button>
          <Field label="HPP (modal per porsi)"><Money value={form.parts.length ? partsTotal : form.hpp} disabled={form.parts.length > 0} onChange={(v) => setForm({ ...form, hpp: v })} /></Field>
          <Field label="Harga jual"><Money value={form.price} onChange={(v) => setForm({ ...form, price: v })} /></Field>
          {num(form.price) > 0 && <p className={`text-xs tabular-nums ${num(form.price) < hpp ? 'text-red-500' : 'text-[var(--muted)]'}`}>Laba per porsi {rp(num(form.price) - hpp)}</p>}
          {data.isPro && form.image && <img src={form.image} alt="" className="mx-auto h-24 rounded-xl" />}
          <FileBtn className="w-full" accept="image/*" locked={!data.isPro} onLocked={() => requirePro(() => {})} onFile={(f) => readImage(f, 400).then((image) => setForm((x) => ({ ...x, image })), () => toast('File gambar tidak valid'))}><Upload size={14} />Upload Foto Produk</FileBtn>
          <Btn className="w-full" disabled={!form.name.trim() || !(num(form.price) > 0)} onClick={saveProduct}>Simpan Menu</Btn>
        </Modal>
      )}
    </div>
  );
}

/* ───────────────────────── Tab 5: Target & BEP ───────────────────────── */
function TargetTab() {
  const { data, update, requirePro } = useApp();
  const t = data.target;
  const set = (k, v) => update((d) => ({ ...d, target: { ...d.target, [k]: v === '' ? 0 : pos(v) } }));
  const priced = data.products.filter((p) => p.price > 0);
  const margin = priced.length ? priced.reduce((s, p) => s + (p.price - p.hpp) / p.price, 0) / priced.length : 0;
  const days = Math.min(31, Math.max(1, t.workDays || 1));
  const bep = margin > 0 ? t.fixedCost / days / margin : 0;
  const goal = margin > 0 ? (t.fixedCost + t.targetProfit) / days / margin : 0;
  const months = t.targetProfit > 0 ? Math.ceil(t.capital / t.targetProfit) : 0;
  const { omzet } = todayStats(data);
  const progress = goal > 0 ? Math.min(100, (omzet / goal) * 100) : 0;
  return (
    <div className="space-y-3">
      <div className={`${cardCls} space-y-2`}>
        <h2 className="font-bold">Target & Balik Modal</h2>
        <Field label="Biaya tetap per bulan (sewa, gaji, listrik)"><Money value={t.fixedCost || ''} onChange={(v) => set('fixedCost', v)} /></Field>
        <Field label="Total modal usaha"><Money value={t.capital || ''} onChange={(v) => set('capital', v)} /></Field>
        <Field label="Target laba bersih per bulan"><Money value={t.targetProfit || ''} onChange={(v) => set('targetProfit', v)} /></Field>
        <Field label="Hari buka per bulan"><Money max="31" value={t.workDays || ''} onChange={(v) => set('workDays', v)} /></Field>
      </div>
      {margin <= 0 ? <Empty icon={Target} title="Belum bisa dihitung" hint="Tambahkan menu dengan HPP & harga jual (margin positif)." /> : (
        <div className="grid grid-cols-2 gap-2">
          {[['Margin rata-rata', `${Math.round(margin * 100)}%`], ['BEP omzet / hari', rp(bep)], ['Target omzet / hari', rp(goal)], ['Estimasi balik modal', months ? `${months} bulan` : '-']].map(([l, v]) => (
            <div key={l} className={cardCls}><p className="text-xs text-[var(--muted)]">{l}</p><p className="font-extrabold tabular-nums">{v}</p></div>
          ))}
        </div>
      )}
      <div className={`${cardCls} space-y-2`}>
        <h3 className="flex items-center gap-2 font-bold">Live Progress Hari Ini {!data.isPro && <ProBadge />}</h3>
        {data.isPro ? (
          <>
            <div className="h-4 overflow-hidden rounded-full bg-[var(--bg)]"><div className="h-full bg-[var(--accent)] transition-all" style={{ width: `${progress}%` }} /></div>
            <p className="text-xs tabular-nums">{rp(omzet)} dari {rp(goal)} ({Math.round(progress)}%) {bep > 0 && omzet >= bep ? '· BEP harian tercapai ✓' : ''}</p>
          </>
        ) : <button type="button" onClick={() => requirePro(() => {})} className="h-4 w-full rounded-full bg-[var(--bg)]" aria-label="Buka Live Progress" />}
      </div>
    </div>
  );
}

/* ───────────────────────── Pengaturan Owner ───────────────────────── */
function SettingsModal({ isDemo, onClose, onExit }) {
  const { data, update, toast, requirePro } = useApp();
  const [p, setP] = useState(data.profile);
  const [pin, setPin] = useState('');
  const b = data.customBranding;
  const brand = (patch) => update((d) => ({ ...d, customBranding: { ...d.customBranding, ...patch } }));
  const lock = () => requirePro(() => {});
  const upload = (file, apply) => readImage(file).then(apply, () => toast('File gambar tidak valid'));
  const saveProfile = () => {
    if (!p.businessName.trim()) return toast('Nama Usaha wajib diisi');
    if (pin && !/^\d{4}$/.test(pin)) return toast('PIN harus 4 digit');
    update((d) => ({ ...d, profile: { ...p, businessName: p.businessName.trim(), ownerPin: pin || d.profile.ownerPin } }));
    setPin(''); toast('Profil tersimpan');
  };
  const restore = async (file) => {
    try {
      const next = await readBackup(file);
      if (!window.confirm(`Timpa data saat ini dengan backup "${next.profile.businessName}"?`)) return;
      update(() => next); setP(next.profile); toast('Backup dipulihkan');
    } catch { toast('File backup tidak valid'); }
  };
  return (
    <Modal title="Pengaturan Owner" onClose={onClose}>
      {[['businessName', 'Nama Usaha'], ['ownerName', 'Nama Pemilik'], ['whatsapp', 'Nomor WhatsApp'], ['bankAccount', 'No. Rekening']].map(([k, l]) => (
        <Field key={k} label={l}><Input value={p[k]} onChange={(e) => setP({ ...p, [k]: e.target.value })} /></Field>
      ))}
      <Field label="PIN Owner baru (kosongkan jika tetap)"><Input type="password" inputMode="numeric" maxLength={4} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} /></Field>
      {data.isPro && p.businessName.trim() !== data.profile.businessName && <p className="text-xs text-amber-500">License Key & Kode Reset terikat Nama Usaha.</p>}
      <Btn className="w-full" onClick={saveProfile}>Simpan Profil</Btn>

      <div className="space-y-2 border-t border-[var(--line)] pt-3">
        {data.qrisImage && <img src={data.qrisImage} alt="QRIS" className="mx-auto h-28 rounded-xl bg-white p-1" />}
        <FileBtn className="w-full" accept="image/*" locked={!data.isPro} onLocked={lock} onFile={(f) => upload(f, (v) => update((d) => ({ ...d, qrisImage: v })))}><QrCode size={14} />Upload Foto QRIS</FileBtn>
        {data.isPro && b.logo && <img src={b.logo} alt="Logo" className="mx-auto h-16 rounded-xl" />}
        <FileBtn className="w-full" accept="image/*" locked={!data.isPro} onLocked={lock} onFile={(f) => upload(f, (logo) => brand({ logo }))}><Upload size={14} />Upload Logo Usaha</FileBtn>
        {data.isPro ? (
          <>
            <Field label="Teks salam struk"><Input value={b.receiptGreeting} onChange={(e) => brand({ receiptGreeting: e.target.value })} /></Field>
            <Field label="Catatan invoice"><Input value={b.invoiceNote} onChange={(e) => brand({ invoiceNote: e.target.value })} /></Field>
            <Field label="Warna tema"><input type="color" value={b.accent} onChange={(e) => brand({ accent: e.target.value })} className="block h-10 w-full" /></Field>
          </>
        ) : <Btn variant="ghost" className="w-full" onClick={lock}><Pencil size={14} />Salam Struk, Catatan & Warna Tema <ProBadge /></Btn>}
      </div>

      <div className="grid grid-cols-2 gap-2 border-t border-[var(--line)] pt-3">
        <Btn variant="ghost" onClick={() => download(`gera-saku-backup-${dayKey(Date.now())}.json`, JSON.stringify(data, null, 2), 'application/json')}><Download size={14} />Export Backup</Btn>
        {/* di demo, restore akan hilang saat keluar demo */}
        <FileBtn accept=".json,application/json" onFile={isDemo ? () => toast('Keluar dari demo dulu, lalu pulihkan di halaman depan') : restore}><Upload size={14} />Import Restore</FileBtn>
      </div>
      {!data.isPro && <Btn className="w-full" onClick={lock}>Upgrade Juragan Pro</Btn>}
      <Btn variant="ghost" className="w-full" onClick={onExit}>Keluar ke Halaman Depan</Btn>
    </Modal>
  );
}

/* ───────────────────────── Gerbang masuk ───────────────────────── */
function Welcome({ existing, onDemo, onContinue, onCreate, onRestore, onSecret, toast }) {
  const [form, setForm] = useState(null);
  const valid = form && form.businessName.trim() && form.ownerName.trim() && waNumber(form.whatsapp).length >= 10 && /^\d{4}$/.test(form.ownerPin);
  const confirmOverwrite = (name) => !existing || window.confirm(`Data toko "${existing.profile.businessName}" di perangkat ini akan DITIMPA oleh "${name}". Sudah backup? Lanjutkan?`);
  const restore = async (file) => {
    try { const d = await readBackup(file); if (confirmOverwrite(d.profile.businessName)) onRestore(d); }
    catch { toast('File backup tidak valid'); }
  };
  return (
    <div className="flex-1 overflow-y-auto p-5">
      <div className="mb-6 mt-6 text-center">
        <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--accent)] text-[var(--on-accent)]"><Store size={30} /></div>
        <h1 className="text-3xl font-extrabold">Gera Saku</h1>
        <SecretTag onUnlock={onSecret} />
        <p className="mt-2 text-sm text-[var(--muted)]">Kasir, kas, invoice, HPP & target dalam satu saku.</p>
      </div>
      {!form ? (
        <div className="space-y-3">
          {existing && <Btn className="w-full !py-4" onClick={onContinue}>Lanjutkan {existing.profile.businessName}</Btn>}
          <Btn variant="ghost" className="w-full !py-4" onClick={onDemo}><Play size={16} />Coba Mode Demo</Btn>
          <Btn className="w-full !py-4" onClick={() => setForm({ businessName: '', ownerName: '', whatsapp: '', bankAccount: '', ownerPin: '', qrisImage: '' })}><Store size={16} />Mulai Usaha Baru — Gratis</Btn>
          <FileBtn className="w-full !py-4" accept=".json,application/json" onFile={restore}><Upload size={16} />Pindah HP / Pulihkan Backup .JSON</FileBtn>
        </div>
      ) : (
        <div className="space-y-3">
          {[['businessName', 'Nama Usaha', 'text'], ['ownerName', 'Nama Pemilik', 'text'], ['whatsapp', 'Nomor WhatsApp Aktif', 'tel'], ['bankAccount', 'No. Rekening', 'text']].map(([k, l, m]) => (
            <Field key={k} label={l}><Input inputMode={m} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></Field>
          ))}
          <Field label="PIN Owner 4 Digit"><Input type="password" inputMode="numeric" maxLength={4} value={form.ownerPin} onChange={(e) => setForm({ ...form, ownerPin: e.target.value.replace(/\D/g, '') })} /></Field>
          <FileBtn className="w-full" accept="image/*" onFile={(f) => readImage(f).then((qrisImage) => setForm((x) => ({ ...x, qrisImage })), () => toast('File gambar tidak valid'))}><QrCode size={14} />{form.qrisImage ? 'QRIS terpilih ✓' : 'Upload Foto QRIS Toko (opsional)'}</FileBtn>
          <p className="text-[11px] text-[var(--muted)]">Nama usaha, nama pemilik & WhatsApp dikirim ke Project GERA untuk pendaftaran. Data kasir tetap di perangkat ini. QRIS di kasir aktif pada Juragan Pro.</p>
          <Btn className="w-full" disabled={!valid} onClick={() => {
            if (!confirmOverwrite(form.businessName.trim())) return;
            const { qrisImage, ...profile } = form;
            onCreate({ ...defaultData(), profile: { ...profile, businessName: profile.businessName.trim(), ownerName: profile.ownerName.trim() }, qrisImage, pendingSync: true });
          }}>Buat Toko</Btn>
          <Btn variant="ghost" className="w-full" onClick={() => setForm(null)}>Kembali</Btn>
        </div>
      )}
    </div>
  );
}

/* ───────────────────────── Root ───────────────────────── */
const TABS = [
  { id: 'kasir', label: 'Kasir', icon: ShoppingCart, View: KasirTab },
  { id: 'kas', label: 'Kas', icon: Wallet, View: KasTab },
  { id: 'invoice', label: 'Invoice', icon: FileText, View: InvoiceTab },
  { id: 'hpp', label: 'HPP', icon: Calculator, View: HppTab },
  { id: 'target', label: 'Target', icon: Target, View: TargetTab },
];

function GeraSaku() {
  const [session, setSession] = useState(() => {
    const mode = localStorage.getItem(KEY_SESSION);
    const data = mode === 'user' ? loadData(KEY_USER) : mode === 'demo' ? loadData(KEY_DEMO) : null;
    return data ? { mode, data } : { mode: null, data: null };
  });
  const [theme, setTheme] = useState(() => localStorage.getItem(KEY_THEME) || 'light');
  const [unlocked, setUnlocked] = useState(() => session.mode === 'demo');
  const [tab, setTab] = useState('kasir');
  const [pinThen, setPinThen] = useState(null);
  const [upgrade, setUpgrade] = useState(false);
  const [voidReq, setVoidReq] = useState(null);
  const [settings, setSettings] = useState(false);
  const [dev, setDev] = useState(false);
  const [rename, setRename] = useState(null);
  const [toastMsg, setToast] = useState('');
  const [printJob, setPrintJob] = useState(null);
  const { mode, data } = session;

  const toast = (m) => setToast(m);
  const update = (fn) => setSession((s) => (s.data ? { ...s, data: fn(s.data) } : s));

  useEffect(() => { if (!toastMsg) return; const t = setTimeout(() => setToast(''), 2800); return () => clearTimeout(t); }, [toastMsg]);
  useEffect(() => { localStorage.setItem(KEY_THEME, theme); }, [theme]);
  useEffect(() => {
    if (!mode || !data) return;
    try { localStorage.setItem(mode === 'user' ? KEY_USER : KEY_DEMO, JSON.stringify(data)); localStorage.setItem(KEY_SESSION, mode); }
    catch { toast('Penyimpanan penuh! Export backup lalu hapus foto.'); }
  }, [mode, data]);
  useEffect(() => { if (printJob) { const t = setTimeout(() => window.print(), 250); return () => clearTimeout(t); } }, [printJob]);

  /* Sync Supabase di background: kirim pendaftaran tertunda + cek status Pro */
  const profileKey = mode === 'user' ? `${data.profile.businessName}|${data.profile.whatsapp}` : '';
  useEffect(() => {
    if (!profileKey) return;
    let alive = true;
    const run = async () => {
      if (data.pendingSync && (await sbRegister(data.profile)) && alive) update((d) => ({ ...d, pendingSync: false }));
      if (!data.isPro && (await sbCheckPro(data.profile)) && alive) { update((d) => ({ ...d, isPro: true })); toast('Juragan Pro aktif 🎉'); }
    };
    run();
    window.addEventListener('online', run);
    return () => { alive = false; window.removeEventListener('online', run); };
  }, [profileKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const enter = (nextMode, nextData) => {
    setSession({ mode: nextMode, data: nextData });
    setUnlocked(nextMode === 'demo'); setTab('kasir'); setSettings(false);
  };
  const exit = () => { localStorage.removeItem(KEY_SESSION); setSession({ mode: null, data: null }); setSettings(false); };

  const requireOwner = (fn) => (unlocked ? fn() : setPinThen(() => fn));
  const requirePro = (fn) => (data.isPro ? fn() : setUpgrade(true));
  const askVoid = (info, apply) => setVoidReq({
    ...info,
    apply: (reason) => {
      update((d) => ({ ...apply(d, reason), logs: [{ id: uid(), date: new Date().toISOString(), cashier: d.shift?.cashier || 'Owner', ...info, reason }, ...d.logs] }));
      setVoidReq(null); toast('Void tercatat di log');
    },
  });
  const print = (node) => setPrintJob({ node, n: Date.now() });

  const dark = theme === 'dark';
  const accent = data?.isPro ? data.customBranding.accent : DEFAULT_ACCENT;
  const vars = {
    '--accent': accent, '--on-accent': textOn(accent),
    '--bg': dark ? '#181b22' : '#FFFFFF', '--card': dark ? '#222630' : '#FFFFFF',
    '--text': dark ? '#F8FAFC' : '#2a2e39', '--muted': dark ? '#9aa3b5' : '#6b7280', '--line': dark ? '#323846' : '#e5e7eb',
    colorScheme: theme,
  };
  const themeBtn = <button type="button" aria-label="Ganti tema" onClick={() => setTheme(dark ? 'light' : 'dark')} className="rounded-xl border border-[var(--line)] p-2">{dark ? <Sun size={16} /> : <Moon size={16} />}</button>;
  const active = TABS.find((t) => t.id === (unlocked ? tab : 'kasir')) || TABS[0];
  const labelOf = (t) => (data?.isPro && str(data.customBranding.tabLabels[t.id])) || t.label;
  const View = active.View;

  return (
    <Ctx.Provider value={{ data, update, toast, askVoid, requirePro, print }}>
      <style>{`#gera-print{display:none}@media print{body>*:not(#gera-print){display:none!important}#gera-print{display:block!important;color:#000;background:#fff;font:12px system-ui,sans-serif;padding:8px}}`}</style>
      <div style={vars} className="min-h-[100dvh] bg-slate-900 text-[var(--text)] tabular-nums md:flex md:items-center md:justify-center md:p-4">
        <div className="relative mx-auto flex h-[100dvh] w-full max-w-md flex-col overflow-hidden bg-[var(--bg)] md:h-[min(900px,94dvh)] md:rounded-[2rem] md:border-4 md:border-slate-700 md:shadow-2xl">
          {!data ? (
            <>
              <div className="flex justify-end p-3 pb-0">{themeBtn}</div>
              <Welcome existing={loadData(KEY_USER)} toast={toast} onSecret={() => setDev(true)}
                onDemo={() => enter('demo', loadData(KEY_DEMO) || demoData())}
                onContinue={() => enter('user', loadData(KEY_USER))}
                onCreate={(d) => enter('user', d)}
                onRestore={(d) => enter('user', d)} />
            </>
          ) : (
            <>
              {mode === 'demo' && (
                <div className="flex items-center justify-between gap-2 bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-900">
                  <span>Mode Demo (PIN 1234)</span>
                  <button type="button" className="underline" onClick={() => { localStorage.removeItem(KEY_DEMO); exit(); }}>Keluar / Buat akun kosong</button>
                </div>
              )}
              <header className="flex items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--card)] px-3 py-2">
                <div className="flex min-w-0 items-center gap-2">
                  {data.isPro && data.customBranding.logo && <img src={data.customBranding.logo} alt="" className="h-9 w-9 rounded-xl object-cover" />}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold">{data.profile.businessName} {data.isPro && <span className="rounded bg-amber-400 px-1 text-[9px] text-slate-900">PRO</span>}</p>
                    <p className="text-[10px] text-[var(--muted)]">Gera Saku <SecretTag onUnlock={() => setDev(true)} /></p>
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  {themeBtn}
                  {unlocked
                    ? <button type="button" aria-label="Kunci Layar ke Mode Kasir" title="Kunci Layar ke Mode Kasir" onClick={() => { setUnlocked(false); setTab('kasir'); setSettings(false); }} className="flex items-center gap-1 rounded-xl border border-[var(--line)] px-2 text-[10px] font-bold"><Unlock size={14} />Kunci</button>
                    : <button type="button" aria-label="Buka mode Owner" onClick={() => requireOwner(() => {})} className="rounded-xl border border-[var(--line)] p-2"><Lock size={16} /></button>}
                  <button type="button" aria-label="Pengaturan" onClick={() => requireOwner(() => setSettings(true))} className="relative rounded-xl border border-[var(--line)] p-2"><Settings size={16} />{!unlocked && <Lock size={9} className="absolute right-0.5 top-0.5" />}</button>
                </div>
              </header>
              <main className="flex-1 overflow-y-auto p-3"><View /></main>
              <nav className="grid grid-cols-5 border-t border-[var(--line)] bg-[var(--card)]">
                {TABS.map((t) => {
                  const Icon = t.icon, locked = !unlocked && t.id !== 'kasir', on = active.id === t.id;
                  return (
                    <div key={t.id} className="relative">
                      <button type="button" onClick={() => (t.id === 'kasir' ? setTab(t.id) : requireOwner(() => setTab(t.id)))} className={`flex w-full flex-col items-center gap-0.5 py-2 text-[10px] font-semibold ${on ? '' : 'text-[var(--muted)]'}`}>
                        <span className={`rounded-lg px-3 py-1 ${on ? 'bg-[var(--accent)] text-[var(--on-accent)]' : ''}`}>{locked ? <Lock size={16} /> : <Icon size={16} />}</span>
                        <span className="max-w-full truncate px-0.5">{labelOf(t)}</span>
                      </button>
                      <button type="button" aria-label={`Ubah label ${t.label}`} title="Ubah label (Pro)" onClick={() => requireOwner(() => requirePro(() => setRename({ id: t.id, value: labelOf(t) })))} className="absolute right-0.5 top-0.5 p-0.5 text-[var(--muted)]">
                        <Pencil size={9} />{!data.isPro && <span className="text-[7px]">🔒</span>}
                      </button>
                    </div>
                  );
                })}
              </nav>
              {settings && <SettingsModal isDemo={mode === 'demo'} onClose={() => setSettings(false)} onExit={exit} />}
              {voidReq && <VoidModal request={voidReq} onCancel={() => setVoidReq(null)} />}
              {pinThen && <PinModal onClose={() => setPinThen(null)} onSuccess={() => { setUnlocked(true); pinThen(); setPinThen(null); }} />}
              {upgrade && <UpgradeModal onClose={() => setUpgrade(false)} />}
              {rename && (
                <Modal title="Ubah Label Tab" onClose={() => setRename(null)}>
                  <Input autoFocus maxLength={12} value={rename.value} onChange={(e) => setRename({ ...rename, value: e.target.value })} />
                  <Btn className="w-full" onClick={() => { update((d) => ({ ...d, customBranding: { ...d.customBranding, tabLabels: { ...d.customBranding.tabLabels, [rename.id]: rename.value.trim() } } })); setRename(null); }}>Simpan</Btn>
                </Modal>
              )}
            </>
          )}
          {dev && <DevConsole data={data} update={update} toast={toast} onClose={() => setDev(false)} />}
          {toastMsg && <div role="status" className="pointer-events-none absolute inset-x-4 top-14 z-[70] rounded-xl bg-slate-800 px-3 py-2 text-center text-xs font-semibold text-white shadow-lg">{toastMsg}</div>}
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
