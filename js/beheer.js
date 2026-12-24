// Beheer: week plannen, magneten maken, terugkijken en instellingen.
{
const $ = s => document.querySelector(s), esc = PB.esc, dlg = $("#dlg"), frm = $("#frm");
let S = null, day = PB.today(), tab = "week", span = [], maand = PB.today().slice(0, 7) + "-01", kijk = false, kijkers = null;      // kijk = meekijker, kan niets veranderen
const WD = [1, 2, 3, 4, 5, 6, 0], kort = d => PB.DAYS[d].slice(0, 2);

const naast = n => { const [j, m] = maand.split("-").map(Number), t = new Date(j, m - 1 + n, 1); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-01`; };   // eerste dag van een andere maand
async function load() {
  const w = PB.week(day), back = PB.addDays(PB.today(), -27);
  if (tab === "instellingen") { haalKijkers(); telMeldingen(); }
  span = tab === "dagboek" ? [maand, PB.addDays(naast(1), -1)] : tab === "terugblik" ? [back, PB.today()] : [w[0], w[6]];
  try { S = await PB.db.load(...span); render(); } catch (e) { PB.toast("Laden lukte niet. " + (e.message || "")); }
}
// Bewaren, sluiten en verversen. Bij een fout blijft het venster open.
async function doe(f, klaar = "Bewaard.") {
  try { await f(); if (dlg.open) dlg.close(); PB.toast(klaar); await load(); } catch (e) { PB.toast("Dat lukte niet: " + (e.message || "geen verbinding")); }
}
// Eerste tik vraagt "Zeker weten?", tweede tik voert uit
function zeker(b) { if (b.dataset.z) return true; const t = b.textContent; b.dataset.z = 1; b.textContent = "Zeker weten?"; setTimeout(() => { delete b.dataset.z; b.textContent = t; }, 3500); return false; }

// ---------- Schermen ----------
function render() {
  document.querySelectorAll("nav a").forEach(a => a.hash === "#" + tab ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  $("#main").innerHTML = { week, magneten, dagboek, terugblik, instellingen }[tab]();
}
const pic = p => p ? PBPic.inner(p) : "";
function week() {
  const w = PB.week(day);
  return `<div class="kopregel"><h2>${PB.nice(w[0])} t/m ${PB.nice(w[6])}</h2><button class="btn licht pijl" data-do="vorige" aria-label="Vorige week">‹</button><button class="btn licht" data-do="nu">Deze week</button><button class="btn licht pijl" data-do="volgende" aria-label="Volgende week">›</button><button class="btn licht" data-do="kopie">Losse dingen van vorige week overnemen</button></div>
  <p class="uit">Sleep een magneet om de volgorde te veranderen, of naar een ander dagdeel of een andere dag. Op een telefoon houd je hem eerst even vast.</p>
  <div class="dagen">${w.map(d => `<section class="dagvak${d === PB.today() ? " nu" : ""}"><div class="dagkop"><b>${PB.dayName(d)}</b><span class="datum">${PB.nice(d)}</span>${S.moods[d + "|dag"] ? PBPic.mood(S.moods[d + "|dag"]) : ""}<br><button data-titel="${d}" class="${S.titles[d] ? "stift" : ""}">${S.titles[d] ? esc(S.titles[d]) : "Naam geven"}</button></div><div class="delen">${PB.PARTS.map(p => `<div class="deel" data-part="${p.id}" data-dag="${d}"><span>${p.n}${S.moods[d + "|" + p.id] ? `<i role="img" aria-label="Gevoel: ${PBPic.MOODS[S.moods[d + "|" + p.id]].n}" title="Gevoel: ${PBPic.MOODS[S.moods[d + "|" + p.id]].n}">${PBPic.mood(S.moods[d + "|" + p.id])}</i>` : ""}</span>${PB.itemsOn(S, d, p.id).map(i => { const q = PB.picto(S, i); return `<button class="chip" data-item="${i.id}" data-d="${d}">${pic(q)}<span class="t">${q ? esc(q.name) : `<span class="stift">${esc(i.note)}</span>`}<small>${[q && i.note ? esc(i.note) : "", PB.hm(i.at), i.days ? (i.days.length === 7 ? "elke dag" : "elke week") : ""].filter(Boolean).join(", ")}</small></span>${PB.isDone(S, i, d) ? '<span class="ok" title="Klaar">✓</span>' : ""}</button>`; }).join("")}<button class="plus" data-nieuw="${p.id}" data-d="${d}" aria-label="Toevoegen op ${PB.DAYS[PB.dow(d)]}${p.id}">+ Toevoegen</button></div>`).join("")}</div></section>`).join("")}</div>`;
}
function magneten() {
  return `<div class="kopregel"><h2>Magneten</h2><button class="btn" data-do="magneet">Nieuwe magneet</button></div><p class="uit">Tik op een magneet om de naam, het plaatje of de animatie te veranderen. Je kunt ook een foto gebruiken, bijvoorbeeld van iemand die op bezoek komt.</p><div class="raster">${S.pictos.filter(p => p.active).map(p => `<button class="kaart" data-picto="${p.id}">${pic(p)}${esc(p.name)}<small>Animatie: ${esc((PBScene.SC[p.scene] || PBScene.SC.duim).n)}</small></button>`).join("")}</div>`;
}
// Hoe laat afgevinkt: "14:05", met de datum erbij als het op een andere dag was
const tijd = (i, d) => klok((S.info[i.id + "|" + d] || {}).at, d);
function klok(at, d) {
  if (!at) return "";
  const t = new Date(at), dag = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
  return (dag === d ? "" : PB.nice(dag) + " ") + t.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" });
}
const door = by => by && by !== S.settings.kid_name ? ` <span class="door">door ${esc(by)}</span>` : "";
const wie = (i, d) => door((S.info[i.id + "|" + d] || {}).by);
// Het gevoel per dagdeel, met daaronder elke keuze en de tijd
const gevoel = d => PB.GEVOEL.map(p => { const m = S.moods[d + "|" + p.id], l = keuzes(d, p.id), o = S.notes[d + "|" + p.id]; return m || l || o ? `<div class="gv"><b>${p.n}</b> ${m ? PBPic.mood(m) + PBPic.MOODS[m].n : l ? "Weggehaald" : ""}</div>${l}${o ? `<div class="opm"><q>${esc(o.note)}</q><small>${klok(o.set_at, d)}${door(o.set_by)}</small></div>` : ""}` : ""; }).join("") || "Niet gekozen";
const keuzes = (d, part) => S.log.filter(x => x.day === d && x.part === part).map(x => `<div class="af"><b>${klok(x.set_at, d)}</b> <span>${x.mood ? PBPic.MOODS[x.mood].n : "Weggehaald"}${door(x.set_by)}</span></div>`).join("");
// Dagboek: per dag zijn gevoel, wat hij erbij schreef en wat hij gedaan heeft. De nieuwste dag staat bovenaan.
function dagboek() {
  const [j, m] = maand.split("-").map(Number), nu = PB.today(); let r = "";
  for (let d = span[1] < nu ? span[1] : nu; d >= span[0]; d = PB.addDays(d, -1)) {
    const deel = [...PB.GEVOEL, { id: "dagboek", n: "Zijn verhaal" }].map(p => {
      const g = S.moods[d + "|" + p.id], o = S.notes[d + "|" + p.id];
      return g || o ? `<div class="db"><div class="dbg">${g ? PBPic.mood(g) : ""}</div><div><b>${p.n}</b>${g ? ` <span>${PBPic.MOODS[g].n}</span><br><small>${PB.wanneer(S.moodAt[d + "|" + p.id])}</small>` : ""}${o ? `<p class="stift">${esc(o.note)}</p><small>${PB.wanneer(o.set_at)}${door(o.set_by)}</small>` : ""}</div></div>` : "";
    }).join("");
    if (!deel) continue;
    const k = PB.itemsOn(S, d).filter(i => i.tick && PB.isDone(S, i, d)).map(i => esc(PB.label(S, i)) + (tijd(i, d) ? ` (${tijd(i, d)})` : ""));
    r += `<article class="vlak dagboek"><h3>${PB.dayName(d)} ${PB.nice(d)}${S.titles[d] ? ` <span class="stift">${esc(S.titles[d])}</span>` : ""}</h3>${deel}${k.length ? `<p class="uit">Gedaan: ${k.join(", ")}</p>` : ""}</article>`;
  }
  const naam = new Date(j, m - 1, 1).toLocaleDateString("nl-NL", { month: "long", year: "numeric" });
  return `<div class="kopregel"><h2>Dagboek van ${esc(S.settings.kid_name)}, ${naam}</h2><button class="btn licht pijl" data-maand="-1" aria-label="Vorige maand">‹</button><button class="btn licht pijl" data-maand="1" aria-label="Volgende maand"${naast(1) > nu ? " disabled" : ""}>›</button></div>${r || '<p class="vlak">In deze maand heeft hij nog niets gekozen of geschreven.</p>'}`;
}
function terugblik() {
  let r = "";
  for (let d = PB.today(); d >= span[0]; d = PB.addDays(d, -1)) {
    const l = PB.itemsOn(S, d).filter(i => i.tick), k = l.filter(i => PB.isDone(S, i, d)), o = l.filter(i => !PB.isDone(S, i, d));
    if (!l.length && !PB.GEVOEL.some(p => S.moods[d + "|" + p.id] || S.notes[d + "|" + p.id]) && !S.log.some(x => x.day === d)) continue;
    r += `<tr><td><b>${PB.dayName(d)}</b><br>${PB.nice(d)}</td><td data-l="Gevoel">${gevoel(d)}</td><td data-l="Klaar">${k.length} van ${l.length}</td><td data-l="Afgevinkt om">${k.sort((a, b) => ((S.info[a.id + "|" + d] || {}).at || "").localeCompare((S.info[b.id + "|" + d] || {}).at || "")).map(i => `<div class="af"><b>${tijd(i, d) || "?"}</b> <span>${esc(PB.label(S, i))}${wie(i, d)}</span></div>`).join("") || (d === PB.today() ? "Nog niets" : "Niets")}</td><td data-l="Niet afgevinkt">${o.map(i => esc(PB.label(S, i))).join(", ") || "Alles klaar"}</td></tr>`;
  }
  return `<div class="kopregel"><h2>Afgelopen vier weken</h2></div>${r ? `<div style="overflow-x:auto"><table><thead><tr><th>Dag</th><th>Gevoel</th><th>Klaar</th><th>Afgevinkt om</th><th>Niet afgevinkt</th></tr></thead><tbody>${r}</tbody></table></div>` : '<p class="vlak">Nog niets om op terug te kijken.</p>'}`;
}
const TX = [["klaar", "Complimenten na een taak (één per regel, de app kiest er steeds een)", 5], ["alles", "Als alles van vandaag klaar is", 2], ["aquarium", "Als alles in de aquarium-app klaar is (ook te zien in de aquarium-app)", 2], ["aqrest", "Herinnering als hij de magneet verzet en het aquarium nog niet klaar is", 2], ["vraag", "Vraag bij de gezichtjes. {dagdeel} wordt vanochtend, vanmiddag of vanavond", 1], ["vraagdag", "Vraag over de hele dag", 1], ["herinner", "Titel van de herinnering aan het einde van de dag", 1], ["gevoelmeld", "Titel van de herinnering als alleen zijn gevoel nog leeg is", 1], ["vertel", "Wat de robot zegt voordat hij de magneten opnoemt", 1], ["vertelklaar", "Wat de robot zegt als alles tot nu toe klaar is", 1], ["belknop", "Vraag op het bord om meldingen aan te zetten", 1], ["belgeluid", "Vraag op het bord om het meldingsgeluid te downloaden (Android)", 1], ["terugzet", "Vraag als hij een magneet terug wil zetten", 1], ["verhaal", "Vraag in zijn dagboek", 1], ["meelezen", "Regel boven zijn dagboek over wie er meeleest", 1], ["noteer", "Knop om iets bij het gevoel te schrijven", 1], ["blij", "Antwoord bij Blij", 2], ["gaat", "Antwoord bij Gaat wel", 2], ["boos", "Antwoord bij Boos", 2]];
function instellingen() {
  const s = S.settings;
  return `<div class="kopregel"><h2>Instellingen</h2></div><form id="setf"><div class="vlak"><div class="velden"><div><label for="i-n">Naam op het bord</label><input id="i-n" name="kid_name" maxlength="30" required value="${esc(s.kid_name)}"></div>${PB.PARTS.map(p => `<div><label for="i-${p.id}">${p.n} begint om</label><input id="i-${p.id}" name="${p.id}" type="time" required value="${PB.hm(s[p.id])}"></div>`).join("")}</div></div>
  <div class="vlak"><h3>Maatjes</h3><p class="uit">De jongen en de robot boven het bord. Vul je een naam in, dan komt er een naambordje bij.</p><div class="velden"><div><label for="i-j">Naam van de jongen</label><input id="i-j" name="jongen" maxlength="20" value="${esc((s.texts || {}).jongen || "")}"></div><div><label for="i-r">Naam van de robot</label><input id="i-r" name="robot" maxlength="20" value="${esc((s.texts || {}).robot || "")}"></div></div></div>
  <div class="vlak"><h3>De robot vertelt</h3><p class="uit">Opent ${esc(s.kid_name)} het bord, dan vertelt de robot welke magneten nog op ✗ staan, van de ochtend tot en met het dagdeel van nu.</p><label class="vink"><input type="checkbox" name="speak_on" ${s.speak_on !== false ? "checked" : ""}>Vertellen bij het openen</label></div>
  <div class="vlak"><h3>Herinnering</h3><p class="uit">Op dit tijdstip krijgt ${esc(s.kid_name)} één melding als er nog iets open staat. Is alles klaar en ingevuld, dan komt er niets.</p>
  <label class="vink"><input type="checkbox" name="remind_on" ${s.remind_on ? "checked" : ""}>Magneten die nog op ✗ staan</label><label class="vink"><input type="checkbox" name="remind_mood" ${s.remind_mood !== false ? "checked" : ""}>Gevoel dat nog niet is ingevuld</label><div class="velden" style="margin-top:8px"><div><label for="i-h">Hoe laat</label><input id="i-h" name="remind_at" type="time" required value="${PB.hm(s.remind_at)}"></div></div>
  <p id="meldn" role="status">${meldTekst}</p><button class="btn licht" type="button" data-do="testmelding">Testmelding sturen</button> <button class="btn licht" type="button" data-do="luister">Geluid beluisteren</button> <a class="btn licht" href="geluid/melding.wav" download="planbord-melding.wav">Geluid downloaden</a><p class="uit" style="margin:10px 0 0">De robotstem klinkt vanzelf als het bord open staat. Wil je hem ook horen als het bord dicht is, houd dan op het bord het luidsprekertje ingedrukt, download het geluid en kies het daar bij de meldingen van de app (Android).</p></div>
  <div class="vlak"><h3>Teksten</h3><p class="uit">Schrijf {naam} op de plek waar de naam moet komen. Maak je een vak leeg, dan komt de standaardtekst terug.</p>${TX.map(([k, l, r]) => `<div style="margin-top:12px"><label for="t-${k}">${l}</label><textarea id="t-${k}" name="t-${k}" rows="${r}">${esc((s.texts || {})[k] || PB.TEXTS[k])}</textarea></div>`).join("")}</div><button class="btn">Bewaren</button> <button class="btn licht" type="button" data-do="uitloggen">Uitloggen</button><p class="uit" style="margin-top:12px">Uitloggen geldt op dit apparaat ook voor de aquarium-app.</p></form>
  <section class="vlak" style="margin-top:14px"><h3>Meekijkers</h3><p class="uit">Een meekijker, zoals een begeleider, ziet de week, het dagboek en de terugblik. Veranderen kan niet en het aquarium blijft dicht.</p><div id="kijkers">${kijkLijst()}</div><button class="btn" type="button" data-kijker="">Meekijker toevoegen</button></section>`;
}
let meldTekst = "Even kijken…";
async function telMeldingen() {
  try { const n = await PB.db.aantalMeldingen(); meldTekst = n ? `Meldingen staan aan op ${n} ${n === 1 ? "apparaat" : "apparaten"}.` : "Meldingen staan nog nergens aan. Open het bord op het apparaat van " + esc(S?.settings.kid_name || "je kind") + " en tik daar op Ja, graag."; }
  catch (e) { meldTekst = "Ik kan nu niet zien of de meldingen aan staan."; }
  if ($("#meldn")) $("#meldn").innerHTML = meldTekst;
}
const kijkLijst = () => kijkers ? kijkers.map(k => `<div class="kijker"><div><b>${esc(k.name)}</b><small>${esc(k.email)}</small></div><button class="btn licht" type="button" data-kijker="${esc(k.email)}">Aanpassen</button></div>`).join("") || "<p>Er kijkt nog niemand mee.</p>" : "<p>Laden…</p>";
async function haalKijkers() {
  let h; try { kijkers = (await PB.db.kijkers({ action: "list" })).viewers; h = kijkLijst(); } catch (e) { h = `<p>De meekijkers laden lukte niet: ${esc(e.message)}</p>`; }
  if ($("#kijkers")) $("#kijkers").innerHTML = h;
}
// Bericht met de link en de inloggegevens. Het wachtwoord wordt nergens bewaard, dus dat staat er alleen direct na het instellen in.
function deelForm(naam, mail, ww) {
  const link = new URL("beheer.html", location.href.split(/[?#]/)[0]).href;
  frm.innerHTML = `<h2>Doorsturen naar ${esc(naam)}</h2><p class="uit">${ww ? "Stuur het nu door, want het wachtwoord is later niet meer te zien." : "Het wachtwoord staat er niet in. Is het kwijt, stel dan een nieuw in bij Aanpassen."} Je kunt de tekst nog veranderen.</p>
  <label for="k-b">Bericht</label><textarea id="k-b" name="bericht" rows="10">${esc(`Hoi ${naam},\n\nHier kun je meekijken op het planbord van ${S.settings.kid_name}:\n${link}\n\nE-mail: ${mail}${ww ? `\nWachtwoord: ${ww}` : ""}\n\nJe ziet de week, het dagboek en de terugblik.`)}</textarea>
  <div class="knoppen"><button class="btn wa" type="button" data-wa>Stuur via WhatsApp</button><button class="btn licht" type="button" data-kopie>Kopiëren</button><button class="btn licht" type="button" data-sluit>Klaar</button></div>`;
  frm.onchange = null; frm.onsubmit = e => e.preventDefault();
  frm.onclick = async e => {
    if (e.target.closest("[data-wa]")) location.href = "whatsapp://send?text=" + encodeURIComponent(frm.bericht.value);      // opent de app zelf, het wachtwoord gaat niet via een website
    if (e.target.closest("[data-kopie]")) try { await navigator.clipboard.writeText(frm.bericht.value); PB.toast("Gekopieerd."); } catch (x) { frm.bericht.select(); PB.toast("Kopieer de geselecteerde tekst zelf."); }
  };
  if (!dlg.open) dlg.showModal();
}
function kijkerForm(k) {
  frm.innerHTML = `<h2>${k ? "Meekijker aanpassen" : "Meekijker toevoegen"}</h2>
  <div class="blok"><label for="k-n">Naam</label><input id="k-n" name="naam" maxlength="40" required value="${esc(k?.name || "")}"></div>
  <div class="blok"><label for="k-m">E-mail</label><input id="k-m" name="mail" type="email" autocomplete="off" required ${k ? "readonly" : ""} value="${esc(k?.email || "")}"></div>
  <div class="blok"><label for="k-w">${k ? "Nieuw wachtwoord (leeg laten = niet veranderen)" : "Wachtwoord, minstens 8 tekens"}</label><input id="k-w" name="ww" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" minlength="8" ${k ? "" : "required"}></div>
  <p class="err" role="alert"></p><div class="knoppen"><button class="btn">Bewaren</button><button class="btn licht" type="button" data-sluit>Annuleren</button>${k ? '<button class="btn weg" type="button" data-kweg>Verwijderen</button>' : ""}</div>${k ? '<button class="btn licht" type="button" data-kdeel style="margin-top:10px">Link sturen</button>' : ""}`;
  const stuur = async (body, klaar) => {
    const b = [...frm.querySelectorAll("button")]; b.forEach(x => x.disabled = true); frm.querySelector(".err").textContent = "";
    try { const a = await PB.db.kijkers(body); haalKijkers(); PB.toast(a.existing ? "Bewaard. Dit account bestond al en houdt het eigen wachtwoord." : klaar);
      if (body.action === "save" && (!k || body.password)) return deelForm(body.name, body.email, a.existing ? "" : body.password);
      dlg.close(); }
    catch (e) { frm.querySelector(".err").textContent = "Dat lukte niet: " + e.message; }
    b.forEach(x => x.disabled = false);
  };
  frm.onchange = null;
  frm.onsubmit = e => { e.preventDefault(); stuur({ action: "save", name: frm.naam.value.trim(), email: frm.mail.value.trim().toLowerCase(), password: frm.ww.value }, "Bewaard."); };
  frm.onclick = e => { if (e.target.closest("[data-kdeel]")) return deelForm(k.name, k.email, ""); const b = e.target.closest("[data-kweg]"); if (b && zeker(b)) stuur({ action: "remove", email: k.email }, "Verwijderd. Meekijken kan niet meer."); };
  dlg.showModal();
}

// ---------- Venster: iets op het bord ----------
const AQ = { vissen: "zie:vis", garnalen: "zie:garnalen", kijken: "zie:kijken" };   // animatie -> eerste keus bij een nieuwe magneet
const AQK = [["", "Niet gekoppeld"], ["zelf:alles", "Alles gedaan: naar het bord, zelf schuiven"], ["zie:alles", "Alles gedaan: magneet schuift vanzelf"], ["zie:vis", "Vissen gevoerd: magneet schuift vanzelf"], ["zie:kijken", "Gekeken en geteld: magneet schuift vanzelf"], ["zie:garnalen", "Garnalen gevoerd: magneet schuift vanzelf"]];
function itemForm(i, d) {
  const nieuw = !i.id, elke = !!i.days;
  frm.innerHTML = `<h2>${nieuw ? "Toevoegen" : "Aanpassen"}</h2>${!nieuw && tijd(i, d) ? `<p class="af"><b>✓ Afgevinkt om ${tijd(i, d)}</b>${wie(i, d)}</p>` : ""}
  <div class="blok"><span class="lab" id="lpk">Magneet</span><fieldset class="pk" aria-labelledby="lpk"><label><input type="radio" name="picto" value="" ${i.picto_id ? "" : "checked"}><span class="emo">✏️</span>Alleen tekst</label>${S.pictos.filter(p => p.active || p.id === i.picto_id).map(p => `<label><input type="radio" name="picto" value="${p.id}" ${p.id === i.picto_id ? "checked" : ""}>${pic(p)}${esc(p.name)}</label>`).join("")}</fieldset></div>
  <div class="blok"><label for="f-note">Tekst erbij, zoals met stift</label><input id="f-note" name="note" maxlength="80" value="${esc(i.note)}"></div>
  <div class="blok velden"><div><label for="f-part">Dagdeel</label><select id="f-part" name="part">${PB.PARTS.map(p => `<option value="${p.id}" ${p.id === i.part ? "selected" : ""}>${p.n}</option>`).join("")}</select></div><div><label for="f-at">Tijd (mag leeg)</label><input id="f-at" name="at" type="time" value="${PB.hm(i.at)}"></div></div>
  <div class="blok"><label for="f-rep">Wanneer</label><select id="f-rep" name="rep"><option value="een">Eén keer</option><option value="elke" ${elke ? "selected" : ""}>Elke week</option></select></div>
  <div class="blok" data-een><label for="f-day">Datum</label><input id="f-day" name="day" type="date" value="${i.day || d}"></div>
  <div class="blok" data-elke><div class="wd">${WD.map(n => `<label><input type="checkbox" name="wd" value="${n}" ${(i.days || [PB.dow(d)]).includes(n) ? "checked" : ""}>${kort(n)}</label>`).join("")}</div><div class="velden" style="margin-top:12px"><div><label for="f-from">Vanaf</label><input id="f-from" name="from" type="date" value="${elke ? i.from_day : d}"></div><div><label for="f-tot">Tot en met (mag leeg)</label><input id="f-tot" name="until" type="date" value="${i.until_day || ""}"></div></div></div>
  <div class="blok"><label class="vink"><input type="checkbox" name="tick" ${i.tick ? "checked" : ""}>${esc(S.settings.kid_name)} kan dit afvinken</label><div data-aq><label for="f-aq">Wat doet de aquarium-app met deze magneet?</label><select id="f-aq" name="aq">${AQK.map(([k, n]) => `<option value="${k}" ${k === (i.aq_task || "") ? "selected" : ""}>${n}</option>`).join("")}</select><p class="uit">Het bord kijkt alleen mee. Afvinken op het bord verandert niets in de aquarium-app.</p></div></div>
  <p class="err" role="alert"></p>
  ${!nieuw && elke ? `<p class="uit" data-alluit>Dit hangt er elke week. Voor welke dag geldt je aanpassing?</p>` : ""}<div class="knoppen">${!nieuw && elke ? `<button class="btn" value="dag">Alleen ${PB.DAYS[PB.dow(d)]} ${PB.nice(d)} bewaren</button><button class="btn licht" value="ok">Alle dagen bewaren</button>` : `<button class="btn" value="ok">Bewaren</button>`}<button class="btn licht" value="nee" type="button" data-sluit>Annuleren</button>${nieuw ? "" : elke ? `<button class="btn weg" type="button" data-weg="dag">Alleen ${PB.DAYS[PB.dow(d)]} ${PB.nice(d)} weghalen</button><button class="btn weg" type="button" data-weg="stop">Stoppen vanaf deze dag</button>` : `<button class="btn weg" type="button" data-weg="los">Weghalen</button>`}</div>`;
  // Bij iets van elke week: "Alleen deze dag" kan zolang de dagen zelf niet veranderd zijn, "Eén keer" geldt altijd alleen voor deze dag
  const kD = frm.querySelector("button[value=dag]"), kA = frm.querySelector("button[value=ok]");
  const ritme = () => JSON.stringify([[...frm.querySelectorAll("[name=wd]:checked")].map(x => x.value), frm.from.value, frm.until.value]), begin = ritme();
  const toon = () => {
    if (kD) { const e = frm.rep.value === "elke"; kD.hidden = e && ritme() !== begin; kA.hidden = !e; frm.querySelector("[data-alluit]").hidden = kD.hidden || kA.hidden; }
    const e = frm.rep.value === "elke", p = S.pictos.find(x => x.id === frm.picto.value);
    frm.querySelector("[data-een]").hidden = e; frm.querySelector("[data-elke]").hidden = !e;
    frm.querySelector("[data-aq]").hidden = !(p && AQ[p.scene] && frm.tick.checked);
  };
  toon();
  // Een geheugensteuntje (animatie "Geen") hoeft niet afgevinkt te worden
  frm.onchange = e => { if (e.target.name === "picto") { const sc = S.pictos.find(x => x.id === e.target.value)?.scene; frm.tick.checked = sc !== "geen"; frm.aq.value = AQ[sc] || ""; } toon(); };
  frm.onsubmit = e => {
    e.preventDefault();
    const v = frm, note = v.note.value.trim() || null, e1 = v.rep.value === "elke", days = [...frm.querySelectorAll("[name=wd]:checked")].map(x => +x.value), err = m => frm.querySelector(".err").textContent = m;
    if (!v.picto.value && !note) return err("Kies een magneet of schrijf een tekst.");
    if (e1 && !days.length) return err("Kies minstens één dag.");
    if (!e1 && !v.day.value) return err("Kies een datum.");
    if (e1 && v.until.value && v.until.value < (v.from.value || d)) return err("De einddatum ligt voor de begindatum.");
    const row = { picto_id: v.picto.value || null, note, part: v.part.value, at: v.at.value || null, day: e1 ? null : v.day.value, days: e1 ? days : null, from_day: e1 ? v.from.value || d : v.day.value, until_day: e1 ? v.until.value || null : null, tick: v.tick.checked, aq_task: !frm.querySelector("[data-aq]").hidden && v.aq.value || null };
    if (kD && (!e1 || (e.submitter === kD && !kD.hidden))) return doe(() => PB.db.editDay(i.id, d, { ...row, day: e1 ? d : row.day }), "Alleen deze dag is aangepast.");
    if (nieuw) row.sort = Math.max(0, ...PB.itemsOn(S, row.day || d, row.part).map(x => x.sort));      // achteraan
    doe(() => PB.db.save("items", row, i.id ? { id: i.id } : undefined), "Staat op het bord.");
  };
  frm.onclick = e => {
    const b = e.target.closest("[data-weg]"); if (!b || !zeker(b)) return;
    const w = b.dataset.weg;
    if (w === "dag") doe(() => PB.db.save("items", { skip: [...(i.skip || []), d] }, { id: i.id }), "Weggehaald voor deze dag.");
    else if (w === "stop" && d > i.from_day) doe(() => PB.db.save("items", { until_day: PB.addDays(d, -1) }, { id: i.id }), "Gestopt vanaf deze dag.");
    else doe(() => PB.db.del("items", { id: i.id }), "Weggehaald.");
  };
  dlg.showModal();
}

// ---------- Venster: magneet ----------
function pictoForm(p) {
  let image = p.image || null; const soort = image ? "foto" : p.emoji ? "emoji" : "art";
  frm.innerHTML = `<h2>${p.id ? "Magneet aanpassen" : "Nieuwe magneet"}</h2>
  <div class="blok"><label for="p-n">Naam</label><input id="p-n" name="naam" maxlength="40" required value="${esc(p.name)}"></div>
  <div class="blok"><label for="p-s">Plaatje</label><select id="p-s" name="soort"><option value="art">Tekening</option><option value="foto" ${soort === "foto" ? "selected" : ""}>Eigen foto</option><option value="emoji" ${soort === "emoji" ? "selected" : ""}>Emoji</option></select></div>
  <div class="blok" data-s="art"><fieldset class="pk" aria-label="Tekening">${Object.keys(PBPic.ART).map(a => `<label><input type="radio" name="art" value="${a}" ${a === (p.art || "feest") ? "checked" : ""}>${PBPic.svg(a)}${a}</label>`).join("")}</fieldset></div>
  <div class="blok" data-s="foto"><label for="p-f">Kies een foto</label><input id="p-f" type="file" accept="image/*"><div class="pk" id="p-v" style="margin-top:8px"></div></div>
  <div class="blok" data-s="emoji"><label for="p-e">Emoji</label><input id="p-e" name="emoji" maxlength="16" value="${esc(p.emoji)}"></div>
  <div class="blok"><label for="p-a">Animatie na het afvinken</label><div style="display:flex;gap:10px"><select id="p-a" name="scene">${Object.entries(PBScene.SC).map(([k, s]) => `<option value="${k}" ${k === (p.scene || "duim") ? "selected" : ""}>${s.n}</option>`).join("")}</select><button class="btn licht" type="button" data-kijk>Bekijken</button></div></div>
  <p class="err" role="alert"></p>
  <div class="knoppen"><button class="btn">Bewaren</button><button class="btn licht" type="button" data-sluit>Annuleren</button>${p.id ? '<button class="btn weg" type="button" data-weg>Weghalen uit de lijst</button>' : ""}</div>`;
  const toon = () => { frm.querySelectorAll("[data-s]").forEach(x => x.hidden = x.dataset.s !== frm.soort.value); $("#p-v").innerHTML = image ? `<img src="${esc(image)}" alt="Gekozen foto">` : ""; };
  toon();
  frm.onchange = async e => {
    if (e.target.id === "p-f" && e.target.files[0]) { try { image = await klein(e.target.files[0]); } catch (x) { frm.querySelector(".err").textContent = "Deze foto kan niet worden gelezen. Probeer een andere."; } }
    toon();
  };
  frm.onsubmit = e => {
    e.preventDefault(); const s = frm.soort.value, em = frm.emoji.value.trim(), err = m => frm.querySelector(".err").textContent = m;
    if (s === "foto" && !image) return err("Kies eerst een foto."); if (s === "emoji" && !em) return err("Vul een emoji in.");
    const row = { name: frm.naam.value.trim(), art: s === "art" ? frm.art.value : null, emoji: s === "emoji" ? em : null, image: s === "foto" ? image : null, scene: frm.scene.value };
    if (!row.name) return err("Geef de magneet een naam.");
    doe(() => PB.db.save("pictos", p.id ? row : { ...row, sort: 100 }, p.id ? { id: p.id } : undefined));
  };
  frm.onclick = e => {
    if (e.target.closest("[data-kijk]")) { const k = frm.scene.value; dlg.close(); PBScene.play(k, { title: PB.compliment(S), sub: (frm.naam.value || "Dit") + " is klaar." }).then(() => dlg.showModal()); }
    const b = e.target.closest("[data-weg]"); if (b && zeker(b)) doe(() => PB.db.save("pictos", { active: false }, { id: p.id }), "Uit de lijst gehaald. Op het bord blijft hij staan waar hij al hing.");
  };
  dlg.showModal();
}
// Foto vierkant bijsnijden en verkleinen, zodat hij snel laadt
async function klein(f) {
  const b = await createImageBitmap(f), z = Math.min(b.width, b.height), c = document.createElement("canvas"); c.width = c.height = 320;
  c.getContext("2d").drawImage(b, (b.width - z) / 2, (b.height - z) / 2, z, z, 0, 0, 320, 320);
  return c.toDataURL("image/jpeg", .82);
}
function titelForm(d) {
  frm.innerHTML = `<h2>${PB.dayName(d)} ${PB.nice(d)}</h2><div class="blok"><label for="d-t">Naam van deze dag, bijvoorbeeld Eerste kerstdag</label><input id="d-t" name="t" maxlength="40" value="${esc(S.titles[d])}"></div><div class="knoppen"><button class="btn">Bewaren</button><button class="btn licht" type="button" data-sluit>Annuleren</button></div>`;
  frm.onchange = frm.onclick = null;
  frm.onsubmit = e => { e.preventDefault(); const t = frm.t.value.trim(); doe(() => t ? PB.db.save("days", { day: d, title: t }) : PB.db.del("days", { day: d })); };
  dlg.showModal();
}
async function kopieer() {
  const van = PB.week(PB.addDays(day, -7)), hier = PB.week(day), V = await PB.db.load(van[0], van[6]);
  const rows = V.items.filter(i => i.day && van.includes(i.day)).map(i => ({ picto_id: i.picto_id, note: i.note, part: i.part, at: i.at, day: PB.addDays(i.day, 7), days: null, from_day: PB.addDays(i.day, 7), tick: i.tick, aq_task: i.aq_task, sort: i.sort }))
    .filter(r => !S.items.some(i => i.day === r.day && i.part === r.part && i.picto_id === r.picto_id && i.note === r.note));
  if (!rows.length) return PB.toast("Er is niets nieuws om over te nemen van vorige week.");
  await doe(() => PB.db.save("items", rows), `${rows.length} ${rows.length === 1 ? "ding" : "dingen"} overgenomen naar de week van ${PB.nice(hier[0])}.`);
}

// ---------- Slepen in de week ----------
let sleep = null, netGesleept = false;
const plek = (x, y) => document.elementFromPoint(x, y)?.closest(".deel");
function pak() {      // de magneet komt los: een kopie volgt de muis of vinger
  const s = sleep, r = s.b.getBoundingClientRect(); s.los = true; clearTimeout(s.t);
  s.dx = s.x - r.left; s.dy = s.y - r.top;
  s.kopie = s.b.cloneNode(true); s.kopie.classList.add("zweef"); s.kopie.style.width = r.width + "px"; s.kopie.removeAttribute("data-item");
  document.body.append(s.kopie); s.b.classList.add("weg"); document.body.classList.add("sleept"); if (s.touch) navigator.vibrate?.(20);
  beweeg(); s.rol = setInterval(() => {      // bij de rand van het scherm vanzelf doorschuiven
    const v = s.y < 130 ? -14 : s.y > innerHeight - 70 ? 14 : 0, h = s.x < 40 ? -14 : s.x > innerWidth - 40 ? 14 : 0;
    if (v || h) { scrollBy(h, v); beweeg(); }
  }, 16);
}
function beweeg() {
  const s = sleep; s.kopie.style.transform = `translate(${s.x - s.dx}px,${s.y - s.dy}px) rotate(-2deg)`;
  const doel = plek(s.x, s.y);
  if (doel !== s.doel) { s.doel?.classList.remove("hier"); s.doel = doel; doel?.classList.add("hier"); }
  // Een streep laat zien tussen welke magneten hij komt
  const voor = doel && ([...doel.querySelectorAll(".chip")].find(c => { const r = c.getBoundingClientRect(); return c !== s.b && s.y < r.top + r.height / 2; }) || doel.querySelector(".plus"));
  if (voor !== s.voor) { s.voor?.classList.remove("streep"); s.voor = voor; voor?.classList.add("streep"); }
}
function stopSleep(gelukt) {
  const s = sleep; sleep = null; if (!s) return; clearTimeout(s.t); clearInterval(s.rol); if (!s.los) return;
  s.kopie.remove(); s.b.classList.remove("weg"); s.doel?.classList.remove("hier"); s.voor?.classList.remove("streep"); document.body.classList.remove("sleept");
  netGesleept = true; setTimeout(() => { netGesleept = false; }, 50);
  if (gelukt && s.doel) verplaats(S.items.find(i => i.id === s.b.dataset.item), s.b.dataset.d, s.doel.dataset.dag, s.doel.dataset.part, s.voor?.dataset.item);
}
document.addEventListener("pointerdown", e => {
  const b = e.target.closest(".chip[data-item]"); if (kijk || !b || e.button || sleep) return;
  sleep = { b, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, id: e.pointerId, touch: e.pointerType === "touch", los: false };
  if (sleep.touch) sleep.t = setTimeout(pak, 350);
});
document.addEventListener("pointermove", e => {
  const s = sleep; if (!s || e.pointerId !== s.id) return; s.x = e.clientX; s.y = e.clientY;
  if (s.los) return beweeg();
  if (Math.hypot(s.x - s.x0, s.y - s.y0) > 8) s.touch ? stopSleep() : pak();      // op een telefoon is meteen bewegen gewoon scrollen
});
document.addEventListener("pointerup", e => { if (sleep?.id === e.pointerId) stopSleep(true); });
document.addEventListener("pointercancel", e => { if (sleep?.id === e.pointerId) stopSleep(); });
document.addEventListener("touchmove", e => { if (sleep?.los) e.preventDefault(); }, { passive: false });
document.addEventListener("contextmenu", e => { if (sleep) e.preventDefault(); });
document.addEventListener("dragstart", e => { if (e.target.closest?.(".chip")) e.preventDefault(); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && sleep) stopSleep(); });

// Zet magneet i in dit vak voor magneet `voor` (leeg = achteraan).
// Dingen die elke week terugkomen houden zo veel mogelijk hun nummer, zodat andere dagen niet mee veranderen.
function volgorde(i, d, part, voor) {
  const nu = PB.itemsOn(S, d, part), rij = nu.filter(x => x.id !== i.id), k = rij.findIndex(x => x.id === voor);
  rij.splice(k < 0 ? rij.length : k, 0, i);
  if (rij.every((x, n) => x.id === nu[n].id)) return null;
  const vast = rij.filter(x => x.days), nr = new Map(vast.map(x => [x.id, x.sort]));
  if (vast.some((x, n) => n && x.sort <= vast[n - 1].sort)) { const b = Math.min(...vast.map(x => x.sort)); vast.forEach((x, n) => nr.set(x.id, b + n)); }
  for (let a = 0; a < rij.length; a++) {
    if (nr.has(rij[a].id)) continue;
    let z = a; while (z < rij.length && !nr.has(rij[z].id)) z++;      // losse dingen a..z-1 komen tussen twee vaste
    const l = a ? nr.get(rij[a - 1].id) : null, r = z < rij.length ? nr.get(rij[z].id) : null, n = z - a;
    for (let j = 0; j < n; j++) nr.set(rij[a + j].id, l !== null && r !== null ? l + (r - l) * (j + 1) / (n + 1) : l !== null ? l + j + 1 : r !== null ? r - n + j : j);
    a = z - 1;
  }
  return rij.filter(x => nr.get(x.id) !== x.sort).map(x => () => PB.db.save("items", { sort: nr.get(x.id) }, { id: x.id }));
}
const bewaarVolgorde = (i, d, part, voor, tekst) => { const w = volgorde(i, d, part, voor); return w?.length ? doe(() => Promise.all(w.map(f => f())), tekst) : null; };

function verplaats(i, d, naar, part, voor) {
  if (!i) return;
  if (d === naar && i.part === part) return bewaarVolgorde(i, d, part, voor, "Volgorde aangepast.");
  if (PB.itemsOn(S, naar, part).some(x => x.picto_id === i.picto_id && x.note === i.note)) return PB.toast("Die hangt daar al.");
  // Past de tijd niet bij het nieuwe dagdeel, dan gaat hij eraf
  const s = S.settings, t = PB.hm(i.at), grens = { ochtend: ["00:00", PB.hm(s.middag)], middag: [PB.hm(s.middag), PB.hm(s.avond)], avond: [PB.hm(s.avond), "24:00"] }[part];
  const at = t && t >= grens[0] && t < grens[1] ? i.at : null, extra = t && !at ? ` De tijd ${t} is eraf gehaald.` : "";
  const ga = async mode => {
    await doe(() => PB.db.move(i.id, d, naar, part, at, mode), "Verplaatst." + extra);
    const n = PB.itemsOn(S, naar, part).find(x => x.picto_id === i.picto_id && x.note === i.note);      // kan een nieuw nummer hebben gekregen
    if (n) await bewaarVolgorde(n, naar, part, voor, "Verplaatst." + extra);
  };
  if (i.day) return ga("keer");
  const n = PB.DAYS[PB.dow(d)], n2 = PB.DAYS[PB.dow(naar)], dagen = WD.filter(x => i.days.includes(x));
  frm.innerHTML = `<h2>${esc(PB.label(S, i))}</h2><p>Naar ${n2}${part}. Voor wanneer geldt dat?</p>
  <div class="keuzes"><button class="btn" type="button" data-mode="keer">Alleen ${n} ${PB.nice(d)}</button><button class="btn licht" type="button" data-mode="dag">${d === naar ? `Elke ${n}` : `Voortaan elke ${n2} in plaats van ${n}`}</button>${d === naar && dagen.length > 1 ? `<button class="btn licht" type="button" data-mode="alles">Alle dagen: ${dagen.map(kort).join(", ")}</button>` : ""}<button class="btn licht" type="button" data-sluit>Annuleren</button></div>`;
  frm.onchange = null; frm.onsubmit = e => e.preventDefault();
  frm.onclick = e => { const b = e.target.closest("[data-mode]"); if (b && !b.disabled) { frm.querySelectorAll("[data-mode]").forEach(x => x.disabled = true); ga(b.dataset.mode).then(() => frm.querySelectorAll("[data-mode]").forEach(x => x.disabled = false)); } };
  dlg.showModal();
}

// ---------- Klikken ----------
document.addEventListener("click", e => {
  if (netGesleept || (kijk && !e.target.closest("[data-do=vorige],[data-do=volgende],[data-do=nu]"))) return;
  const q = s => e.target.closest(s); let b;
  if (q("[data-sluit]")) dlg.close();
  else if (b = q("[data-nieuw]")) itemForm({ part: b.dataset.nieuw, tick: true }, b.dataset.d);
  else if (b = q("[data-item]")) itemForm(S.items.find(i => i.id === b.dataset.item), b.dataset.d);
  else if (b = q("[data-picto]")) pictoForm(S.pictos.find(p => p.id === b.dataset.picto));
  else if (b = q("[data-kijker]")) kijkerForm((kijkers || []).find(k => k.email === b.dataset.kijker));
  else if (b = q("[data-titel]")) titelForm(b.dataset.titel);
  else if (b = q("[data-do]")) ({
    vorige: () => { day = PB.addDays(day, -7); load(); }, volgende: () => { day = PB.addDays(day, 7); load(); }, nu: () => { day = PB.today(); load(); },
    kopie: () => kopieer().catch(x => PB.toast("Dat lukte niet: " + x.message)), magneet: () => pictoForm({}), luister: () => new Audio("geluid/melding.wav").play().catch(() => PB.toast("Het geluid speelt niet af.")),
    testmelding: async () => {
      try { if (!await PB.db.aantalMeldingen()) return PB.toast("Zet eerst op het bord de meldingen aan."); await PB.db.testMelding(); PB.toast("Testmelding verstuurd."); }
      catch (x) { PB.toast("Dat lukte niet: " + x.message); }
    }, uitloggen: async () => { await PB.db.logout(); location.reload(); }
  })[b.dataset.do]();
});
document.addEventListener("submit", e => {
  if (e.target.id !== "setf") return; e.preventDefault(); const f = e.target;
  if (!(f.ochtend.value < f.middag.value && f.middag.value < f.avond.value)) return PB.toast("Zet de tijden op volgorde: ochtend, middag, avond.");
  const texts = Object.fromEntries(TX.map(([k]) => [k, f["t-" + k].value.trim()]).filter(([k, v]) => v && v !== PB.TEXTS[k]));
  for (const k of ["jongen", "robot"]) if (f[k].value.trim()) texts[k] = f[k].value.trim();
  doe(() => PB.db.save("settings", { kid_name: f.kid_name.value.trim() || "kanjer", ochtend: f.ochtend.value, middag: f.middag.value, avond: f.avond.value, remind_on: f.remind_on.checked, remind_mood: f.remind_mood.checked, speak_on: f.speak_on.checked, remind_at: f.remind_at.value, texts }, { id: 1 }));
});
function route() { const t = location.hash.slice(1); tab = ["week", "magneten", "dagboek", "terugblik", "instellingen"].includes(t) && !(kijk && ["magneten", "instellingen"].includes(t)) ? t : "week"; }
document.addEventListener("click", e => { const b = e.target.closest("[data-maand]"); if (b) { maand = naast(+b.dataset.maand); load(); } });
addEventListener("hashchange", () => { route(); if (S) load(); });
async function start() {
  const me = await PB.gate(true, start); if (!me) return;
  if (me.offline) { $("#main").hidden = false; $("#main").innerHTML = '<p class="vlak">Geen verbinding. Open de pagina opnieuw als er weer internet is.</p>'; return; }
  kijk = !!me.kijker; document.body.classList.toggle("kijk", kijk);
  if (kijk) { const b = $("#naarBord"); b.textContent = "Uitloggen"; b.href = "#"; b.onclick = async e => { e.preventDefault(); await PB.db.logout(); location.reload(); }; }
  $("#nav").hidden = $("#main").hidden = false; if (PB.DEMO && !kijk) $("#naarBord").href = "index.html?demo"; route(); await load();
  if (!volgt) { volgt = true; PB.db.volg(ververs).catch(() => { volgt = false; }); }
  if (tab === "week" && innerWidth <= 1000) $(".dagvak.nu")?.scrollIntoView({ block: "start" });
}
// Niet verversen terwijl er iets ingevuld wordt
const ververs = () => { if (!document.hidden && S && !dlg.open && !sleep && tab !== "instellingen") load(); };
document.addEventListener("visibilitychange", ververs);
let volgt = false;
start();
}
