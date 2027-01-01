'use strict';
const $ = s => document.querySelector(s);
const native = window.Native || null;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const MODELS = [['gemini-flash-latest', 'Gemini Flash (ada kuota gratis)'], ['gemini-3.5-flash-lite', 'Gemini Flash-Lite (gratis, ringan)'], ['claude-haiku-5-5', 'Haiku (paling hemat)'], ['claude-sonnet-5-6', 'Sonnet (seimbang)'], ['claude-opus-5-6', 'Opus (paling mahal)']];
const STYLES = ['polos', 'kucing', 'robot', 'gadis', 'anime', 'kelinci', 'horor', 'awan', 'galaksi', 'piksel'];
const FREQ = [[1, 'Jarang (±1 per hari)'], [3, 'Sedang (±3 per hari)'], [6, 'Sering (±6 per hari)'], [0, 'Mati']];
const GIFTS = { bunga: '🌹', cokelat: '🍫', kopi: '☕', hati: '💝', kado: '🎁', bintang: '🌟', kue: '🎂', boneka: '🧸' };

// Stiker gambar sendiri: gumpalan dengan berbagai ekspresi
const face = (color, eyes, mouth, extra = '') => `<svg viewBox="0 0 100 100"><path d="M50 8C78 8 94 30 92 58S76 94 50 94 10 86 8 58 22 8 50 8Z" fill="${color}" stroke="#222" stroke-width="3"/><g fill="none" stroke="#222" stroke-width="4" stroke-linecap="round">${eyes}${mouth}</g>${extra}</svg>`;
const dots = '<path d="M34 46v3M66 46v3" stroke-width="8"/>';
const STICKERS = {
  senang: face('#ffd84d', '<path d="M28 46q6-9 12 0M60 46q6-9 12 0"/>', '<path d="M32 62q18 22 36 0Z" fill="#fff"/>'),
  sedih: face('#8ecbff', dots, '<path d="M36 74q14-14 28 0"/>', '<path d="M30 56q-8 14 0 16t0-16" fill="#fff"/>'),
  marah: face('#ff7b6b', '<path d="M28 38l14 8M72 38l-14 8M35 52v2M65 52v2"/>', '<path d="M36 72q14-10 28 0"/>'),
  kaget: face('#c9a7ff', dots, '<circle cx="50" cy="70" r="10" fill="#222"/>'),
  cinta: face('#ffb3d1', '', '<path d="M36 66q14 14 28 0"/>', '<path d="M24 40c0-10 12-8 12-2 0-6 12-8 12 2q-3 8-12 13-9-5-12-13ZM52 40c0-10 12-8 12-2 0-6 12-8 12 2q-3 8-12 13-9-5-12-13Z" fill="#e8315b"/>'),
  ngantuk: face('#a8e6a1', '<path d="M28 48h14M58 48h14"/>', '<circle cx="50" cy="68" r="5"/>', '<text x="70" y="26" font-size="18" font-weight="700">z z</text>'),
  ketawa: face('#ffa94d', '<path d="M28 40l12 6-12 6M72 40l-12 6 12 6"/>', '<path d="M30 62h40q-4 24-20 24T30 62Z" fill="#fff"/>'),
  bingung: face('#d9d9e3', dots, '<path d="M36 70l10-4 8 6 10-4"/>', '<text x="76" y="28" font-size="26" font-weight="700">?</text>')
};

const DEFAULTS = {
  settings: { apiKey: '', model: 'gemini-flash-latest', userName: '', perDay: 3, quietStart: 22, quietEnd: 7,
    accent: '#6c5ce7', bg: '#0f1017', me: '#6c5ce7', them: '#262938', meA: 100, themA: 100, style: 'polos', wallpaper: '' },
  contacts: []
};
let state, view = { name: 'list' }, busy = {};

function load() {
  let raw = '';
  try { raw = native ? native.load() : localStorage.getItem('aiku') || ''; } catch (e) {}
  const s = raw ? JSON.parse(raw) : {};
  state = { settings: { ...DEFAULTS.settings, ...s.settings }, contacts: s.contacts || [] };
}
function save() {
  const json = JSON.stringify(state);
  try { native ? native.save(json) : localStorage.setItem('aiku', json); } catch (e) { alert('Gagal menyimpan: ' + e.message); }
}
const contact = id => state.contacts.find(c => c.id === id);

/* ---------- warna ---------- */
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rgba = (h, a) => `rgba(${rgb(h)},${a / 100})`;
const readable = h => { const [r, g, b] = rgb(h); return r * .299 + g * .587 + b * .114 > 150 ? '#15151c' : '#ffffff'; };
function hslHex(h, s, l) {
  s /= 100; l /= 100;
  const f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); };
  return '#' + f(0) + f(8) + f(4);
}
function applyTheme() {
  const s = state.settings, r = document.documentElement.style, light = readable(s.bg) !== '#ffffff';
  r.setProperty('--accent', s.accent); r.setProperty('--bg', s.bg);
  r.setProperty('--fg', light ? '#15151c' : '#f1f1f6'); r.setProperty('--panel', light ? '#e9e9f1' : '#1a1c27');
  r.setProperty('--me', rgba(s.me, s.meA)); r.setProperty('--them', rgba(s.them, s.themA));
  r.setProperty('--mefg', s.meA > 45 ? readable(s.me) : light ? '#15151c' : '#fff');
  r.setProperty('--themfg', s.themA > 45 ? readable(s.them) : light ? '#15151c' : '#fff');
}

/* ---------- gambar ---------- */
function pickImage(max, done, square) {
  const f = $('#file');
  f.value = '';
  f.onchange = () => {
    const file = f.files[0];
    if (!file) return;
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      let w = img.width, h = img.height, sx = 0, sy = 0;
      if (square) { const m = Math.min(w, h); sx = (w - m) / 2; sy = (h - m) / 2; w = h = m; }
      const k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas');
      c.width = Math.round(w * k); c.height = Math.round(h * k);
      c.getContext('2d').drawImage(img, sx, sy, w, h, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      done(c.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', .82));
    };
    img.onerror = () => alert('Gambar tidak bisa dibuka');
    img.src = url;
  };
  f.click();
}
const av = c => `<div class="av" ${c.avatar ? `style="background-image:url(${c.avatar})"` : ''}>${c.avatar ? '' : esc(c.name[0] || '?')}</div>`;

/* ---------- API ---------- */
const pending = {};
window.onApi = (id, status, body) => { const p = pending[id]; delete pending[id]; if (p) p(status, body); };
function ask(c, system, messages) {
  const key = (c.apiKey || state.settings.apiKey).trim();
  if (!key) return Promise.reject(new Error('API key belum diisi (Pengaturan)'));
  const body = JSON.stringify({ model: c.model || state.settings.model, max_tokens: 2000, system, messages });
  return new Promise((ok, no) => {
    const id = uid();
    pending[id] = (status, res) => {
      if (status !== 200) {
        let why = res;
        try { why = JSON.parse(res).error.message; } catch (e) {}
        return no(new Error(status > 0 ? `Error ${status}: ${why}` : status < 0 ? why : 'Tidak ada koneksi: ' + why));
      }
      ok(JSON.parse(res).content.filter(b => b.type === 'text').map(b => b.text).join('').trim());
    };
    if (native) native.api(id, key, body);
    else window.mockApi ? window.mockApi(id, body) : no(new Error('Hanya jalan di HP'));
  });
}
function systemFor(c) {
  const s = state.settings;
  return `Kamu berperan sebagai "${c.name}" di aplikasi chat pribadi. Kamu AI; kalau ditanya dengan serius, jawab jujur.
Karakter:
${c.persona || 'Teman santai yang jujur dan punya pendapat sendiri.'}

Ingatanmu tentang kalian:
${c.memory || '(belum ada)'}

Nama lawan bicara: ${s.userName || '(belum diketahui)'}. Sekarang ${new Date().toLocaleString('id-ID')}.
Balas seperti chat WhatsApp: santai, pendek, tanpa markdown. Untuk memecah jadi beberapa bubble pakai |||.
Sesekali saja kamu boleh mengirim stiker dengan [stiker:nama] (${Object.keys(STICKERS).join(', ')}) atau hadiah dengan [gift:nama] (${Object.keys(GIFTS).join(', ')}).`;
}
function history(c) {
  const out = [];
  const recent = c.msgs.slice(-40);
  const imgs = recent.filter(m => m.type === 'img' && m.from === 'me').slice(-3);
  for (const m of recent) {
    const role = m.from === 'me' ? 'user' : 'assistant';
    let block;
    if (m.type === 'img' && imgs.includes(m)) {
      const [head, data] = m.v.split(',');
      block = { type: 'image', source: { type: 'base64', media_type: head.slice(5, head.indexOf(';')), data } };
    } else block = { type: 'text', text: m.type === 'img' ? '(foto lama)' : m.type === 'stiker' ? (STICKERS[m.v] ? `[stiker:${m.v}]` : '(stiker buatan sendiri)') : m.type === 'gift' ? `[gift:${m.v}]` : m.v };
    if (out.length && out[out.length - 1].role === role) out[out.length - 1].content.push(block);
    else out.push({ role, content: [block] });
  }
  if (out.length && out[0].role === 'assistant') out.unshift({ role: 'user', content: [{ type: 'text', text: '(membuka chat)' }] });
  return out;
}
function parseReply(raw, t) {
  const out = [];
  for (const part of raw.split('|||')) {
    for (const piece of part.split(/(\[(?:stiker|gift):[a-z]+\])/)) {
      const m = piece.match(/^\[(stiker|gift):([a-z]+)\]$/);
      const known = m && (m[1] === 'stiker' ? STICKERS : GIFTS)[m[2]];
      if (known) out.push({ id: uid(), from: 'them', type: m[1], v: m[2], t });
      else if (piece.trim() && !m) out.push({ id: uid(), from: 'them', type: 'text', v: piece.trim(), t });
    }
  }
  return out;
}
async function reply(c) {
  if (busy[c.id]) { busy[c.id] = 'again'; return; }
  busy[c.id] = true; refresh(c);
  try {
    const raw = await ask(c, systemFor(c), history(c));
    receive(c, parseReply(raw, Date.now()));
    summarize(c);
  } catch (e) { c.error = e.message; }
  const again = busy[c.id] === 'again';
  delete busy[c.id]; refresh(c);
  if (again && !c.error) reply(c);
}
function receive(c, msgs) {
  delete c.error;
  c.msgs.push(...msgs);
  const open = view.name === 'chat' && view.id === c.id;
  if (!open) c.unread = (c.unread || 0) + msgs.length;
  else msgs.filter(m => m.type === 'gift').forEach(m => burst(GIFTS[m.v]));
  save(); refresh(c);
}
// Ringkas obrolan secara berkala supaya ingatan bertahan lewat dari 40 pesan terakhir
async function summarize(c) {
  const from = c.summedAt || 0;
  if (c.msgs.length - from < 30) return;
  const text = c.msgs.slice(from).map(m => `${m.from === 'me' ? 'Dia' : c.name}: ${m.type === 'text' ? m.v : '(' + m.type + ')'}`).join('\n');
  const upto = c.msgs.length;
  try {
    const memory = await ask(c, 'Kamu merapikan catatan ingatan. Gabungkan catatan lama dengan obrolan baru menjadi poin-poin ringkas (maksimal 400 kata). Pertahankan hal penting dari catatan lama. Jawab hanya dengan catatannya.',
      [{ role: 'user', content: `Catatan lama:\n${c.memory || '-'}\n\nObrolan baru:\n${text}` }]);
    if (memory) { c.memory = memory; c.summedAt = upto; save(); }
  } catch (e) {}
}
function drainInbox() {
  if (!native) return;
  for (const m of JSON.parse(native.takeInbox() || '[]')) {
    const c = contact(m.contact);
    if (c) receive(c, parseReply(m.v, m.t));
  }
}

/* ---------- tampilan ---------- */
const clock = t => new Date(t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
const preview = m => !m ? 'Belum ada pesan' : m.type === 'text' ? m.v : { img: '📷 Foto', stiker: '🙂 Stiker', gift: '🎁 Hadiah' }[m.type];
const head = (title, extra = '') => `<header><button class="ic" data-a="back">←</button><h1>${title}</h1>${extra}</header>`;
function refresh(c) {
  if (view.name === 'list') render();
  else if (view.name === 'chat' && view.id === c.id) drawMessages();
}
function render() {
  applyTheme(); closeSheet();
  ({ list: drawList, chat: drawChat, contact: drawContact, settings: drawSettings })[view.name]();
}
function drawList() {
  const last = c => c.msgs.length ? c.msgs[c.msgs.length - 1].t : 0;
  $('#app').innerHTML = `<header><h1>AI ku</h1><button class="ic" data-a="settings">⚙️</button></header><div class="scroll">${
    [...state.contacts].sort((a, b) => last(b) - last(a)).map(c => `<button class="row" data-a="open" data-id="${c.id}">${av(c)}<div><b>${esc(c.name)}</b><p>${busy[c.id] ? 'mengetik…' : esc(preview(c.msgs[c.msgs.length - 1]))}</p></div>${c.unread ? `<span class="badge">${c.unread}</span>` : ''}</button>`).join('')
    || `<div class="empty">Belum ada kontak.<br>Isi API key di ⚙️ lalu tekan + untuk membuat karakter pertamamu.</div>`
  }</div><button class="fab" data-a="new">+</button>`;
}
function drawChat() {
  const c = contact(view.id), s = state.settings;
  $('#app').innerHTML = head(`${esc(c.name)}<small id="status"></small>`, `<button class="ic" data-a="edit">⋮</button>`).replace('<h1>', av(c) + '<h1>') +
    `<div id="msgs" class="scroll s-${s.style}"></div><footer><button class="ic" data-a="attach">＋</button><textarea id="text" rows="1" placeholder="Ketik pesan"></textarea><button class="ic send" data-a="send">➤</button></footer>`;
  const wall = c.wallpaper || s.wallpaper;
  if (wall) $('#msgs').style.backgroundImage = `url(${wall})`;
  drawMessages();
}
function bubble(m) {
  const time = `<time>${clock(m.t)}</time>`, side = m.from === 'me' ? 'me' : 'them';
  if (m.type === 'stiker') return `<div class="b bare ${side}">${STICKERS[m.v] || `<img src="${m.v}" width="140">`}${time}</div>`;
  if (m.type === 'gift') return `<div class="b bare ${side}"><div class="gift">${GIFTS[m.v]}<small>Hadiah: ${esc(m.v)}</small></div>${time}</div>`;
  if (m.type === 'img') return `<div class="b ${side}"><img src="${m.v}">${time}</div>`;
  return `<div class="b ${side}">${esc(m.v)}${time}</div>`;
}
function drawMessages() {
  const c = contact(view.id), box = $('#msgs');
  if (!box) return;
  c.unread = 0;
  let day = '', html = '';
  for (const m of c.msgs.slice(-200)) {
    const d = new Date(m.t).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    if (d !== day) { day = d; html += `<div class="day">${d}</div>`; }
    html += bubble(m);
  }
  if (c.error) html += `<div class="day">⚠️ ${esc(c.error)}<br><button data-a="retry"><u>Coba lagi</u></button></div>`;
  const last = c.msgs[c.msgs.length - 1];
  // pesan yang belum terbalas karena aplikasi sempat tertutup
  if (!c.error && !busy[c.id] && last && last.from === 'me' && Date.now() - last.t > 5000) html += `<div class="day">Belum dibalas · <button data-a="retry"><u>Minta balasan</u></button></div>`;
  box.innerHTML = html;
  $('#status').textContent = busy[c.id] ? 'mengetik…' : c.proactive ? 'bisa chat duluan' : '';
  box.scrollTop = box.scrollHeight;
  box.querySelectorAll('img').forEach(i => i.onload = () => box.scrollTop = box.scrollHeight);
}
function sendMine(type, v) {
  const c = contact(view.id);
  delete c.error;
  c.msgs.push({ id: uid(), from: 'me', type, v, t: Date.now() });
  save(); closeSheet(); drawMessages();
  if (type === 'gift') burst(GIFTS[v]);
  // jeda sebentar supaya beberapa pesan berturut-turut dibalas sekaligus
  reply.timers = reply.timers || {};
  clearTimeout(reply.timers[c.id]);
  reply.timers[c.id] = setTimeout(() => reply(c), 1800);
}
function burst(e) {
  for (let i = 0; i < 14; i++) {
    const s = document.createElement('span');
    s.textContent = e; s.style.left = Math.random() * 90 + '%'; s.style.animationDelay = Math.random() * .6 + 's';
    $('#fx').append(s); setTimeout(() => s.remove(), 3000);
  }
}
function openSheet(html) { $('#sheet').innerHTML = html; $('#sheet').hidden = false; }
function closeSheet() { $('#sheet').hidden = true; }

const field = (label, k, v, type = 'text') => `<label>${label}</label><input data-k="${k}" type="${type}" value="${esc(v)}">`;
const options = (list, v) => list.map(([a, b]) => `<option value="${a}" ${String(a) === String(v) ? 'selected' : ''}>${b}</option>`).join('');

function drawContact() {
  const c = view.draft;
  $('#app').innerHTML = head(view.isNew ? 'Kontak baru' : 'Info kontak') + `<div class="scroll form">
  <div class="line">${av(c)}<button class="btn" data-a="avatar">Ganti foto</button></div>
  ${field('Nama kontak', 'name', c.name)}
  <label>Sifat dan karakter (hanya dibaca AI)</label><textarea data-k="persona">${esc(c.persona)}</textarea>
  <label>Impor ingatan (tempel profil dan kenangan dari AI lamamu)</label><textarea data-k="memory">${esc(c.memory)}</textarea>
  <label class="line">Boleh chat duluan <input type="checkbox" data-k="proactive" ${c.proactive ? 'checked' : ''}></label>
  <label>Model</label><select data-k="model">${options([['', 'Ikut pengaturan umum'], ...MODELS], c.model)}</select>
  ${field('API key khusus kontak ini (boleh kosong)', 'apiKey', c.apiKey, 'password')}
  <button class="btn" data-a="cwall">Wallpaper khusus kontak ini</button>
  ${c.wallpaper ? '<button class="btn" data-a="cwallx">Hapus wallpaper khusus</button>' : ''}
  <button class="btn main" data-a="savec">Simpan</button>
  ${view.isNew ? '' : '<button class="btn" data-a="clear">Bersihkan chat</button><button class="btn" data-a="delete">Hapus kontak</button>'}</div>`;
}
const COLORS = { accent: 'Warna utama', bg: 'Latar', me: 'Bubble kamu', them: 'Bubble AI' };
function drawSettings() {
  const s = state.settings, y = $('.form') ? $('.form').scrollTop : 0;
  const hours = Array.from({ length: 24 }, (_, i) => [i, String(i).padStart(2, '0') + '.00']);
  const custom = !FREQ.some(f => f[0] === s.perDay);
  $('#app').innerHTML = head('Pengaturan') + `<div class="scroll form">
  <h3>Koneksi</h3>${field('API key (Gemini atau Claude)', 'apiKey', s.apiKey, 'password')}
  <label>Model</label><select data-k="model">${options(MODELS, s.model)}</select>
  ${field('Nama panggilanmu', 'userName', s.userName)}
  <h3>Chat duluan</h3><label>Seberapa sering (total semua kontak)</label>
  <select id="freq">${options([...FREQ, [-1, 'Custom']], custom ? -1 : s.perDay)}</select>
  ${custom ? field('Pesan per hari (1–24)', 'perDay', s.perDay, 'number') : ''}
  <label>Jam tenang mulai</label><select data-k="quietStart">${options(hours, s.quietStart)}</select>
  <label>Jam tenang selesai</label><select data-k="quietEnd">${options(hours, s.quietEnd)}</select>
  <h3>Warna</h3><div class="preview s-${s.style}"><div class="b them">Lagi ngapain?</div><div class="b me">Ngutak-atik warna</div></div>
  ${Object.entries(COLORS).map(([k, n]) => `<button class="line btn" data-a="color" data-id="${k}">${n}<span class="sw" style="background:${s[k]}"></span></button>`).join('')}
  <label>Opasitas bubble kamu: ${s.meA}%</label><input type="range" min="0" max="100" data-k="meA" value="${s.meA}">
  <label>Opasitas bubble AI: ${s.themA}%</label><input type="range" min="0" max="100" data-k="themA" value="${s.themA}">
  <h3>Model bubble</h3><div class="styles">${STYLES.map(n => `<button class="s-${n} ${s.style === n ? 'on' : ''}" data-a="style" data-id="${n}"><div class="b me">${n}</div></button>`).join('')}</div>
  <h3>Wallpaper</h3><button class="btn" data-a="wall">Pilih dari galeri</button>
  ${s.wallpaper ? '<button class="btn" data-a="wallx">Hapus wallpaper</button>' : ''}
  <h3>Ikon aplikasi</h3><button class="btn" data-a="icon">Buat pintasan dengan ikon sendiri</button></div>`;
  $('.form').scrollTop = y;
  $('#freq').onchange = e => { const v = +e.target.value; s.perDay = v < 0 ? 2 : v; save(); drawSettings(); };
}
function colorSheet(k) {
  openSheet(`<b>${COLORS[k]}</b><div class="form"><div class="line"><span class="sw" id="sw" style="background:${state.settings[k]}"></span><input id="hex" maxlength="7" value="${state.settings[k]}"></div>
  <div class="hue"></div><input type="range" id="h" max="360" value="250"><label>Kepekatan</label><input type="range" id="s" max="100" value="70">
  <label>Terang</label><input type="range" id="l" max="100" value="55"><button class="btn main" data-a="done">Selesai</button></div>`);
  const set = v => { state.settings[k] = v; $('#sw').style.background = v; applyTheme(); save(); };
  ['h', 's', 'l'].forEach(i => $('#' + i).oninput = () => { const v = hslHex(+$('#h').value, +$('#s').value, +$('#l').value); $('#hex').value = v; set(v); });
  $('#hex').oninput = e => /^#[0-9a-f]{6}$/i.test(e.target.value) && set(e.target.value.toLowerCase());
}

/* ---------- aksi ---------- */
window.openChat = id => { if (contact(id)) { view = { name: 'chat', id }; render(); save(); } };
window.goBack = () => {
  if (!$('#sheet').hidden) { closeSheet(); if (view.name === 'settings') drawSettings(); return true; }
  if (view.name === 'list') return false;
  view = view.name === 'contact' && !view.isNew ? { name: 'chat', id: view.draft.id } : { name: 'list' };
  render(); return true;
};
const actions = {
  back: () => goBack(),
  done: () => goBack(),
  open: id => openChat(id),
  settings: () => { view = { name: 'settings' }; render(); },
  new: () => { view = { name: 'contact', isNew: true, draft: { id: uid(), name: '', persona: '', memory: '', proactive: false, msgs: [] } }; render(); },
  edit: () => { view = { name: 'contact', draft: { ...contact(view.id) } }; render(); },
  avatar: () => pickImage(256, v => { view.draft.avatar = v; drawContact(); }, true),
  cwall: () => pickImage(1280, v => { view.draft.wallpaper = v; drawContact(); }),
  cwallx: () => { view.draft.wallpaper = ''; drawContact(); },
  savec: () => {
    const d = view.draft;
    if (!d.name.trim()) return alert('Nama kontak belum diisi');
    const old = contact(d.id);
    if (old) { const { msgs, unread, summedAt, ...edit } = d; Object.assign(old, edit); } else state.contacts.push(d);
    save(); openChat(d.id);
  },
  clear: () => { if (confirm('Hapus semua pesan? Ingatan tetap disimpan.')) { const c = contact(view.draft.id); c.msgs = []; c.summedAt = 0; save(); openChat(c.id); } },
  delete: () => { if (confirm('Hapus kontak beserta chatnya?')) { state.contacts = state.contacts.filter(c => c.id !== view.draft.id); save(); view = { name: 'list' }; render(); } },
  send: () => { const t = $('#text').value.trim(); if (t) { $('#text').value = ''; sendMine('text', t); $('#text').focus(); } },
  retry: () => reply(contact(view.id)),
  attach: () => openSheet(`<div class="grid"><button data-a="photo">📷<small>Foto</small></button><button data-a="stickers">🙂<small>Stiker</small></button><button data-a="gifts">🎁<small>Gift</small></button><button data-a="close">✖️<small>Tutup</small></button></div>`),
  close: closeSheet,
  photo: () => pickImage(1024, v => sendMine('img', v)),
  stickers: () => openSheet(`<div class="grid">${Object.entries(STICKERS).map(([n, svg]) => `<button data-a="sticker" data-id="${n}">${svg}</button>`).join('')}<button data-a="ownsticker">➕<small>Dari galeri</small></button></div>`),
  sticker: id => sendMine('stiker', id),
  ownsticker: () => pickImage(320, v => sendMine('img', v)),
  gifts: () => openSheet(`<div class="grid">${Object.entries(GIFTS).map(([n, e]) => `<button data-a="gift" data-id="${n}">${e}<small>${n}</small></button>`).join('')}</div>`),
  gift: id => sendMine('gift', id),
  color: id => colorSheet(id),
  style: id => { state.settings.style = id; save(); drawSettings(); },
  wall: () => pickImage(1280, v => { state.settings.wallpaper = v; save(); drawSettings(); }),
  wallx: () => { state.settings.wallpaper = ''; save(); drawSettings(); },
  icon: () => pickImage(432, v => { if (!native || !native.shortcut(v.split(',')[1], 'AI ku')) alert('Launcher HP ini tidak mendukung pintasan'); }, true)
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (b) actions[b.dataset.a](b.dataset.id);
});
document.addEventListener('input', e => {
  const k = e.target.dataset.k;
  if (!k) return;
  const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
  if (view.name === 'contact') view.draft[k] = v;
  else if (view.name === 'settings') {
    const num = ['perDay', 'quietStart', 'quietEnd', 'meA', 'themA'].includes(k);
    state.settings[k] = num ? Math.max(0, Math.min(k === 'perDay' ? 24 : 100, +v)) : v.trim();
    applyTheme(); save();
    if (e.target.type === 'range') e.target.previousElementSibling.textContent = e.target.previousElementSibling.textContent.replace(/\d+%/, v + '%');
  }
});

window.addEventListener('resize', () => { const box = $('#msgs'); if (box) box.scrollTop = box.scrollHeight; });
load(); render(); drainInbox();
if (native) { const id = native.startContact(); if (id) openChat(id); }
setInterval(drainInbox, 3000);
