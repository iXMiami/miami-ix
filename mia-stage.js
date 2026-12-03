/* Miami iX - Mia on the page (v1, 30/11/2026).
   A section between "How we close" and "Private evaluation" where Mia lives: a sphere made of the
   Miami iX network that breathes while she waits and moves with her voice. One tap starts the voice
   conversation right here (the chat stays closed and text-only). Uses the engine in mia-voice.js
   through window.MIXChat.voice and its 'mia-voice' events. */
(function () {
  const V = () => window.MIXChat && window.MIXChat.voice;
  const anchor = document.getElementById('evaluation');
  if (!anchor || !V()) return;

  const TX = {
    en: {
      label: 'Client Relations · Live',
      h2: 'The first department is already working.<br><em>Talk to Mia.</em>',
      p: 'Mia is the AI of Miami iX. She learns about your company and arranges your private evaluation with Marcos and the team.',
      m1: 'Department', v1: 'Client Relations', m2: 'Languages', v2: 'English · Português · Español', m3: 'Conversation', v3: 'Live, by voice',
      go: 'Talk to Mia', alt: 'Prefer to type?', altA: 'Open the chat',
      ready: 'Tap to talk', connecting: 'Connecting to Mia…', listening: 'Mia is listening', speaking: 'Mia is speaking',
      sReady: 'Ready', sConn: 'Connecting', sLive: 'Live', end: 'End conversation',
      notice: 'You are talking with Mia, the AI of Miami iX. Voice conversations are transcribed so our team can follow up.',
      ended: 'Conversation ended. Thank you for talking with Mia.',
      fail: 'Voice isn’t available right now. You can talk to Mia by text.',
      book: 'Choose a time with Marcos', rt: 'Real-time conversation', ai: 'Mia · AI', mic: 'Talk to Mia by voice'
    },
    pt: {
      label: 'Client Relations · Ao vivo',
      h2: 'O primeiro departamento já está trabalhando.<br><em>Fale com a Mia.</em>',
      p: 'A Mia é a IA da Miami iX. Ela conhece a sua empresa e agenda a sua avaliação privada com o Marcos e o time.',
      m1: 'Departamento', v1: 'Client Relations', m2: 'Idiomas', v2: 'English · Português · Español', m3: 'Conversa', v3: 'Ao vivo, por voz',
      go: 'Falar com a Mia', alt: 'Prefere digitar?', altA: 'Abrir o chat',
      ready: 'Toque para falar', connecting: 'Conectando com a Mia…', listening: 'A Mia está ouvindo', speaking: 'A Mia está falando',
      sReady: 'Pronta', sConn: 'Conectando', sLive: 'Ao vivo', end: 'Encerrar conversa',
      notice: 'Você está falando com a Mia, a IA da Miami iX. As conversas por voz são transcritas para o nosso time dar retorno.',
      ended: 'Conversa encerrada. Obrigado por falar com a Mia.',
      fail: 'A voz não está disponível agora. Você pode falar com a Mia por texto.',
      book: 'Escolha um horário com o Marcos', rt: 'Conversa em tempo real', ai: 'Mia · IA', mic: 'Falar com a Mia por voz'
    },
    es: {
      label: 'Client Relations · En vivo',
      h2: 'El primer departamento ya está trabajando.<br><em>Habla con Mia.</em>',
      p: 'Mia es la IA de Miami iX. Conoce tu empresa y agenda tu evaluación privada con Marcos y el equipo.',
      m1: 'Departamento', v1: 'Client Relations', m2: 'Idiomas', v2: 'English · Português · Español', m3: 'Conversación', v3: 'En vivo, por voz',
      go: 'Hablar con Mia', alt: '¿Prefieres escribir?', altA: 'Abrir el chat',
      ready: 'Toca para hablar', connecting: 'Conectando con Mia…', listening: 'Mia te está escuchando', speaking: 'Mia está hablando',
      sReady: 'Lista', sConn: 'Conectando', sLive: 'En vivo', end: 'Terminar conversación',
      notice: 'Estás hablando con Mia, la IA de Miami iX. Las conversaciones de voz se transcriben para que nuestro equipo te dé seguimiento.',
      ended: 'Conversación terminada. Gracias por hablar con Mia.',
      fail: 'La voz no está disponible ahora. Puedes hablar con Mia por texto.',
      book: 'Elige un horario con Marcos', rt: 'Conversación en tiempo real', ai: 'Mia · IA', mic: 'Hablar con Mia por voz'
    }
  };
  const L = () => { const l = (document.documentElement.lang || 'en').slice(0, 2); return TX[l] ? l : 'en'; };
  const t = () => TX[L()];

  const css = `
#cw-mic{display:none!important}
#talk .ms-g{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);gap:72px;align-items:center}
#talk .ms-p{margin-top:30px;font-size:19px;color:#333;max-width:500px}
#talk .ms-meta{list-style:none;margin-top:34px;border-top:1px solid var(--line);max-width:500px}
#talk .ms-meta li{display:flex;justify-content:space-between;gap:16px;padding:14px 0;border-bottom:1px solid var(--line);font-size:15px}
#talk .ms-meta span{font-family:var(--mono);font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--mute);padding-top:3px}
#talk .ms-meta b{font-weight:500;text-align:right}
#talk .ms-act{margin-top:36px;display:flex;align-items:center;gap:22px;flex-wrap:wrap}
#talk .ms-alt{font-size:14px;color:var(--mute)}
#talk .ms-alt a{color:#000;border-bottom:1px solid #000;cursor:pointer;margin-left:4px}
#talk .ms-card{position:relative;background:rgba(255,255,255,.97);border:1px solid var(--line2);aspect-ratio:1/1.12;min-height:580px;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:26px 26px 22px;-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px)}
#talk .ms-card i.c{position:absolute;width:14px;height:14px;border:0 solid #000}
#talk .ms-card i.c1{top:-1px;left:-1px;border-top-width:1px;border-left-width:1px}
#talk .ms-card i.c2{top:-1px;right:-1px;border-top-width:1px;border-right-width:1px}
#talk .ms-card i.c3{bottom:-1px;left:-1px;border-bottom-width:1px;border-left-width:1px}
#talk .ms-card i.c4{bottom:-1px;right:-1px;border-bottom-width:1px;border-right-width:1px}
#talk .ms-top,#talk .ms-bot{width:100%;display:flex;justify-content:space-between;align-items:center;font-family:var(--mono);font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--mute)}
#talk .ms-st{display:flex;align-items:center;gap:8px}
#talk .ms-st:before{content:"";width:7px;height:7px;border-radius:50%;background:#bdbdbd;transition:.3s}
#talk .ms-card[data-s=connecting] .ms-st:before{background:#000;animation:msBlink 1s infinite}
#talk .ms-card[data-s=live] .ms-st{color:#000}
#talk .ms-card[data-s=live] .ms-st:before{background:#000}
@keyframes msBlink{50%{opacity:.2}}
#talk .ms-sph{position:relative;width:100%;flex:1;min-height:0;display:flex;align-items:center;justify-content:center}
#talk .ms-sph canvas{width:100%;height:100%;display:block}
#talk .ms-ctl{display:flex;flex-direction:column;align-items:center;gap:12px;margin-top:6px;text-align:center}
#talk .ms-mic{width:68px;height:68px;border-radius:50%;background:#000;color:#fff;display:flex;align-items:center;justify-content:center;transition:transform .25s,background .25s;position:relative}
#talk .ms-mic:hover{transform:scale(1.05)}
#talk .ms-mic:focus-visible{outline:2px solid #000;outline-offset:4px}
#talk .ms-mic svg{width:24px;height:24px}
#talk .ms-mic .x{display:none}
#talk .ms-card[data-s=live] .ms-mic,#talk .ms-card[data-s=connecting] .ms-mic{background:#fff;color:#000;border:1px solid #000}
#talk .ms-card[data-s=live] .ms-mic .m,#talk .ms-card[data-s=connecting] .ms-mic .m{display:none}
#talk .ms-card[data-s=live] .ms-mic .x,#talk .ms-card[data-s=connecting] .ms-mic .x{display:block}
#talk .ms-mic:after{content:"";position:absolute;inset:-9px;border-radius:50%;border:1px solid #000;opacity:0;transform:scale(.9);transition:.3s}
#talk .ms-card[data-s=off] .ms-mic:after{animation:msRing 2.8s ease-out infinite}
@keyframes msRing{0%{opacity:.35;transform:scale(.92)}100%{opacity:0;transform:scale(1.35)}}
#talk .ms-say{font-family:var(--mono);font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#000;min-height:16px}
#talk .ms-tm{font-family:var(--mono);font-size:11px;letter-spacing:.1em;color:var(--mute);min-height:14px}
#talk .ms-msg{font-size:13px;line-height:1.45;color:var(--mute);max-width:380px;min-height:19px}
#talk .ms-msg a{color:#000;border-bottom:1px solid #000;cursor:pointer}
#talk .ms-book{display:none;margin-top:2px;font-family:var(--mono);font-size:12px;letter-spacing:.08em;text-transform:uppercase;padding:12px 18px;background:#000;color:#fff}
#talk .ms-book.on{display:inline-flex}
#talk .ms-in{opacity:0;transform:translateY(24px);transition:opacity .9s ease,transform .9s ease}
#talk .ms-in.in{opacity:1;transform:none}
@media (max-width:980px){#talk .ms-g{grid-template-columns:1fr;gap:48px}#talk .ms-card{aspect-ratio:auto;height:600px;max-width:560px;width:100%;margin:0 auto}}
@media (max-width:560px){#talk .ms-card{height:580px;min-height:0;padding:20px 18px 18px}#talk .ms-top,#talk .ms-bot{font-size:10px}#talk .ms-p{font-size:17px}#talk .ms-act .btn{width:100%;justify-content:center}}
@media (prefers-reduced-motion:reduce){#talk .ms-in{opacity:1;transform:none;transition:none}#talk .ms-card[data-s=off] .ms-mic:after{animation:none}}
`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  const sec = document.createElement('section');
  sec.id = 'talk';
  sec.innerHTML = `<div class="wrap ms-g">
 <div class="ms-txt ms-in">
  <div class="label" data-k="label"></div>
  <h2 data-k="h2"></h2>
  <p class="ms-p" data-k="p"></p>
  <ul class="ms-meta"><li><span data-k="m1"></span><b data-k="v1"></b></li><li><span data-k="m2"></span><b data-k="v2"></b></li><li><span data-k="m3"></span><b data-k="v3"></b></li></ul>
  <div class="ms-act"><button type="button" class="btn btn-k ms-go"><span data-k="go"></span> <span class="ar">→</span></button><p class="ms-alt"><span data-k="alt"></span><a class="ms-chat" data-k="altA"></a></p></div>
 </div>
 <div class="ms-card ms-in" data-s="off">
  <i class="c c1"></i><i class="c c2"></i><i class="c c3"></i><i class="c c4"></i>
  <div class="ms-top"><span data-k="ai"></span><span class="ms-st"></span></div>
  <div class="ms-sph"><canvas aria-hidden="true"></canvas></div>
  <div class="ms-ctl">
   <button type="button" class="ms-mic"><svg class="m" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg><svg class="x" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M7 7l10 10M17 7L7 17"/></svg></button>
   <div class="ms-say" aria-live="polite"></div>
   <div class="ms-tm"></div>
   <a class="ms-book" target="_blank" rel="noopener"></a>
   <p class="ms-msg"></p>
  </div>
  <div class="ms-bot"><span data-k="rt"></span><span>Miami iX</span></div>
 </div>
</div>`;
  anchor.parentNode.insertBefore(sec, anchor);

  const card = sec.querySelector('.ms-card'), mic = sec.querySelector('.ms-mic'), say = sec.querySelector('.ms-say'),
    tm = sec.querySelector('.ms-tm'), msg = sec.querySelector('.ms-msg'), book = sec.querySelector('.ms-book'),
    stat = sec.querySelector('.ms-st'), cv = sec.querySelector('canvas');

  let vs = { state: 'off', speaking: false, startedAt: 0, maxS: 300 }, wasLive = false, mine = false, msgKey = '';

  function setMsg(k) { msgKey = k; paint(); }
  function paint() {
    const T = t();
    sec.querySelectorAll('[data-k]').forEach(e => { const v = T[e.dataset.k]; if (v != null) { if (e.dataset.k === 'h2') e.innerHTML = v; else e.textContent = v; } });
    card.dataset.s = vs.state;
    stat.textContent = vs.state === 'live' ? T.sLive : vs.state === 'connecting' ? T.sConn : T.sReady;
    say.textContent = vs.state === 'connecting' ? T.connecting : vs.state === 'live' ? (vs.speaking ? T.speaking : T.listening) : T.ready;
    mic.setAttribute('aria-label', vs.state === 'off' ? T.mic : T.end); mic.title = mic.getAttribute('aria-label');
    book.textContent = T.book;
    if (msgKey === 'fail') msg.innerHTML = T.fail + ' <a class="ms-chat2">' + T.altA + '</a>';
    else msg.textContent = msgKey ? T[msgKey] : '';
    clock();
  }
  function clock() {
    if (vs.state !== 'live' || !vs.startedAt) { tm.textContent = ''; return; }
    const s = Math.max(0, Math.floor((Date.now() - vs.startedAt) / 1000)), f = n => Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
    tm.textContent = f(Math.min(s, vs.maxS)) + ' / ' + f(vs.maxS);
  }
  setInterval(clock, 500);

  document.addEventListener('mia-voice', e => {
    const d = e.detail || {};
    if (d.surface !== 'stage' && !(mine && d.state === 'off')) { if (d.state !== 'off') { vs = { state: 'off', speaking: false }; mine = false; paint(); } return; }
    if (d.booking) { book.href = d.booking; book.classList.add('on'); }
    if (d.note && !wasLive && d.state === 'off') setMsg('fail');
    if (d.state === 'live') { wasLive = true; if (msgKey !== 'notice') msgKey = 'notice'; }
    if (d.state === 'off' && wasLive) { wasLive = false; mine = false; msgKey = 'ended'; }
    vs = { state: d.state, speaking: !!d.speaking, startedAt: d.startedAt, maxS: d.maxS || 300 };
    paint();
  });

  function toggle() {
    const v = V(); if (!v) return;
    if (v.state === 'off') { mine = true; wasLive = false; book.classList.remove('on'); msgKey = ''; v.start({ stage: true }); }
    else if (mine || card.dataset.s !== 'off') v.stop();
  }
  mic.addEventListener('click', toggle);
  sec.querySelector('.ms-go').addEventListener('click', () => { card.scrollIntoView({ behavior: 'smooth', block: 'center' }); if (V().state === 'off') toggle(); });
  ['pointerenter', 'touchstart', 'focus'].forEach(ev => { mic.addEventListener(ev, () => V().warm(), { once: true, passive: true }); sec.querySelector('.ms-go').addEventListener(ev, () => V().warm(), { once: true, passive: true }); });
  sec.addEventListener('click', e => { if (e.target.closest('.ms-chat,.ms-chat2')) { e.preventDefault(); window.MIXChat.open && window.MIXChat.open({}); } });
  new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  paint();

  // entrance
  const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }), { threshold: .15 });
  sec.querySelectorAll('.ms-in').forEach(e => io.observe(e));

  // ---------- the sphere: Miami iX network wrapped around a globe ----------
  const ctx = cv.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const N = 260, P = [], E = [];
  const ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = ga * i;
    P.push({ x: Math.cos(th) * r, y, z: Math.sin(th) * r, lon: th, lat: Math.asin(y), hub: i % 17 === 0 });
  }
  for (let i = 0; i < N; i++) {
    const d = [];
    for (let j = 0; j < N; j++) if (j !== i) { const a = P[i], b = P[j]; d.push([(a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2, j]); }
    d.sort((a, b) => a[0] - b[0]);
    for (let k = 0; k < 3; k++) { const j = d[k][1]; if (i < j) E.push([i, j]); }
  }
  let W = 0, H = 0, dpr = 1, visible = false, lvl = 0, inp = 0, rot = 0, t0 = performance.now();
  function size() {
    const r = cv.parentNode.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  }
  new ResizeObserver(size).observe(cv.parentNode); size();
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { rootMargin: '100px' }).observe(cv);

  const Q = new Array(N);
  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible || !W) return;
    const t = (now - t0) / 1000, v = V();
    let out = 0, in_ = 0;
    const lv = vs.state === 'live' && v && v.levels ? v.levels() : null;
    if (lv) { out = lv.out; in_ = lv.inp; }
    else if (vs.state === 'live' && vs.speaking) out = .35 + .25 * Math.abs(Math.sin(t * 7.3) * Math.sin(t * 3.1));
    lvl += (Math.min(1, out * 1.6) - lvl) * .18; inp += (Math.min(1, in_ * 1.8) - inp) * .18;
    const conn = vs.state === 'connecting' ? 1 : 0;
    rot += reduce ? 0 : (.0025 + lvl * .01 + conn * .01);
    const R = Math.min(W, H) * .4, cx = W / 2, cy = H / 2, tilt = -.38;
    const breath = reduce ? 1 : 1 + .012 * Math.sin(t * 1.4);
    const cr = Math.cos(rot), sr = Math.sin(rot), ct = Math.cos(tilt), stl = Math.sin(tilt);
    for (let i = 0; i < N; i++) {
      const p = P[i];
      const wave = Math.sin(p.lat * 4 + p.lon * 2 - t * 5);
      const amp = 1 + lvl * .16 * wave + inp * .07 * Math.sin(p.lon * 5 + t * 9);
      let x = p.x * amp * breath, y = p.y * amp * breath, z = p.z * amp * breath;
      const x1 = x * cr + z * sr, z1 = -x * sr + z * cr;
      const y2 = y * ct - z1 * stl, z2 = y * stl + z1 * ct;
      const f = 3.2 / (3.2 - z2);
      // a band of light that travels across the globe, stronger while Mia speaks
      const band = Math.exp(-((p.y - .35 * Math.sin(p.lon * 2 + t * 1.2)) ** 2) / .03);
      Q[i] = { x: cx + x1 * R * f, y: cy + y2 * R * f, z: z2, band };
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.lineWidth = .6;
    for (const [a, b] of E) {
      const A = Q[a], B = Q[b], d = (A.z + B.z) / 2;
      const al = (.05 + .16 * (d + 1) / 2) * (1 + lvl * 1.2);
      ctx.strokeStyle = 'rgba(0,0,0,' + Math.min(.5, al).toFixed(3) + ')';
      ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
    }
    for (let i = 0; i < N; i++) {
      const q = Q[i], dz = (q.z + 1) / 2, hot = q.band * (.35 + lvl * .9 + conn * .3);
      const s = (P[i].hub ? 2.2 : 1.25) * (.6 + dz * .7) * (1 + hot * .8);
      ctx.fillStyle = 'rgba(0,0,0,' + Math.min(1, .12 + dz * .55 + hot * .5).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(q.x, q.y, s, 0, 6.2832); ctx.fill();
    }
  }
  requestAnimationFrame(frame);
})();
