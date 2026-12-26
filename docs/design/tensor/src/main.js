import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import P from '../problems.json';
const $ = (i) => document.getElementById(i), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const T = [['System design', '#ffd34d'], ['AI infrastructure', '#ff7d92'], ['Production ML', '#5fe0c0'], ['Metrics', '#8ab4ff'], ['Classification', '#ff9d5c'], ['Data processing', '#c79bff'], ['Linear algebra', '#7fe37a'], ['Activation functions', '#ffaee4'], ['Other topics', '#4cc9ee']];
const low = (s) => s.startsWith('AI') ? s : s[0].toLowerCase() + s.slice(1);
const LV = ['Easy', 'Medium', 'Hard'];
const quota = [15, 6, 7, 4, 4, 3, 2, 2, 4], done = P.map((p) => p[0] != 'Numerically Stable Softmax' && quota[p[2]]-- > 0);
const mix = (a, b, t) => { const h = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), A = h(a), B = h(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

/* isometric cubes for the flat pictures */
function iso(blocks, { u = 20, w = 0, h = 0 } = {}) {
  const pt = (x, y, z) => [(x - z) * u * .866, (x + z) * u * .5 - y * u];
  let a = 1e9, b = 1e9, c = -1e9, d = -1e9, out = '';
  const quad = (q, f) => { q.forEach(([x, y]) => { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }); return `<path d="M${q.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L')}Z" fill="${f}" stroke="${f}" stroke-width=".6" stroke-linejoin="round"/>`; };
  [...blocks].sort((p, q) => ((q[5] ?? 1) < .2) - ((p[5] ?? 1) < .2) || p[0] + p[2] + p[1] * .01 - (q[0] + q[2] + q[1] * .01) || p[1] - q[1]).forEach(([x, y, z, col, sx = .94, sy = .94, sz = .94]) => {
    const X = x + sx, Y = y + sy, Z = z + sz;
    out += quad([pt(x, Y, z), pt(X, Y, z), pt(X, Y, Z), pt(x, Y, Z)], col) + quad([pt(x, Y, Z), pt(X, Y, Z), pt(X, y, Z), pt(x, y, Z)], mix(col, '#1a1650', .28)) + quad([pt(X, Y, z), pt(X, Y, Z), pt(X, y, Z), pt(X, y, z)], mix(col, '#1a1650', .48));
  });
  return `<svg viewBox="${a - 2} ${b - 2} ${Math.max(c - a, w) + 4} ${Math.max(d - b, h) + 4}" aria-hidden="true">${out}</svg>`;
}
const cube = (c) => iso([[0, 0, 0, c, 1, 1, 1]]);
const dim = (c) => mix(c, document.documentElement.dataset.theme == 'light' ? '#c9c4f7' : '#2d297c', .72);

$('mark').innerHTML = [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => `<rect x="${1 + c * 10}" y="${1 + r * 10}" width="8" height="8" rx="2" fill="${r == 1 && c == 2 ? '#ffd34d' : 'currentColor'}" opacity="${r == 1 && c == 2 ? 1 : .7}"/>`)).join('');

/* courses */
const W = '#ffffff', I = '#4a44b8', R = (n) => [...Array(n).keys()];
const pics = {
  maths: R(6).flatMap((x) => R(6).map((z) => [x, 0, z, x == z ? W : I, .92, x == z ? 1.5 : .45, .92])),
  ml: [1, 2, 4, 5.4, 4, 2, 1].map((h, x) => [x, 0, 0, x == 3 ? W : I, .92, h, .92]),
  inf: R(4).flatMap((z) => R(z * 1 + 3).map((x) => [x, 0, z * 1.3, x == z + 2 ? W : I, .9, .9, .9])),
  sys: [[0, 0, 2.1, W, 1.5, 1.5, 1.5], [1.5, 0, 2.7, I, 1, .12, .3], [2.4, 0, .5, I, .3, .12, 4.7], ...[0, 2.2, 4.4].flatMap((z) => [[2.7, 0, z + .5, I, 1.6, .12, .3], ...R(3).map((y) => [4.3, y * .72, z, y < 2 ? I : W, 1.3, .6, 1.3])])],
  prod: [[0, 0, 0, I, 5, .5, 5], [.8, 1.3, .8, mix(I, W, .4), 3.4, .5, 3.4], [1.6, 2.6, 1.6, W, 1.8, 1.2, 1.8]],
  rob: [[0, 0, 0, I, 2, .5, 2], ...R(4).map((y) => [.5, .55 + y, .5, I]), ...R(4).map((x) => [1.5 + x, 3.55, .5, I]), [4.5, 2.55, .5, I], [4.5, 0, .5, W]],
};
const C = [['Mathematics for Machine Learning', 126, '42 h 58 min', '#ffd34d', 'maths', 'Vectors, matrices, calculus, probability and optimisation, built up from the notation.', 41, 'w'],
  ['Machine Learning Fundamentals', 32, '12 h 15 min', '#ff8c9f', 'ml', 'Frame a problem, fit a model, and measure how it holds up on new data.', 9, ''],
  ['Inference Engineering', 5, '1 h 10 min', '#5fe0c0', 'inf', 'Trace what a language model does as it generates, then make it fast.', 2, 'h'],
  ['System Design Fundamentals', 5, '1 h 3 min', '#ff9d5c', 'sys', 'Estimation, caches, queues, and the failures each one causes.', 0, 'h'],
  ['Production AI Systems', 6, '1 h 19 min', '#8ab4ff', 'prod', 'Everything around the model call, from prompts to serving users.', 0, 'h'],
  ['Robotics Foundations', 3, '1 h 10 min', '#c79bff', 'rob', 'How robots represent space, sense where they are, and plan a move.', 0, 'h']];
$('courses').innerHTML = C.map((c) => `<button class="c ${c[7]}" data-p="lesson" style="--c:${c[3]}">${iso(pics[c[4]])}<h3>${c[0]}</h3><p>${c[5]}</p><span class="cells">${R(c[1]).map((i) => `<i class="${i < c[6] ? 'f' : ''}"></i>`).join('')}</span><small>${c[1]} lessons, ${c[2]}</small></button>`).join('');

/* code samples and test runs */
const src = `<span class="k">import</span> numpy <span class="k">as</span> np\n\n<span class="k">def</span> stable_softmax(logits):\n    z = np.asarray(logits, <span class="n">float</span>)\n    z = z - z.max(axis=<span class="n">-1</span>, keepdims=<span class="n">True</span>)\n    e = np.exp(z)\n    <span class="k">return</span> (e / e.sum(axis=<span class="n">-1</span>, keepdims=<span class="n">True</span>)).tolist()`;
$('code1').innerHTML = $('code2').innerHTML = src;
const names = ['Small vector', 'Large scores', 'All equal', 'Batch of rows'];
function cases(id) { $(id).innerHTML = names.map((n) => `<span class="case"><i></i>${n}</span>`).join(''); }
function run(id, btn, after) { cases(id); btn.disabled = true; [...$(id).children].forEach((c, i) => setTimeout(() => { c.classList.add('ok'); if (i == 3) { btn.disabled = false; after?.(); } }, still ? 0 : 260 * (i + 1))); }
cases('cases1'); cases('cases2');
$('run1').onclick = () => run('cases1', $('run1'));
$('run2').onclick = () => { $('won').innerHTML = ''; $('won').className = ''; $('msg').textContent = 'Running…'; run('cases2', $('run2'), () => { $('msg').innerHTML = '<b>Accepted.</b> Your block is lit.'; $('won').innerHTML = cube('#ffaee4'); $('won').className = 'done'; light(P.findIndex((p) => p[0] == 'Numerically Stable Softmax'), true); }); };

/* problems page */
let topic = -1, level = -1;
function towers() { $('towers').innerHTML = T.map((t, n) => { const a = P.map((p, i) => [p, i]).filter(([p]) => p[2] == n); return `<button class="tw" style="--c:${t[1]}" data-t="${n}" aria-pressed="${topic == n}"><span>${a.sort((x, y) => done[y[1]] - done[x[1]]).map(([, i]) => `<i class="${done[i] ? 'f' : ''}"></i>`).join('')}</span><em>${t[0]}<br>${a.length}</em></button>`; }).join(''); }
function list() {
  const q = $('q').value.trim().toLowerCase(), a = P.map((p, i) => [...p, i]).filter((p) => (topic < 0 || p[2] == topic) && (level < 0 || p[1] == level) && p[0].toLowerCase().includes(q));
  $('found').textContent = a.length ? `${a.length} ${a.length == 1 ? 'problem' : 'problems'}${topic < 0 ? '' : ' in ' + low(T[topic][0])}` : 'No problem matches. Try a shorter word or another tower.';
  $('list').innerHTML = a.slice(0, 40).map(([n, l, t, i]) => `<button class="p" data-p="solve">${cube(done[i] ? T[t][1] : dim(T[t][1]))}<b>${n}</b><span class="tp">${T[t][0]}</span><span><span class="lv">${[0, 1, 2].map((k) => `<i class="${k <= l ? 'f' : ''}"></i>`).join('')}</span><span>${LV[l]}</span></span></button>`).join('');
  $('seg').innerHTML = ['All', ...LV].map((l, i) => `<button data-l="${i - 1}" aria-pressed="${level == i - 1}">${l}</button>`).join('');
}
$('q').oninput = list;
$('towers').onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) { topic = topic == +b.dataset.t ? -1 : +b.dataset.t; towers(); list(); } };
$('seg').onclick = (e) => { const b = e.target.closest('[data-l]'); if (b) { level = +b.dataset.l; list(); } };

/* lesson page */
$('side').innerHTML = [['Scalars, vectors and shapes', 'f'], ['Vectors', 'f'], ['Norms and distances', 'f'], ['Dot product and cosine', 'now'], ['Matrices', ''], ['Matrix products', ''], ['Tensors', '']].map((s) => `<li class="${s[1]}"><i></i>${s[0]}</li>`).join('');
$('nextcube').innerHTML = cube('#ffffff');
const V = { u: [3, 1], v: [1, 3] }, S = 52, O = [380, 270];
function vec() {
  const g = [], line = (a, b, c, w) => `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
  for (let i = -7; i <= 7; i++) g.push(line([O[0] + i * S, 0], [O[0] + i * S, 400], 'var(--line)', i ? 1 : 2.5)); for (let i = -3; i <= 6; i++) g.push(line([0, O[1] - i * S], [760, O[1] - i * S], 'var(--line)', i ? 1 : 2.5));
  const dot = V.u[0] * V.v[0] + V.u[1] * V.v[1], nu = Math.hypot(...V.u), nv = Math.hypot(...V.v), k = nu ? dot / (nu * nu) : 0, at = (p) => [O[0] + p[0] * S, O[1] - p[1] * S], pr = at([V.u[0] * k, V.u[1] * k]);
  g.push(`<line x1="${at(V.v)[0]}" y1="${at(V.v)[1]}" x2="${pr[0]}" y2="${pr[1]}" stroke="var(--mute)" stroke-width="2" stroke-dasharray="6 6"/>`, line(O, pr, 'var(--ink)', 12));
  for (const [n, c] of [['u', '#ffd34d'], ['v', '#ff7d92']]) { const p = at(V[n]); g.push(line(O, p, c, 6), `<g class="h" data-v="${n}" tabindex="0" role="button" aria-label="Vector ${n}, use the arrow keys" style="cursor:grab"><circle cx="${p[0]}" cy="${p[1]}" r="26" fill="transparent"/><circle cx="${p[0]}" cy="${p[1]}" r="17" fill="${c}"/><text x="${p[0]}" y="${p[1] + 6}" text-anchor="middle" font-size="18" font-weight="800" fill="#1a1650">${n}</text></g>`); }
  const f = document.activeElement?.dataset?.v; $('vec').innerHTML = g.join(''); if (f) $('vec').querySelector(`[data-v=${f}]`)?.focus();
  $('dot').textContent = dot.toFixed(1); $('cos').textContent = nu && nv ? (dot / nu / nv).toFixed(2) : 'undefined'; $('say').textContent = !nu || !nv ? 'One vector has no direction' : Math.abs(dot) < .05 ? 'At a right angle' : dot > 0 ? 'Leaning the same way' : 'Pointing apart';
}
let hold = null;
const lim = (x, a) => Math.max(-a, Math.min(a, Math.round(x * 10) / 10));
$('vec').onpointerdown = (e) => { const h = e.target.closest('.h'); if (h) { hold = h.dataset.v; $('vec').setPointerCapture(e.pointerId); e.preventDefault(); } };
$('vec').onpointermove = (e) => { if (!hold) return; const r = $('vec').getBoundingClientRect(), k = 760 / r.width; V[hold] = [lim(((e.clientX - r.left) * k - O[0]) / S, 6.5), Math.max(-2, Math.min(4.7, lim((O[1] - (e.clientY - r.top) * k) / S, 5)))]; vec(); };
$('vec').onpointerup = $('vec').onpointercancel = () => hold = null;
$('vec').onkeydown = (e) => { const d = { ArrowLeft: [-.5, 0], ArrowRight: [.5, 0], ArrowUp: [0, .5], ArrowDown: [0, -.5] }[e.key], n = e.target.closest('.h')?.dataset.v; if (d && n) { e.preventDefault(); V[n] = [lim(V[n][0] + d[0], 6.5), Math.max(-2, Math.min(4.7, V[n][1] + d[1]))]; vec(); } };

/* the 3-D city */
const box = $('city'), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, .1, 200);
let gl; try { gl = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { box.innerHTML = iso(P.map((p, i) => [p[2] % 3 * 2, 0, Math.floor(p[2] / 3) * 2, T[p[2]][1]])); }
const meshes = [], labels = [], plates = []; let hot = -1, yaw = .72, vy = 0, drag = null, moved = 0, born = 0, vis = true, sun, hemi;
const POS = [[-1, -1], [-1, 0], [0, -1], [1, -1], [-1, 1], [0, 0], [1, 0], [0, 1], [1, 1]], GAP = 2.95;
if (gl) {
  gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.toneMapping = THREE.NoToneMapping; box.append(gl.domElement); gl.domElement.setAttribute('aria-hidden', 'true');
  hemi = new THREE.HemisphereLight('#ffffff', '#6a62e0', 1.7); sun = new THREE.DirectionalLight('#fff4d6', 2.5); sun.position.set(7, 15, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 }); scene.add(hemi, sun);
  const geo = new RoundedBoxGeometry(.94, .94, .94, 4, .1), pg = new RoundedBoxGeometry(2.6, .34, 2.6, 4, .14), n = T.map(() => 0);
  T.forEach((t, k) => { const m = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ roughness: .9 })); m.position.set(POS[k][0] * GAP, -.2, POS[k][1] * GAP); m.receiveShadow = true; scene.add(m); plates.push(m); const l = document.createElement('span'); l.className = 'lab'; l.textContent = t[0]; box.append(l); labels.push(l); });
  P.map((p, i) => i).sort((a, b) => done[b] - done[a]).forEach((i) => { const k = P[i][2], j = n[k]++, m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ roughness: .42, metalness: 0 })); m.castShadow = m.receiveShadow = true; m.userData = { i, k, y: Math.floor(j / 4) + .47, t: (k * .045 + Math.floor(j / 4) * .13 + j % 4 * .03), up: 0, pulse: 0 }; m.position.set(POS[k][0] * GAP + (j % 2 ? .5 : -.5), 0, POS[k][1] * GAP + (j % 4 > 1 ? .5 : -.5)); meshes[i] = m; scene.add(m); });
  T.forEach((t, k) => labels[k].dataset.h = Math.ceil(n[k] / 4));
}
function paint() {
  const lt = document.documentElement.dataset.theme == 'light'; if (!gl) return;
  plates.forEach((p) => p.material.color.set(lt ? '#ffffff' : '#39349a')); hemi.groundColor.set(lt ? '#b9b2ff' : '#6a62e0'); hemi.intensity = lt ? 2 : 1.7;
  meshes.forEach((m) => { const c = T[m.userData.k][1], on = done[m.userData.i]; m.material.color.set(on ? c : mix(c, lt ? '#bbb5f3' : '#4640bd', lt ? .9 : .92)); m.material.emissive.set(c); m.material.emissiveIntensity = on ? .16 : 0; });
}
function info() {
  const s = hot >= 0 ? hot : P.findIndex((p) => p[0] == 'Numerically Stable Softmax'), p = P[s];
  $('now').innerHTML = `<b>${p[0]}</b><small>${hot >= 0 ? '' : 'Today’s problem. '}${LV[p[1]]}, ${low(T[p[2]][0])}${done[s] ? ', solved' : ''}</small>`; $('cnt').textContent = `${done.filter(Boolean).length} of ${P.length} blocks lit`;
}
function light(i, v) { done[i] = v; if (meshes[i]) meshes[i].userData.pulse = 1; paint(); info(); towers(); list(); }
function size() { if (!gl || !box.clientWidth) return; const w = box.clientWidth, h = box.clientHeight; gl.setSize(w, h); cam.aspect = w / h; const d = Math.max(33, 30 / Math.min(1, cam.aspect * .92)); cam.userData.d = d; cam.updateProjectionMatrix(); }
const ray = new THREE.Raycaster(), tmp = new THREE.Vector3(), ease = (x) => 1 - Math.pow(1 - x, 4);
function frame(t) {
  requestAnimationFrame(frame); if (!gl || !vis || !$('home').classList.contains('on')) return; born ||= t; const s = (t - born) / 1000;
  if (drag == null) { yaw += vy; vy *= .93; } const y = yaw + (still ? 0 : Math.sin(s * .22) * .16), d = cam.userData.d, el = .5;
  cam.position.set(Math.sin(y) * Math.cos(el) * d, Math.sin(el) * d + 2.4, Math.cos(y) * Math.cos(el) * d); cam.lookAt(0, 2.4, 0);
  meshes.forEach((m, i) => { const u = m.userData, a = still ? 1 : ease(Math.max(0, Math.min(1, (s - u.t) / .9))); u.up += ((i == hot ? .22 : 0) - u.up) * .2; u.pulse *= .94; m.position.y = u.y + (1 - a) * 9 + u.up + u.pulse * .5; m.visible = a > 0; m.scale.setScalar(1 + u.pulse * .12); if (done[i]) m.material.emissiveIntensity = .16 + u.pulse * .8 + (i == hot ? .15 : 0); else m.material.emissiveIntensity = i == hot ? .25 : 0; });
  gl.render(scene, cam); const w = box.clientWidth, h = box.clientHeight, used = [];
  labels.map((l, k) => { tmp.set(POS[k][0] * GAP, +l.dataset.h + .75, POS[k][1] * GAP); const z = tmp.distanceTo(cam.position); tmp.project(cam); return { l, k, z, x: (tmp.x + 1) / 2 * w, y: (1 - tmp.y) / 2 * h }; }).sort((a, b) => a.z - b.z).forEach((o) => { const bw = o.l.offsetWidth, x = Math.max(4, Math.min(w - bw - 4, o.x - bw / 2)), y = o.y - 20, hit = used.some((r) => x < r[0] + r[2] + 6 && x + bw + 6 > r[0] && Math.abs(y - r[1]) < 26), show = s > 1.3 || still; o.l.style.transform = `translate(${x}px,${y}px)`; o.l.style.opacity = show && (!hit || (hot >= 0 && P[hot][2] == o.k)) ? 1 : 0; if (!hit) used.push([x, y, bw]); });
}
const pick = (e) => { const r = box.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam); const h = ray.intersectObjects(meshes)[0]; return h ? h.object.userData.i : -1; };
if (gl) {
  box.onpointerdown = (e) => { drag = e.clientX; moved = 0; box.setPointerCapture(e.pointerId); };
  box.onpointermove = (e) => { if (drag != null) { const dx = e.clientX - drag; moved += Math.abs(dx); vy = -dx * .006; yaw += vy; drag = e.clientX; } const h = moved > 6 && drag != null ? hot : pick(e); if (h != hot) { hot = h; info(); } box.style.cursor = h >= 0 ? 'pointer' : 'grab'; };
  box.onpointerup = (e) => { drag = null; if (moved < 6) { const i = pick(e); if (i >= 0) light(i, !done[i]); } }; box.onpointercancel = () => drag = null; box.onpointerleave = () => { if (drag == null) { hot = -1; info(); } };
  new ResizeObserver(size).observe(box); new IntersectionObserver(([e]) => vis = e.isIntersecting).observe(box);
}
function show(p) { document.querySelectorAll('.page').forEach((x) => x.classList.toggle('on', x.id == p)); document.querySelectorAll('.mock [data-p]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.p == p)); document.querySelectorAll('header a[data-p]').forEach((a) => a.toggleAttribute('aria-current', a.dataset.p == p || p == 'solve' && a.dataset.p == 'problems')); scrollTo(0, 0); size(); }
document.addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) { e.preventDefault(); show(b.dataset.p); } else if (e.target.closest('header a')) e.preventDefault(); });
$('theme').onclick = () => { const r = document.documentElement, l = r.dataset.theme != 'light'; r.dataset.theme = l ? 'light' : 'dark'; $('theme').textContent = l ? 'Switch to night' : 'Switch to day'; paint(); list(); };
towers(); list(); vec(); paint(); info(); show(['home', 'problems', 'lesson', 'solve'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home'); requestAnimationFrame(frame);
