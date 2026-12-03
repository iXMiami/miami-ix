/* Miami iX - Mia voice agent. Main engine: ElevenLabs Agents (Mia's own voice). Automatic fallback: OpenAI Realtime over WebRTC.
   Plugs into the chat widget via window.MIXChat.ctx (v77).
   v99: can also run from the on-page stage (mia-stage.js): start({stage:true}) keeps the chat closed and emits 'mia-voice' events */
(function () {
  const X = window.MIXChat && window.MIXChat.ctx;
  const mic = document.getElementById('cw-mic');
  if (!X || !mic) return;

  const S = {
    en: { talk: "Talk to Mia", connecting: "Connecting to Mia…", live: "Mia is listening", speaking: "Mia is speaking", end: "End",
      notice: "You're talking with Mia, Miami iX's AI agent. Voice chats are transcribed so our team can follow up.",
      denied: "Microphone access was blocked. You can keep chatting here by text.",
      fail: "Voice isn't available right now. You can keep chatting here by text.",
      unsupported: "Voice isn't supported in this browser. You can keep chatting here by text.",
      limit: "It was great talking with you! You can keep chatting here by text, or pick a time with Marcos using the button above.",
      ended: "Voice call ended." },
    pt: { talk: "Falar com a Mia", connecting: "Conectando com a Mia…", live: "A Mia está ouvindo", speaking: "A Mia está falando", end: "Encerrar",
      notice: "Você está falando com a Mia, agente de IA da Miami iX. As conversas por voz são transcritas para o nosso time dar retorno.",
      denied: "O acesso ao microfone foi bloqueado. Você pode continuar conversando aqui por texto.",
      fail: "A voz não está disponível agora. Você pode continuar conversando aqui por texto.",
      unsupported: "Este navegador não suporta voz. Você pode continuar conversando aqui por texto.",
      limit: "Foi ótimo falar com você! Se quiser, continue aqui por texto ou escolha um horário com o Marcos no botão acima.",
      ended: "Chamada de voz encerrada." },
    es: { talk: "Hablar con Mia", connecting: "Conectando con Mia…", live: "Mia te está escuchando", speaking: "Mia está hablando", end: "Terminar",
      notice: "Estás hablando con Mia, la agente de IA de Miami iX. Las conversaciones de voz se transcriben para que nuestro equipo te dé seguimiento.",
      denied: "Se bloqueó el acceso al micrófono. Puedes seguir conversando aquí por texto.",
      fail: "La voz no está disponible ahora. Puedes seguir conversando aquí por texto.",
      unsupported: "Este navegador no admite voz. Puedes seguir conversando aquí por texto.",
      limit: "¡Fue un gusto hablar contigo! Puedes seguir aquí por texto o elegir un horario con Marcos en el botón de arriba.",
      ended: "Llamada de voz terminada." }
  };
  const t = () => S[X.L()] || S.en;
  const BOOKING = 'https://calendar.app.google/6GXG7X4nag2PnZRY9';
  const ELEVEN_ON = true;

  // voice bar UI
  const bar = document.createElement('div');
  bar.className = 'cw-v';
  bar.hidden = true;
  bar.innerHTML = '<div class="cw-vr"><span class="cw-va"><img src="/mia-avatar.jpg" alt=""></span><span class="cw-vl"></span><span class="cw-vt">0:00</span><button type="button" class="cw-ve"></button></div><div class="cw-vn"></div>';
  const form = document.getElementById('cw-f');
  form.parentNode.insertBefore(bar, form);
  const lbl = bar.querySelector('.cw-vl'), tmr = bar.querySelector('.cw-vt'), endBtn = bar.querySelector('.cw-ve');
  function emit(extra) { try { document.dispatchEvent(new CustomEvent('mia-voice', { detail: Object.assign({ state, speaking, surface, startedAt, maxS, lang: X.L() }, extra || {}) })); } catch (_) {} }
  function paint() { emit(); mic.setAttribute('aria-label', t().talk); mic.title = t().talk; endBtn.textContent = t().end; bar.querySelector('.cw-vn').textContent = t().notice; bar.classList.toggle('talk', state === 'live' && speaking); if (state === 'off') return; lbl.textContent = state === 'connecting' ? t().connecting : (speaking ? t().speaking : t().live); }

  let surface = 'chat';
  let state = 'off', pc = null, dc = null, stream = null, audio = null, timer = null, startedAt = 0, maxS = 300, speaking = false, noticeShown = false, ending = false;
  let hardStop = false, bookingShown = false, lastStop = 0; const lat = [];
  let engine = null, conv = null, elHeard = false, elT0 = 0, fbLock = false;
  let convLang = null, userTurns = 0, trModel = null, turnDet = false, greetLang = 'en', greeted = false, active = false, noiseRed = false;
  new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  paint();

  const brand = t => String(t || '').replace(/\bmiami\s+i\.\s*x\.?(?=\s*[,;:!?])/gi, 'Miami iX').replace(/\bmiami\s+i\.\s*x\b/gi, 'Miami iX').replace(/miami\s*[-\s]?(?:ái|ai|ay|aí|eye|i)[\s-]*(?:éks|eks|ex|écs|ecs|x|xis|equis)\b/gi, 'Miami iX').replace(/\bmiami\s+ix\b/gi, 'Miami iX');
  function aiBubble(text) {
    if (text === BOOKING) emit({ booking: BOOKING });
    const d = X.msg('', 0, 1); d.classList.add('ai'); X.linkify(d, text); return d;
  }
  function note(text) { emit({ note: text }); const d = X.msg('', 0, 1); d.classList.add('ai'); d.textContent = text; }
  function setState(s) {
    state = s; bar.hidden = s === 'off'; mic.classList.toggle('on', s !== 'off'); bar.classList.toggle('live', s === 'live');
    paint();
  }
  function tick() {
    const s = Math.floor((Date.now() - startedAt) / 1000);
    tmr.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    // secret pacing notes: the visitor never sees these, Mia uses them to drive the funnel
    PACE.forEach(pn => {
      if (!pn.sent && s >= maxS * pn.at) {
        pn.sent = true;
        if (engine === 'eleven') { try { if (conv) conv.sendContextualUpdate(pn.text(s)); } catch (_) {} return; }
        send({ type: 'conversation.item.create', item: { type: 'message', role: 'system', content: [{ type: 'input_text', text: pn.text(s) }] } });
        if (pn.speakNow && !active && !speaking) respond();
      }
    });
    if (s >= maxS && !hardStop) {
      hardStop = true; ending = true;
      if (!speaking && !active) finishCall(); else setTimeout(finishCall, 12000); // let her finish the goodbye
    }
  }
  function finishCall() { if (state === 'off') return; stop(); if (!bookingShown) { aiBubble(BOOKING); bookingShown = true; } note(t().limit); }
  const PACE = [
    { at: 0.30, text: s => 'System note (secret, never mention time): ' + s + ' seconds into a ' + maxS + '-second call. You should know their name and be in the STRUCTURE DIAGNOSIS now (their business, the size of the company, how much depends on the owner).' },
    { at: 0.55, text: s => 'System note (secret): ' + s + ' seconds into a ' + maxS + '-second call. Move to THE PROMISE and THE STRUCTURE now: say the official pain line in their words, then the promise (we close their high-ticket deals, they only approve and sign), then the journey of their client through the departments, then ask for a small yes.' },
    { at: 0.75, text: s => 'System note (secret): ' + s + ' seconds into a ' + maxS + '-second call. Go to the CLOSE now: propose the 30-minute call with Marcos, ask for their phone number (then email), call save_contact and show_booking_link.' },
    { at: 0.90, speakNow: true, text: s => 'System note (secret): about 30 seconds left. Wrap up NOW in one or two short, warm sentences: thank them by name, say the booking button is in the chat, kind goodbye, then call end_call. Do not ask new questions. Never mention time.' }
  ];

  function cleanPhone(v) { const s = String(v || '').trim(); let dg = s.replace(/\D/g, ''); if (dg.startsWith('00')) dg = dg.slice(2); if (dg.length === 10 && !s.startsWith('+')) return '+1' + dg; if (dg[0] === '1' && dg.length > 11) dg = '1' + dg.slice(-10); /* +1 (US/Canada) always has 10 digits after the 1: drop stray digits heard before the number */ if (dg.length === 11 && dg[0] === '1') return '+' + dg; return dg.length >= 8 && dg.length <= 15 ? '+' + dg : ''; }
  function cleanEmail(v) { const s = String(v || '').trim().toLowerCase().replace(/\s+/g, ''); return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(s) && s.length <= 120 ? s : ''; }

  // language lock: detect the visitor's language from what they say and keep Mia anchored to it
  const PTW = new Set('quanto custa pode ser uma do da em você voce vc não nao tudo bem obrigado obrigada tenho minha meu empresa negócio negocio sim então entao aqui também tambem estou tô to quero preciso oi olá ola bom boa dia tarde noite isso agora pra pro muito mais como é está são tá ta legal beleza trabalho moro vocês voces nós nos gente fazer faço'.split(' '));
  const ESW = new Set('usted tengo mi negocio gracias hola qué que tal sí estoy quiero necesito ahora muy bueno buenas también aquí soy vale claro mucho trabajo vivo nosotros ustedes hacer hago cómo como está'.split(' '));
  const ENW = new Set("the and my is are have i'm im you your what how business company customers hi hello yes thanks okay want need i we our do don't it's".split(' '));
  function detect(text) {
    const tx = String(text || '').toLowerCase();
    const words = tx.split(/[^a-zà-ÿñ']+/).filter(Boolean);
    if (words.length < 2) return null; // a name or a number says nothing about language
    let pt = 0, es = 0, en = 0;
    words.forEach(w => { if (PTW.has(w)) pt++; if (ESW.has(w)) es++; if (ENW.has(w)) en++; });
    if (/[ãõç]/.test(tx)) pt += 2; if (/[ñ¿¡]/.test(tx)) es += 2;
    const best = Math.max(pt, es, en);
    const rest = pt + es + en - best;
    detect.strong = best >= 3 && rest <= 1 && words.length >= 4;
    if (best < 2) return null;
    return pt === best ? 'pt' : es === best ? 'es' : 'en';
  }
  const ANCHOR = {
    pt: 'System note: the visitor is speaking Brazilian Portuguese. From now on answer ONLY in Brazilian Portuguese, natural and warm, never switching to English, until the visitor speaks another language. Say the brand as "Miami ái-éks" and keep the rest in Portuguese.',
    es: 'System note: the visitor is speaking Spanish. From now on answer ONLY in Latin American Spanish, natural and warm, never switching to English, until the visitor speaks another language. Say the brand as "Miami ái-éks" and keep the rest in Spanish.',
    en: 'System note: the visitor is speaking English. Answer in natural American English until the visitor speaks another language. Write the brand as "Miami I. X." in your spoken text.'
  };
  function anchor(lang, explicit) {
    send({ type: 'conversation.item.create', item: { type: 'message', role: 'system', content: [{ type: 'input_text', text: ANCHOR[lang] + (explicit ? ' The visitor explicitly asked for this language: confirm briefly (e.g. "Claro!") and continue in it.' : '') }] } });
    if (trModel) {
      const input = { transcription: { model: trModel, language: lang } };
      if (turnDet) input.turn_detection = turnDet;
      if (noiseRed) input.noise_reduction = { type: 'near_field' };
      send({ type: 'session.update', session: { type: 'realtime', audio: { input } } });
    }
  }
  // explicit requests always win: "fala em português", "in English please", "en español"
  function asked(tx) {
    const x = String(tx || '').toLowerCase();
    if (/\b(portugu[eê]s|portuguese|portugu[eé]s)\b/.test(x)) return 'pt';
    if (/\b(espanhol|español|espanol|spanish)\b/.test(x)) return 'es';
    if (/\b(ingl[eê]s|english)\b/.test(x)) return 'en';
    return null;
  }
  let pendingLang = null;
  function onUserText(tx) {
    userTurns++;
    const req = asked(tx);
    if (req) { pendingLang = null; if (req !== convLang) { convLang = req; anchor(req, true); } return; }
    const lg = detect(tx);
    if (!lg || lg === convLang) { pendingLang = null; return; }
    // switch only on a clearly different sentence (strong) or two in a row; loose English words inside Portuguese don't count
    if (detect.strong || pendingLang === lg || !convLang) { convLang = lg; pendingLang = null; anchor(lg); }
    else pendingLang = lg;
  }
  const GREET = {
    pt: { fresh: 'Oi! Eu sou a Mia, da Miami ái-éks. Com quem eu falo?', again: 'Oi, aqui é a Mia, agora por voz! Com quem eu falo?', named: 'Oi, {n}! Aqui é a Mia, agora por voz. Como você está?' },
    es: { fresh: '¡Hola! Soy Mia, de Miami ái-éks. ¿Con quién hablo?', again: '¡Hola, soy Mia, ahora por voz! ¿Con quién hablo?', named: '¡Hola, {n}! Soy Mia, ahora por voz. ¿Cómo estás?' },
    en: { fresh: "Hi! I'm Mia from Miami I. X. Who am I speaking with?", again: "Hi, it's Mia, now by voice! Who am I speaking with?", named: "Hi {n}! It's Mia, now by voice. How are you doing?" }
  };
  function greet() {
    if (greeted) return; greeted = true;
    const G = GREET[greetLang] || GREET.en;
    const n = (X.data.name || '').trim().split(/\s+/)[0];
    const line = n ? G.named.replace('{n}', n) : (X.hist.some(h => h.startsWith('Visitor: ')) ? G.again : G.fresh);
    // keep the mic closed while Mia says hello, so background noise can't trigger a second greeting
    if (stream) stream.getAudioTracks().forEach(tr => { tr.enabled = false; });
    send({ type: 'conversation.item.create', item: { type: 'message', role: 'system', content: [{ type: 'input_text', text: 'System note: the call just connected and the visitor has not said anything yet. Open with ONE short greeting only, with the same meaning as: "' + line + '" Nothing else: no pitch, no reassurance, no second question. Never say "nice to meet you" before you know their name.' }] } });
    respond();
    setTimeout(openMic, 9000); // safety: never keep the mic closed for long
  }
  function openMic() { if (stream) stream.getAudioTracks().forEach(tr => { tr.enabled = true; }); }
  function respond() { if (!active) { active = true; send({ type: 'response.create' }); } }
  const SYS_NOTE = /^\s*\[?\s*language[_ ]detection|\b(portuguese|spanish|english|portugu[eê]s|espa[nñ]ol|ingl[eê]s)\b[^.!?]{0,20}\b(detected|detectado)\b|\bswitching to (brazilian |american |latin american )?(portuguese|spanish|english)\b|\bmudando para o? ?(portugu[eê]s|espanhol|ingl[eê]s)\b|\bcambiando al? (espa[nñ]ol|portugu[eé]s|ingl[eé]s)\b/i;
  const ODD_SCRIPT = /[\u0400-\u04FF\u0590-\u05FF\u0600-\u06FF\u0900-\u097F\u0E00-\u0E7F\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF]/;
  function send(o) { if (dc && dc.readyState === 'open') dc.send(JSON.stringify(o)); }
  // v103: tool results never trigger a reply on their own; response.done decides once (avoids Mia repeating herself)
  function toolResult(callId, out) {
    send({ type: 'conversation.item.create', item: { type: 'function_call_output', call_id: callId, output: JSON.stringify(out) } });
  }
  function onTool(name, callId, args) {
    let a = {}; try { a = JSON.parse(args || '{}'); } catch (_) {}
    if (name === 'save_contact') {
      if (a.name && String(a.name).trim()) X.data.name = String(a.name).trim().slice(0, 80);
      const p = cleanPhone(a.phone); if (p) X.data.whatsapp = p;
      const e = cleanEmail(a.email); if (e) X.data.email = e;
      if (a.business) X.hist.push('Visitor business (voice): ' + String(a.business).slice(0, 200));
      X.lead();
      toolResult(callId, { saved: true, have_phone: !!X.data.whatsapp, have_email: !!X.data.email });
    } else if (name === 'show_booking_link') {
      aiBubble(BOOKING); bookingShown = true; X.hist.push('Miami iX: ' + BOOKING);
      toolResult(callId, { shown: true });
    } else if (name === 'get_local_weather') {
      cityWeather(a.city).then(w => { toolResult(callId, { weather: w || 'No live weather found: do not mention their weather, just ask how it is there.' }); respond(); });
    } else if (name === 'end_call') {
      toolResult(callId, { ok: true });
      ending = true; setTimeout(stop, 6000);
    } else toolResult(callId, { error: 'unknown tool' });
  }

  const done = new Set();
  function onEvent(ev) {
    switch (ev.type) {
      case 'conversation.item.input_audio_transcription.completed': {
        const tx = brand(String(ev.transcript || '').trim());
        if (tx && !ODD_SCRIPT.test(tx)) { X.msg(tx, 1); onUserText(tx); }
        break;
      }
      case 'response.created': active = true; break;
      case 'response.output_audio_transcript.done':
      case 'response.audio_transcript.done': {
        const tx = brand(String(ev.transcript || '').trim()); const k = ev.item_id || tx;
        if (tx && !done.has(k)) { done.add(k); aiBubble(tx); X.hist.push('Miami iX: ' + tx); }
        break;
      }
      case 'response.done': {
        active = false;
        const out = (ev.response && ev.response.output) || [];
        const spoke = out.some(it => it.type === 'message');
        let calls = 0, ends = false;
        out.forEach(it => { if (it.type === 'function_call' && !done.has('fc' + it.call_id)) { done.add('fc' + it.call_id); calls++; if (it.name === 'end_call') ends = true; onTool(it.name, it.call_id, it.arguments); } });
        // she only used a tool without speaking: let her answer now; if she already spoke, don't make her say it again
        if (calls && !spoke && !ends && state === 'live') respond();
        break;
      }
      case 'input_audio_buffer.speech_stopped': lastStop = performance.now(); break;
      case 'output_audio_buffer.started': speaking = true; paint(); if (lastStop) { const ms = Math.round(performance.now() - lastStop); lat.push(ms); lastStop = 0; console.info('[Mia] reply latency', ms, 'ms'); } break;
      case 'output_audio_buffer.stopped': case 'output_audio_buffer.cleared': speaking = false; paint(); openMic(); if (ending) { if (hardStop) finishCall(); else { stop(); if (!bookingShown) { aiBubble(BOOKING); bookingShown = true; } } } break;
      case 'error': console.warn('Mia', ev.error || ev); break;
    }
  }

  async function startOpenAI(fromFallback) {
    if (state !== 'off') return;
    engine = 'openai';
    if (!fromFallback && surface === 'chat') window.MIXChat.open({});
    if (X.preview()) { note(X.T().prev); return; }
    if (!window.RTCPeerConnection || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { note(t().unsupported); return; }
    X.idleStop(); ending = false; done.clear(); greeted = false; active = false; hardStop = false; bookingShown = false; pendingLang = null; PACE.forEach(pn => { pn.sent = false; });
    setState('connecting');
    audio = document.createElement('audio'); audio.autoplay = true; audio.setAttribute('playsinline', ''); document.body.appendChild(audio);
    audio.play().catch(() => {}); // unlock autoplay inside the click, don't wait on it
    try {
      const isSafari = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: isSafari } });
    } catch (_) { stop(true); note(t().denied); return; }
    try {
      const nav = (navigator.language || '').slice(0, 2).toLowerCase();
      convLang = detect(X.hist.filter(h => h.startsWith('Visitor: ')).slice(-3).join(' ').replace(/Visitor: /g, ' ')) || (X.L() !== 'en' ? X.L() : null);
      greetLang = convLang || 'en';
      const f = new URLSearchParams({ language: convLang || X.L(), page: location.href, name: X.data.name || '', package: X.data.package || '', history: X.hist.slice(-20).join('\n'), tz: visitorTz() });
      const r = await fetch('/api/voice-session', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: f.toString() });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.value) throw new Error('session');
      maxS = j.maxSeconds || 300; trModel = j.transcribeModel || null; turnDet = j.turnDetection || null; noiseRed = !!j.noiseReduction; userTurns = 0;
      if (state === 'off') { stop(true); return; }
      pc = new RTCPeerConnection();
      pc.ontrack = e => { audio.srcObject = e.streams[0]; audio.play().catch(() => {}); };
      stream.getTracks().forEach(tr => pc.addTrack(tr, stream));
      dc = pc.createDataChannel('oai-events');
      dc.onmessage = m => { try { onEvent(JSON.parse(m.data)); } catch (_) {} };
      dc.onopen = () => {
        setState('live'); startedAt = Date.now(); timer = setInterval(tick, 500); tick();
        if (convLang && convLang !== 'en') anchor(convLang);
        greet();
      };
      pc.onconnectionstatechange = () => { if (['failed', 'closed', 'disconnected'].includes(pc && pc.connectionState) && state !== 'off') { stop(); note(t().ended); } };
      const offer = await pc.createOffer(); await pc.setLocalDescription(offer);
      const sdp = await fetch('https://api.openai.com/v1/realtime/calls', { method: 'POST', body: offer.sdp, headers: { Authorization: 'Bearer ' + j.value, 'Content-Type': 'application/sdp' } });
      if (!sdp.ok) throw new Error('sdp');
      await pc.setRemoteDescription({ type: 'answer', sdp: await sdp.text() });
    } catch (e) { console.warn('Mia', e); stop(true); note(t().fail); }
  }

  // ---------- ElevenLabs engine (main): Mia's own voice, agent agent_2201m8f7s9nmfzzsmraaa54ccm50 ----------
  const SDK_URL = 'https://cdn.jsdelivr.net/npm/@elevenlabs/client@1.38.0/dist/lib.iife.js';
  let sdkP = null;
  function loadSdk() {
    const ok = () => window.ElevenLabsClient && window.ElevenLabsClient.Conversation;
    if (ok()) return Promise.resolve(window.ElevenLabsClient);
    if (sdkP) return sdkP;
    sdkP = new Promise((res, rej) => {
      const sc = document.createElement('script'); sc.src = SDK_URL; sc.async = true; sc.crossOrigin = 'anonymous';
      sc.onload = () => ok() ? res(window.ElevenLabsClient) : (sdkP = null, rej(new Error('sdk')));
      sc.onerror = () => { sdkP = null; rej(new Error('sdk')); };
      document.head.appendChild(sc);
    });
    return sdkP;
  }
  function pickLang() {
    const nav = (navigator.language || '').slice(0, 2).toLowerCase();
    return detect(X.hist.filter(h => h.startsWith('Visitor: ')).slice(-3).join(' ').replace(/Visitor: /g, ' ')) || (X.L() !== 'en' ? X.L() : null);
  }
  const GREET11 = {
    en: { fresh: ["[warmly] Hi! How are you? I'm Mia, from Miami I. X. Who am I speaking with?", "Hey, welcome! [chuckles] I'm Mia, from Miami I. X. What's your name?", "Hi there! So happy you stopped by. I'm Mia, from Miami I. X. Who do I have the pleasure of talking to?", "Hey! [chuckles] I'm Mia, from Miami I. X. Tell me, who am I talking to?", "Hi, hi! Welcome to Miami I. X., I'm Mia. And you are...?"], again: "Hi! It's Mia, now by voice. Who am I speaking with?", named: "Hi {n}! It's Mia, now by voice. How are you doing?" },
    pt: { fresh: ["[warmly] Oi! Tudo bem? Eu sou a Mia, da Miami ái-éks. Com quem eu falo?", "Oi, que bom te ver por aqui! [chuckles] Eu sou a Mia, da Miami ái-éks. Como você se chama?", "Olá! Seja bem-vindo à Miami ái-éks, eu sou a Mia. E você, quem é?", "Oi, oi! [chuckles] Aqui é a Mia, da Miami ái-éks. Me conta, com quem eu tenho o prazer de falar?", "Oi! Que alegria você por aqui. Eu sou a Mia, da Miami ái-éks. Qual é o seu nome?"], again: 'Oi! Aqui é a Mia, agora por voz. Com quem eu falo?', named: 'Oi, {n}! Aqui é a Mia, agora por voz. Como você está?' },
    es: { fresh: ["[warmly] ¡Hola! ¿Cómo estás? Soy Mia, de Miami ái-éks. ¿Con quién hablo?", "¡Hola, bienvenido! [chuckles] Soy Mia, de Miami ái-éks. ¿Cómo te llamas?", "¡Hola! Qué gusto que pases por aquí. Soy Mia, de Miami ái-éks. ¿Con quién tengo el gusto?", "¡Hey! [chuckles] Aquí Mia, de Miami ái-éks. Cuéntame, ¿con quién hablo?", "¡Hola, hola! Bienvenido a Miami ái-éks, soy Mia. ¿Y tú eres...?"], again: '¡Hola! Soy Mia, ahora por voz. ¿Con quién hablo?', named: '¡Hola, {n}! Soy Mia, ahora por voz. ¿Cómo estás?' }
  };
  function visitorClock() {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      if (!tz) return '';
      const t = new Date().toLocaleString('en-US', { timeZone: tz, weekday: 'long', hour: 'numeric', minute: '2-digit' });
      const h = parseInt(new Date().toLocaleString('en-US', { timeZone: tz, hour: 'numeric', hourCycle: 'h23' }), 10);
      const part = h >= 5 && h < 12 ? 'morning' : h >= 12 && h < 18 ? 'afternoon' : h >= 18 && h < 22 ? 'evening' : 'late night';
      return ' Visitor\'s device time zone: ' + tz + ' (local time there: ' + t + ', ' + part + ' for them; fit your how-is-your-day question to that). Only a hint about where they are, still ask their city.';
    } catch (_) { return ''; }
  }
  function visitorTz() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (_) { return ''; } }
  async function cityWeather(city) {
    try {
      const r = await fetch('/api/weather?city=' + encodeURIComponent(String(city || '').slice(0, 80)));
      const b = await r.json().catch(() => ({}));
      return b.weather || '';
    } catch (_) { return ''; }
  }
  let miamiWx = '';
  function contextText() {
    const now = new Date().toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    const hist = X.hist.slice(-20).join('\n').slice(-4000);
    return 'Website context (from the website, not said by the visitor; use silently): Miami time now: ' + now + '.' +
      (miamiWx ? ' ' + miamiWx : ' No Miami weather data right now: never mention Miami weather.') + visitorClock() +
      ' Page: ' + location.pathname + '. Page language: ' + X.L() + '.' +
      (X.data.package ? ' Plan the visitor clicked: ' + String(X.data.package).slice(0, 40) + '.' : '') +
      (X.data.name ? ' Known first name: ' + String(X.data.name).slice(0, 60) + '.' : '') +
      (hist ? '\nText chat so far (continue from here, do not repeat questions already answered):\n' + hist : '');
  }
  async function startEleven() {
    if (state !== 'off') return true;
    if (surface === 'chat') window.MIXChat.open({});
    if (X.preview()) { note(X.T().prev); return true; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { note(t().unsupported); return true; }
    X.idleStop(); ending = false; done.clear(); hardStop = false; bookingShown = false; PACE.forEach(pn => { pn.sent = false; });
    engine = 'eleven'; elHeard = false; elT0 = Date.now(); setState('connecting');
    // ask for the microphone inside the click; the SDK opens its own stream right after
    try { const ms = await navigator.mediaDevices.getUserMedia({ audio: true }); ms.getTracks().forEach(tr => tr.stop()); }
    catch (_) { stop(true); note(t().denied); return true; }
    let C, j;
    try {
      convLang = pickLang(); greetLang = convLang || 'en';
      [C, j] = await Promise.all([
        loadSdk(),
        fetch('/api/eleven-session', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ page: location.href }).toString() })
          .then(async r => { const b = await r.json().catch(() => ({})); if (!r.ok || (!b.token && !b.signedUrl)) throw new Error('session ' + r.status); return b; })
      ]);
    } catch (e) { console.warn('Mia (ElevenLabs)', e); return false; }
    if (state === 'off') return true;
    maxS = j.maxSeconds || 300; miamiWx = j.weather || '';
    const G = GREET11[greetLang] || GREET11.en;
    const fn = (X.data.name || '').trim().split(/\s+/)[0];
    const firstMessage = fn ? G.named.replace('{n}', fn) : (X.hist.some(h => h.startsWith('Visitor: ')) ? G.again : (Array.isArray(G.fresh) ? G.fresh[Math.floor(Math.random() * G.fresh.length)] : G.fresh));
    const opts = {
      overrides: { agent: { firstMessage, language: greetLang }, conversation: { maxDurationSeconds: maxS + 30 } },
      stripAudioTags: true,
      clientTools: {
        save_contact: a => {
          a = a || {};
          if (a.name && String(a.name).trim()) X.data.name = String(a.name).trim().slice(0, 80);
          const ph = cleanPhone(a.phone); if (ph) X.data.whatsapp = ph;
          const em = cleanEmail(a.email); if (em) X.data.email = em;
          if (a.business) X.hist.push('Visitor business (voice): ' + String(a.business).slice(0, 200));
          X.lead();
          return JSON.stringify({ saved: true, have_phone: !!X.data.whatsapp, have_email: !!X.data.email });
        },
        get_local_weather: async a => JSON.stringify({ weather: (await cityWeather(a && a.city)) || 'No live weather found: do not mention their weather, just ask how it is there.' }),
        show_booking_link: () => {
          if (!bookingShown) { aiBubble(BOOKING); bookingShown = true; X.hist.push('Miami iX: ' + BOOKING); }
          return JSON.stringify({ shown: true });
        }
      },
      onConnect: () => { if (state === 'off' || engine !== 'eleven') return; setState('live'); startedAt = Date.now(); clearInterval(timer); timer = setInterval(tick, 500); tick(); },
      onDisconnect: d => {
        // ElevenLabs dropped the call before Mia said anything (no credits, agent unavailable): switch to the backup voice right away
        if (engine === 'eleven' && state !== 'off' && !elHeard && Date.now() - elT0 < 20000 && !fbLock) {
          fbLock = true; conv = null; console.warn('Mia (ElevenLabs) dropped before speaking, using the backup voice', d);
          stop(true); startOpenAI(true); return;
        }
        if (engine !== 'eleven' || state !== 'live') return; // closed by us, or still connecting (handled below)
        conv = null; const why = d && d.reason;
        stop();
        if (why === 'error') { note(t().ended); return; }
        if (!bookingShown) { aiBubble(BOOKING); bookingShown = true; }
        note(hardStop ? t().limit : t().ended);
      },
      onMessage: m => {
        const role = m.role || (m.source === 'user' ? 'user' : 'agent');
        const tx = brand(String(m.message || '').trim());
        if (!tx) return;
        if (role === 'user') { if (!ODD_SCRIPT.test(tx)) X.msg(tx, 1); return; }
        elHeard = true;
        if (SYS_NOTE.test(tx)) return; // internal notes (e.g. "Portuguese detected, switching to...") never reach the chat
        const k = 'el' + (m.response_id || m.event_id) + '|' + tx;
        if (done.has(k)) return; done.add(k);
        aiBubble(tx); X.hist.push('Miami iX: ' + tx);
      },
      onModeChange: p => { speaking = !!(p && p.mode === 'speaking'); paint(); if (!speaking && hardStop && state !== 'off') finishCall(); },
      onError: (msg, ctx) => console.warn('Mia (ElevenLabs)', msg, ctx || '')
    };
    let c = null;
    try {
      if (!j.token) throw new Error('no token');
      c = await C.Conversation.startSession(Object.assign({ conversationToken: j.token, connectionType: 'webrtc' }, opts));
    } catch (e1) {
      console.warn('Mia (ElevenLabs webrtc)', e1);
      if (state === 'off') return true;
      try {
        if (!j.signedUrl) throw e1;
        c = await C.Conversation.startSession(Object.assign({ signedUrl: j.signedUrl, connectionType: 'websocket' }, opts));
      } catch (e2) {
        console.warn('Mia (ElevenLabs websocket)', e2);
        if (state === 'live') { stop(); note(t().ended); return true; }
        return false;
      }
    }
    if (state === 'off' || engine !== 'eleven') { try { c.endSession(); } catch (_) {} return true; }
    conv = c;
    // ElevenLabs can also hang (stuck reconnecting) without dropping: if Mia hasn't said her greeting in 8 s, use the backup voice
    setTimeout(() => {
      if (engine !== 'eleven' || conv !== c || elHeard || state === 'off' || fbLock) return;
      fbLock = true; console.warn('Mia (ElevenLabs) silent for 8 s, using the backup voice');
      conv = null; stop(true); try { c.endSession(); } catch (_) {}
      startOpenAI(true);
    }, Math.max(1000, 8000 - (Date.now() - elT0)));
    if (state === 'connecting') { setState('live'); startedAt = Date.now(); clearInterval(timer); timer = setInterval(tick, 500); tick(); }
    try { conv.sendContextualUpdate(contextText()); } catch (_) {}
    return true;
  }

  async function start(o) {
    if (state !== 'off') return;
    surface = o && o.stage ? 'stage' : 'chat'; fbLock = false;
    // 30/11/2026: ElevenLabs out of credits and Marcos chose the backup voice: go straight to it (no waiting). Set ELEVEN_ON = true to bring Mia's own voice back.
    if (!ELEVEN_ON) { fbLock = true; await startOpenAI(true); return; }
    let handled = true;
    try { handled = await startEleven(); } catch (e) { console.warn('Mia (ElevenLabs)', e); handled = false; }
    if (handled || fbLock) return;
    fbLock = true;
    // ElevenLabs unavailable (key missing, SDK blocked, network): keep Mia talking with the OpenAI voice
    stop(true); await startOpenAI(true);
  }

  function stop(silent) {
    const was = state;
    setState('off'); speaking = false; ending = false;
    if (conv) { const c = conv; conv = null; try { c.endSession(); } catch (_) {} }
    engine = null;
    clearInterval(timer); timer = null;
    try { if (dc) dc.close(); } catch (_) {} dc = null;
    try { if (pc) pc.close(); } catch (_) {} pc = null;
    if (stream) stream.getTracks().forEach(tr => tr.stop()); stream = null;
    if (audio) { audio.srcObject = null; audio.remove(); audio = null; }
    if (!silent && was === 'live') X.lead();
  }

  // while a call is live, typed messages go to Mia instead of the text agent
  form.addEventListener('submit', e => {
    if (state !== 'live') return;
    e.preventDefault(); e.stopImmediatePropagation();
    const inp = document.getElementById('cw-i'); const v = inp.value.trim(); if (!v) return;
    inp.value = ''; X.msg(v.slice(0, 1000), 1);
    if (engine === 'eleven') { try { if (conv) conv.sendUserMessage(v.slice(0, 1000)); } catch (_) {} return; }
    onUserText(v);
    send({ type: 'conversation.item.create', item: { type: 'message', role: 'user', content: [{ type: 'input_text', text: v.slice(0, 1000) }] } });
    active = true; send({ type: 'response.create' });
  }, true);
  mic.addEventListener('click', () => { state === 'off' ? start({}) : (stop(), note(t().ended)); });
  // warm up the ElevenLabs SDK when the visitor gets close to the mic button (it only loads once)
  ['pointerenter', 'touchstart', 'focus'].forEach(ev => mic.addEventListener(ev, () => { loadSdk().catch(() => {}); }, { once: true, passive: true }));
  endBtn.addEventListener('click', () => { stop(); note(t().ended); });
  // closing the chat panel ends the call
  new MutationObserver(() => { if (surface === 'chat' && !X.box.classList.contains('open') && state !== 'off') { stop(); } }).observe(X.box, { attributes: true, attributeFilter: ['class'] });
  addEventListener('pagehide', () => stop(true));
  function levels() { if (conv) { try { return { out: conv.getOutputVolume() || 0, inp: conv.getInputVolume() || 0 }; } catch (_) {} } return null; }
  window.MIXChat.voice = { start, stop, latency: lat, levels, warm: () => loadSdk().catch(() => {}), get state() { return state; }, get speaking() { return speaking; } };
  emit();
})();
