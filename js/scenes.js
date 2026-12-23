// De goudvis speelt elke taak na. PBScene.play(naam, {title, sub}) → Promise (klaar bij sluiten).
// Een scène = achtergrond, dingen achter en voor de vis, en wat de vis draagt. Na 3 seconden: duim omhoog.
(function () {
  // De vis, kijkt naar rechts. Middelpunt 0,0; ongeveer 210 breed.
  const fish = (wear = "", cls = "") => `<g class="vis ${cls}">
    <path class="v-tail" d="M-54 4C-78-22-106-50-116-42-124-32-108-10-98 4-108 20-124 42-114 50-102 56-76 28-54 4Z" fill="#ff7a1f"/>
    <path d="M-36-40C-26-78 14-92 38-74 28-66 28-58 32-50Z" fill="#ff7a1f"/><path d="M-22-48-10-72M-2-52 8-78M16-52 26-72" stroke="#ffb066" stroke-width="3" stroke-linecap="round"/>
    <path d="M-10 52C-20 66-16 80-4 78 8 74 12 62 10 54Z" fill="#ff7a1f"/>
    <path d="M-64 4C-52-52 8-72 52-48 90-26 92 28 56 48 12 72-46 54-64 4Z" fill="#ff9430"/>
    <path d="M-48 22C-18 54 38 54 72 26 60 58-22 70-48 22Z" fill="#ffd08a"/>
    <path d="M-34-14q8 8 0 16M-18-22q8 8 0 16M-20 4q8 8 0 16M-4-10q8 8 0 16" fill="none" stroke="#e9701a" stroke-width="3" stroke-linecap="round"/>
    <g class="v-eye"><ellipse cx="22" cy="-14" rx="18" ry="21" fill="#fff"/><ellipse cx="59" cy="-13" rx="14" ry="19" fill="#fff"/><circle cx="27" cy="-11" r="10.5" fill="#6b3a14"/><circle cx="61" cy="-10" r="9" fill="#6b3a14"/><circle cx="28" cy="-11" r="6" fill="#1d120a"/><circle cx="62" cy="-10" r="5" fill="#1d120a"/><circle cx="31" cy="-16" r="3.5" fill="#fff"/><circle cx="65" cy="-14" r="3" fill="#fff"/></g>
    <path class="v-mouth" d="M26 19Q46 27 68 17 64 42 46 42 30 40 26 19Z" fill="#8c2b1c"/><path d="M36 36q10-7 20 0-10 8-20 0z" fill="#ff8f86"/>
    <path class="v-fin" d="M-2 20C-20 28-32 48-18 54-2 56 12 40 12 24Z" fill="#ff7a1f"/>
    ${wear}
    <g class="v-thumb"><path d="M30 40Q58 66 88 46" fill="none" stroke="#ff9430" stroke-width="17" stroke-linecap="round"/><path d="M84 18q-3-26 6-26 9 1 7 24z" fill="#ff9430" stroke="#e9701a" stroke-width="2.5"/><rect x="78" y="14" width="34" height="38" rx="12" fill="#ff9430" stroke="#e9701a" stroke-width="2.5"/><path d="M97 24h14M97 33h15M97 42h13" stroke="#e9701a" stroke-width="2.5" stroke-linecap="round"/></g></g>`;

  const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
  const rnd = (i, m) => (i * 73 + 19) % m;          // vaste "willekeur", elke keer hetzelfde beeld
  const d = s => `style="animation-delay:${s}s"`;
  const floor = (c, c2) => `<path d="M0 340h600v60H0z" fill="${c}"/><path d="M0 340h600v8H0z" fill="${c2}"/>`;
  const pic = (a, x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" stroke="#26323a" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">${PBPic.ART[a]}</g>`;
  // Dingen die met een boogje in een tas of bak springen
  const hop = (parts, dx) => parts.map(([a, x, y, s], i) => `<g class="s-hop" style="--dx:${dx - x}px;animation-delay:${.35 + i * .65}s">${pic(a, x, y, s)}</g>`).join("");
  const star = (x, y, i, c = "#ffe27a") => `<g transform="translate(${x} ${y})"><path class="s-star" ${d(3 + i * .12)} d="M0-22 6-6 22 0 6 6 0 22-6 6-22 0-6-6Z" fill="${c}"/></g>`;

  const SC = {
    duim: { n: "Alleen een duim", bg: "#1b9ac0,#0b5f7c", back: `<path d="M0 350q150-24 300 0t300-6v56H0z" fill="#f2d7a6"/><path d="M70 356q-22-60 6-120 20 60-6 120zM102 360q-10-40 14-84 12 46-14 84zM540 356q-20-50 4-104 18 52-4 104z" fill="#3fa66a"/>${many(9, i => `<circle class="s-up" ${d(-i * .5)} cx="${60 + rnd(i, 500)}" cy="400" r="${5 + i % 3 * 3}" fill="#fff" opacity=".45"/>`)}` },
    douchen: { n: "Douchen", bg: "#bfe8f5,#7cc6e2",
      back: `${many(24, i => `<rect x="${i % 6 * 100 + 3}" y="${(i / 6 | 0) * 86 + 3}" width="94" height="80" rx="6" fill="#fff" opacity=".28"/>`)}${floor("#e8f6fb", "#a5d6e8")}<path d="M560 340V70q0-34-40-34H350v30" fill="none" stroke="#7b97a4" stroke-width="13" stroke-linecap="round"/><path d="M296 92q0-30 54-30t54 30z" fill="#a9c3cf"/>`,
      wear: `<g><path d="M-22-46Q-14-104 34-98 80-92 74-38 30-62-22-46Z" fill="#ff8fb1"/><path d="M-26-40Q30-66 78-32" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-dasharray="1 13"/></g>`,
      front: `${many(18, i => `<path class="s-rain" ${d(-(rnd(i, 10) / 10))} d="M${302 + i * 5.6} 100v20" stroke="#2f9fd6" stroke-width="5" stroke-linecap="round"/>`)}${many(10, i => `<circle class="s-foam" ${d(.2 + i * .22)} cx="${175 + rnd(i, 105)}" cy="${225 + rnd(i * 3, 80)}" r="${11 + i % 4 * 5}" fill="#fff" stroke="#bfe8f5" stroke-width="2"/>`)}` },
    huiswerk: { n: "Huiswerk", bg: "#ffe9b8,#ffd07a",
      back: `<rect x="40" y="36" width="190" height="112" rx="8" fill="#2f6b52" stroke="#a8743d" stroke-width="9"/><path d="M66 82h34M83 65v34M122 82h30M172 72h32M172 92h32" stroke="#eaf5ee" stroke-width="6" stroke-linecap="round"/><g class="s-lamp"><circle cx="500" cy="82" r="58" fill="#fff" opacity=".7"/></g><path d="M500 46q28 0 28 28 0 14-12 24v14h-32V98q-12-10-12-24 0-28 28-28z" fill="#ffe27a" stroke="#d99b20" stroke-width="4"/>`,
      wear: `<g fill="none" stroke="#2a4a8c" stroke-width="5"><circle cx="22" cy="-14" r="24"/><ellipse cx="62" cy="-13" rx="18" ry="22"/><path d="M44-20q2-4 2 0"/></g>`,
      front: `<path d="M0 322h600v78H0z" fill="#b9824a"/><path d="M0 322h600v10H0z" fill="#d39c61"/><path d="M330 372l22-62h206l20 62z" fill="#fff" stroke="#c5cfd6" stroke-width="3"/><path class="s-write" pathLength="100" d="M368 326h166M363 341h176M358 356h110" fill="none" stroke="#3f73c9" stroke-width="5" stroke-linecap="round"/><g class="s-pen"><path d="M0 0l8-24 54-74 17 13-54 74z" fill="#ffc43d" stroke="#26323a" stroke-width="3" stroke-linejoin="round"/><path d="M0 0l3-10 6 5z" fill="#26323a"/><path d="M53-86l9-12 17 13-9 12z" fill="#ef6f6c"/></g>` },
    tas: { n: "Tas inpakken", bg: "#d7ecd2,#9ccf9f", back: `${floor("#c89a66", "#b4844f")}${hop([["aankleden", 40, 40, 1.5], ["huiswerk", 200, 20, 1.4], ["buiten", 330, 24, 1.3]], 440)}`,
      front: `<g class="s-bag">${pic("tas", 396, 208, 2.7)}</g>` },
    scouting: { n: "Scouting", bg: "#17264a,#33457a",
      back: `${many(22, i => `<circle class="s-tw" ${d(-(i % 7) * .4)} cx="${rnd(i, 590) + 5}" cy="${rnd(i * 5, 170) + 8}" r="${1.5 + i % 3}" fill="#fff"/>`)}<circle cx="520" cy="66" r="32" fill="#ffeeb0"/><path d="M0 330l60-150 50 110 50-140 74 180z" fill="#1c4b3a"/><path d="M430 340l70-160 70 160z" fill="#4f9d69"/><path d="M500 180l-24 160h48z" fill="#1f4a34"/><path d="M0 332q300-22 600 0v68H0z" fill="#27573f"/>`,
      wear: `<g><path d="M-18 44Q26 74 66 38L72 48Q30 88-22 56Z" fill="#e8503a"/><path d="M18 62l-8 34 18-8 12 12-2-38z" fill="#e8503a"/><circle cx="25" cy="66" r="7" fill="#ffd34d"/></g>`,
      front: `<circle class="s-lamp" cx="452" cy="318" r="90" fill="#ffb347" opacity=".25"/><path d="M400 372l104-24M400 348l104 24" stroke="#8a5a33" stroke-width="16" stroke-linecap="round"/><g class="s-fire"><path d="M452 356q-46-12-28-58 10 16 16 14-4-38 28-62-4 32 16 46 18 48-32 60z" fill="#ff8a2a"/><path d="M452 354q-22-8-10-34 6 8 10 6 0-14 8-22 16 40-8 50z" fill="#ffe27a"/></g>${many(8, i => `<circle class="s-up" ${d(-i * .4)} cx="${430 + i * 6}" cy="290" r="3" fill="#ffcf6b"/>`)}` },
    tanden: { n: "Tanden poetsen", bg: "#d5f2ee,#8fd6cf",
      back: `<rect x="360" y="28" width="190" height="170" rx="24" fill="#f3fbff" stroke="#fff" stroke-width="12"/><path d="M390 150L470 56M430 170l70-84" stroke="#d3ecf6" stroke-width="12" stroke-linecap="round"/>${floor("#fff", "#cfe6e4")}`,
      front: `<g class="s-brush"><rect x="372" y="246" width="190" height="20" rx="10" fill="#3a86e0"/><path d="M372 246v-22h58v22z" fill="#fff" stroke="#b8cfda" stroke-width="3"/><path d="M386 226v18M401 226v18M416 226v18" stroke="#9ed0e8" stroke-width="5"/></g>${many(11, i => `<circle class="s-foam" ${d(.3 + i * .2)} cx="${344 + rnd(i, 70)}" cy="${232 + rnd(i * 3, 60)}" r="${7 + i % 4 * 4}" fill="#fff" stroke="#c9ebe6" stroke-width="2"/>`)}` },
    aankleden: { n: "Aankleden", bg: "#fbdcd0,#f3ae98", back: `<path d="M330 40h230" stroke="#a8743d" stroke-width="10" stroke-linecap="round"/><path d="M380 44v14M500 44v14" stroke="#7a8890" stroke-width="5"/>${pic("aankleden", 332, 54, 1.5)}${pic("aankleden", 452, 54, 1.5)}${floor("#d9896f", "#c4745a")}`,
      wear: `<g class="s-on" ${d(.4)}><path d="M-18 42Q26 72 68 36L74 50Q30 90-24 58Z" fill="#3f8fdc"/><path d="M-6 60l-12 40 20 2 8-34z" fill="#3f8fdc"/><path d="M-16 88l20 3" stroke="#fff" stroke-width="5"/></g><g class="s-on" ${d(1.2)}><path d="M-24-40Q-18-98 32-94 78-88 74-38 26-62-24-40Z" fill="#4f9d69"/><path d="M-28-40Q26-68 78-34" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round"/><circle cx="30" cy="-98" r="13" fill="#fff"/></g><g class="s-on" ${d(2)}><path d="M2-26h42q2 26-20 28T2-26zM48-26h28q2 24-14 26T48-26z" fill="#26323a"/><path d="M0-26h78" stroke="#26323a" stroke-width="6"/><path d="M10-18l10 10M54-18l8 8" stroke="#fff" stroke-width="4" opacity=".6"/></g>` },
    eten: { n: "Eten", bg: "#fff0c9,#ffd68a", back: `<path d="M0 0h600v46q-25 26-50 0-25 26-50 0-25 26-50 0-25 26-50 0-25 26-50 0-25 26-50 0-25 26-50 0-25 26-50 0-25 26-50 0-25 26-50 0-25 26-50 0-25 26-50 0z" fill="#ef7f6d"/>`,
      wear: `<path d="M-12 46Q26 68 62 40L48 90Q24 104 2 88Z" fill="#fff" stroke="#e2d3b0" stroke-width="3"/>`,
      front: `<path d="M0 330h600v70H0z" fill="#c98f58"/><path d="M0 330h600v10H0z" fill="#e0ab74"/><ellipse cx="460" cy="352" rx="96" ry="22" fill="#fff" stroke="#d6dde1" stroke-width="4"/>${[["#ef5b4c", 420], ["#62b35c", 460], ["#ffb02e", 500]].map(([c, x], i) => `<circle class="s-bite" style="--dx:${352 - x}px;animation-delay:${.4 + i * .8}s" cx="${x}" cy="330" r="21" fill="${c}" stroke="#26323a" stroke-width="3"/>`).join("")}` },
    slapen: { n: "Slapen", bg: "#131c3f,#2c3a70", back: `${many(20, i => `<circle class="s-tw" ${d(-(i % 7) * .5)} cx="${rnd(i, 590) + 5}" cy="${rnd(i * 5, 200) + 8}" r="${1.5 + i % 3}" fill="#fff"/>`)}<path d="M500 36a46 46 0 1 0 46 58 40 40 0 0 1-46-58z" fill="#ffe27a"/><path d="M110 190v190M520 270v110" stroke="#8a5a33" stroke-width="18" stroke-linecap="round"/><path d="M110 316h410v40H110z" fill="#e9eef8"/><rect x="330" y="258" width="130" height="62" rx="24" fill="#fff"/>`,
      wear: `<g><path d="M-22-44Q-16-92 30-86 72-80 74-42 26-64-22-44Z" fill="#5f7fe0"/><path d="M-8-70Q-50-96-72-56" fill="none" stroke="#5f7fe0" stroke-width="22" stroke-linecap="round"/><circle cx="-74" cy="-48" r="12" fill="#fff"/></g>`, sleep: true,
      front: `<path class="s-breath" d="M118 356V300q0-30 40-30h130q60 4 70 50l6 36z" fill="#6f8cf0" stroke="#4e69c4" stroke-width="4"/>${[0, 1, 2].map(i => `<text class="s-zzz" ${d(i * .9)} x="${400 + i * 22}" y="180" font-size="${34 + i * 10}">Z</text>`).join("")}` },
    school: { n: "School", bg: "#a9def2,#dff4e4", back: `<g class="s-cloud"><path d="M60 90q0-26 30-26 10-26 40-16 30 0 26 42z" fill="#fff"/></g><path d="M0 330q300-30 600 0v70H0z" fill="#7cc36a"/>${pic("school", 360, 96, 3.7)}<path d="M0 372h600" stroke="#e8d5a8" stroke-width="34"/>`,
      wear: `<g><rect x="-66" y="-26" width="42" height="62" rx="14" fill="#3f8fdc" stroke="#26323a" stroke-width="3"/><path d="M-62 6h34" stroke="#ffd34d" stroke-width="7"/></g>`, cls: "s-come", front: "" },
    feest: { n: "Feest", bg: "#5c3b8c,#a4508b", back: `<path d="M0 26q150 70 300 0t300 0" fill="none" stroke="#fff" stroke-width="4"/>${many(12, i => `<path class="s-tw" ${d(-(i % 5) * .4)} d="M${20 + i * 50} ${[42, 56, 60, 54, 40, 30, 42, 56, 60, 54, 40, 30][i]}l22 2-13 26z" fill="${["#ffd34d", "#5fd0c5", "#ff8f86"][i % 3]}"/>`)}<path d="M0 346h600v54H0z" fill="#3f2766"/>`,
      wear: `<g transform="translate(30 -66) rotate(8)"><path d="M-28 6L0-64 28 6Q0 18-28 6Z" fill="#ffd34d"/><path d="M-18-18l30-8M-24-2l46-6" stroke="#e8503a" stroke-width="7"/><circle cy="-66" r="11" fill="#5fd0c5"/></g>`,
      front: `<g class="s-bag">${pic("feest", 420, 230, 2.2)}</g>${many(26, i => `<rect class="s-conf" ${d(rnd(i, 24) / 10)} x="${rnd(i, 590)}" y="-20" width="11" height="17" rx="3" fill="${["#ffd34d", "#5fd0c5", "#ff8f86", "#fff"][i % 4]}"/>`)}` },
    opruimen: { n: "Opruimen", bg: "#cfe0fb,#9dbcf0", back: `<path d="M0 340h600v60H0z" fill="#d6a36c"/><path d="M0 340h600v8H0z" fill="#bd8a54"/>${hop([["buiten", 40, 250, 1.3], ["gamen", 210, 30, 1.3], ["huiswerk", 330, 40, 1.3]], 440)}`,
      front: `<g class="s-bag"><path d="M400 250h170l-14 118H414z" fill="#ffc43d" stroke="#26323a" stroke-width="5" stroke-linejoin="round"/><path d="M392 236h186v24H392z" fill="#f0a72a" stroke="#26323a" stroke-width="5" stroke-linejoin="round"/></g>` },
    buiten: { n: "Buiten spelen", bg: "#8fd6f5,#dff5ea", back: `<circle class="s-lamp" cx="520" cy="70" r="40" fill="#ffd34d"/><g class="s-cloud"><path d="M90 96q0-26 30-26 10-26 40-16 30 0 26 42z" fill="#fff"/></g><path d="M0 320q160-40 320-8t280-14v102H0z" fill="#7cc36a"/>`, front: `<g class="s-ball"><g class="s-spin"><circle r="36" fill="#fff" stroke="#26323a" stroke-width="4"/><path d="M0-16l15 11-6 18H-9l-6-18z" fill="#26323a"/><path d="M0-16v-18M15-5l17-6M9 13l11 15M-9 13l-11 15M-15-5l-17-6" stroke="#26323a" stroke-width="4"/></g></g>` },
    samen: { n: "Samen (hartjes)", bg: "#ffd9d2,#ff9f92", back: `<path d="M0 346h600v54H0z" fill="#e67f70"/>`, front: `<g transform="translate(640 262) scale(-.9 .9)" style="filter:hue-rotate(150deg)">${fish()}</g>${many(9, i => `<path class="s-up" ${d(-i * .45)} transform="translate(${250 + rnd(i, 180)} 330)" d="M0 12q-24-18-12-28 8-5 12 5 4-10 12-5 12 10-12 28z" fill="#fff" opacity=".85"/>`)}`, x: 150 },
    vissen: { n: "Vissen voeren (filmpje)", video: "vid/vis.mp4", poster: "vid/vis-start.webp", still: "vid/vis-duim.webp" }
  };

  const css = `
.vis{transform-box:fill-box}
.v-tail{transform-box:fill-box;transform-origin:right center;animation:vTail .5s ease-in-out infinite alternate}
.v-fin{transform-box:fill-box;transform-origin:right top;animation:vFin .8s ease-in-out infinite alternate}
.v-eye{transform-origin:40px -14px;animation:vBlink 3.7s infinite}
.v-thumb{transform-origin:40px 44px;transform:scale(0);transition:transform .45s cubic-bezier(.3,1.7,.5,1)}
.duim .v-thumb{transform:scale(1)}
.slaap .v-eye{animation:none;transform:scaleY(.08)}
.duim .slaap .v-eye{transform:none;transition:transform .3s}
@keyframes vTail{from{transform:scaleX(1)}to{transform:scaleX(.62) skewY(7deg)}}
@keyframes vFin{to{transform:rotate(16deg)}}
@keyframes vBlink{0%,93%,100%{transform:none}96%{transform:scaleY(.08)}}
.ps-ov{position:fixed;inset:0;z-index:50;display:grid;place-items:center;background:rgba(18,30,44,.76);padding:14px;animation:psFade .25s both}
.ps-box{width:min(94vw,560px);max-height:96vh;overflow:auto;border-radius:22px;background:#fff;color:#20303a;text-align:center;box-shadow:0 24px 70px rgba(0,0,0,.45)}
.ps-stage{aspect-ratio:3/2;overflow:hidden;background:#0d5f7a;position:relative}
.ps-stage svg,.ps-stage video,.ps-stage img{position:absolute;inset:0;width:100%;height:100%;display:block;object-fit:cover}
.ps-stage *{transform-box:fill-box}.ps-stage .v-eye,.ps-stage .v-thumb{transform-box:view-box}
.ps-msg{padding:16px 18px 20px;opacity:0;transition:opacity .4s}
.duim .ps-msg{opacity:1}
.ps-msg h2{font-size:28px;margin:0}.ps-msg p{margin:6px 0 14px;font-size:18px;color:#4d616d}
.s-float{animation:sFloat 1.3s ease-in-out infinite alternate}
.s-float.s-come{animation:sCome 2.6s ease-out both}
.s-star{transform-origin:center;transform:scale(0);animation:sStar .7s cubic-bezier(.3,1.7,.5,1) forwards}
.s-up{animation:sUp 4s linear infinite}
.s-rain{animation:sRain .8s linear infinite}
.s-foam{transform-origin:center;animation:sPop .5s cubic-bezier(.3,1.6,.5,1) both}
.s-lamp{transform-origin:center;animation:sLamp 2s ease-in-out infinite alternate}
.s-write{stroke-dasharray:100;animation:sWrite 2.8s linear both}
.ps-stage .s-pen{transform-box:view-box;transform-origin:0 0;animation:sPen 2.8s linear both}
.s-hop{transform-origin:center;animation:sHop .75s ease-in both}
.s-bag{transform-origin:center bottom;animation:sBag .65s .35s 4 ease-out}
.s-fire{transform-origin:center bottom;animation:sFire .35s ease-in-out infinite alternate}
.s-tw{animation:sTw 1.8s ease-in-out infinite alternate}
.s-brush{animation:sBrush .28s ease-in-out 10 alternate}
.s-on{animation:sOn .55s cubic-bezier(.3,1.5,.5,1) both}
.s-bite{animation:sBite .6s ease-in both}
.s-breath{transform-origin:center bottom;animation:sBreath 1.5s ease-in-out infinite alternate}
.s-zzz{font-family:Fredoka,sans-serif;font-weight:600;fill:#fff;animation:sZ 2.7s ease-out infinite both}
.s-cloud{animation:sCloud 9s linear infinite alternate}
.s-conf{animation:sConf 3s linear infinite both}
.ps-stage .s-ball{transform-box:view-box;transform-origin:0 0;animation:sBall 3s linear both}.s-spin{transform-origin:center;animation:sSpin 1.5s linear infinite}
@keyframes psFade{from{opacity:0}}
@keyframes sFloat{from{transform:translateY(-6px)}to{transform:translateY(8px)}}
@keyframes sCome{from{transform:translateX(-330px)}70%{transform:translate(0,-8px)}to{transform:none}}
@keyframes sStar{to{transform:scale(1) rotate(45deg)}}
@keyframes sUp{to{translate:8px -420px;opacity:0}}
@keyframes sRain{to{transform:translateY(230px)}}
@keyframes sPop{from{transform:scale(0)}}
@keyframes sLamp{from{transform:scale(.86)}to{transform:scale(1.1)}}
@keyframes sWrite{from{stroke-dashoffset:100}to{stroke-dashoffset:0}}
@keyframes sPen{0%{transform:translate(368px,326px)}36%{transform:translate(534px,326px)}38%{transform:translate(363px,341px)}75%{transform:translate(539px,341px)}77%{transform:translate(358px,356px)}100%{transform:translate(468px,356px)}}
@keyframes sHop{0%{transform:none}45%{transform:translate(calc(var(--dx)*.5),-40px) rotate(90deg)}95%{opacity:1}100%{transform:translate(var(--dx),220px) rotate(200deg) scale(.5);opacity:0}}
@keyframes sBag{0%,70%,100%{transform:none}85%{transform:scale(1.08,.9)}}
@keyframes sFire{from{transform:scale(1,.94) skewX(-3deg)}to{transform:scale(.94,1.08) skewX(3deg)}}
@keyframes sTw{from{opacity:.45}}
@keyframes sBrush{from{transform:translateX(-20px)}to{transform:translateX(16px)}}
@keyframes sOn{from{transform:translateY(-240px);opacity:0}}
@keyframes sBite{0%{transform:none}90%{opacity:1}100%{transform:translate(var(--dx),-82px) scale(.4);opacity:0}}
@keyframes sBreath{to{transform:scaleY(1.06)}}
@keyframes sZ{from{transform:translateY(40px);opacity:0}30%{opacity:1}to{transform:translate(50px,-120px);opacity:0}}
@keyframes sCloud{to{transform:translateX(130px)}}
@keyframes sConf{to{transform:translateY(450px) rotate(400deg)}}
@keyframes sBall{0%{transform:translate(440px,320px)}18%{transform:translate(430px,90px)}36%{transform:translate(420px,240px)}54%{transform:translate(440px,70px)}72%{transform:translate(460px,300px)}84%{transform:translate(470px,230px)}100%{transform:translate(480px,325px)}}
@keyframes sSpin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.ps-stage *,.bowl *{animation-duration:.01s!important;animation-delay:0s!important;animation-iteration-count:1!important}}`;
  const st = document.createElement("style"); st.textContent = css; document.head.append(st);
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  let gid = 0;
  function draw(sc) {
    const g = "psg" + gid++, [a, b] = sc.bg.split(",");
    return `<svg viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="600" height="400" fill="url(#${g})"/>${sc.back || ""}<g transform="translate(${sc.x || 240} 238) scale(1.28)"><g class="s-float ${sc.cls || ""}">${fish(sc.wear, sc.sleep ? "slaap" : "")}</g></g>${sc.front || ""}${star(90, 90, 0)}${star(430, 130, 1)}${star(540, 220, 2)}</svg>`;
  }

  function play(name, { title, sub = "" } = {}) {
    const sc = SC[name] || SC.duim;
    return new Promise(done => {
      const prev = document.activeElement, ov = document.createElement("div");
      ov.className = "ps-ov"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", title);
      const still = sc.video && calm();
      ov.innerHTML = `<div class="ps-box"><div class="ps-stage">${still ? `<img src="${sc.still}" alt="">` : sc.video ? `<video src="${sc.video}" poster="${sc.poster}" muted autoplay playsinline></video>` : draw(sc)}</div><div class="ps-msg"><h2></h2><p></p><button class="btn" type="button">Verder</button></div></div>`;
      ov.querySelector("h2").textContent = title; ov.querySelector("p").textContent = sub; if (!sub) ov.querySelector("p").remove();
      const t0 = Date.now(), btn = ov.querySelector("button"); let ready = false;
      const end = () => { if (ready) return; ready = true; ov.classList.add("duim"); btn.focus(); };
      const close = () => { ov.remove(); removeEventListener("keydown", esc); if (prev && prev.isConnected) prev.focus({ preventScroll: true }); done(); };
      const esc = e => { if (e.key === "Escape") close(); if (e.key === "Tab") { e.preventDefault(); btn.focus(); } };
      // Eerste tik: meteen naar het eind. Daarna sluit de knop (of naast het venster tikken).
      ov.addEventListener("click", e => { if (!ready) { if (Date.now() - t0 > 500) end(); } else if (e.target === btn || e.target === ov) close(); });
      addEventListener("keydown", esc);
      document.body.append(ov);
      const v = ov.querySelector("video");
      if (v) { v.onerror = () => { v.outerHTML = `<img src="${sc.still}" alt="">`; end(); }; v.play().catch(() => {}); }
      setTimeout(end, calm() ? 100 : sc.video ? 4000 : 3000);
    });
  }
  window.PBScene = { play, fish, SC };
})();
