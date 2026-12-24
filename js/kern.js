// Gedeelde basis voor het bord en het beheer: datums, planning en gegevens.
// Met ?demo achter het adres draait alles op voorbeeldgegevens in deze browser, zonder inloggen.
(function () {
  const z = n => String(n).padStart(2, "0");
  const key = d => d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate());
  const at = k => new Date(k + "T12:00");
  const today = () => key(new Date());
  const addDays = (k, n) => { const d = at(k); d.setDate(d.getDate() + n); return key(d); };
  const dow = k => at(k).getDay();
  const monday = k => addDays(k, -((dow(k) + 6) % 7));
  const week = k => { const m = monday(k); return [0, 1, 2, 3, 4, 5, 6].map(i => addDays(m, i)); };
  const DAYS = ["zondag", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag"];
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const dayName = k => cap(DAYS[dow(k)]);
  const nice = k => at(k).toLocaleDateString("nl-NL", { day: "numeric", month: "long" });
  const hm = t => t ? String(t).slice(0, 5) : "";
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const PARTS = [{ id: "ochtend", n: "Ochtend" }, { id: "middag", n: "Middag" }, { id: "avond", n: "Avond" }];

  const GEVOEL = [...PARTS, { id: "dag", n: "Hele dag" }];      // hiervoor kan hij een gezichtje kiezen

  const TEXTS = {
    aqrest: "Nog niet alles in het aquarium is klaar. Dit moet nog:",
    aquarium: "Alles in het aquarium is klaar! Schuif nu je magneet naar klaar.",
    klaar: "Goed gedaan, {naam}!\nTop, {naam}!\nLekker bezig, {naam}!\nDat heb je mooi gedaan, {naam}!",
    alles: "Alles van vandaag is klaar. Wat goed, {naam}!",
    vraag: "Hoe voel je je {dagdeel}?",
    vraagdag: "Hoe was je hele dag?",
    noteer: "Iets erbij schrijven",
    verhaal: "Wat wil je kwijt over deze dag?",
    terugzet: "Wil je deze magneet terugzetten?",
    meelezen: "Wie jou helpt, kan dit ook lezen.",
    herinner: "Hoi {naam}! Er staat nog iets op je planbord.",      // zelfde standaardtekst als in pb_send_reminder
    gevoelmeld: "Hoi {naam}! Vul je nog in hoe je je voelt?",      // ook in pb_send_reminder
    vertel: "Hoi {naam}! Dit moet je nog doen.",
    vertelklaar: "Hoi {naam}! Tot nu toe is alles klaar. Goed zo!",
    belknop: "Zal ik je helpen onthouden wat je nog moet doen?",
    belgeluid: "Wil je mijn stem als meldingsgeluid?",
    blij: "Fijn dat het goed gaat!",
    gaat: "Oké. Dank je wel dat je het laat weten.",
    boos: "Dat is vervelend. Dat mag. Wil je er met iemand over praten?"
  };
  // "23 december, 14:39"
  const wanneer = at => at ? new Date(at).toLocaleDateString("nl-NL", { day: "numeric", month: "long" }) + ", " + new Date(at).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" }) : "";
  const text = (S, k) => ((S.settings.texts || {})[k] || TEXTS[k]).replaceAll("{naam}", S.settings.kid_name || "kanjer");
  const compliment = S => { const r = text(S, "klaar").split("\n").filter(x => x.trim()); return r[Math.floor(Math.random() * r.length)]; };

  // ---------- Planning ----------
  function occurs(it, day) {
    if ((it.skip || []).includes(day)) return false;
    if (it.day) return it.day === day;
    return (it.days || []).includes(dow(day)) && day >= it.from_day && (!it.until_day || day <= it.until_day);
  }
  const itemsOn = (S, day, part) => S.items.filter(i => occurs(i, day) && (!part || i.part === part))
    .sort((a, b) => PARTS.findIndex(p => p.id === a.part) - PARTS.findIndex(p => p.id === b.part)
      || a.sort - b.sort || (hm(a.at) || "99").localeCompare(hm(b.at) || "99") || String(a.created_at).localeCompare(String(b.created_at)));
  const isDone = (S, it, day) => S.done.has(it.id + "|" + day);
  const picto = (S, it) => S.pictos.find(p => p.id === it.picto_id) || null;
  const label = (S, it) => { const p = picto(S, it); return p ? p.name : it.note; };
  function nowPart(S, d = new Date()) {
    const t = z(d.getHours()) + ":" + z(d.getMinutes()), s = S.settings;
    return t >= hm(s.avond || "17:30") || t < hm(s.ochtend || "06:00") ? "avond" : t >= hm(s.middag || "12:00") ? "middag" : "ochtend";
  }

  // ---------- Gegevens: Supabase ----------
  const DEMO = new URLSearchParams(location.search).has("demo");
  const cfg = window.PB_CONFIG || {};
  const sb = DEMO || !window.supabase ? null : window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_KEY);
  const ok = r => { if (r.error) throw r.error; return r.data; };

  let kijkt = false;      // meekijker: alleen lezen, en geen toegang tot het aquarium zelf
  const live = {
    async me() {
      const { data } = await sb.auth.getSession();
      if (!data.session) return null;
      const me = ok(await sb.rpc("aq_me"))[0];
      if (!me) { const n = ok(await sb.rpc("pb_viewer")); kijkt = !!n; return { mag: false, kijker: kijkt, name: n || "" }; }
      kijkt = false;
      return { name: me.name, beheer: me.role === "beheer", mag: ok(await sb.rpc("pb_may")) };
    },
    login: async (email, password) => ok(await sb.auth.signInWithPassword({ email, password })),
    logout: () => sb.auth.signOut(),
    // Meekijkers beheren: list, save of remove
    kijkers: async body => {
      const { data, error } = await sb.functions.invoke("pb-viewers", { body });
      if (error) { let m; try { m = (await error.context.json()).error; } catch (e) {} throw new Error(m || "geen verbinding"); }
      return data;
    },
    // Roept f aan zodra er op een ander apparaat iets verandert (en na opnieuw verbinden)
    async volg(f) {
      let t; const straks = () => { clearTimeout(t); t = setTimeout(f, 150); };
      const { data } = await sb.auth.getSession();
      if (data.session) await sb.realtime.setAuth(data.session.access_token);
      const k = sb.channel("planbord");
      for (const table of ["pb_settings", "pb_pictos", "pb_items", "pb_done", "pb_moods", "pb_notes", "pb_days", "aq_completions"]) k.on("postgres_changes", { event: "*", schema: "public", table }, straks);
      k.subscribe(s => { if (s === "SUBSCRIBED") straks(); });
    },
    async load(from, to) {
      const [st, pi, it, dn, mo, da, aq, ml, tk, no] = (await Promise.all([
        sb.from("pb_settings").select("*").eq("id", 1).single(),
        sb.from("pb_pictos").select("*").order("sort").order("name"),
        sb.from("pb_items").select("*").or(`day.is.null,and(day.gte.${from},day.lte.${to})`),
        sb.from("pb_done").select("item_id,day,done_at,done_by").gte("day", from).lte("day", to),
        sb.from("pb_moods").select("day,part,mood,set_at").gte("day", from).lte("day", to),
        sb.from("pb_days").select("*").gte("day", from).lte("day", to),
        kijkt ? sb.rpc("pb_aq_done", { p_from: from, p_to: to }) : sb.from("aq_completions").select("task_id,done_on,done_at,done_by_name,prev_due,prev_override").gte("done_on", from).lte("done_on", to),
        sb.from("pb_mood_log").select("day,part,mood,set_at,set_by").gte("day", from).lte("day", to).order("set_at"),   // alleen beheer krijgt hier iets terug
        kijkt ? sb.rpc("pb_aq_tasks") : sb.from("aq_tasks").select("id,title,kind,days,due_date,due_override,created_at").eq("active", true),
        sb.from("pb_notes").select("day,part,note,set_at,set_by").gte("day", from).lte("day", to)
      ])).map(ok);
      return pack(st, pi, it, dn, mo, da, aq, ml, tk, no);
    },
    toggle: async (item, day, on) => ok(await sb.rpc("pb_toggle", { p_item: item, p_day: day, p_done: on })),
    mood: async (day, mood, part) => ok(await sb.rpc("pb_mood", { p_day: day, p_mood: mood, p_part: part || "dag" })),
    bewaarMelding: async sub => ok(await sb.rpc("pb_save_sub", { p_sub: sub })),
    aantalMeldingen: async () => ok(await sb.rpc("pb_push_count")),
    testMelding: async () => ok(await sb.rpc("pb_remind_test")),
    note: async (day, part, note) => ok(await sb.rpc("pb_note", { p_day: day, p_part: part, p_note: note })),
    move: async (item, day, to, part, at, mode) => ok(await sb.rpc("pb_move", { p_item: item, p_day: day, p_to: to, p_part: part, p_at: at, p_mode: mode })),
    editDay: async (item, day, row) => ok(await sb.rpc("pb_edit_day", { p_item: item, p_day: day, p_row: row })),
    async save(table, row, match) {
      const t = sb.from("pb_" + table);
      return ok(await (match ? t.update(row).match(match).select() : t.upsert(row).select()));
    },
    del: async (table, match) => ok(await sb.from("pb_" + table).delete().match(match))
  };
  // Is dit in de aquarium-app klaar op die dag? Geeft het laatste vinkje terug, of null.
  function aqKlaar(taak, dag, aq, taken) {
    const op = aq.filter(c => c.done_on === dag), laatste = l => l.reduce((x, y) => x.done_at > y.done_at ? x : y);
    if (taak !== "alles") { const l = op.filter(c => c.task_id === taak); return l.length ? laatste(l) : null; }
    const moet = aqMoet(dag, aq, taken);
    return op.length && moet.every(t => op.some(c => c.task_id === t.id)) ? laatste(op) : null;
  }
  // Wat staat er in de aquarium-app op die dag?
  function aqMoet(dag, aq, taken) {
    return taken.filter(t => t.created_at.slice(0, 10) <= dag && (t.kind === "interval"
      ? (t.due_override || t.due_date || "9999") <= dag || aq.some(c => c.task_id === t.id && c.done_on > dag && (c.prev_override || c.prev_due || "9999") <= dag)   // stond die dag nog open
      : (t.days || []).includes(dow(dag))));
  }
  function pack(settings, pictos, items, done, moods, days, aq, log, taken = [], notes = []) {
    const set = new Set(), info = {};   // info: wanneer en door wie afgevinkt (bij twee keer telt de eerste)
    const klaar = (k, at, by) => { set.add(k); if (at && (!info[k] || at < info[k].at)) info[k] = { at, by }; };
    for (const d of done) klaar(d.item_id + "|" + d.day, d.done_at, d.done_by);
    // Het bord kijkt alleen mee met de aquarium-app en vinkt daar nooit iets af.
    // "zie:<taak>" of "zie:alles" = de magneet gaat vanzelf naar klaar; "zelf:alles" = hij wordt aangewezen en Jayden schuift zelf
    const auto = {}, roep = {};
    for (const i of items) if (i.aq_task) for (const d of new Set(aq.map(c => c.done_on))) {
      const c = aqKlaar(i.aq_task.replace(/^(zie|zelf):/, ""), d, aq, taken);
      if (c && i.aq_task.startsWith("zelf:")) roep[i.id + "|" + d] = 1;
      else if (c) { klaar(i.id + "|" + d, c.done_at, c.done_by_name); auto[i.id + "|" + d] = 1; }
    }
    return { settings, pictos, items, done: set, info, auto, roep, log, notes: Object.fromEntries(notes.map(n => [n.day + "|" + n.part, n])), aqDag: today(), aqOpen: aqMoet(today(), aq, taken).filter(t => !aq.some(c => c.task_id === t.id && c.done_on === today())).map(t => ({ id: t.id, title: t.title })), moods: Object.fromEntries(moods.map(m => [m.day + "|" + (m.part || "dag"), m.mood])), moodAt: Object.fromEntries(moods.map(m => [m.day + "|" + (m.part || "dag"), m.set_at])), titles: Object.fromEntries(days.map(d => [d.day, d.title])) };
  }

  // ---------- Gegevens: voorbeeld ----------
  const demo = (() => {
    const K = "pb-demo-1", id = () => "d" + Math.random().toString(36).slice(2, 10);
    const names = [["Vissen voeren", "vissen"], ["Douchen", "douchen"], ["Huiswerk", "huiswerk"], ["Tas inpakken", "tas"], ["Scouting", "scouting"], ["School", "school"], ["Tanden poetsen", "tanden"], ["Aankleden", "aankleden"], ["Eten", "eten"], ["Slapen", "slapen"], ["Opruimen", "opruimen"], ["Buiten spelen", "buiten"], ["Gamen", "gamen", "duim"], ["Bezoek", "bezoek", "samen"], ["Op pad", "auto", "duim"], ["Feest", "feest"]];
    function fresh() {
      const m = monday(today()), all = [0, 1, 2, 3, 4, 5, 6];
      const it = (p, part, o) => ({ id: id(), picto_id: p, note: null, part, at: null, day: null, days: null, from_day: addDays(m, -14), until_day: null, skip: [], tick: true, aq_task: null, sort: 0, created_at: new Date().toISOString(), ...o });
      const items = [it("aankleden", "ochtend", { days: all }), it("tanden", "ochtend", { days: all, sort: 1 }), it("vissen", "middag", { days: all }), it("huiswerk", "middag", { days: [2, 4], at: "15:30" }),
        it("scouting", "avond", { days: [2], at: "19:00" }), it("douchen", "avond", { days: [1, 3, 4, 6] }), it("bezoek", "middag", { day: addDays(m, 2), tick: false, note: "Oma komt" }), it(null, "middag", { day: addDays(m, 4), tick: false, note: "taart bakken" }), it("tas", "avond", { days: [1, 4] })];
      const done = []; for (const i of items) for (const d of week(m)) if (i.tick && d < today() && occurs(i, d)) done.push({ item_id: i.id, day: d });
      return { settings: { kid_name: "kanjer", ochtend: "06:00", middag: "12:00", avond: "17:30", remind_on: true, remind_mood: true, speak_on: true, remind_at: "18:34", texts: {} }, pictos: names.map(([name, art, scene], i) => ({ id: art, name, art, emoji: null, image: null, scene: scene || art, sort: i, active: true })), items, done, moods: [], days: [{ day: addDays(m, 5), title: "Feestdag" }] };
    }
    let D; try { D = JSON.parse(localStorage.getItem(K)); } catch (e) {}
    D = D || fresh();
    const put = () => localStorage.setItem(K, JSON.stringify(D));
    const hit = (r, m) => Object.entries(m).every(([k, v]) => r[k] === v);
    return {
      me: async () => new URLSearchParams(location.search).has("kijk") ? { name: "Meekijker", kijker: true, mag: false } : { name: "Voorbeeld", beheer: true, mag: true },
      kijkers: async b => { D.kijkers ||= []; if (b.action !== "list") D.kijkers = D.kijkers.filter(x => x.email !== b.email); if (b.action === "save") D.kijkers.push({ email: b.email, name: b.name }); put(); return { viewers: D.kijkers }; }, login: async () => {}, volg: async () => {}, bewaarMelding: async () => {}, aantalMeldingen: async () => 1, testMelding: async () => {}, logout: async () => { localStorage.removeItem(K); },
      load: async () => { const c = structuredClone(D); return pack(c.settings, c.pictos, c.items, c.done, c.moods, c.days, [], c.log || [], [], c.notes || []); },
      note: async (day, part, note) => { D.notes = (D.notes || []).filter(x => x.day !== day || x.part !== part); if (note) D.notes.push({ day, part, note, set_at: new Date().toISOString(), set_by: D.settings.kid_name }); put(); },
      toggle: async (item_id, day, on) => { D.done = D.done.filter(x => !hit(x, { item_id, day })); if (on) D.done.push({ item_id, day, done_at: new Date().toISOString(), done_by: D.settings.kid_name }); put(); },
      mood: async (day, mood, part) => { D.moods = D.moods.filter(x => x.day !== day || (x.part || "dag") !== part); if (mood) D.moods.push({ day, part, mood, set_at: new Date().toISOString() }); (D.log ||= []).push({ day, part, mood, set_at: new Date().toISOString(), set_by: D.settings.kid_name }); put(); },
      async move(item, day, to, part, at, mode) {      // vereenvoudigd: het echte werk doet pb_move in de database
        const i = D.items.find(x => x.id === item), los = { ...i, id: id(), part, at };
        if (i.day) Object.assign(i, { day: to, from_day: to, part, at });
        else if (mode === "alles" || (mode === "dag" && day === to && i.days.length === 1)) Object.assign(i, { part, at });
        else if (mode === "keer") { D.items.push({ ...los, day: to, days: null, from_day: to, skip: [] }); i.skip = [...(i.skip || []), day]; }
        else { D.items.push({ ...los, days: [dow(to)], from_day: to }); i.days = i.days.filter(n => n !== dow(day)); }
        put();
      },
      async editDay(item, day, row) {
        const i = D.items.find(x => x.id === item); i.skip = [...(i.skip || []), day];
        D.items.push({ ...i, ...row, id: id(), days: null, from_day: row.day, until_day: null, skip: [] }); put();
      },
      async save(t, row, match) {
        if (t === "settings") Object.assign(D.settings, row);
        else if (match) D[t].filter(r => hit(r, match)).forEach(r => Object.assign(r, row));
        else for (const r of [row].flat()) { const k = t === "days" ? "day" : "id", o = r[k] && D[t].find(x => x[k] === r[k]); o ? Object.assign(o, r) : D[t].push({ id: id(), active: true, skip: [], sort: 99, from_day: today(), created_at: new Date().toISOString(), ...r }); }
        put();
      },
      del: async (t, m) => { D[t] = D[t].filter(r => !hit(r, m)); put(); }
    };
  })();

  // ---------- Inloggen (zelfde scherm op beide pagina's) ----------
  // Geeft de gebruiker terug, of null als het inlogscherm getoond wordt.
  async function gate(needAdmin, start) {
    const box = document.querySelector("#login"), err = m => box.querySelector(".err").textContent = m || "";
    const show = m => { box.hidden = false; err(m); return null; };
    box.onsubmit = async e => {
      e.preventDefault(); err(""); const b = box.querySelector("button"); b.disabled = true;
      try { await PB.db.login(box.mail.value.trim().toLowerCase(), box.pw.value); box.pw.value = ""; box.hidden = true; start(); }
      catch (x) { err(x.status === 400 ? "Dat klopt niet. Kijk je e-mail en wachtwoord nog eens na." : "Geen verbinding. Probeer het zo nog eens."); }
      b.disabled = false;
    };
    if (!DEMO && !sb) return show("De app kan nu niet laden. Heb je internet?");
    let me; try { me = await PB.db.me(); } catch (e) { return { offline: true }; }
    if (!me) return show();
    if (needAdmin ? !me.beheer && !me.kijker : !me.mag) return show(needAdmin ? "Dit account is geen beheerder." : me.kijker ? "Jij kijkt mee via de beheerpagina." : "Dit bord hoort bij een ander account.");
    box.hidden = true; return me;
  }

  // ---------- Meldingen ----------
  // "aan", "uit" (kan nog aan), "geblokkeerd" of "niet" (kan hier niet, op een iPhone eerst op het beginscherm zetten)
  async function meldStand() {
    if (DEMO) return new URLSearchParams(location.search).get("bel") || "niet";
    if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window) || !cfg.VAPID_PUBLIC_KEY) return "niet";
    if (Notification.permission === "denied") return "geblokkeerd";
    const reg = await navigator.serviceWorker.getRegistration(), sub = reg && await reg.pushManager.getSubscription();
    if (sub && Notification.permission === "granted") { await PB.db.bewaarMelding(sub.toJSON()); return "aan"; }
    return "uit";
  }
  async function meldAan() {
    if (DEMO) return true;
    if (await Notification.requestPermission() !== "granted") return false;
    const s = cfg.VAPID_PUBLIC_KEY.replace(/-/g, "+").replace(/_/g, "/"), reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(s + "=".repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0)) });
    await PB.db.bewaarMelding(sub.toJSON()); return true;
  }

  function toast(m) {
    let t = document.querySelector(".toast"); if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.append(t); }
    t.textContent = m; t.classList.add("on"); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove("on"), 3200);
  }

  window.PB = { today, addDays, dow, monday, week, DAYS, cap, dayName, nice, hm, esc, PARTS, GEVOEL, TEXTS, text, wanneer, compliment, occurs, itemsOn, isDone, picto, label, nowPart, DEMO, db: DEMO ? demo : live, gate, toast, meldStand, meldAan };
})();
