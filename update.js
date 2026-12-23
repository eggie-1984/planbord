// Updatemelding, net als bij het aquarium. Een nieuwe versie wordt op de achtergrond klaargezet (zie sw.js).
// Daarna verschijnt een balk met "Bijwerken" (= opnieuw laden). Er wordt nooit vanzelf herladen, dus een half verhaal blijft staan.
// Iets nieuws online zetten? Hoog dan VERSIE in sw.js en "versie" in versie.json op, allebei hetzelfde.
(() => {
  const sw = navigator.serviceWorker; if (!sw || new URLSearchParams(location.search).has("demo")) return;
  const hadVersie = !!sw.controller;      // allereerste keer openen: geen balk

  const vraagVersie = () => new Promise(klaar => {
    if (!sw.controller) return klaar("");
    const k = new MessageChannel(); k.port1.onmessage = e => klaar(e.data); setTimeout(() => klaar(""), 3000);
    sw.controller.postMessage({ type: "GET_VERSION" }, [k.port2]);
  });
  const toonVersie = async () => { const v = await vraagVersie(); if (v) document.querySelectorAll(".app-versie").forEach(x => { x.textContent = "Versie " + v; }); };

  async function balk() {
    if (document.querySelector("#update-balk")) return;
    const el = document.createElement("div"); el.id = "update-balk"; el.setAttribute("role", "status");
    el.innerHTML = '<img src="icons/bord-192.png" alt=""><div><b>Nieuwe versie staat klaar</b><small></small></div><button class="btn licht" type="button">Later</button><button class="btn" type="button">Bijwerken</button>';
    const [later, nu] = el.querySelectorAll("button");
    later.onclick = () => el.remove();
    nu.onclick = () => { nu.textContent = "Bezig…"; nu.disabled = true; location.reload(); };
    document.body.append(el);
    try {
      const i = await (await fetch("versie.json", { cache: "no-store" })).json();
      if (i.versie) el.querySelector("b").textContent = `Nieuwe versie staat klaar (${i.versie})`;
      el.querySelector("small").textContent = i.nieuw || "";
    } catch (e) {}
  }

  sw.addEventListener("controllerchange", () => { if (hadVersie) balk(); else toonVersie(); });
  toonVersie();
  sw.register("sw.js", { updateViaCache: "none" }).then(reg => {
    const kijk = () => reg.update().catch(() => {});
    kijk(); setInterval(kijk, 30 * 60000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) kijk(); });
  }).catch(() => {});
})();
