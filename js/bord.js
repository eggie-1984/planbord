// Het bord: magneten van ✗ naar ✓ schuiven (slepen of tikken), stemming kiezen, vandaag of hele week.
{
const $ = s => document.querySelector(s);
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem("pb-" + k)) ?? d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem("pb-" + k, JSON.stringify(v)); } catch (e) {} } };
let S = null, day = PB.today(), seenToday = day, view = matchMedia("(min-width:900px)").matches ? "week" : "dag", busy = false, wachtrij = PB.DEMO ? [] : store.get("wachtrij", []);
const X = '<svg viewBox="0 0 24 24" stroke="#c93f33" role="img" aria-label="Nog doen"><path d="M6 6l12 12M18 6L6 18"/></svg>', V = '<svg viewBox="0 0 24 24" stroke="#1f5fae" role="img" aria-label="Klaar"><path d="M4 13l5 6L20 4"/></svg>';

// ---------- Geluid (zacht, en uit te zetten) ----------
let ac, geluid = store.get("geluid", true);
function toon(...n) {
  if (!geluid) return;
  try {
    ac = ac || new AudioContext(); ac.resume();
    n.forEach(([f, t, d]) => { const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + t; o.type = "sine"; o.frequency.value = f; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(.12, s + .01); g.gain.exponentialRampToValueAtTime(.001, s + d); o.connect(g).connect(ac.destination); o.start(s); o.stop(s + d); });
  } catch (e) {}
}
const KLIK = [[190, 0, .07], [880, .015, .05]], TING = [[523, 0, .25], [659, .12, .25], [784, .24, .4]];
function geluidKnop() {
  const b = $("#geluid"); b.setAttribute("aria-label", geluid ? "Geluid uitzetten" : "Geluid aanzetten");
  b.innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/>${geluid ? '<path d="M16 9q2 3 0 6M18.5 6.5q4 5.5 0 11"/>' : '<path d="M17 9.5l5 5M22 9.5l-5 5"/>'}</svg>`;
}

// ---------- Laden en bewaren ----------
let boekDagen = 28;                 // zo ver terug laat het dagboek zien
let stand = 0, gemist = false;      // stand telt elke eigen verplaatsing, gemist = er kwam iets binnen terwijl we bezig waren
const inhalen = () => { if (gemist && !busy && !g) load(); };
async function load() {
  if (busy || g) { gemist = true; return; }
  gemist = false;
  const w = PB.week(day), t = PB.today(), terug = view === "boek" ? PB.addDays(t, 1 - boekDagen) : t, from = w[0] < terug ? w[0] : terug, to = w[6] > t ? w[6] : t;
  await stuur();
  const begin = stand;
  try {
    const n = await PB.db.load(from, to);
    if (busy || g || begin !== stand) { gemist = true; setTimeout(inhalen); return; }   // ondertussen iets versleept: dit is een oude stand
    S = n; store.set("cache", { ...S, done: [...S.done] });
  } catch (e) {
    if (!S) { const c = store.get("cache"); if (c) S = { ...c, done: new Set(c.done) }; }
    if (!S) { $("#hoi").textContent = "Er is nu geen internet. Probeer het zo nog eens."; return; }
  }
  for (const q of wachtrij) pas(q);
  const oud = new Map([...document.querySelectorAll(".mag")].map(b => [b.dataset.id + b.dataset.day, [b.getAttribute("aria-pressed"), b.getBoundingClientRect()]]));
  render();
  // Door iemand anders verschoven: laat de magneet zien schuiven in plaats van verspringen
  if (!rust()) for (const b of document.querySelectorAll(".mag")) {
    const v = oud.get(b.dataset.id + b.dataset.day); if (!v || v[0] === b.getAttribute("aria-pressed")) continue;
    const z = b.getBoundingClientRect(); b.animate([{ transform: `translate(${v[1].left - z.left}px,${v[1].top - z.top}px)` }, { transform: "none" }], { duration: 450, easing: "ease-in-out" });
  }
}
const pas = q => { if (q.note !== undefined) { const k = q.day + "|" + q.part; S.notes ||= {}; if (q.note) S.notes[k] = { note: q.note, set_at: new Date().toISOString() }; else delete S.notes[k]; } else if (q.mood !== undefined) { const k = q.day + "|" + (q.part || "dag"); (S.moodAt ||= {})[k] = new Date().toISOString(); if (q.mood) S.moods[k] = q.mood; else delete S.moods[k]; } else S.done[q.on ? "add" : "delete"](q.item + "|" + q.day); };
// Zonder internet blijft de magneet gewoon hangen; het bewaren gebeurt zodra het weer kan.
let bezig = null;
const stuur = () => bezig = bezig || (async () => {
  while (wachtrij.length) {
    const q = wachtrij[0];
    try { q.note !== undefined ? await PB.db.note(q.day, q.part, q.note) : q.mood !== undefined ? await PB.db.mood(q.day, q.mood, q.part) : await PB.db.toggle(q.item, q.day, q.on); }
    catch (e) { if (e.code !== "P0001") break; PB.toast(e.message); }   // P0001 = onze eigen regel zei nee; al het andere proberen we later opnieuw
    wachtrij.shift(); store.set("wachtrij", wachtrij);
  }
})().finally(() => { bezig = null; });
function bewaar(q) { stand++; wachtrij.push(q); pas(q); if (!PB.DEMO) store.set("wachtrij", wachtrij); return stuur(); }

// ---------- Tekenen ----------
function magneet(it, d) {
  const p = PB.picto(S, it), klaar = PB.isDone(S, it, d), n = PB.label(S, it);
  if (!it.tick) return `<div class="info">${p ? `<span class="schijf">${PBPic.inner(p)}</span>` : ""}<span>${p ? `<b>${PB.esc(p.name)}</b>` : ""}${it.note ? `<span class="stift">${PB.esc(it.note)}</span>` : ""}${it.at ? `<small> ${PB.hm(it.at)}</small>` : ""}</span></div>`;
  const wijs = !klaar && d === PB.today() && it === volgende()[0];
  return `<div class="rij${klaar ? " klaar" : ""}"><span class="plek"></span><button class="mag${wijs ? " nudge" : ""}" data-id="${it.id}" data-day="${d}" aria-pressed="${klaar}" aria-label="${PB.esc(n)}${it.note && p ? ", " + PB.esc(it.note) : ""}: ${klaar ? "klaar" : "nog doen"}"><span class="schijf">${p ? PBPic.inner(p) : `<span class="stift">${PB.esc(it.note.slice(0, 1))}</span>`}</span><em>${PB.esc(n)}</em>${it.note && p ? `<span class="stift" style="font-size:18px">${PB.esc(it.note)}</span>` : ""}${it.at ? `<small>${PB.hm(it.at)}</small>` : ""}</button></div>`;
}
function volgende() {
  const t = PB.today(), nu = PB.PARTS.findIndex(p => p.id === PB.nowPart(S));
  const open = PB.itemsOn(S, t).filter(i => i.tick && !PB.isDone(S, i, t));
  const idx = i => PB.PARTS.findIndex(p => p.id === i.part);
  const eerst = open.filter(i => S.roep?.[i.id + "|" + t]);      // aquarium klaar: deze magneet is nu aan de beurt
  if (eerst.length) return [...eerst, ...open.filter(i => !eerst.includes(i))];
  return [...open.filter(i => idx(i) === nu), ...open.filter(i => idx(i) > nu), ...open.filter(i => idx(i) < nu)];
}
// Weekweergave: het gezichtje van de hele dag staat bij de datum, dat van een dagdeel in dat dagdeel
function mini(d, deel, tekst) {
  if (view !== "week") return "";
  const k = S.moods[d + "|" + deel], n = S.notes?.[d + "|" + deel]; if (!k && !n) return "";
  const in_ = `${tekst ? `<span>${tekst}</span>` : ""}${k ? PBPic.mood(k) : ""}<b>${k ? PBPic.MOODS[k].n : "Tekst"}</b>`;
  // Schreef hij er iets bij, dan is het een knop met een potloodje die de tekst laat zien
  return n ? `<button class="minimood" data-lees="${deel}" data-dag="${d}" aria-haspopup="dialog">${in_}<svg class="pen" viewBox="0 0 24 24" role="img" aria-label="Lees wat je schreef"><path d="M4 20l1-5L16 4l4 4L9 19z"/></svg></button>` : `<div class="minimood">${in_}</div>`;
}
function kop(d) {
  const t = d === PB.today();
  return `<div class="kop${t ? " vandaag" : ""}" data-kop="${d}">${S.titles[d] ? `<div class="stift">${PB.esc(S.titles[d])}</div>` : ""}<div>${view === "week" ? `<button class="naam" data-open="${d}">${PB.dayName(d)}</button>` : `<h2 class="naam">${PB.dayName(d)}</h2>`}<div class="datum">${t && view === "dag" ? "Vandaag, " : ""}${PB.nice(d)}</div></div>${mini(d, "dag", "Dag:")}<div class="kv">${X}${V}</div></div>`;
}
// De drie gezichtjes onder een dagdeel. Een dagdeel dat nog moet komen kan hij nog niet kiezen.
function gevoel(d, p, i) {
  const t = PB.today(); if (d > t || d < PB.addDays(t, -7)) return "";
  const n = S.notes?.[d + "|" + p.id]?.note, m = S.moods[d + "|" + p.id], heel = p.id === "dag", straks = d === t && i > PB.PARTS.findIndex(x => x.id === PB.nowPart(S));
  const vraag = heel ? (d === t ? PB.text(S, "vraagdag") : `Hoe was je hele ${PB.DAYS[PB.dow(d)]}?`) : d === t ? PB.text(S, "vraag").replaceAll("{dagdeel}", "van" + p.id) : `Hoe voelde je je op ${PB.DAYS[PB.dow(d)]}${p.id}?`;
  return `<div class="gevoel${straks ? " straks" : ""}${heel ? " heel" : ""}" data-gevoel="${p.id}"><h2>${PB.esc(vraag)}</h2><div class="${m ? "gekozen" : ""}">${Object.entries(PBPic.MOODS).map(([k, v]) => `<button data-mood="${k}" aria-pressed="${m === k}"${straks ? ' aria-disabled="true"' : ""}>${PBPic.mood(k)}${v.n}</button>`).join("")}</div>${m ? `<p>${PB.esc(PB.text(S, m))}</p>` : ""}${straks ? "" : `<button class="noteer" data-noteer>${n ? `<span class="stift">${PB.esc(n)}</span>` : `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-5L16 4l4 4L9 19z"/></svg>${PB.esc(PB.text(S, "noteer"))}`}</button>`}</div>`;
}
// Zijn dagboek: per dag zijn gevoel met wat hij erbij schreef, en ruimte voor een eigen verhaal
function boek() {
  const t = PB.today(); let h = "";
  for (let i = 0; i < boekDagen; i++) {
    const d = PB.addDays(t, -i), vn = S.notes?.[d + "|dagboek"], verhaal = vn?.note, mag = i <= 7;
    const regels = PB.GEVOEL.map(p => {
      const m = S.moods[d + "|" + p.id], o = S.notes?.[d + "|" + p.id], n = o?.note;
      return m || n ? `<li><span class="smoel">${m ? PBPic.mood(m) : ""}</span><div><b>${p.n}${m ? ": " + PBPic.MOODS[m].n : ""}</b>${m ? `<small>${PB.wanneer(S.moodAt?.[d + "|" + p.id])}</small>` : ""}${n ? `<p class="stift">${PB.esc(n)}</p><small>${PB.wanneer(o.set_at)}</small>` : ""}</div></li>` : "";
    }).join("");
    if (i > 1 && !regels && !verhaal) continue;      // vandaag en gisteren staan er altijd, zodat hij iets kan schrijven
    h += `<article class="blad"><h2>${i ? (i === 1 ? "Gisteren, " : "") : "Vandaag, "}${PB.DAYS[PB.dow(d)]} ${PB.nice(d)}</h2>${regels ? `<ul>${regels}</ul>` : ""}${verhaal ? `<p class="stift verhaal">${PB.esc(verhaal)}</p><small>${PB.wanneer(vn.set_at)}</small>` : ""}${mag ? `<button class="btn${verhaal || i ? " licht" : ""}" data-verhaal="${d}">${verhaal ? "Verder schrijven" : "Schrijven"}</button><button class="btn licht" data-pas="${d}">${regels ? "Gevoel aanpassen" : "Gevoel kiezen"}</button>` : ""}</article>`;
  }
  return `<div class="boek"><p class="meelezen">${PB.esc(PB.text(S, "meelezen"))}</p>${h}<button class="btn licht" data-eerder>Verder terug</button></div>`;
}
function render() {
  if (!S) return;
  $("#kBoek").setAttribute("aria-pressed", view === "boek");
  if (view === "boek") {
    $("#kDag").textContent = "Vandaag"; $("#kDag").setAttribute("aria-pressed", false); $("#kWeek").setAttribute("aria-pressed", false);
    document.body.dataset.deel = PB.nowPart(S);
    $("#kast").className = "kast dag"; $("#kast").innerHTML = boek(); zeg(); lucht(PB.nowPart(S)); return;
  }
  const t = PB.today(), deel = PB.nowPart(S), dagen = view === "week" ? PB.week(day) : [day];
  document.body.dataset.deel = deel;
  $("#kDag").textContent = day === t || view === "week" ? "Vandaag" : PB.dayName(day);
  $("#kDag").setAttribute("aria-pressed", view === "dag"); $("#kWeek").setAttribute("aria-pressed", view === "week");
  const old = $(".wit"), sx = old && old.dataset.v === view ? old.scrollLeft : null;
  let h = `<div class="zij"></div>${dagen.map(kop).join("")}`;
  PB.PARTS.forEach((p, i) => {
    h += `${i ? '<div class="bloem"></div>' : ""}<div class="zij${p.id === deel && dagen.includes(t) ? " nu-deel" : ""}"><span>${p.n}</span></div>` + dagen.map((d, j) => {
      const l = PB.itemsOn(S, d, p.id);
      return `<div class="cel${j ? "" : " eerst"}${d === t && p.id === deel ? " nu-vak" : ""}">${l.map(it => magneet(it, d)).join("") || (view === "dag" ? '<div class="leeg">Vrij</div>' : "")}${mini(d, p.id)}</div>`;
    }).join("");
    if (view === "dag") h += gevoel(day, p, i);
  });
  if (view === "dag") h += gevoel(day, PB.GEVOEL[3], -1);      // de hele dag: altijd te kiezen
  $("#kast").className = "kast " + view;
  $("#kast").innerHTML = `<div class="bord"><i class="hoek"></i><i class="hoek"></i><i class="hoek"></i><i class="hoek"></i><div class="wit" data-v="${view}">${h}</div></div>`;
  const wit = $(".wit");
  if (sx !== null) wit.scrollLeft = sx;
  else if (view === "week") { const k = $(`[data-kop="${day}"]`); if (k) wit.scrollLeft = k.offsetLeft - wit.offsetLeft - 32; }
  zeg(); lucht(deel);
}
function zeg() {
  const t = PB.today(), v = volgende(), alles = PB.itemsOn(S, t).filter(i => i.tick);
  const roept = v[0] && S.roep?.[v[0].id + "|" + t];
  $("#hoi").textContent = roept ? PB.text(S, "aquarium") : `Hoi ${S.settings.kid_name}! Het is ${PB.DAYS[PB.dow(t)]}${PB.nowPart(S)}.`;
  const nm = ["jongen", "robot"].map(k => (S.settings.texts || {})[k] || "");
  $("#namen").hidden = !nm.some(Boolean); $("#namen").innerHTML = nm.map(n => n ? `<b>${PB.esc(n)}</b>` : "<span></span>").join("");
  PBScene.vooruit(alles.map(i => PB.picto(S, i)?.scene));
  const idx = id => PB.PARTS.findIndex(p => p.id === id), nu = idx(PB.nowPart(S));
  const stuk = (it, i) => { const p = PB.picto(S, it), k = idx(it.part); return `<button data-ga="${it.id}">${roept && !i ? "Nu:" : k < nu ? "Nog open:" : k > nu || i ? "Straks:" : "Nu:"} ${p ? PBPic.inner(p) : ""}<b>${PB.esc(PB.label(S, it))}</b></button>`; };
  $("#nu").innerHTML = v.length ? v.slice(0, 2).map(stuk).join("") : `<span>${alles.length ? PB.esc(PB.text(S, "alles")) : "Vandaag hoef je niks af te vinken."}</span>`;
}
function lucht(deel) {
  const el = $("#lucht"); if (el.dataset.d === deel) return; el.dataset.d = deel;
  el.innerHTML = deel === "avond"
    ? `<path d="M905 34a38 38 0 1 0 40 50 34 34 0 0 1-40-50z" fill="#ffe9a8"/>` + [[80, 40], [190, 90], [300, 30], [420, 70], [530, 28], [640, 96], [700, 40], [780, 80], [980, 130], [850, 130]].map(([x, y], i) => `<circle class="ster" style="animation-delay:-${i * .5}s" cx="${x}" cy="${y}" r="${2 + i % 3}" fill="#fff"/>`).join("")
    : `<circle cx="${deel === "ochtend" ? 900 : 930}" cy="${deel === "ochtend" ? 160 : 60}" r="44" fill="#ffd34d"/><path d="M640 70q0-24 28-24 10-26 40-16 34-2 28 40z" fill="#fff" opacity=".85"/>`;
}
const maatjes = PBScene.duo($("#maatjes"));
$("#maatjes").onclick = () => { maatjes[Math.random() < .5 ? "zwaai" : "duim"](); toon([600, 0, .1], [900, .1, .12]); };

// ---------- Magneten verschuiven ----------
const rust = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
// Wat staat er vandaag nog open in de aquarium-app voor deze magneet?
function aqRest(it, d) {
  if (!it.aq_task || d !== PB.today() || S.aqDag !== d || PB.isDone(S, it, d)) return [];
  const wat = it.aq_task.replace(/^(zie|zelf):/, "");
  return (S.aqOpen || []).filter(x => wat === "alles" || x.id === wat);
}
// Herinnering: hij mag de magneet toch op klaar zetten, want soms gaat iets niet
const herinner = rest => venster(PB.text(S, "aqrest"), `<ul>${rest.map(x => `<li>${PB.esc(x.title)}</li>`).join("")}</ul><a class="btn" href="../aquarium/">Naar het aquarium</a><button class="btn licht" type="button" value="toch">Toch op klaar zetten</button><button class="btn licht" type="button" value="">Nog niet</button>`);
// Terugzetten gebeurt soms per ongeluk bij het scrollen, dus eerst vragen
const terugVraag = it => venster(PB.text(S, "terugzet"), `<ul><li>${PB.esc(PB.label(S, it))}</li></ul><button class="btn" type="button" value="">Nee, laat staan</button><button class="btn licht" type="button" value="terug">Ja, zet terug</button>`);
async function leesTekst(d, deel) {
  const m = S.moods[d + "|" + deel], n = S.notes?.[d + "|" + deel]; if (!n) return;
  const kop = `${PB.dayName(d)}, ${PB.GEVOEL.find(p => p.id === deel).n.toLowerCase()}`, mag = d >= PB.addDays(PB.today(), -7);
  const keus = await venster(kop, `${m ? `<div class="leesmood">${PBPic.mood(m)}<b>${PBPic.MOODS[m].n}</b></div>` : ""}<p class="stift leestekst">${PB.esc(n.note)}</p><small>${PB.wanneer(n.set_at)}</small><button class="btn" type="button" value="">Sluiten</button>${mag ? '<button class="btn licht" type="button" value="pas">Aanpassen</button>' : ""}`);
  if (keus) schrijf(d, deel, kop);
}
// Venster met knoppen: geeft de waarde van de gekozen knop, of "" als hij het wegklikt
function venster(kop, html) {
  return new Promise(klaar => {
    const el = document.createElement("dialog"); el.className = "herinner"; el.setAttribute("aria-labelledby", "hTekst");
    el.innerHTML = `<h2 id="hTekst">${PB.esc(kop)}</h2>${html}`;
    const weg = v => { el.close(); el.remove(); klaar(v); };      // meteen weg, niet wachten op het sluitbericht van de browser
    el.onclick = e => { const k = e.target.closest("button"); if (k) weg(k.value); };
    el.oncancel = e => { e.preventDefault(); weg(""); };
    document.body.append(el); el.showModal();
  });
}
async function schuif(b) {
  if (busy) return;
  const it = S.items.find(i => i.id === b.dataset.id), d = b.dataset.day, t = PB.today();
  if (d > t || d < PB.addDays(t, -7)) {
    b.style.transform = ""; b.classList.add("schud"); setTimeout(() => b.classList.remove("schud"), 450);
    PB.toast(d > t ? `Dat is pas op ${PB.DAYS[PB.dow(d)]}. Dan kun je hem verschuiven.` : "Deze dag is al voorbij."); return;
  }
  if (S.auto?.[it.id + "|" + d]) {     // klaar gezet door de aquarium-app: hier terugzetten zou meteen terugspringen
    b.style.transform = ""; b.classList.add("schud"); setTimeout(() => b.classList.remove("schud"), 450);
    PB.toast("Dit is klaar in de aquarium-app. Daar kun je het ook weer terugzetten."); return;
  }
  if (PB.isDone(S, it, d)) {
    b.style.transform = ""; busy = true; const terug = await terugVraag(it); busy = false;
    if (!terug) { inhalen(); b.focus({ preventScroll: true }); return; }
  }
  const rest = aqRest(it, d);
  if (rest.length) {
    b.style.transform = ""; busy = true; const toch = await herinner(rest); busy = false;
    if (!toch) { inhalen(); return; }
    b = $(`.mag[data-id="${it.id}"][data-day="${d}"]`); if (!b) return;
  }
  busy = true;
  const on = !PB.isDone(S, it, d), rij = b.closest(".rij"), a = b.getBoundingClientRect();
  b.style.transform = ""; b.classList.remove("nudge"); rij.classList.toggle("klaar", on); b.setAttribute("aria-pressed", on);
  const z = b.getBoundingClientRect(), dx = a.left - z.left, dy = a.top - z.top;
  b.classList.add("vast");
  if (!rust()) await b.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: `translate(${dx * .4}px,${dy * .4 - 16}px)`, offset: .55 }, { transform: "none" }], { duration: Math.abs(dx) > 30 ? 380 : 160, easing: "ease-in-out" }).finished.catch(() => {});
  b.classList.remove("vast"); toon(...KLIK); navigator.vibrate?.(20);
  const klaarmet = bewaar({ item: it.id, day: d, on });
  if (on) {
    const p = PB.picto(S, it), open = PB.itemsOn(S, d).some(i => i.tick && !PB.isDone(S, i, d));
    await PBScene.play(p ? p.scene : "duim", { title: PB.compliment(S), sub: PB.label(S, it) + " is klaar.", opDuim: () => toon(...TING) });
    if (!open && d === t) await PBScene.play("feest", { title: "Alles klaar!", sub: PB.text(S, "alles") });
    maatjes.duim();
  } else PB.toast("Magneet teruggezet.");
  await klaarmet; busy = false; render(); inhalen();
  $(`.mag[data-id="${it.id}"][data-day="${d}"]`)?.focus({ preventScroll: true });
}
// Opmerking bij het gevoel: in een eigen venster, zodat verversen niets wist terwijl hij typt
function schrijf(d, part, vraag) {
  const lang = part === "dagboek", kladNaam = "klad-" + d, oud = S.notes?.[d + "|" + part]?.note || "", begin = (lang && store.get(kladNaam)) || oud, el = document.createElement("dialog"); el.className = "herinner"; el.setAttribute("aria-labelledby", "nTekst");
  el.innerHTML = `<h2 id="nTekst">${PB.esc(vraag)}</h2><textarea maxlength="${lang ? 5000 : 500}" rows="${lang ? 10 : 5}" aria-labelledby="nTekst">${PB.esc(begin)}</textarea><button class="btn" type="button" value="ok">Bewaren</button><button class="btn licht" type="button" value="">Annuleren</button>`;
  const vak = el.querySelector("textarea");
  if (lang) vak.oninput = () => store.set(kladNaam, vak.value);      // sluit de app onder het typen, dan is zijn verhaal niet weg
  const klaar = ok => {
    const nieuw = vak.value.trim(); el.close(); el.remove(); if (lang) localStorage.removeItem("pb-" + kladNaam);
    if (ok && nieuw !== oud) { bewaar({ day: d, part, note: nieuw }); toon(...KLIK); render(); PB.toast(nieuw ? "Opgeschreven." : "Weggehaald."); }
    $(lang ? `[data-verhaal="${d}"]` : `[data-gevoel="${part}"] [data-noteer]`)?.focus({ preventScroll: true });
  };
  el.onclick = e => { const k = e.target.closest("button"); if (k) klaar(k.value === "ok"); };
  el.oncancel = e => { e.preventDefault(); klaar(false); };
  document.body.append(el); el.showModal(); vak.focus(); vak.setSelectionRange(begin.length, begin.length);
}
let g = null, sleepte = false;
const kast = $("#kast");
kast.addEventListener("pointerdown", e => { const b = e.target.closest("button.mag"); if (b && !busy && e.button === 0) { g = { b, x: e.clientX, y: e.clientY, id: e.pointerId, los: false }; sleepte = false; } });
addEventListener("pointermove", e => {
  if (!g || e.pointerId !== g.id) return;
  const dx = e.clientX - g.x, dy = e.clientY - g.y;
  if (!g.los) { if (Math.hypot(dx, dy) < 8) return; g.los = sleepte = busy = true; g.b.setPointerCapture(g.id); g.b.classList.add("vast"); g.b.classList.remove("nudge"); g.b.closest(".rij").classList.add("sleep"); }
  g.b.style.transform = `translate(${dx}px,${dy}px)`;
});
function laatLos(e, stop) {
  if (!g || e.pointerId !== g.id) return;
  const { b, los } = g; g = null; setTimeout(inhalen, 300); if (!los) return;
  busy = false; b.classList.remove("vast"); const rij = b.closest(".rij"), r = rij.getBoundingClientRect(), m = b.getBoundingClientRect(), rechts = m.left + m.width / 2 > r.left + r.width / 2;
  rij.classList.remove("sleep");
  if (!stop && rechts !== rij.classList.contains("klaar")) schuif(b);
  else { const van = b.style.transform; b.style.transform = ""; if (!rust()) b.animate([{ transform: van }, { transform: "none" }], { duration: 220, easing: "ease-out" }); }
}
addEventListener("pointerup", e => laatLos(e)); addEventListener("pointercancel", e => laatLos(e, true));
kast.addEventListener("click", e => {
  const b = e.target.closest("button.mag"), o = e.target.closest("[data-open]"), m = e.target.closest("[data-mood]"), n = e.target.closest("[data-noteer]");
  const lt = e.target.closest("[data-lees]"); if (lt) leesTekst(lt.dataset.dag, lt.dataset.lees);
  if (n) schrijf(day, n.closest("[data-gevoel]").dataset.gevoel, n.closest("[data-gevoel]").querySelector("h2").textContent);
  const vh = e.target.closest("[data-verhaal]"); if (vh) schrijf(vh.dataset.verhaal, "dagboek", PB.text(S, "verhaal"));
  const pa = e.target.closest("[data-pas]");
  if (pa) { day = pa.dataset.pas; view = "dag"; render(); $(".gevoel")?.scrollIntoView({ block: "center" }); return; }
  if (e.target.closest("[data-eerder]")) { boekDagen += 28; load(); }
  if (b) { if (sleepte) sleepte = false; else schuif(b); }
  if (o) { day = o.dataset.open; view = "dag"; render(); scrollTo({ top: 0 }); }
  if (m) {
    const part = m.closest("[data-gevoel]").dataset.gevoel;
    if (m.getAttribute("aria-disabled")) return PB.toast(`Dat kun je van${part} kiezen.`);
    const nieuw = S.moods[day + "|" + part] === m.dataset.mood ? null : m.dataset.mood;
    bewaar({ day, part, mood: nieuw }); toon(...KLIK); render();
    const el = $(`[data-gevoel="${part}"] [data-mood="${m.dataset.mood}"]`); el.focus({ preventScroll: true }); if (nieuw) el.classList.add("sprong");
  }
});
// Tik op "Nu" in de tekstwolk: ga naar die magneet
const wijsAan = id => {
  day = PB.today(); if (view !== "dag") { view = "dag"; render(); }
  const m = $(`.mag[data-id="${id}"]`); if (!m) return;
  m.scrollIntoView({ block: "center", behavior: rust() ? "auto" : "smooth" }); m.focus({ preventScroll: true });
};
$("#nu").onclick = e => { const b = e.target.closest("[data-ga]"); if (b) wijsAan(b.dataset.ga); };
$("#kDag").onclick = () => { day = PB.today(); view = "dag"; render(); };
$("#kWeek").onclick = () => { view = "week"; render(); };
$("#kBoek").onclick = () => { day = PB.today(); view = "boek"; render(); scrollTo({ top: 0 }); load(); };
// Luidsprekertje: kort tikken = geluid aan of uit, ingedrukt houden = het meldingsgeluid downloaden
let houd = 0, lang = false;
const geluidVenster = () => {
  clearTimeout(houd); lang = true; if ($("dialog")) return;
  venster(PB.text(S, "belgeluid"), '<a class="btn" href="geluid/melding.wav" download="planbord-melding.wav">Geluid downloaden</a><button class="btn licht" type="button" value="">Sluiten</button>');
};
$("#geluid").onpointerdown = e => { lang = false; clearTimeout(houd); if (S && e.button === 0) houd = setTimeout(geluidVenster, 600); };
$("#geluid").onpointerup = $("#geluid").onpointerleave = $("#geluid").onpointercancel = () => clearTimeout(houd);
$("#geluid").oncontextmenu = e => { e.preventDefault(); if (S) geluidVenster(); };
$("#geluid").onclick = () => { if (lang) { lang = false; return; } geluid = !geluid; store.set("geluid", geluid); geluidKnop(); if (!geluid) window.speechSynthesis?.cancel(); toon(...KLIK); };
// De robot vertelt welke magneten nog op ✗ staan, van de ochtend tot en met het dagdeel van nu
function watNog() {
  const t = PB.today(), d = new Date(), vroeg = d.toTimeString().slice(0, 5) < PB.hm(S.settings.ochtend || "06:00");      // voor de ochtend begint: alleen de ochtend
  const nu = vroeg ? 0 : PB.PARTS.findIndex(p => p.id === PB.nowPart(S));
  const open = PB.itemsOn(S, t).filter(i => i.tick && !PB.isDone(S, i, t));
  const rijtje = n => n.length > 1 ? n.slice(0, -1).join(", ") + " en " + n.at(-1) : n[0];
  const delen = PB.PARTS.slice(0, nu + 1).map(p => [p, open.filter(i => i.part === p.id)]).filter(([, l]) => l.length).map(([p, l]) => `Van de ${p.id}: ${rijtje(l.map(i => PB.label(S, i)))}.`);
  return delen.length ? PB.text(S, "vertel") + " " + delen.join(" ") : PB.text(S, open.length ? "vertelklaar" : "alles");
}
let wilZeggen = false, wegSinds = 0;
function spreek() {
  const u = new SpeechSynthesisUtterance(watNog()); u.lang = "nl-NL"; u.rate = .92; u.pitch = 1.3;
  u.onstart = () => { wilZeggen = false; maatjes.zwaai(); };
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}
// Bij het openen vanzelf. Mag de browser nog geen geluid maken, dan bij de eerste tik.
function vertel() {
  if (!S || !geluid || S.settings.speak_on === false || !window.speechSynthesis || document.hidden) return;
  wilZeggen = true; spreek();
}
document.addEventListener("click", e => {
  if (!wilZeggen || speechSynthesis.speaking) return;
  wilZeggen = false; if (geluid && !e.target.closest("#lees,#geluid")) spreek();
}, true);
$("#lees").onclick = () => {
  if (!S || !window.speechSynthesis) return PB.toast("Voorlezen werkt niet op dit apparaat.");
  spreek();
};

// ---------- Starten ----------
async function start() {
  const me = await PB.gate(false, start);
  $("#app").hidden = !me; if (!me) { $("#hoi").textContent = "Hoi! Log even in."; return; }
  $("#naarBeheer").hidden = !me.beheer; if (PB.DEMO) $("#naarBeheer").href = "beheer.html?demo";
  await load();
  if (S && new URLSearchParams(location.search).has("aquarium")) {      // komt net uit de aquarium-app: meteen naar zijn magneet
    history.replaceState(null, "", location.pathname);
    const v = volgende()[0]; if (v && S.roep?.[v.id + "|" + PB.today()]) wijsAan(v.id);
  } else vertel();
  if (!me.beheer || PB.DEMO) bel();
  if (!volgt) { volgt = true; PB.db.volg(load).catch(() => { volgt = false; }); }
}
let volgt = false;
// Komt er een melding binnen terwijl het bord open staat, dan roept de robot
navigator.serviceWorker?.addEventListener("message", e => {
  if (e.data?.type !== "pb-melding" || document.hidden || !geluid) return;
  const a = new Audio("geluid/melding.wav"); a.volume = .8; a.play().catch(() => {});
});
// Vraagt op Jaydens apparaat of er meldingen mogen komen. "Nu niet" = een week niet meer vragen.
async function bel() {
  try {
    if (!S?.settings.remind_on || store.get("belNiet", "") > PB.today()) return;
    const stand = await PB.meldStand();
    // Meldingen aan: op Android kan de robotstem als meldingsgeluid gekozen worden. Aanbieden tot er op Klaar is getikt
    const stem = stand === "aan" && /android/i.test(navigator.userAgent) && !store.get("belGeluid", false);
    if (stand !== "uit" && !stem) return;
    $("#bel span").textContent = PB.text(S, stem ? "belgeluid" : "belknop");
    document.querySelectorAll("#bel .btn").forEach(x => { x.hidden = stem === ["ja", "nee"].includes(x.dataset.bel); });
    $("#bel").hidden = false;
  } catch (e) {}
}
$("#bel").onclick = async e => {
  const b = e.target.closest("[data-bel]"); if (!b) return;
  if (b.dataset.bel === "nee") { store.set("belNiet", PB.addDays(PB.today(), 7)); $("#bel").hidden = true; return; }
  if (b.dataset.bel === "klaar") { store.set("belGeluid", true); $("#bel").hidden = true; PB.toast("Later nodig? Houd het luidsprekertje ingedrukt."); return; }
  b.disabled = true;
  try { const ok = await PB.meldAan(); $("#bel").hidden = true; if (ok) bel(); PB.toast(ok ? "Goed zo! Ik help je onthouden." : "Oké, dan stuur ik geen meldingen."); }
  catch (x) { PB.toast("Dat lukte niet. Probeer het straks nog eens."); }
  b.disabled = false;
};
geluidKnop(); lucht("middag"); start();
document.addEventListener("visibilitychange", async () => {
  if (document.hidden) { wegSinds = Date.now(); window.speechSynthesis?.cancel(); return; }
  if (!S) return;
  const lang = Date.now() - wegSinds > 5 * 60000;      // even wisselen van app is niet opnieuw openen
  await load(); if (lang) vertel();
});
addEventListener("online", () => S && load());
setInterval(() => {
  if (document.hidden || !S || busy || g) return;
  if (PB.today() !== seenToday) { if (day === seenToday) day = PB.today(); seenToday = PB.today(); }     // middernacht: door naar de nieuwe dag
  load();
}, 30000);
}
