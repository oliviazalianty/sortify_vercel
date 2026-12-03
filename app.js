const $ = id => document.getElementById(id);
const fmt = n => n.toLocaleString('id-ID');
const sec = s => s.toLocaleString('id-ID', {maximumFractionDigits: s < 1 ? 4 : 2, minimumFractionDigits: 2}) + ' dtk';
const COLORS = {'Bubble Sort':'#d64550','Selection Sort':'#f2a900','Insertion Sort':'#8a4fd0','Merge Sort':'#2547d0','Quick Sort':'#12a57f'};
function el(tag, text, cls) { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; }
function barRow(name, ratio, label, cls) {
  const r = el('div', undefined, 'row ' + (cls || '')), t = el('div', undefined, 'track'), i = el('i');
  i.style.width = Math.max(1, ratio * 100) + '%'; t.append(i); r.append(el('span', name), t, el('b', label)); return r;
}

/* Navigasi */
function route() {
  let name = location.hash.slice(1);
  if (!$(name)) name = 'beranda';
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('on', p.id === name));
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('on', a.hash === '#' + name));
  scrollTo(0, 0);
  if (name === 'data') loadData();
  if (name === 'uji' || name === 'infografis') poll();
}

/* Ringkasan */
document.querySelectorAll('[data-int]').forEach(d => d.textContent = fmt(+d.dataset.int));
const maxCount = Math.max(1, ...SUMMARY.histogram.map(b => b.count));
SUMMARY.histogram.forEach(b => {
  const bar = el('button'), info = `Nilai ${b.from} sampai di bawah ${b.from + 5}: ${fmt(b.count)} mahasiswa`;
  bar.style.height = (b.count / maxCount * 100) + '%'; bar.title = info; bar.setAttribute('aria-label', info);
  bar.onclick = bar.onmouseenter = bar.onfocus = () => $('hist-info').textContent = info;
  $('histogram').append(bar);
});
if (SUMMARY.histogram.length) $('hist-info').textContent = `Rentang dari ${SUMMARY.histogram[0].from} sampai ${SUMMARY.histogram.at(-1).from + 5}`;
SUMMARY.prodi.forEach(p => $('prodi-bars').append(barRow(p.name, p.average / 100, p.average.toFixed(2))));

/* Animasi pengurutan */
let values = [], bars = [], steps = null, timer = null, cmp = 0, mov = 0;
function* algorithm(name, a) {
  const n = a.length, swap = (i, j) => { [a[i], a[j]] = [a[j], a[i]]; };
  if (name === 'Bubble Sort') for (let i = 0; i < n; i++) { let s = false; for (let j = 0; j < n - i - 1; j++) { yield ['cmp', j, j + 1]; if (a[j] > a[j + 1]) { swap(j, j + 1); s = true; yield ['mov', j, j + 1]; } } if (!s) break; }
  if (name === 'Selection Sort') for (let i = 0; i < n - 1; i++) { let m = i; for (let j = i + 1; j < n; j++) { yield ['cmp', m, j]; if (a[j] < a[m]) m = j; } if (m !== i) { swap(i, m); yield ['mov', i, m]; } }
  if (name === 'Insertion Sort') for (let i = 1; i < n; i++) for (let j = i; j > 0; j--) { yield ['cmp', j - 1, j]; if (a[j - 1] <= a[j]) break; swap(j - 1, j); yield ['mov', j - 1, j]; }
  if (name === 'Merge Sort') yield* (function* ms(lo, hi) {
    if (hi - lo < 2) return; const mid = (lo + hi) >> 1; yield* ms(lo, mid); yield* ms(mid, hi);
    let i = lo, j = mid;
    while (i < j && j < hi) { yield ['cmp', i, j]; if (a[j] < a[i]) { const [v] = a.splice(j, 1); a.splice(i, 0, v); yield ['mov', i, j]; j++; } i++; }
  })(0, n);
  if (name === 'Quick Sort') yield* (function* qs(lo, hi) {
    if (lo >= hi) return; const p = a[(lo + hi) >> 1]; let i = lo, j = hi;
    while (i <= j) { while (true) { yield ['cmp', i, i]; if (a[i] >= p) break; i++; } while (true) { yield ['cmp', j, j]; if (a[j] <= p) break; j--; }
      if (i <= j) { if (i !== j) { swap(i, j); yield ['mov', i, j]; } i++; j--; } }
    yield* qs(lo, j); yield* qs(i, hi);
  })(0, n - 1);
}
function draw(marks = [], kind = '') {
  const lo = Math.min(...values), span = Math.max(...values) - lo || 1;
  bars.forEach((b, i) => { b.style.height = (8 + (values[i] - lo) / span * 92) + '%'; b.className = marks.includes(i) ? kind : ''; b.title = values[i].toFixed(2); });
}
function stop(label) { clearTimeout(timer); timer = null; $('viz-play').textContent = label === 'Dijeda' ? 'Lanjut' : 'Mulai'; $('viz-state').textContent = label; }
function reset() { steps = null; cmp = mov = 0; $('viz-cmp').textContent = $('viz-mov').textContent = 0; stop('Siap'); draw(); }
async function shuffle() {
  clearTimeout(timer); timer = null;
  const count = innerWidth < 600 ? 24 : 48;
  let pool = [];
  try {
    const pages = Math.max(1, Math.floor(SUMMARY.total / 100));
    const r = await (await fetch(`/api/data?per_page=100&page=${1 + Math.floor(Math.random() * pages)}`)).json();
    pool = r.rows.map(x => x.Nilai).sort(() => Math.random() - .5).slice(0, count);
  } catch (e) {}
  if (!pool.length) pool = Array.from({length: count}, () => Math.random() * 100);
  values = pool; $('viz').replaceChildren(); bars = values.map(() => $('viz').appendChild(el('i'))); reset();
}
function tick() {
  const s = steps.next();
  if (s.done) { stop('Selesai terurut'); steps = null; bars.forEach(b => b.className = 'ok'); return; }
  const [kind, i, j] = s.value;
  if (kind === 'cmp') $('viz-cmp').textContent = ++cmp; else $('viz-mov').textContent = ++mov;
  draw([i, j], kind);
  timer = setTimeout(tick, 4 + Math.pow(100 - $('viz-speed').value, 2) / 25);
}
$('viz-play').onclick = () => {
  if (timer) return stop('Dijeda');
  if (!steps) { if ($('viz-state').textContent === 'Selesai terurut') { values.sort(() => Math.random() - .5); reset(); } steps = algorithm($('viz-algo').value, values); }
  $('viz-play').textContent = 'Jeda'; $('viz-state').textContent = 'Mengurutkan'; tick();
};
$('viz-shuffle').onclick = shuffle;
$('viz-algo').onchange = () => { values.sort(() => Math.random() - .5); reset(); };

/* Data */
let page = 1, request = 0, delay;
function params() { return new URLSearchParams({q: $('q').value, prodi: $('prodi').value, algorithm: $('algorithm').value, order: $('order').value, page}); }
async function loadData() {
  const mine = ++request;
  $('order').disabled = !$('algorithm').value;
  $('status').textContent = $('algorithm').value ? 'Mengurutkan… algoritma lambat butuh waktu saat pertama dipakai.' : 'Memuat data…';
  $('export').href = '/api/export?' + params();
  try {
    const res = await fetch('/api/data?' + params()); if (!res.ok) throw new Error();
    const r = await res.json(); if (mine !== request) return;
    page = r.page;
    $('rows').replaceChildren(...r.rows.map((x, i) => { const tr = el('tr'); tr.append(el('td', r.start + i + 1), el('td', x.NIM), el('td', x.Nama), el('td', x.Prodi), el('td', x.Nilai.toFixed(2), 'num')); return tr; }));
    if (!r.rows.length) { const td = el('td', 'Tidak ada yang cocok. Coba kata lain atau pilih semua program studi.'); td.colSpan = 5; const tr = el('tr'); tr.append(td); $('rows').append(tr); }
    $('status').textContent = `${fmt(r.total)} mahasiswa` + (r.seconds === null ? '' : `, diurutkan dalam ${sec(r.seconds)}`);
    $('page-info').textContent = `Halaman ${fmt(r.page)} dari ${fmt(r.pages)}`;
    $('prev').disabled = r.page <= 1; $('next').disabled = r.page >= r.pages;
  } catch (e) { if (mine === request) $('status').textContent = 'Data gagal dimuat. Periksa koneksi, lalu ubah filter untuk mencoba lagi.'; }
}
$('q').oninput = () => { clearTimeout(delay); delay = setTimeout(() => { page = 1; loadData(); }, 300); };
['prodi', 'algorithm', 'order'].forEach(id => $(id).onchange = () => { page = 1; loadData(); });
$('prev').onclick = () => { page--; loadData(); };
$('next').onclick = () => { page++; loadData(); };

/* Pengujian: browser meminta server menguji satu algoritma per permintaan */
let bench = null, running = false;
try { bench = JSON.parse(localStorage.getItem('sortify-bench')); } catch (e) {}
function poll() {
  const done = !!(bench && bench.done);
  $('bench-results').hidden = $('poster-wrap').hidden = !done; $('poster-empty').hidden = done;
  if (done) { render(bench); if (!running) { $('progress').style.width = '100%'; $('bench-msg').textContent = 'Pengujian selesai.'; } }
}
function render(b) {
  const size = b.sizes.at(-1), res = b.results[size], rank = Object.entries(res).sort((x, y) => x[1] - y[1]);
  const slow = rank.at(-1), fast = rank[0], times = (slow[1] / fast[1]);
  const rows = () => rank.map(([n, t], i) => barRow(n, t / slow[1], sec(t), i === 0 ? 'best' : i === rank.length - 1 ? 'worst' : ''));
  $('rank-title').textContent = `Peringkat pada ${fmt(size)} data`;
  $('ranking').replaceChildren(...rows()); $('poster-rank').replaceChildren(...rows());
  $('poster-sub').textContent = `Lima algoritma diuji pada ${fmt(size)} nilai mahasiswa yang sama.`;
  $('winner').textContent = `${fast[0]} tercepat: ${sec(fast[1])}`;
  $('conclusion').textContent = `Pada pengujian ini ${fast[0]} sekitar ${fmt(Math.round(times))} kali lebih cepat daripada ${slow[0]}, yang paling lambat. Hasil waktu dipengaruhi perangkat, kondisi data, dan cara algoritma ditulis.`;
  const head = el('tr'); head.append(el('th', 'Algoritma'), ...b.sizes.map(s => el('th', fmt(s) + ' data')));
  $('matrix').replaceChildren(head, ...Object.keys(res).map(n => { const tr = el('tr'); tr.append(el('th', n), ...b.sizes.map(s => el('td', sec(b.results[s][n])))); return tr; }));
  $('growth-card').hidden = b.sizes.length < 2;
  if (b.sizes.length > 1) growth(b);
}
function growth(b) {
  const narrow = innerWidth < 600, W = narrow ? 360 : 800, H = narrow ? 260 : 320, L = 48, B = 34;
  const max = Math.max(...b.sizes.flatMap(s => Object.values(b.results[s]))) || 1;
  const x = s => L + s / b.sizes.at(-1) * (W - L - 24), y = t => H - B - t / max * (H - B - 14);
  let out = '';
  for (let k = 0; k <= 4; k++) { const t = max * k / 4; out += `<line x1="${L}" x2="${W - 24}" y1="${y(t)}" y2="${y(t)}" stroke="#d7deea"/><text x="${L - 6}" y="${y(t) + 4}" text-anchor="end" font-size="11" fill="#56627a">${t.toFixed(max < 1 ? 3 : 1)}s</text>`; }
  b.sizes.forEach(s => out += `<text x="${x(s)}" y="${H - 12}" text-anchor="middle" font-size="11" fill="#56627a">${fmt(s)}</text>`);
  Object.entries(COLORS).forEach(([n, c]) => { out += `<polyline fill="none" stroke="${c}" stroke-width="3" points="${b.sizes.map(s => x(s) + ',' + y(b.results[s][n])).join(' ')}"/>` + b.sizes.map(s => `<circle cx="${x(s)}" cy="${y(b.results[s][n])}" r="4" fill="${c}"><title>${n}: ${sec(b.results[s][n])}</title></circle>`).join(''); });
  $('growth').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik pertumbuhan waktu">${out}</svg><div class="legend">${Object.entries(COLORS).map(([n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join('')}</div>`;
}
$('run').onclick = async () => {
  running = true; $('run').disabled = true; bench = null; poll();
  const sizes = $('size').value === 'all' ? SIZES : [Math.min(+$('size').value, SUMMARY.total)];
  const names = Object.keys(COLORS), total = sizes.length * names.length, results = {};
  let step = 0;
  try {
    for (const size of sizes) for (const name of names) {
      $('progress').style.width = (step / total * 100) + '%';
      $('bench-msg').textContent = `Menguji ${name} pada ${fmt(size)} data (${step} dari ${total} selesai)`;
      const res = await fetch('/api/benchmark/run', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({algorithm: name, size})});
      if (!res.ok) throw new Error();
      (results[size] = results[size] || {})[name] = (await res.json()).seconds;
      step++;
    }
    bench = {done: true, sizes, results};
    try { localStorage.setItem('sortify-bench', JSON.stringify(bench)); } catch (e) {}
    running = false; poll();
  } catch (e) { $('bench-msg').textContent = 'Pengujian terhenti. Periksa koneksi, lalu tekan Mulai pengujian lagi.'; }
  running = false; $('run').disabled = false;
};
$('print').onclick = () => print();

addEventListener('hashchange', route);
route();
shuffle();
