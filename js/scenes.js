// De jongen en de robot doen elke taak voor. PBScene.play(naam, {title, sub}) → Promise (klaar bij sluiten).
// maatjes/<naam>.webp is een vel van 2x2 beelden: 1 linksboven, 2 rechtsboven, 3 linksonder, 4 rechtsonder (duim omhoog).
// seq = [beeld, seconden]; daarna volgt altijd beeld 4. Samen steeds 3 seconden.
// film/<naam>.mp4 is het echte filmpje (8 s, in Filmora gemaakt van beeld 1). Lukt dat niet, dan spelen de tekeningen.
// duim = na hoeveel seconden film de duim omhoog is; dan komt de tekst. film: 0 = alleen tekeningen.
(function () {
  const om = [[1, .35], [2, .35], [1, .35], [2, .35], [1, .35], [2, .35], [3, .9]], stap = [[1, .9], [2, 1], [3, 1.1]];
  const SC = {
    duim: { n: "Goed gedaan (high five)", seq: [[1, .8], [2, .9], [3, 1.3]] },
    douchen: { n: "Douchen", seq: stap, fx: "bel", film: 0 }, huiswerk: { n: "Huiswerk", seq: stap }, tas: { n: "Tas inpakken", seq: stap },
    scouting: { n: "Scouting", seq: stap, fx: "vonk" }, tanden: { n: "Tanden poetsen", seq: om }, aankleden: { n: "Aankleden", seq: stap },
    eten: { n: "Eten", seq: stap }, slapen: { n: "Slapen", seq: stap, fx: "zzz" }, school: { n: "School", seq: om },
    feest: { n: "Feest", seq: [[1, .7], [2, .5], [3, .45], [2, .45], [3, .9]], fx: "conf" }, opruimen: { n: "Opruimen", seq: stap },
    buiten: { n: "Buiten spelen", seq: [[1, .8], [2, .9], [3, 1.3]] }, samen: { n: "Bezoek", vel: "bezoek", seq: stap, duim: 3.7 }, vissen: { n: "Vissen voeren", seq: stap }, garnalen: { n: "Garnalen voeren", seq: stap },
    kijken: { n: "Kijken en tellen", vel: "duim", seq: [[1, .8], [2, .9], [3, 1.3]] },
    bed: { n: "Bed opmaken", seq: stap, duim: 6.3 }, logeren: { n: "Logeren", seq: stap }, wieltjes: { n: "Wieltjesdag", seq: stap },
    stacaravan: { n: "Stacaravan", seq: stap }, vakantie: { n: "Op vakantie", seq: stap }, hengelen: { n: "Vissen met een hengel", seq: stap, duim: 6.1 },
    geen: { n: "Geen, alleen een geheugensteuntje", vel: "duim", seq: [[1, .8], [2, .9], [3, 1.3]] }
  };
  const url = sc => `maatjes/${sc}.webp`, vel = k => url(SC[k].vel || k);
  // Vier lagen over elkaar, elk met één beeld van het vel
  const lagen = src => [1, 2, 3, 4].map(i => `<i class="mf m${i}" style="background-image:url(${src})"></i>`).join("");
  const toon = (el, i) => { el.querySelectorAll(".mf").forEach((f, n) => { f.classList.toggle("oud", f.classList.contains("aan") && n !== i - 1); f.classList.toggle("aan", n === i - 1); }); };

  const css = `
.mf{position:absolute;inset:0;background-size:204% 204%;background-repeat:no-repeat;opacity:0}
.mf.m1{background-position:.96% .96%}.mf.m2{background-position:99.04% .96%}.mf.m3{background-position:.96% 99.04%}.mf.m4{background-position:99.04% 99.04%}
.mf.oud{opacity:1;z-index:1}.mf.aan{opacity:1;z-index:2;animation:mfIn .12s both,mfPlop .35s ease-out}
@keyframes mfIn{from{opacity:0}}@keyframes mfPlop{0%{transform:none}40%{transform:scale(1.018)}100%{transform:none}}
.ps-ov{position:fixed;inset:0;z-index:50;display:grid;place-items:center;background:rgba(18,30,44,.76);padding:14px;animation:psFade .25s both}
.ps-box{width:min(94vw,600px);max-height:96vh;overflow:auto;border-radius:22px;background:#fff;color:#20303a;text-align:center;box-shadow:0 24px 70px rgba(0,0,0,.45)}
.ps-stage{aspect-ratio:3/2;overflow:hidden;background:#cfe4f2;position:relative}
.ps-film{position:absolute;inset:0}.ps-film.teken{animation:psZoom 3s ease-out both}
.ps-film video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:4}
.ps-fx{position:absolute;inset:0;z-index:5;pointer-events:none;overflow:hidden}.ps-fx>*{position:absolute}
.ps-msg{padding:16px 18px 20px;opacity:0;transition:opacity .4s}.duim .ps-msg{opacity:1}
.ps-msg h2{font-size:28px;margin:0}.ps-msg p{margin:6px 0 14px;font-size:18px;color:#4d616d}
.fx-ster{width:9%;transform:scale(0)}.duim .fx-ster{animation:fxSter .7s cubic-bezier(.3,1.7,.5,1) forwards}
.fx-bel{bottom:-8%;border-radius:50%;border:2px solid rgba(255,255,255,.9);background:rgba(255,255,255,.28);animation:fxOp 4s linear infinite}
.fx-vonk{bottom:22%;width:1.1%;aspect-ratio:1;border-radius:50%;background:#ffd34d;box-shadow:0 0 8px #ff8a2a;animation:fxOp 2.4s linear infinite}
.fx-conf{top:-6%;width:2%;height:4.5%;border-radius:3px;animation:fxVal 3s linear infinite both}
.fx-z{left:34%;top:32%;font:600 clamp(24px,7vw,44px) Fredoka,sans-serif;color:#fff;animation:fxZ 2.7s ease-out infinite both}
@keyframes psFade{from{opacity:0}}@keyframes psZoom{to{transform:scale(1.05)}}
@keyframes fxSter{to{transform:scale(1) rotate(20deg)}}
@keyframes fxOp{to{translate:10px -420px;opacity:0}}
@keyframes fxVal{to{transform:translateY(460px) rotate(400deg)}}
@keyframes fxZ{from{transform:translateY(20px);opacity:0}30%{opacity:1}to{transform:translate(50px,-110px);opacity:0}}
@media (prefers-reduced-motion:reduce){.ps-stage *,.duo *{animation:none!important}.fx-ster{transform:none}.fx-bel,.fx-vonk,.fx-conf,.fx-z{display:none}}`;
  const st = document.createElement("style"); st.textContent = css; document.head.append(st);
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join(""), rnd = (i, m) => (i * 73 + 19) % m;   // vaste "willekeur"
  const FX = {
    bel: () => many(9, i => `<b class="fx-bel" style="left:${rnd(i, 94)}%;width:${3 + i % 3 * 2}%;aspect-ratio:1;animation-delay:${-i * .5}s"></b>`),
    vonk: () => many(9, i => `<b class="fx-vonk" style="left:${42 + rnd(i, 17)}%;animation-delay:${-i * .3}s"></b>`),
    conf: () => many(26, i => `<b class="fx-conf" style="left:${rnd(i, 98)}%;background:${["#ffd34d", "#5fd0c5", "#ff8f86", "#3f8fdc"][i % 4]};animation-delay:${.7 + rnd(i, 24) / 10}s"></b>`),
    zzz: () => [0, 1, 2].map(i => `<b class="fx-z" style="margin-left:${i * 7}%;animation-delay:${.9 + i * .9}s">Z</b>`).join("")
  };
  const sterren = [[5, 8], [88, 7], [4, 62], [89, 64], [47, 4]].map(([x, y], i) => `<svg class="fx-ster" style="left:${x}%;top:${y}%;animation-delay:${i * .1}s" viewBox="-24 -24 48 48"><path d="M0-22 6-6 22 0 6 6 0 22-6 6-22 0-6-6Z" fill="#ffd34d" stroke="#fff" stroke-width="2"/></svg>`).join("");

  // Een vel eerst helemaal laden, anders knippert het eerste beeld
  const klaar = {}, laad = src => klaar[src] ||= new Promise((ok, mis) => { const im = new Image(); im.onload = () => ok(true); im.onerror = () => { delete klaar[src]; mis(); }; im.src = src; });

  // Het hele filmpje ophalen en bewaren: speelt dan zonder haperen en ook zonder internet
  const films = {}, haal = n => films[n] ||= fetch(`film/${SC[n].vel || n}.mp4`).then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => URL.createObjectURL(b)).catch(e => { delete films[n]; throw e; });
  const metFilm = n => SC[n].film !== 0 && !calm();

  // opDuim wordt aangeroepen op het moment dat de duim omhoog gaat (voor het geluidje)
  function play(name, { title, sub = "", opDuim } = {}) {
    if (!SC[name]) name = "duim";
    const sc = SC[name];
    return new Promise(done => {
      const prev = document.activeElement, ov = document.createElement("div"), timers = [];
      ov.className = "ps-ov"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", title);
      ov.innerHTML = `<div class="ps-box"><div class="ps-stage"><div class="ps-film">${lagen(vel(name))}</div><div class="ps-fx">${sterren}</div></div><div class="ps-msg"><h2></h2><p></p><button class="btn" type="button">Verder</button></div></div>`;
      ov.querySelector("h2").textContent = title; ov.querySelector("p").textContent = sub; if (!sub) ov.querySelector("p").remove();
      const film = ov.querySelector(".ps-film"), btn = ov.querySelector("button"), t0 = Date.now(); let ready = false, bezig = false, v = null;
      const end = () => { if (ready) return; ready = true; timers.forEach(clearTimeout); if (!v) toon(film, 4); ov.classList.add("duim"); btn.focus({ preventScroll: true }); if (opDuim) opDuim(); };
      const close = () => { ov.remove(); removeEventListener("keydown", esc); if (prev && prev.isConnected) prev.focus({ preventScroll: true }); done(); };
      const esc = e => { if (e.key === "Escape") { end(); close(); } if (e.key === "Tab") { e.preventDefault(); btn.focus(); } };
      // Eerste tik: meteen naar het eind. Daarna sluit de knop (of naast het venster tikken).
      ov.addEventListener("click", e => { if (!ready) { if (Date.now() - t0 > 500) { if (v && v.duration) v.currentTime = Math.max(v.currentTime, v.duration - .4); end(); } } else if (e.target === btn || e.target === ov) close(); });
      addEventListener("keydown", esc);
      document.body.append(ov);
      const teken = () => {
        if (ready || bezig) return; bezig = true; if (calm()) return end();
        film.classList.add("teken"); if (FX[sc.fx]) ov.querySelector(".ps-fx").insertAdjacentHTML("afterbegin", FX[sc.fx]());
        let t = 0; sc.seq.forEach(([b, s]) => { timers.push(setTimeout(toon, t * 1000, film, b)); t += s; }); timers.push(setTimeout(end, t * 1000));
      };
      // Geen verbinding of traag: na 4 seconden toch door, zodat Jaydens bord nooit blijft hangen
      const nood = setTimeout(end, 4000); timers.push(nood);
      const tekeningen = () => laad(vel(name)).then(() => { clearTimeout(nood); teken(); }, end);
      if (!metFilm(name)) return tekeningen();
      laad(vel(name)).then(() => { if (!ready && !v && !bezig) toon(film, 1); }, () => {});
      timers.push(setTimeout(() => { if (!bezig) tekeningen(); }, 2500));
      haal(name).then(src => {
        if (ready || bezig) return; bezig = true;
        const el = document.createElement("video"); el.muted = true; el.playsInline = true; el.src = src;
        el.ontimeupdate = () => { if (el.currentTime >= (sc.duim || 5.6)) end(); }; el.onended = end;
        return el.play().then(() => { clearTimeout(nood); if (ready) return; v = el; film.append(el); timers.push(setTimeout(end, 12000)); }, () => { bezig = false; tekeningen(); });
      }, tekeningen);
    });
  }

  // De jongen en de robot boven het bord: knipperen, zwaaien en een duim als er iets klaar is
  function duo(el) {
    el.innerHTML = `<span class="duo">${lagen(url("kop"))}</span>`;
    const d = el.firstChild; let bezig = 0;
    const kort = (b, ms) => { bezig++; const n = bezig; toon(d, b); setTimeout(() => { if (n === bezig) toon(d, 1); }, ms); };
    laad(url("kop")).then(() => { toon(d, 1); if (calm()) return; setTimeout(kort, 500, 3, 1800); let i = 0; setInterval(() => { if (!document.hidden && !d.querySelector(".m3.aan,.m4.aan")) ++i % 6 ? kort(2, 170) : kort(3, 1800); }, 4200); }, () => {});
    return { duim: () => kort(4, 1900), zwaai: () => kort(3, 1800) };
  }
  // Rustig vooruit laden wat vandaag nodig is
  const vooruit = namen => { for (const n of new Set(["duim", "feest", ...namen])) if (SC[n]) { laad(vel(n)).catch(() => {}); if (metFilm(n)) haal(n).catch(() => {}); } };
  window.PBScene = { play, duo, vooruit, SC };
})();
