import React, { useState, useEffect, useMemo, useRef } from "react";
import { Wallet, FileText, Calculator, TrendingUp, Settings, Plus, X, ArrowDownCircle, ArrowUpCircle, Clock, Send, Copy, Trash2, Printer, Download, Upload, LogOut, Coffee, Store, Save, Package, Sun, Moon, Lock, ShoppingCart, Sparkles, Minus } from "lucide-react";

/* ===== Helper ===== */
const K = { demo: "gera_saku_demo", user: "gera_saku_user", sess: "gera_saku_session" };
const rp = (n) => "Rp " + Math.round(n || 0).toLocaleString("id-ID");
const uid = () => Math.random().toString(36).slice(2, 9);
const iso = (d = 0) => { const x = new Date(); x.setDate(x.getDate() + d); return x.toISOString().slice(0, 10); };
const tgl = (s) => (s ? new Date(s).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "-");
const num = (v) => parseFloat(v) || 0;
const load = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const empty = (profile) => ({ profile, bahan: [], produk: [], kas: [], piutang: [], invoice: [], skenario: [], trx: [], log: [] });
const waNum = (s) => { const n = String(s || "").replace(/\D/g, ""); return n.startsWith("0") ? "62" + n.slice(1) : n; };

const calc = (f, bahan) => {
  const hpp = f.resep.reduce((s, r) => { const b = bahan.find((x) => x.id === r.bid); return s + (b ? (num(r.qty) * b.harga) / b.qty : 0); }, 0) + num(f.extra);
  const k = num(f.komisi) / 100;
  const off = Math.ceil((hpp * (1 + num(f.margin) / 100)) / 500) * 500;
  const on = Math.ceil(off / (1 - k) / 500) * 500;
  const isOn = f.kanal === "on";
  return { hpp, off, on, harga: isOn ? on : off, profit: isOn ? on * (1 - k) - hpp : off - hpp };
};

const mkT = (id, items, metode) => ({ id, tgl: iso(), jam: new Date().toTimeString().slice(0, 5), items: items.map((i) => ({ id: i.id, nama: i.nama, qty: i.qty, harga: i.harga, hpp: i.hpp })), total: items.reduce((s, i) => s + i.qty * i.harga, 0), laba: items.reduce((s, i) => s + i.qty * (i.harga - i.hpp), 0), metode });
const logOf = (aksi, detail) => ({ id: uid(), tgl: iso(), waktu: new Date().toLocaleString("id-ID"), aksi, detail });
const wa = (txt) => window.open("https://wa.me/?text=" + encodeURIComponent(txt), "_blank");
const seed = () => {
  const bahan = [
    { id: "b1", nama: "Biji kopi", harga: 180000, qty: 1000, satuan: "gram" },
    { id: "b2", nama: "Susu UHT", harga: 18000, qty: 1000, satuan: "ml" },
    { id: "b3", nama: "Gula aren cair", harga: 30000, qty: 1000, satuan: "ml" },
    { id: "b4", nama: "Roti tawar", harga: 16000, qty: 10, satuan: "lembar" },
    { id: "b5", nama: "Keju slice", harga: 20000, qty: 10, satuan: "lembar" },
  ];
  const mk = (id, nama, resep, extra, margin) => { const f = { nama, resep, extra, margin, komisi: 20, kanal: "off" }; return { id, ...f, ...calc(f, bahan) }; };
  const produk = [
    mk("p1", "Kopi Susu Gula Aren", [{ bid: "b1", qty: 18 }, { bid: "b2", qty: 120 }, { bid: "b3", qty: 20 }], 1500, 100),
    mk("p2", "Cheese Toast", [{ bid: "b4", qty: 2 }, { bid: "b5", qty: 1 }], 1000, 90),
  ];
  const items = [{ nama: produk[0].nama, qty: 20, harga: produk[0].harga }, { nama: produk[1].nama, qty: 20, harga: produk[1].harga }];
  const total = items.reduce((s, i) => s + i.qty * i.harga, 0);
  const it = (p, q) => ({ id: p.id, nama: p.nama, qty: q, harga: p.harga, hpp: p.hpp });
  const T1 = mkT("t1", [it(produk[0], 3), it(produk[1], 2)], "tunai"), T2 = mkT("t2", [it(produk[0], 2)], "qris");
  return {
    profile: { usaha: "Gera Kopi & Toast", pemilik: "Owner Demo", rek: "BCA 1234567890 a.n. Owner Demo", pin: "" },
    bahan, produk,
    kas: [
      { id: "kt1", tgl: iso(), tipe: "in", ket: "Penjualan kasir #t1 (tunai)", nominal: T1.total, trxId: "t1" },
      { id: "kt2", tgl: iso(), tipe: "in", ket: "Penjualan kasir #t2 (qris)", nominal: T2.total, trxId: "t2" },
      { id: "k1", tgl: iso(-6), tipe: "in", ket: "Penjualan harian", nominal: 850000 },
      { id: "k2", tgl: iso(-5), tipe: "out", ket: "Belanja biji kopi & susu", nominal: 420000 },
      { id: "k3", tgl: iso(-3), tipe: "in", ket: "DP Invoice INV-DEMO-001 - Kantor PT Maju Jaya", nominal: 200000 },
      { id: "k4", tgl: iso(-2), tipe: "in", ket: "Penjualan harian", nominal: 1100000 },
      { id: "k5", tgl: iso(-1), tipe: "out", ket: "Listrik & gas", nominal: 260000 },
    ],
    piutang: [
      { id: "h1", nama: "Kantor PT Maju Jaya", wa: "081234567890", nominal: total - 200000, tempo: iso(4), ket: "Invoice INV-DEMO-001", lunas: false, invId: "i1" },
      { id: "h2", nama: "Bu Rina (katering arisan)", wa: "081298765432", nominal: 350000, tempo: iso(-2), ket: "Pesanan 25 toast", lunas: false },
    ],
    invoice: [{ id: "i1", no: "INV-DEMO-001", tgl: iso(-3), klien: "Kantor PT Maju Jaya", wa: "081234567890", tempo: iso(4), items, status: "belum", dp: 200000, total }],
    skenario: [], trx: [T1, T2],
    log: [{ id: "l1", tgl: iso(-1), waktu: "Contoh", aksi: "Void item", detail: "Cheese Toast x1 dibatalkan dari keranjang" }],
  };
};

/* ===== UI kecil ===== */
const card = "sk-sf border sk-bd rounded-2xl";
const inp = "w-full px-3 py-2 rounded-xl border sk-bd sk-bg text-sm sk-tx focus:outline-none focus:ring-2 focus:ring-[#61E3FC]";
const Btn = ({ children, className = "", ...p }) => (
  <button {...p} className={`px-3 py-2 rounded-xl text-sm active:scale-95 transition flex items-center justify-center gap-1.5 ${className}`}>{children}</button>
);
const Prim = ({ className = "", ...p }) => <Btn {...p} className={`bg-[#61E3FC] text-[#0f172a] font-semibold ${className}`} />;
const Ghost = ({ className = "", ...p }) => <Btn {...p} className={`sk-bg border sk-bd sk-tx ${className}`} />;
const F = ({ l, children }) => (<label className="block"><span className="text-xs sk-mu mb-1 block">{l}</span>{children}</label>);
const Modal = ({ title, onClose, children }) => (
  <div className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center" onClick={onClose}>
    <div onClick={(e) => e.stopPropagation()} className="sk-bg w-full max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl p-4 space-y-3">
      <div className="flex justify-between items-center"><h3 className="font-bold sk-tx">{title}</h3><button onClick={onClose} aria-label="Tutup"><X size={20} /></button></div>
      {children}
    </div>
  </div>
);
const Empty = ({ icon: I, title, desc, children }) => (
  <div className="text-center py-8 px-4 border-2 border-dashed sk-bd rounded-2xl">
    <I className="mx-auto sk-mu mb-2" size={36} />
    <p className="font-semibold sk-tx text-sm">{title}</p>
    <p className="text-xs sk-mu mt-1 mb-3">{desc}</p>
    {children}
  </div>
);
const Title = ({ children, right }) => (<div className="flex justify-between items-center mt-5 mb-2"><h2 className="font-bold sk-tx">{children}</h2>{right}</div>);

/* ===== Gerbang masuk ===== */
function Gate({ onDemo, onRegister, onLogin, hasUser, startForm, theme, onTheme }) {
  const [f, setF] = useState(startForm && !hasUser ? "reg" : null);
  const [p, setP] = useState({ usaha: "", pemilik: "", rek: "", pin: "" });
  const [pin, setPin] = useState(""); const [err, setErr] = useState("");
  const reg = () => {
    if (!p.usaha.trim() || !p.pemilik.trim()) return setErr("Nama usaha dan nama pemilik wajib diisi.");
    if (!/^\d{4}$/.test(p.pin)) return setErr("PIN harus 4 digit angka.");
    onRegister(p);
  };
  return (
    <div className="min-h-screen sk-out"><div className="max-w-md mx-auto min-h-screen sk-bg shadow-sm px-5 py-10 flex flex-col sk-tx">
      <div className="flex items-center justify-between mb-4"><div className="w-14 h-14 rounded-2xl bg-[#61E3FC] flex items-center justify-center"><Wallet className="text-[#0f172a]" size={28} /></div><ThemeBtn theme={theme} onTheme={onTheme} /></div>
      <h1 className="text-3xl font-extrabold">Gera Saku</h1><p className="text-xs font-semibold sk-mu">by Project GERA</p><span className="self-start mt-2 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#61E3FC] text-[#0f172a]">Versi Free Early Access — Gratis Dipakai!</span>
      <p className="sk-mu text-sm mt-1 mb-8">Hitung HPP, bikin invoice, catat kas dan piutang, cek balik modal. Semua tersimpan di HP kamu.</p>
      {!f && (<div className="space-y-3">
        <button onClick={onDemo} className={`${card} w-full p-4 text-left active:scale-95 transition`}>
          <Coffee className="mb-2" size={22} /><p className="font-bold">Coba Mode Demo (Simulasi Toko)</p>
          <p className="text-xs sk-mu">Sudah terisi Gera Kopi &amp; Toast: menu, kasir, kas, piutang, invoice.</p>
        </button>
        <button onClick={() => (hasUser ? onLogin() : setF("reg"))} className="w-full p-4 text-left rounded-2xl bg-[#61E3FC] text-[#0f172a] active:scale-95 transition">
          <Store className="mb-2" size={22} /><p className="font-bold">Mulai Usaha Baru / Login Lokal (Gratis)</p>
          <p className="text-xs">{hasUser ? "Buka usahamu. Mode Owner dikunci PIN." : "Mulai dari nol, data 100% milikmu."}</p>
        </button>
      </div>)}
      {f === "reg" && (<div className="space-y-3">
        <F l="Nama Usaha"><input className={inp} value={p.usaha} onChange={(e) => setP({ ...p, usaha: e.target.value })} /></F>
        <F l="Nama Pemilik"><input className={inp} value={p.pemilik} onChange={(e) => setP({ ...p, pemilik: e.target.value })} /></F>
        <F l="Nomor Rekening / QRIS (tampil di invoice)"><input className={inp} placeholder="BCA 123456 a.n. Nama" value={p.rek} onChange={(e) => setP({ ...p, rek: e.target.value })} /></F>
        <F l="PIN Owner 4 Digit"><input className={inp} inputMode="numeric" maxLength={4} type="password" value={p.pin} onChange={(e) => setP({ ...p, pin: e.target.value.replace(/\D/g, "") })} /></F>
        {err && <p className="text-xs text-red-600">{err}</p>}
        <Prim className="w-full" onClick={reg}>Buat Usaha Baru</Prim>
        <Ghost className="w-full" onClick={() => { setF(null); setErr(""); }}>Kembali</Ghost>
      </div>)}
      {f === "login" && (<div className="space-y-3">
        <F l="PIN Owner 4 Digit"><input className={inp} inputMode="numeric" maxLength={4} type="password" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} /></F>
        {err && <p className="text-xs text-red-600">{err}</p>}
        <Prim className="w-full" onClick={() => (onLogin(pin) ? null : setErr("PIN salah."))}>Masuk</Prim>
        <Ghost className="w-full" onClick={() => { setF(null); setErr(""); }}>Kembali</Ghost>
      </div>)}
      <p className="text-[11px] sk-mu mt-auto pt-8">Data tersimpan di browser perangkat ini. Rutin Export Backup supaya aman. Gera Saku by Project GERA.</p>
    </div></div>
  );
}

/* ===== Tab 1: Kas & Piutang ===== */
function Kas({ d, upd, pr }) {
  const [m, setM] = useState(null); const [f, setF] = useState({});
  const inn = d.kas.filter((k) => k.tipe === "in").reduce((s, k) => s + k.nominal, 0);
  const out = d.kas.filter((k) => k.tipe === "out").reduce((s, k) => s + k.nominal, 0);
  const hut = d.piutang.filter((p) => !p.lunas).reduce((s, p) => s + p.nominal, 0);
  const td = (d.trx || []).filter((t) => t.tgl === iso());
  const open = (t) => { setM(t); setF({ tgl: iso(), tempo: iso(7) }); };
  const submit = () => {
    const n = num(f.nominal); if (n <= 0) return;
    if (m === "piutang") {
      if (!f.nama) return;
      upd((x) => ({ piutang: [{ id: uid(), nama: f.nama, wa: f.wa || "", nominal: n, tempo: f.tempo, ket: f.ket || "", lunas: false }, ...x.piutang] }));
    } else upd((x) => ({ kas: [{ id: uid(), tgl: f.tgl, tipe: m, ket: f.ket || (m === "in" ? "Uang masuk" : "Uang keluar"), nominal: n }, ...x.kas] }));
    setM(null);
  };
  const lunasi = (p) => upd((x) => ({
    piutang: x.piutang.map((q) => (q.id === p.id ? { ...q, lunas: true } : q)),
    kas: [{ id: uid(), tgl: iso(), tipe: "in", ket: "Pelunasan piutang: " + p.nama, nominal: p.nominal }, ...x.kas],
    invoice: x.invoice.map((i) => (i.id === p.invId ? { ...i, status: "lunas", dp: i.total } : i)),
  }));
  const pesan = (p) => `Halo Kak ${p.nama}, salam dari ${pr.usaha}. Kami ingin mengingatkan dengan hormat bahwa ada tagihan ${p.ket ? "(" + p.ket + ") " : ""}sebesar ${rp(p.nominal)} dengan jatuh tempo ${tgl(p.tempo)}. Pembayaran dapat ditransfer ke ${pr.rek || "(rekening kami)"} a.n. ${pr.pemilik}. Mohon kabari bila sudah transfer ya. Terima kasih banyak 🙏`;
  const tagih = (p) => window.open(`https://wa.me/${waNum(p.wa)}?text=${encodeURIComponent(pesan(p))}`, "_blank");
  const salin = async (p) => { try { await navigator.clipboard.writeText(pesan(p)); alert("Pesan penagihan disalin."); } catch { alert(pesan(p)); } };
  const open_ = d.piutang.filter((p) => !p.lunas);
  return (
    <div>
      <div className="rounded-2xl bg-[#61E3FC] text-[#0f172a] p-4">
        <p className="text-xs">Saldo Kas Bersih</p><p className="text-3xl font-extrabold">{rp(inn - out)}</p>
      </div>
      <div className="grid grid-cols-3 gap-2 mt-2">
        {[["Pemasukan", inn], ["Pengeluaran", out], ["Piutang", hut]].map(([l, v]) => (
          <div key={l} className={`${card} p-2.5`}><p className="text-[11px] sk-mu">{l}</p><p className="text-sm font-bold">{rp(v)}</p></div>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2 mt-3">
        <Prim onClick={() => open("in")}><ArrowDownCircle size={16} />Masuk</Prim>
        <Ghost onClick={() => open("out")}><ArrowUpCircle size={16} />Keluar</Ghost>
        <Ghost onClick={() => open("piutang")}><Clock size={16} />Piutang</Ghost>
      </div>
      <div className="grid grid-cols-2 gap-2 mt-3">
        <div className={`${card} p-2.5`}><p className="text-[11px] sk-mu">Omzet Hari Ini</p><p className="text-sm font-bold">{rp(td.reduce((s, t) => s + t.total, 0))}</p></div>
        <div className={`${card} p-2.5`}><p className="text-[11px] sk-mu">Laba Bersih Hari Ini</p><p className="text-sm font-bold text-emerald-600">{rp(td.reduce((s, t) => s + t.laba, 0))}</p></div>
      </div>
      <Title>Piutang Belum Dibayar</Title>
      {open_.length === 0 ? <Empty icon={Clock} title="Belum ada piutang" desc="Catat tagihan pelanggan supaya tidak ada yang lupa ditagih." /> : (
        <div className="space-y-2">{open_.map((p) => (
          <div key={p.id} className={`${card} p-3`}>
            <div className="flex justify-between"><div><p className="font-semibold text-sm">{p.nama}</p><p className="text-xs sk-mu">{p.ket}</p></div><p className="font-bold text-sm">{rp(p.nominal)}</p></div>
            <p className={`text-xs mt-1 ${p.tempo < iso() ? "text-red-600 font-semibold" : "sk-mu"}`}>{p.tempo < iso() ? "Lewat tempo: " : "Jatuh tempo: "}{tgl(p.tempo)}</p>
            <div className="flex gap-2 mt-2">
              <Prim className="flex-1" onClick={() => tagih(p)}><Send size={14} />Tagih Sopan via WA</Prim>
              <Ghost onClick={() => salin(p)} aria-label="Salin pesan"><Copy size={14} /></Ghost>
              <Ghost onClick={() => lunasi(p)}>Tandai Lunas</Ghost>
              <Ghost onClick={() => confirm("Hapus piutang ini?") && upd((x) => ({ piutang: x.piutang.filter((q) => q.id !== p.id) }))}><Trash2 size={14} /></Ghost>
            </div>
          </div>))}</div>
      )}
      <Title>Log Aktivitas / Void Kasir</Title>
      {(d.log || []).length === 0 ? <p className="text-xs sk-mu">Belum ada pembatalan atau reset di kasir.</p> : (
        <div className="space-y-1.5">{d.log.slice(0, 30).map((l) => (
          <div key={l.id} className="sk-bg border sk-bd rounded-xl px-3 py-2 text-xs"><p className="font-semibold">{l.aksi}</p><p className="sk-mu">{l.detail}</p><p className="text-[11px] sk-mu">{l.waktu}</p></div>))}</div>
      )}
      <Title>Riwayat Kas</Title>
      {d.kas.length === 0 ? <Empty icon={Wallet} title="Rp 0, belum ada transaksi" desc="Catat uang masuk atau keluar pertamamu."><Prim className="mx-auto" onClick={() => open("in")}><Plus size={16} />Catat Uang Masuk</Prim></Empty> : (
        <div className="space-y-1.5">{d.kas.slice(0, 40).map((k) => (
          <div key={k.id} className="flex items-center justify-between sk-bg border sk-bd rounded-xl px-3 py-2">
            <div><p className="text-sm">{k.ket}</p><p className="text-[11px] sk-mu">{tgl(k.tgl)}</p></div>
            <div className="flex items-center gap-2"><p className={`text-sm font-bold ${k.tipe === "in" ? "text-emerald-600" : "text-red-600"}`}>{k.tipe === "in" ? "+" : "-"}{rp(k.nominal)}</p>
              <button onClick={() => upd((x) => ({ kas: x.kas.filter((q) => q.id !== k.id), trx: (x.trx || []).filter((t) => t.id !== k.trxId), log: [logOf(k.trxId ? "Void transaksi kasir" : "Hapus catatan kas", `${k.ket} ${rp(k.nominal)}`), ...(x.log || [])] }))} aria-label="Hapus"><Trash2 size={13} className="sk-mu" /></button></div>
          </div>))}</div>
      )}
      {m && (
        <Modal title={m === "in" ? "Catat Uang Masuk" : m === "out" ? "Catat Uang Keluar" : "Catat Piutang Pelanggan"} onClose={() => setM(null)}>
          {m === "piutang" && <><F l="Nama Pelanggan"><input className={inp} value={f.nama || ""} onChange={(e) => setF({ ...f, nama: e.target.value })} /></F>
            <F l="Nomor WA"><input className={inp} inputMode="tel" placeholder="08123456789" value={f.wa || ""} onChange={(e) => setF({ ...f, wa: e.target.value })} /></F></>}
          <F l="Nominal (Rp)"><input className={inp} type="number" inputMode="numeric" value={f.nominal || ""} onChange={(e) => setF({ ...f, nominal: e.target.value })} /></F>
          <F l="Keterangan"><input className={inp} value={f.ket || ""} onChange={(e) => setF({ ...f, ket: e.target.value })} /></F>
          {m === "piutang" ? <F l="Jatuh Tempo"><input className={inp} type="date" value={f.tempo} onChange={(e) => setF({ ...f, tempo: e.target.value })} /></F>
            : <F l="Tanggal"><input className={inp} type="date" value={f.tgl} onChange={(e) => setF({ ...f, tgl: e.target.value })} /></F>}
          <Prim className="w-full" onClick={submit}>Simpan</Prim>
        </Modal>
      )}
    </div>
  );
}

/* ===== Tab 2: Invoice ===== */
function Doc({ inv, pr, onClose }) {
  return (
    <div style={THEMES.light} className="no-clip fixed inset-0 z-50 sk-bg sk-tx overflow-auto">
      <style>{`@media print{body *{visibility:hidden}#print-area,#print-area *{visibility:visible}#print-area{position:absolute;left:0;top:0;width:100%}.no-clip{position:static!important;overflow:visible!important}}`}</style>
      <div className="print:hidden sticky top-0 sk-bg border-b sk-bd p-3 flex gap-2 max-w-md mx-auto">
        <Prim className="flex-1" onClick={() => window.print()}><Printer size={16} />Cetak / Simpan PDF</Prim>
        <Ghost onClick={onClose}><X size={16} />Tutup</Ghost>
      </div>
      <div id="print-area" className="max-w-md mx-auto p-6 sk-tx">
        <div className="flex justify-between items-start border-b-2 border-[#61E3FC] pb-3">
          <div><h1 className="text-xl font-extrabold">{pr.usaha}</h1><p className="text-xs sk-mu">{pr.pemilik}</p></div>
          <div className="text-right"><p className="font-bold">{inv.jenis === "quotation" ? "PENAWARAN" : "INVOICE"}</p><p className="text-xs">{inv.no}</p><p className="text-xs sk-mu">{tgl(inv.tgl)}</p></div>
        </div>
        <p className="text-xs sk-mu mt-3">Ditagihkan kepada</p><p className="font-semibold">{inv.klien}</p>
        <table className="w-full text-sm mt-4"><thead><tr className="text-left text-xs sk-mu border-b"><th className="py-1">Item</th><th>Qty</th><th className="text-right">Harga</th><th className="text-right">Jumlah</th></tr></thead>
          <tbody>{inv.items.map((i, k) => (<tr key={k} className="border-b sk-bd"><td className="py-1.5">{i.nama}</td><td>{i.qty}</td><td className="text-right">{rp(i.harga)}</td><td className="text-right">{rp(i.qty * i.harga)}</td></tr>))}</tbody></table>
        <div className="text-sm mt-3 ml-auto w-3/4 space-y-1">
          <div className="flex justify-between font-bold"><span>Total</span><span>{rp(inv.total)}</span></div>
          <div className="flex justify-between"><span>Dibayar</span><span>{rp(inv.dp)}</span></div>
          <div className="flex justify-between font-bold bg-[#61E3FC]/30 px-1 rounded"><span>Sisa Tagihan</span><span>{rp(inv.total - inv.dp)}</span></div>
        </div>
        <p className="mt-4 text-sm font-bold">{inv.status === "quotation" ? "Berlaku sampai " + tgl(inv.tempo) : inv.status === "lunas" ? "LUNAS" : "BELUM LUNAS, jatuh tempo " + tgl(inv.tempo)}</p>
        <div className="mt-6 text-xs border-t pt-3"><p className="sk-mu">Pembayaran ke:</p><p className="font-semibold">{pr.rek || "-"}</p><p>a.n. {pr.pemilik}</p><p className="mt-3 sk-mu">Terima kasih atas kepercayaannya.</p><p className="mt-4 text-[10px] sk-mu">Dibuat dengan Gera Saku by Project GERA</p></div>
      </div>
    </div>
  );
}

function Inv({ d, upd, pr }) {
  const blank = () => ({ klien: "", wa: "", tgl: iso(), tempo: iso(7), items: [], status: "lunas", dp: "", jenis: "invoice" });
  const [m, setM] = useState(false); const [view, setView] = useState(null); const [f, setF] = useState(blank());
  const total = f.items.reduce((s, i) => s + num(i.qty) * num(i.harga), 0);
  const addP = (id) => { const p = d.produk.find((x) => x.id === id); if (p) setF((s) => ({ ...s, items: [...s.items, { nama: p.nama, qty: 1, harga: p.harga }] })); };
  const setI = (i, k, v) => setF((s) => ({ ...s, items: s.items.map((x, j) => (j === i ? { ...x, [k]: v } : x)) }));
  const submit = () => {
    if (!f.klien.trim() || !f.items.length || total <= 0) return;
    const q = f.jenis === "quotation";
    const no = `${q ? "QUO" : "INV"}-${iso().slice(0, 7).replace("-", "")}-${String(d.invoice.length + 1).padStart(3, "0")}`;
    const dp = f.status === "lunas" ? total : Math.min(num(f.dp), total);
    const lunas = dp >= total;
    const inv = { id: uid(), no, tgl: f.tgl, klien: f.klien, wa: f.wa, tempo: f.tempo, items: f.items.map((i) => ({ ...i, qty: num(i.qty), harga: num(i.harga) })), status: q ? "quotation" : lunas ? "lunas" : "belum", jenis: f.jenis, dp, total };
    upd((x) => ({
      invoice: [inv, ...x.invoice],
      kas: !q && dp > 0 ? [{ id: uid(), tgl: f.tgl, tipe: "in", ket: `${lunas ? "Invoice" : "DP Invoice"} ${no} - ${f.klien}`, nominal: dp }, ...x.kas] : x.kas,
      piutang: !q && !lunas ? [{ id: uid(), nama: f.klien, wa: f.wa, nominal: total - dp, tempo: f.tempo, ket: "Invoice " + no, lunas: false, invId: inv.id }, ...x.piutang] : x.piutang,
    }));
    setM(false); setF(blank());
  };
  return (
    <div>
      <Prim className="w-full" onClick={() => setM(true)}><Plus size={16} />Buat Invoice Baru</Prim>
      <Title>Daftar Invoice</Title>
      {d.invoice.length === 0 ? <Empty icon={FileText} title="0 invoice" desc="Buat invoice pertama. Item bisa ditarik dari daftar produk HPP." /> : (
        <div className="space-y-2">{d.invoice.map((i) => (
          <div key={i.id} className={`${card} p-3`}>
            <div className="flex justify-between"><div><p className="font-semibold text-sm">{i.klien}</p><p className="text-xs sk-mu">{i.no} · {tgl(i.tgl)}</p></div>
              <div className="text-right"><p className="font-bold text-sm">{rp(i.total)}</p><span className={`text-[11px] px-2 py-0.5 rounded-full ${i.status === "lunas" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>{i.status === "lunas" ? "Lunas" : i.status === "quotation" ? "Penawaran" : "Belum lunas"}</span></div></div>
            <div className="flex gap-2 mt-2"><Prim className="flex-1" onClick={() => setView(i)}><Printer size={14} />Lihat &amp; Cetak PDF</Prim>
              <Ghost onClick={() => confirm("Hapus invoice? Catatan kas/piutang tidak ikut terhapus.") && upd((x) => ({ invoice: x.invoice.filter((q) => q.id !== i.id) }))}><Trash2 size={14} /></Ghost></div>
          </div>))}</div>
      )}
      {view && <Doc inv={view} pr={pr} onClose={() => setView(null)} />}
      {m && (
        <Modal title="Invoice / Penawaran Baru" onClose={() => setM(false)}>
          <div className="grid grid-cols-2 gap-2">{[["invoice", "Invoice (Tagihan)"], ["quotation", "Quotation (Penawaran)"]].map(([v, l]) => (
            <button key={v} onClick={() => setF({ ...f, jenis: v })} className={`py-2 rounded-xl text-sm border ${f.jenis === v ? "bg-[#61E3FC] text-[#0f172a] border-[#61E3FC] font-semibold" : "sk-bg sk-bd"}`}>{l}</button>))}</div>
          <F l="Nama Klien"><input className={inp} value={f.klien} onChange={(e) => setF({ ...f, klien: e.target.value })} /></F>
          <div className="grid grid-cols-2 gap-2">
            <F l="Tanggal"><input className={inp} type="date" value={f.tgl} onChange={(e) => setF({ ...f, tgl: e.target.value })} /></F>
            <F l="Nomor WA Klien"><input className={inp} inputMode="tel" value={f.wa} onChange={(e) => setF({ ...f, wa: e.target.value })} /></F>
          </div>
          <p className="text-xs sk-mu">Item</p>
          {f.items.map((i, k) => (
            <div key={k} className="grid grid-cols-[1fr_56px_90px_24px] gap-1.5 items-center">
              <input className={inp} placeholder="Nama item" value={i.nama} onChange={(e) => setI(k, "nama", e.target.value)} />
              <input className={inp} type="number" value={i.qty} onChange={(e) => setI(k, "qty", e.target.value)} />
              <input className={inp} type="number" value={i.harga} onChange={(e) => setI(k, "harga", e.target.value)} />
              <button onClick={() => setF((s) => ({ ...s, items: s.items.filter((_, j) => j !== k) }))}><X size={16} /></button>
            </div>))}
          <div className="flex gap-2">
            <select className={inp} value="" onChange={(e) => addP(e.target.value)}><option value="">+ Tambah dari produk HPP</option>{d.produk.map((p) => <option key={p.id} value={p.id}>{p.nama} ({rp(p.harga)})</option>)}</select>
            <Ghost className="shrink-0" onClick={() => setF((s) => ({ ...s, items: [...s.items, { nama: "", qty: 1, harga: 0 }] }))}>Manual</Ghost>
          </div>
          <F l="Status Pembayaran">
            <div className="grid grid-cols-2 gap-2">{[["lunas", "Lunas"], ["belum", "Belum Lunas / DP"]].map(([v, l]) => (
              <button key={v} onClick={() => setF({ ...f, status: v })} className={`py-2 rounded-xl text-sm border ${f.status === v ? "bg-[#61E3FC] text-[#0f172a] border-[#61E3FC] font-semibold" : "sk-bg sk-bd"}`}>{l}</button>))}</div>
          </F>
          {f.status === "belum" && <div className="grid grid-cols-2 gap-2">
            <F l="DP Dibayar (Rp, boleh 0)"><input className={inp} type="number" value={f.dp} onChange={(e) => setF({ ...f, dp: e.target.value })} /></F>
            <F l="Jatuh Tempo"><input className={inp} type="date" value={f.tempo} onChange={(e) => setF({ ...f, tempo: e.target.value })} /></F></div>}
          <div className="flex justify-between font-bold text-sm"><span>Total</span><span>{rp(total)}</span></div>
          <p className="text-[11px] sk-mu">{f.status === "lunas" ? "Total otomatis masuk Kas Masuk." : "DP masuk Kas Masuk, sisanya otomatis jadi Piutang."}</p>
          <Prim className="w-full" onClick={submit}>Simpan Invoice</Prim>
        </Modal>
      )}
    </div>
  );
}

/* ===== Tab 3: HPP ===== */
function Hpp({ d, upd }) {
  const [b, setB] = useState({ nama: "", harga: "", qty: "", satuan: "gram" });
  const [m, setM] = useState(false);
  const blank = { nama: "", resep: [], extra: "", margin: "100", komisi: "20", kanal: "off" };
  const [f, setF] = useState(blank); const [r, setR] = useState({ bid: "", qty: "" });
  const c = calc(f, d.bahan);
  const addB = () => { if (!b.nama || num(b.harga) <= 0 || num(b.qty) <= 0) return; upd((x) => ({ bahan: [...x.bahan, { id: uid(), nama: b.nama, harga: num(b.harga), qty: num(b.qty), satuan: b.satuan || "unit" }] })); setB({ nama: "", harga: "", qty: "", satuan: "gram" }); };
  const addR = () => { if (!r.bid || num(r.qty) <= 0) return; setF((s) => ({ ...s, resep: [...s.resep, r] })); setR({ bid: "", qty: "" }); };
  const saveP = () => { if (!f.nama.trim() || !f.resep.length) return; upd((x) => ({ produk: [...x.produk, { id: uid(), ...f, ...c }] })); setM(false); setF(blank); };
  return (
    <div>
      <Title>Bahan Baku</Title>
      <div className={`${card} p-3 space-y-2`}>
        <div className="grid grid-cols-2 gap-2">
          <input className={inp} placeholder="Nama bahan" value={b.nama} onChange={(e) => setB({ ...b, nama: e.target.value })} />
          <input className={inp} type="number" placeholder="Harga beli (Rp)" value={b.harga} onChange={(e) => setB({ ...b, harga: e.target.value })} />
          <input className={inp} type="number" placeholder="Isi per kemasan" value={b.qty} onChange={(e) => setB({ ...b, qty: e.target.value })} />
          <input className={inp} placeholder="Satuan (gram, ml, pcs)" value={b.satuan} onChange={(e) => setB({ ...b, satuan: e.target.value })} />
        </div>
        <Prim className="w-full" onClick={addB}><Plus size={16} />Tambah Bahan</Prim>
      </div>
      {d.bahan.length === 0 ? <div className="mt-2"><Empty icon={Package} title="0 bahan baku" desc="Isi bahan dan harga belinya dulu, lalu rakit resep." /></div> : (
        <div className="mt-2 space-y-1.5">{d.bahan.map((x) => (
          <div key={x.id} className="flex justify-between items-center sk-bg border sk-bd rounded-xl px-3 py-2 text-sm">
            <div><p>{x.nama}</p><p className="text-[11px] sk-mu">{rp(x.harga)} / {x.qty} {x.satuan} = {rp(x.harga / x.qty)} per {x.satuan}</p></div>
            <button onClick={() => upd((y) => ({ bahan: y.bahan.filter((q) => q.id !== x.id) }))}><Trash2 size={14} className="sk-mu" /></button>
          </div>))}</div>
      )}
      <Title right={<Prim onClick={() => setM(true)} disabled={!d.bahan.length} className="disabled:opacity-40"><Plus size={14} />Produk</Prim>}>Produk &amp; Harga Jual</Title>
      {d.produk.length === 0 ? <Empty icon={Calculator} title="0 produk" desc="Rakit resep pertama untuk tahu HPP dan harga jual anti-boncos." /> : (
        <div className="space-y-2">{d.produk.map((p) => (
          <div key={p.id} className={`${card} p-3`}>
            <div className="flex justify-between"><p className="font-semibold text-sm">{p.nama}</p>
              <button onClick={() => upd((x) => ({ produk: x.produk.filter((q) => q.id !== p.id) }))}><Trash2 size={14} className="sk-mu" /></button></div>
            <div className="grid grid-cols-3 gap-2 text-xs mt-2">
              <div><p className="sk-mu">HPP</p><p className="font-bold">{rp(p.hpp)}</p></div>
              <div><p className="sk-mu">Offline</p><p className="font-bold">{rp(p.off)}</p></div>
              <div><p className="sk-mu">Online</p><p className="font-bold">{rp(p.on)}</p></div>
            </div>
            <p className="text-xs mt-2 bg-[#61E3FC]/30 rounded-lg px-2 py-1">Dipakai di invoice: {rp(p.harga)} ({p.kanal === "on" ? "Online" : "Offline"}) · profit {rp(p.profit)}/porsi</p>
          </div>))}</div>
      )}
      {m && (
        <Modal title="Rakit Produk Baru" onClose={() => setM(false)}>
          <F l="Nama Produk"><input className={inp} value={f.nama} onChange={(e) => setF({ ...f, nama: e.target.value })} /></F>
          <p className="text-xs sk-mu">Resep (pemakaian per porsi)</p>
          {f.resep.map((x, k) => { const bb = d.bahan.find((q) => q.id === x.bid); return (
            <div key={k} className="flex justify-between text-sm sk-sf rounded-lg px-2 py-1"><span>{bb?.nama}: {x.qty} {bb?.satuan}</span>
              <button onClick={() => setF((s) => ({ ...s, resep: s.resep.filter((_, j) => j !== k) }))}><X size={14} /></button></div>); })}
          <div className="flex gap-2">
            <select className={inp} value={r.bid} onChange={(e) => setR({ ...r, bid: e.target.value })}><option value="">Pilih bahan</option>{d.bahan.map((x) => <option key={x.id} value={x.id}>{x.nama} ({x.satuan})</option>)}</select>
            <input className={`${inp} !w-20`} type="number" placeholder="Qty" value={r.qty} onChange={(e) => setR({ ...r, qty: e.target.value })} />
            <Ghost onClick={addR}><Plus size={16} /></Ghost>
          </div>
          <F l="Biaya kemasan / gas / lainnya per porsi (Rp)"><input className={inp} type="number" value={f.extra} onChange={(e) => setF({ ...f, extra: e.target.value })} /></F>
          <div className="grid grid-cols-2 gap-2">
            <F l="Target margin (%)"><input className={inp} type="number" value={f.margin} onChange={(e) => setF({ ...f, margin: e.target.value })} /></F>
            <F l="Komisi aplikasi online"><select className={inp} value={f.komisi} onChange={(e) => setF({ ...f, komisi: e.target.value })}>{[20, 22, 25].map((v) => <option key={v} value={v}>{v}%</option>)}</select></F>
          </div>
          <div className="grid grid-cols-2 gap-2">{[["off", "Offline", c.off], ["on", "Aplikasi Online", c.on]].map(([v, l, h]) => (
            <button key={v} onClick={() => setF({ ...f, kanal: v })} className={`p-2 rounded-xl border text-left ${f.kanal === v ? "bg-[#61E3FC] text-[#0f172a] border-[#61E3FC]" : "sk-bg sk-bd"}`}>
              <p className="text-xs">{l}</p><p className="font-bold">{rp(h)}</p></button>))}</div>
          <div className={`${card} p-2 text-xs`}>HPP {rp(c.hpp)} · Harga jual {rp(c.harga)} · Profit bersih {rp(c.profit)} per porsi</div>
          <Prim className="w-full" onClick={saveP}><Save size={16} />Simpan Produk</Prim>
        </Modal>
      )}
    </div>
  );
}

/* ===== Tab 4: BEP ===== */
function Bep({ d, upd }) {
  const [f, setF] = useState({ modal: "", tetap: "", sel: [], manual: "", porsi: "", hari: "26", nama: "" });
  const s = d.produk.filter((p) => f.sel.includes(p.id));
  const profit = s.length ? s.reduce((a, p) => a + p.profit, 0) / s.length : num(f.manual);
  const harga = s.length ? s.reduce((a, p) => a + p.harga, 0) / s.length : 0;
  const hari = num(f.hari) || 26, tetap = num(f.tetap), modal = num(f.modal), porsi = num(f.porsi);
  const minP = profit > 0 ? Math.ceil(tetap / hari / profit) : null;
  const net = porsi * hari * profit - tetap;
  const bep = net > 0 && modal > 0 ? modal / net : null;
  const omzet = minP && harga ? minP * hari * harga : null;
  const sold = (d.trx || []).filter((t) => t.tgl === iso()).reduce((a, t) => a + t.items.reduce((s, i) => s + i.qty, 0), 0);
  const tog = (id) => setF((x) => ({ ...x, sel: x.sel.includes(id) ? x.sel.filter((q) => q !== id) : [...x.sel, id] }));
  const simpan = () => { if (!minP) return; upd((x) => ({ skenario: [{ id: uid(), nama: f.nama || "Skenario " + (x.skenario.length + 1), modal, tetap, profit, porsi, hari, minP, net, bep }, ...x.skenario] })); setF({ ...f, nama: "" }); };
  return (
    <div>
      <Title>Simulator Balik Modal</Title>
      <div className={`${card} p-3 space-y-2`}>
        <div className="grid grid-cols-2 gap-2">
          <F l="Modal awal (Rp)"><input className={inp} type="number" value={f.modal} onChange={(e) => setF({ ...f, modal: e.target.value })} /></F>
          <F l="Biaya tetap / bulan (Rp)"><input className={inp} type="number" value={f.tetap} onChange={(e) => setF({ ...f, tetap: e.target.value })} /></F>
          <F l="Estimasi jual (porsi/hari)"><input className={inp} type="number" value={f.porsi} onChange={(e) => setF({ ...f, porsi: e.target.value })} /></F>
          <F l="Hari buka / bulan"><input className={inp} type="number" value={f.hari} onChange={(e) => setF({ ...f, hari: e.target.value })} /></F>
        </div>
        <p className="text-xs sk-mu">Profit per porsi dari produk HPP (pilih satu atau lebih, dirata-rata)</p>
        {d.produk.length === 0 ? <p className="text-xs sk-mu">Belum ada produk. Isi manual di bawah atau buat produk di tab HPP.</p> : (
          <div className="flex flex-wrap gap-1.5">{d.produk.map((p) => (
            <button key={p.id} onClick={() => tog(p.id)} className={`px-2.5 py-1 rounded-full text-xs border ${f.sel.includes(p.id) ? "bg-[#61E3FC] text-[#0f172a] border-[#61E3FC] font-semibold" : "sk-bg sk-bd"}`}>{p.nama} · {rp(p.profit)}</button>))}</div>
        )}
        {!s.length && <F l="Profit per porsi manual (Rp)"><input className={inp} type="number" value={f.manual} onChange={(e) => setF({ ...f, manual: e.target.value })} /></F>}
      </div>
      <div className="grid grid-cols-2 gap-2 mt-3">
        <div className="rounded-2xl bg-[#61E3FC] text-[#0f172a] p-3"><p className="text-xs">Wajib jual agar tidak rugi</p><p className="text-2xl font-extrabold">{minP ?? "-"}{minP ? <span className="text-sm font-semibold"> porsi/hari</span> : ""}</p></div>
        <div className={`${card} p-3`}><p className="text-xs sk-mu">Balik modal (BEP)</p><p className="text-2xl font-extrabold">{bep ? bep.toFixed(1) : "-"}{bep ? <span className="text-sm font-semibold"> bulan</span> : ""}</p></div>
        <div className={`${card} p-3`}><p className="text-xs sk-mu">Laba bersih / bulan</p><p className={`font-bold ${net < 0 ? "text-red-600" : ""}`}>{porsi ? rp(net) : "-"}</p></div>
        <div className={`${card} p-3`}><p className="text-xs sk-mu">Target omzet impas / bulan</p><p className="font-bold">{omzet ? rp(omzet) : "-"}</p></div>
      </div>
      {minP > 0 && <div className="sk-sf border sk-bd rounded-2xl p-3 mt-3"><div className="flex justify-between text-xs"><span className="sk-mu">Progress target harian (live dari kasir)</span><span className="font-bold">{sold}/{minP} porsi</span></div><div className="h-2.5 rounded-full sk-bg border sk-bd mt-2 overflow-hidden"><div className="h-full bg-[#61E3FC] transition-all" style={{ width: Math.min(100, (sold / minP) * 100) + "%" }} /></div></div>}
      {!!porsi && profit > 0 && net <= 0 && <p className="text-xs text-red-600 mt-2">Dengan {porsi} porsi/hari, usaha belum menutup biaya tetap. Naikkan porsi atau turunkan biaya.</p>}
      <div className="flex gap-2 mt-3"><input className={inp} placeholder="Nama skenario" value={f.nama} onChange={(e) => setF({ ...f, nama: e.target.value })} /><Prim className="shrink-0" onClick={simpan}><Save size={16} />Simpan</Prim></div>
      <Title>Skenario Tersimpan</Title>
      {d.skenario.length === 0 ? <Empty icon={TrendingUp} title="0 skenario" desc="Simpan beberapa skenario untuk dibandingkan." /> : (
        <div className="space-y-2">{d.skenario.map((x) => (
          <div key={x.id} className={`${card} p-3 text-xs`}>
            <div className="flex justify-between"><p className="font-semibold text-sm">{x.nama}</p><button onClick={() => upd((y) => ({ skenario: y.skenario.filter((q) => q.id !== x.id) }))}><Trash2 size={14} className="sk-mu" /></button></div>
            <p className="sk-mu mt-1">Modal {rp(x.modal)} · Biaya tetap {rp(x.tetap)} · Profit {rp(x.profit)}/porsi</p>
            <p className="mt-1 font-semibold">Min {x.minP} porsi/hari · Estimasi {x.porsi || 0}/hari · Laba {rp(x.net)}/bln · BEP {x.bep ? x.bep.toFixed(1) + " bln" : "belum tercapai"}</p>
          </div>))}</div>
      )}
    </div>
  );
}

/* ===== Pengaturan ===== */
function Pengaturan({ d, upd, sess, onClose, onLogout, onPro }) {
  const [p, setP] = useState(d.profile); const ref = useRef(null);
  const exp = () => {
    const blob = new Blob([JSON.stringify({ app: "GERA SAKU", mode: sess, exportedAt: new Date().toISOString(), data: d }, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `gera-saku-backup-${iso()}.json`; a.click(); URL.revokeObjectURL(a.href);
  };
  const imp = (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const j = JSON.parse(rd.result); const x = j.data || j;
        if (!x.profile || !Array.isArray(x.kas)) throw new Error();
        if (!confirm("Data saat ini akan diganti dengan isi backup. Lanjut?")) return;
        upd(() => ({ ...empty(x.profile), ...x })); alert("Data berhasil dipulihkan."); onClose();
      } catch { alert("File backup tidak valid."); }
    };
    rd.readAsText(file); e.target.value = "";
  };
  return (
    <Modal title="Pengaturan" onClose={onClose}>
      <div className="rounded-2xl p-3 bg-[#61E3FC]/30 text-xs"><p className="font-bold">✨ Gera Saku Pro</p><p>Cloud sync, multi-kasir &amp; cabang, invoice white-label.</p><button className="font-semibold underline mt-1" onClick={onPro}>Lihat paket Pro</button><p className="mt-2 sk-mu">Gera Saku by Project GERA · Versi Free Early Access</p></div>
      <F l="Nama Usaha"><input className={inp} value={p.usaha} onChange={(e) => setP({ ...p, usaha: e.target.value })} /></F>
      <F l="Nama Pemilik"><input className={inp} value={p.pemilik} onChange={(e) => setP({ ...p, pemilik: e.target.value })} /></F>
      <F l="Rekening / QRIS untuk invoice"><input className={inp} value={p.rek} onChange={(e) => setP({ ...p, rek: e.target.value })} /></F>
      {sess === "user" && <F l="PIN Owner 4 Digit"><input className={inp} inputMode="numeric" maxLength={4} value={p.pin} onChange={(e) => setP({ ...p, pin: e.target.value.replace(/\D/g, "") })} /></F>}
      <Prim className="w-full" onClick={() => { if (sess === "user" && !/^\d{4}$/.test(p.pin)) return alert("PIN harus 4 digit."); upd(() => ({ profile: p })); onClose(); }}>Simpan Profil</Prim>
      <div className="grid grid-cols-2 gap-2 pt-2 border-t sk-bd">
        <Ghost onClick={exp}><Download size={16} />Export Backup (.JSON)</Ghost>
        <Ghost onClick={() => ref.current?.click()}><Upload size={16} />Import Restore (.JSON)</Ghost>
      </div>
      <input ref={ref} type="file" accept="application/json,.json" className="hidden" onChange={imp} />
      <Ghost className="w-full" onClick={onLogout}><LogOut size={16} />{sess === "demo" ? "Keluar dari Demo" : "Kunci / Keluar"}</Ghost>
    </Modal>
  );
}

/* ===== Tema, Kasir, Pro, PIN ===== */
const THEMES = {
  light: { "--bg": "#FFFFFF", "--sf": "#F8FAFC", "--bd": "#E2E8F0", "--tx": "#2a2e39", "--mu": "#64748b", "--out": "#F1F5F9" },
  dark: { "--bg": "#181b22", "--sf": "#222630", "--bd": "#333947", "--tx": "#F8FAFC", "--mu": "#94a3b8", "--out": "#0f1116" },
};
const CSS = ".sk-bg{background-color:var(--bg)}.sk-sf{background-color:var(--sf)}.sk-out{background-color:var(--out)}.sk-bd{border-color:var(--bd)}.sk-tx{color:var(--tx)}.sk-mu{color:var(--mu)}";
const ThemeBtn = ({ theme, onTheme }) => (
  <button onClick={onTheme} aria-label="Ganti tema" className="p-2 rounded-xl sk-sf border sk-bd">{theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}</button>
);

function Kasir({ d, upd, pr }) {
  const [cart, setCart] = useState([]); const [open, setOpen] = useState(false);
  const [met, setMet] = useState("tunai"); const [cash, setCash] = useState("");
  const [rc, setRc] = useState(null); const [sh, setSh] = useState(false);
  const total = cart.reduce((s, c) => s + c.qty * c.harga, 0);
  const n = cart.reduce((s, c) => s + c.qty, 0);
  const kembali = num(cash) - total;
  const log = (aksi, detail) => upd((x) => ({ log: [logOf(aksi, detail), ...(x.log || [])].slice(0, 200) }));
  const add = (p) => setCart((c) => (c.find((x) => x.id === p.id) ? c.map((x) => (x.id === p.id ? { ...x, qty: x.qty + 1 } : x)) : [...c, { id: p.id, nama: p.nama, harga: p.harga, hpp: p.hpp, qty: 1 }]));
  const dec = (it) => { log("Void item", `${it.nama} x1 dibatalkan dari keranjang`); setCart((c) => c.map((x) => (x.id === it.id ? { ...x, qty: x.qty - 1 } : x)).filter((x) => x.qty > 0)); };
  const reset = () => { log("Reset keranjang", `${n} item (${rp(total)}) dibatalkan`); setCart([]); setOpen(false); };
  const bayar = () => {
    if (!cart.length || (met === "tunai" && kembali < 0)) return;
    const t = mkT("T" + uid().toUpperCase().slice(0, 4), cart, met);
    upd((x) => ({ trx: [t, ...(x.trx || [])], kas: [{ id: uid(), tgl: t.tgl, tipe: "in", ket: `Penjualan kasir #${t.id} (${met})`, nominal: total, trxId: t.id }, ...x.kas] }));
    setRc({ ...t, bayar: met === "tunai" ? num(cash) : total, kembali: met === "tunai" ? kembali : 0 });
    setCart([]); setOpen(false); setCash("");
  };
  const struk = (t) => `*${pr.usaha}*\nStruk #${t.id} · ${tgl(t.tgl)} ${t.jam}\n` + t.items.map((i) => `${i.qty}x ${i.nama} ${rp(i.qty * i.harga)}`).join("\n") + `\nTotal: ${rp(t.total)} (${t.metode})\nTerima kasih! 🙏\n_Powered by Gera Saku by Project GERA_`;
  const td = (d.trx || []).filter((t) => t.tgl === iso());
  const by = (m) => td.filter((t) => t.metode === m).reduce((s, t) => s + t.total, 0);
  const omz = td.reduce((s, t) => s + t.total, 0), laba = td.reduce((s, t) => s + t.laba, 0);
  const voids = (d.log || []).filter((l) => l.tgl === iso()).length;
  const rekap = `*Rekap Shift ${pr.usaha}*\n${tgl(iso())}\nTransaksi: ${td.length}\nOmzet: ${rp(omz)}\nLaba bersih: ${rp(laba)}\nTunai: ${rp(by("tunai"))} · QRIS: ${rp(by("qris"))} · Transfer: ${rp(by("transfer"))}\nVoid/reset: ${voids}\n_Powered by Gera Saku by Project GERA_`;
  return (
    <div>
      <Title right={<Ghost onClick={() => setSh(true)}><Clock size={14} />Tutup Shift</Ghost>}>Pilih Menu</Title>
      {d.produk.length === 0 ? <Empty icon={ShoppingCart} title="0 menu, kasir belum bisa jualan" desc="Owner perlu menambah bahan dan menu di tab HPP & Menu dulu." /> : (
        <div className="grid grid-cols-2 gap-2">{d.produk.map((p) => { const q = cart.find((x) => x.id === p.id)?.qty; return (
          <button key={p.id} onClick={() => add(p)} className={`${card} p-3 text-left active:scale-95 transition relative`}>
            {q && <span className="absolute top-2 right-2 text-[11px] font-bold bg-[#61E3FC] text-[#0f172a] rounded-full w-5 h-5 flex items-center justify-center">{q}</span>}
            <Coffee size={18} className="mb-1" /><p className="font-semibold text-sm leading-tight">{p.nama}</p><p className="text-sm font-bold">{rp(p.harga)}</p>
          </button>); })}</div>
      )}
      {n > 0 && <div className="fixed bottom-[72px] left-1/2 -translate-x-1/2 w-full max-w-md px-4 z-20"><Prim className="w-full shadow-lg" onClick={() => setOpen(true)}><ShoppingCart size={16} />Keranjang ({n}) · {rp(total)}</Prim></div>}
      {open && (
        <Modal title="Keranjang" onClose={() => setOpen(false)}>
          {cart.map((c) => (
            <div key={c.id} className="flex items-center justify-between text-sm">
              <div><p>{c.nama}</p><p className="text-[11px] sk-mu">{rp(c.harga)}</p></div>
              <div className="flex items-center gap-2"><Ghost className="!px-2 !py-1" onClick={() => dec(c)}><Minus size={14} /></Ghost><span className="w-5 text-center font-bold">{c.qty}</span>
                <Ghost className="!px-2 !py-1" onClick={() => add(c)}><Plus size={14} /></Ghost></div>
            </div>))}
          <div className="flex justify-between font-bold"><span>Total</span><span>{rp(total)}</span></div>
          <div className="grid grid-cols-3 gap-2">{[["tunai", "Tunai"], ["qris", "QRIS"], ["transfer", "Transfer"]].map(([v, l]) => (
            <button key={v} onClick={() => setMet(v)} className={`py-2 rounded-xl text-sm border ${met === v ? "bg-[#61E3FC] text-[#0f172a] border-[#61E3FC] font-semibold" : "sk-bg sk-bd"}`}>{l}</button>))}</div>
          {met === "tunai" && <><F l="Uang diterima (Rp)"><input className={inp} type="number" inputMode="numeric" value={cash} onChange={(e) => setCash(e.target.value)} /></F>
            <p className="text-sm">Kembalian: <b className={kembali < 0 ? "text-red-600" : ""}>{cash ? rp(kembali) : "-"}</b></p></>}
          {met !== "tunai" && pr.rek && <p className="text-xs sk-mu">Tujuan pembayaran: {pr.rek}</p>}
          <Prim className="w-full" onClick={bayar}>Bayar {rp(total)}</Prim>
          <Ghost className="w-full" onClick={reset}><Trash2 size={14} />Reset Keranjang</Ghost>
        </Modal>
      )}
      {rc && (
        <Modal title="Struk Digital" onClose={() => setRc(null)}>
          <div className="text-sm space-y-1"><p className="font-bold">{pr.usaha}</p><p className="text-xs sk-mu">#{rc.id} · {tgl(rc.tgl)} {rc.jam}</p>
            {rc.items.map((i, k) => <div key={k} className="flex justify-between"><span>{i.qty}x {i.nama}</span><span>{rp(i.qty * i.harga)}</span></div>)}
            <div className="flex justify-between font-bold border-t sk-bd pt-1"><span>Total ({rc.metode})</span><span>{rp(rc.total)}</span></div>
            {rc.metode === "tunai" && <p className="text-xs">Bayar {rp(rc.bayar)} · Kembali {rp(rc.kembali)}</p>}
            <p className="text-[10px] sk-mu pt-2">Powered by Gera Saku by Project GERA</p></div>
          <Prim className="w-full" onClick={() => wa(struk(rc))}><Send size={14} />Kirim Struk ke WA</Prim>
          <Ghost className="w-full" onClick={() => setRc(null)}>Tutup</Ghost>
        </Modal>
      )}
      {sh && (
        <Modal title="Tutup Shift" onClose={() => setSh(false)}>
          <div className={`${card} p-3 text-sm space-y-1`}>
            <div className="flex justify-between"><span>Transaksi</span><b>{td.length}</b></div>
            <div className="flex justify-between"><span>Omzet</span><b>{rp(omz)}</b></div>
            <div className="flex justify-between"><span>Laba bersih</span><b>{rp(laba)}</b></div>
            <div className="flex justify-between text-xs sk-mu"><span>Tunai {rp(by("tunai"))}</span><span>QRIS {rp(by("qris"))}</span><span>Transfer {rp(by("transfer"))}</span></div>
            <div className="flex justify-between text-xs sk-mu"><span>Void / reset hari ini</span><span>{voids}</span></div>
          </div>
          <Prim className="w-full" onClick={() => { log("Tutup shift", `${td.length} transaksi, omzet ${rp(omz)}`); wa(rekap); setSh(false); }}><Send size={14} />Tutup Shift &amp; Rekap ke WA</Prim>
        </Modal>
      )}
    </div>
  );
}

function Pro({ pr, onClose }) {
  const msg = `Halo Admin Gera Saku! Saya ${pr.pemilik} dari usaha '${pr.usaha}' tertarik upgrade ke versi Gera Saku Pro (Cloud Sync & Multi-Perangkat). Mohon info cara aktivasinya.`;
  const list = (a) => <ul className="text-xs space-y-1 mt-2">{a.map((x) => <li key={x}>• {x}</li>)}</ul>;
  return (
    <Modal title="Upgrade ke Gera Saku Pro (Cloud & Multi-Perangkat)" onClose={onClose}>
      <div className={`${card} p-3`}><p className="font-bold text-sm">Paket Gratis <span className="text-[11px] font-semibold bg-emerald-100 text-emerald-700 rounded-full px-2 py-0.5">Aktif</span></p>
        {list(["Penyimpanan lokal di 1 HP (localStorage)", "Backup manual JSON", "Seluruh fitur kasir & HPP dasar"])}</div>
      <div className="rounded-2xl p-3 border-2 border-[#61E3FC]"><p className="font-bold text-sm flex items-center gap-1"><Sparkles size={14} />Paket Juragan Pro · Rp 29.000/bulan</p>
        {list(["Cloud Sync otomatis: pantau omzet & kasir dari HP Owner secara real-time", "Multi-Kasir & Multi-Cabang", "Invoice PDF White-Label (tanpa watermark)", "Prioritas Support"])}</div>
      <Prim className="w-full" onClick={() => window.open("https://wa.me/628111303098?text=" + encodeURIComponent(msg), "_blank")}>Hubungi Admin via WhatsApp untuk Aktivasi Pro</Prim>
    </Modal>
  );
}

function PinModal({ demo, onOk, onClose }) {
  const [v, setV] = useState(""); const [e, setE] = useState(false);
  return (
    <Modal title="PIN Owner" onClose={onClose}>
      <p className="text-xs sk-mu">{demo ? "Mode Demo: PIN bebas, atau pakai tombol cepat di header." : "Menu ini khusus Owner. Masukkan PIN 4 digit."}</p>
      <input autoFocus className={inp} type="password" inputMode="numeric" maxLength={4} value={v} onChange={(x) => { setV(x.target.value.replace(/\D/g, "")); setE(false); }} />
      {e && <p className="text-xs text-red-600">PIN salah.</p>}
      <Prim className="w-full" onClick={() => (onOk(v) ? null : setE(true))}>Buka Mode Owner</Prim>
    </Modal>
  );
}

/* ===== App ===== */
export default function GeraSaku() {
  const [sess, setSess] = useState(() => { try { return localStorage.getItem(K.sess); } catch { return null; } });
  const [data, setData] = useState(() => (sess ? load(K[sess]) : null));
  const [tab, setTab] = useState(0); const [set, setSet] = useState(false); const [startForm, setStartForm] = useState(false);
  const [owner, setOwner] = useState(false); const [pinFor, setPinFor] = useState(null); const [pro, setPro] = useState(false);
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem("gera_saku_theme") || "light"; } catch { return "light"; } });
  const flip = () => setTheme((t) => { const n = t === "dark" ? "light" : "dark"; try { localStorage.setItem("gera_saku_theme", n); } catch {} return n; });
  useEffect(() => { if (sess && data) save(K[sess], data); }, [data, sess]);
  useEffect(() => { try { sess ? localStorage.setItem(K.sess, sess) : localStorage.removeItem(K.sess); } catch {} }, [sess]);
  const upd = (fn) => setData((x) => ({ ...x, ...fn(x) }));
  const hasUser = !!load(K.user);
  const wrap = (c) => (<div style={THEMES[theme]} className="sk-tx tabular-nums"><style>{CSS}</style>{c}</div>);

  if (!sess || !data) return wrap(
    <Gate hasUser={hasUser} startForm={startForm} theme={theme} onTheme={flip}
      onDemo={() => { setData(load(K.demo) || seed()); setTab(0); setOwner(false); setSess("demo"); }}
      onRegister={(p) => { const x = empty(p); save(K.user, x); setData(x); setTab(0); setOwner(true); setSess("user"); }}
      onLogin={() => { const x = load(K.user); if (!x) return false; setData(x); setTab(0); setOwner(false); setSess("user"); return true; }} />
  );
  const out = () => { setSet(false); setSess(null); setData(null); setOwner(false); };
  const lock = () => { setOwner(false); setTab(0); setSet(false); };
  const goTab = (i) => (i === 0 || owner ? setTab(i) : setPinFor(i));
  const unlock = (pin) => {
    if (sess === "user" && data.profile.pin !== pin) return false;
    setOwner(true);
    if (pinFor === "set") setSet(true); else if (typeof pinFor === "number") setTab(pinFor);
    setPinFor(null); return true;
  };
  const tabs = [[ShoppingCart, "Kasir"], [Wallet, "Kas"], [FileText, "Invoice"], [Calculator, "HPP"], [TrendingUp, "BEP"]];
  return wrap(
    <div className="min-h-screen sk-out"><div className="max-w-md mx-auto min-h-screen sk-bg shadow-sm pb-28">
      {sess === "demo" && (
        <div className="bg-[#61E3FC]/40 text-xs px-3 py-1.5 flex items-center justify-between gap-2">
          <span>Mode Demo: data simulasi</span>
          <button className="font-semibold underline" onClick={() => { setStartForm(true); out(); }}>Keluar Demo / Buat Akun Usaha Kosong</button>
        </div>)}
      <header className="flex items-center justify-between px-4 py-3 border-b sk-bd sticky top-0 sk-bg z-10">
        <div className="min-w-0"><p className="font-extrabold leading-tight truncate">{data.profile.usaha}</p><p className="text-[11px] sk-mu">Gera Saku · by Project GERA</p></div>
        <div className="flex items-center gap-1.5">
          <ThemeBtn theme={theme} onTheme={flip} />
          <button onClick={() => setPro(true)} className="px-2.5 py-2 rounded-xl bg-[#61E3FC] text-[#0f172a] text-xs font-bold flex items-center gap-1"><Sparkles size={13} />Upgrade Pro</button>
          <button onClick={() => (owner ? setSet(true) : setPinFor("set"))} aria-label="Pengaturan" className="p-2 rounded-xl sk-sf border sk-bd">{owner ? <Settings size={18} /> : <Lock size={18} />}</button>
        </div>
      </header>
      <div className="px-4 py-2 flex items-center justify-between text-xs border-b sk-bd">
        <span className={`font-semibold px-2.5 py-1 rounded-full ${owner ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>{owner ? "🔓 Mode Owner" : "🔒 Mode Kasir"}</span>
        {owner ? <button className="font-semibold underline" onClick={lock}>Kunci Layar ke Mode Kasir</button>
          : sess === "demo" && <button className="font-semibold underline" onClick={() => setOwner(true)}>Demo: buka Mode Owner</button>}
      </div>
      <main className="px-4 pt-1">
        {tab === 0 && <Kasir d={data} upd={upd} pr={data.profile} />}
        {tab === 1 && owner && <Kas d={data} upd={upd} pr={data.profile} />}
        {tab === 2 && owner && <Inv d={data} upd={upd} pr={data.profile} />}
        {tab === 3 && owner && <Hpp d={data} upd={upd} />}
        {tab === 4 && owner && <Bep d={data} upd={upd} />}
        <p className="text-center text-[11px] sk-mu mt-8">Gera Saku by Project GERA · Versi Free Early Access</p>
      </main>
      <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md sk-bg border-t sk-bd grid grid-cols-5 gap-1 p-2 z-20">
        {tabs.map(([I, l], i) => (
          <button key={l} onClick={() => goTab(i)} className={`relative flex flex-col items-center py-1.5 rounded-xl text-[11px] ${tab === i ? "bg-[#61E3FC] text-[#0f172a] font-bold" : "sk-mu"}`}>
            <I size={20} />{l}{!owner && i > 0 && <Lock size={10} className="absolute top-1 right-2" />}</button>))}
      </nav>
      {set && owner && <Pengaturan d={data} upd={upd} sess={sess} onClose={() => setSet(false)} onLogout={out} onPro={() => { setSet(false); setPro(true); }} />}
      {pinFor !== null && <PinModal demo={sess === "demo"} onOk={unlock} onClose={() => setPinFor(null)} />}
      {pro && <Pro pr={data.profile} onClose={() => setPro(false)} />}
    </div></div>
  );
                             }
