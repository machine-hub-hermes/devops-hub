/* cron.js : outil « expressions cron » (décodeur en français, 5 prochaines exécutions, assistant de création).
   Tourne entièrement dans le navigateur. Inséré par construire.py dans la page outils/cron/ (élément #outil).
   Test possible avec Node (si installé) : node -e 'var c=require("/home/machine/projet/outils/site/outils/cron.js");
   console.log(c.decrire(c.analyser("0 9 * * 1")))' */
(function () {
  "use strict";

  var JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
  var MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  var NOMS_JOURS = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
  var NOMS_MOIS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  var RACCOURCIS = {
    "@yearly": "0 0 1 1 *", "@annually": "0 0 1 1 *", "@monthly": "0 0 1 * *", "@weekly": "0 0 * * 0",
    "@daily": "0 0 * * *", "@midnight": "0 0 * * *", "@hourly": "0 * * * *"
  };
  var CHAMPS = [
    { nom: "minute", min: 0, max: 59, total: 60 },
    { nom: "heure", min: 0, max: 23, total: 24 },
    { nom: "jour du mois", min: 1, max: 31, total: 31 },
    { nom: "mois", min: 1, max: 12, total: 12, noms: NOMS_MOIS },
    { nom: "jour de la semaine", min: 0, max: 7, total: 7, noms: NOMS_JOURS, dow: true, finEtoile: 6 }
  ];

  function a(obj, cle) { return Object.prototype.hasOwnProperty.call(obj, cle); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function listeFr(el) {
    if (el.length === 1) { return el[0]; }
    return el.slice(0, -1).join(", ") + " et " + el[el.length - 1];
  }
  function consecutif(v) { return v.length >= 3 && v[v.length - 1] - v[0] === v.length - 1; }

  /* ---------- analyse ---------- */

  function nombre(s, def) {
    var t = s.toLowerCase();
    if (def.noms && t.length === 3 && a(def.noms, t)) { return def.noms[t]; }
    if (!/^\d+$/.test(s)) { throw new Error("Valeur invalide « " + s + " » dans le champ « " + def.nom + " »."); }
    var n = parseInt(s, 10);
    if (n < def.min || n > def.max) {
      throw new Error("La valeur " + n + " est hors limites pour le champ « " + def.nom + " » (de " + def.min + " à " + def.max + ").");
    }
    return n;
  }

  function parseChamp(texte, def) {
    var valeurs = {};
    var morceaux = texte.split(",");
    var i, k, p, parts, base, pas, debut, fin, ab;
    for (i = 0; i < morceaux.length; i++) {
      p = morceaux[i];
      if (p === "") { throw new Error("Virgule en trop dans le champ « " + def.nom + " »."); }
      parts = p.split("/");
      if (parts.length > 2) { throw new Error("Trop de « / » dans « " + p + " » (champ « " + def.nom + " »)."); }
      base = parts[0];
      pas = 1;
      if (parts.length === 2) {
        if (!/^\d+$/.test(parts[1]) || parseInt(parts[1], 10) < 1) {
          throw new Error("Pas invalide « " + parts[1] + " » dans le champ « " + def.nom + " » : un nombre entier d'au moins 1 est attendu.");
        }
        pas = parseInt(parts[1], 10);
      }
      if (base === "*") {
        debut = def.min;
        fin = def.finEtoile !== undefined ? def.finEtoile : def.max;
      } else if (base.indexOf("-") >= 0) {
        ab = base.split("-");
        if (ab.length !== 2 || ab[0] === "" || ab[1] === "") { throw new Error("Plage invalide « " + base + " » dans le champ « " + def.nom + " »."); }
        debut = nombre(ab[0], def);
        fin = nombre(ab[1], def);
        if (debut > fin) { throw new Error("Plage inversée « " + base + " » dans le champ « " + def.nom + " »."); }
      } else {
        debut = nombre(base, def);
        fin = parts.length === 2 ? def.max : debut;
      }
      for (k = debut; k <= fin; k += pas) { valeurs[(def.dow && k === 7) ? 0 : k] = true; }
    }
    var liste = Object.keys(valeurs).map(Number).sort(function (x, y) { return x - y; });
    return { texte: texte, valeurs: liste, etoile: texte.charAt(0) === "*", total: def.total };
  }

  function analyser(expr) {
    var e = String(expr).trim().replace(/\s+/g, " ");
    if (e === "") { throw new Error("Saisissez une expression cron, par exemple */5 * * * *"); }
    if (e.charAt(0) === "@") {
      var m = e.toLowerCase();
      if (m === "@reboot") { return { reboot: true }; }
      if (!a(RACCOURCIS, m)) {
        throw new Error("Raccourci inconnu « " + e + " ». Raccourcis valides : @reboot, @hourly, @daily, @midnight, @weekly, @monthly, @yearly, @annually.");
      }
      e = RACCOURCIS[m];
    }
    var t = e.split(" ");
    if (t.length !== 5) {
      throw new Error("Une expression cron compte 5 champs (minute heure jour-du-mois mois jour-de-la-semaine) ; vous en avez " + t.length +
        ". Ne collez ni la commande ni le nom d'utilisateur ici.");
    }
    return { reboot: false, texte: t, champs: t.map(function (x, i) { return parseChamp(x, CHAMPS[i]); }) };
  }

  /* ---------- phrase en français ---------- */

  function typeChamp(c) {
    if (c.texte === "*" || c.texte === "*/1" || c.valeurs.length === c.total) { return "tout"; }
    if (/^\*\/\d+$/.test(c.texte) && c.valeurs.length > 1) { return "pas"; }
    if (c.valeurs.length === 1) { return "valeur"; }
    return "multi";
  }
  function pasDe(c) { return parseInt(c.texte.slice(2), 10); }

  function decrireHoraire(mi, he) {
    var tm = typeChamp(mi), th = typeChamp(he), m, h1, h2;
    if (tm === "valeur" && th === "valeur") { return "à " + pad(he.valeurs[0]) + ":" + pad(mi.valeurs[0]); }
    if (tm === "tout" && th === "tout") { return "chaque minute"; }
    if (th === "tout") {
      if (tm === "pas") { return "toutes les " + pasDe(mi) + " minutes"; }
      if (tm === "valeur") {
        return mi.valeurs[0] === 0 ? "toutes les heures pile" : "à la minute " + mi.valeurs[0] + " de chaque heure";
      }
      return "aux minutes " + listeFr(mi.valeurs.map(String)) + " de chaque heure";
    }
    if (tm === "valeur") {
      m = mi.valeurs[0];
      if (th === "pas") {
        return m === 0 ? "toutes les " + pasDe(he) + " heures pile" : "toutes les " + pasDe(he) + " heures, à la minute " + m;
      }
      if (consecutif(he.valeurs)) {
        h1 = he.valeurs[0];
        h2 = he.valeurs[he.valeurs.length - 1];
        return m === 0 ? "toutes les heures pile, de " + pad(h1) + ":00 à " + pad(h2) + ":00" :
          "à la minute " + m + " de chaque heure, de " + pad(h1) + ":" + pad(m) + " à " + pad(h2) + ":" + pad(m);
      }
      return "à " + listeFr(he.valeurs.map(function (h) { return pad(h) + ":" + pad(m); }));
    }
    var debut = tm === "tout" ? "chaque minute" :
      tm === "pas" ? "toutes les " + pasDe(mi) + " minutes" : "aux minutes " + listeFr(mi.valeurs.map(String));
    var heures;
    if (th === "valeur") {
      heures = "entre " + pad(he.valeurs[0]) + ":00 et " + pad(he.valeurs[0]) + ":59";
    } else if (consecutif(he.valeurs)) {
      heures = "entre " + pad(he.valeurs[0]) + ":00 et " + pad(he.valeurs[he.valeurs.length - 1]) + ":59";
    } else {
      heures = "pendant les heures " + listeFr(he.valeurs.map(function (h) { return h + "h"; }));
    }
    return debut + ", " + heures;
  }

  function decrireJourMois(c) {
    var t = typeChamp(c), v = c.valeurs;
    if (t === "valeur") { return v[0] === 1 ? "le 1er du mois" : "le " + v[0] + " du mois"; }
    if (t === "pas") { return "tous les " + pasDe(c) + " jours du mois"; }
    if (consecutif(v)) { return "du " + v[0] + " au " + v[v.length - 1] + " du mois"; }
    return "les " + listeFr(v.map(String)) + " du mois";
  }

  function decrireJourSemaine(c) {
    var t = typeChamp(c), v = c.valeurs;
    if (t === "valeur") { return "chaque " + JOURS[v[0]]; }
    if (consecutif(v)) { return "du " + JOURS[v[0]] + " au " + JOURS[v[v.length - 1]]; }
    return listeFr(v.map(function (j) { return "le " + JOURS[j]; }));
  }

  function decrireJours(dm, ds) {
    var td = typeChamp(dm), ts = typeChamp(ds);
    if (td === "tout" && ts === "tout") { return "tous les jours"; }
    var txtD = td === "tout" ? "" : decrireJourMois(dm);
    var txtS = ts === "tout" ? "" : decrireJourSemaine(ds);
    if (!txtD) { return txtS; }
    if (!txtS) { return txtD; }
    if (!dm.etoile && !ds.etoile) {
      return txtD + " ou " + txtS + " (quand les deux champs sont renseignés, cron exécute la commande dès que l'un OU l'autre correspond)";
    }
    return txtD + ", mais seulement " + txtS;
  }

  function decrireMois(c) {
    var t = typeChamp(c), v = c.valeurs;
    if (t === "tout") { return ""; }
    if (t === "valeur") { return "en " + MOIS[v[0] - 1]; }
    if (consecutif(v)) { return "de " + MOIS[v[0] - 1] + " à " + MOIS[v[v.length - 1] - 1]; }
    return "en " + listeFr(v.map(function (x) { return MOIS[x - 1]; }));
  }

  function decrire(an) {
    if (an.reboot) { return "Une seule fois, au démarrage de la machine (à chaque redémarrage)."; }
    var c = an.champs;
    var horaire = decrireHoraire(c[0], c[1]);
    var jour = decrireJours(c[2], c[4]);
    var mois = decrireMois(c[3]);
    if (jour === "tous les jours" && /^(chaque minute|toutes les )/.test(horaire)) { jour = ""; }
    var p = [horaire];
    if (jour) { p.push(jour); }
    if (mois) { p.push(mois); }
    var s = p.join(", ");
    return s.charAt(0).toUpperCase() + s.slice(1) + ".";
  }

  /* ---------- prochaines exécutions ---------- */

  function jourOk(d, dm, ds) {
    var okM = dm.valeurs.indexOf(d.getDate()) >= 0;
    var okS = ds.valeurs.indexOf(d.getDay()) >= 0;
    if (!dm.etoile && !ds.etoile) { return okM || okS; }  /* règle de cron : les deux renseignés = OU */
    return okM && okS;
  }

  function prochaines(champs, nb) {
    var res = [];
    var maintenant = new Date();
    var j, d, h, mi, t, ih, im;
    var heures = champs[1].valeurs, minutes = champs[0].valeurs;
    for (j = 0; j < 366 * 9 && res.length < nb; j++) {
      d = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() + j);
      if (champs[3].valeurs.indexOf(d.getMonth() + 1) < 0) { continue; }
      if (!jourOk(d, champs[2], champs[4])) { continue; }
      for (ih = 0; ih < heures.length && res.length < nb; ih++) {
        for (im = 0; im < minutes.length && res.length < nb; im++) {
          h = heures[ih];
          mi = minutes[im];
          t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, mi, 0);
          if (t > maintenant && t.getHours() === h && t.getMinutes() === mi) { res.push(t); }
        }
      }
    }
    return res;
  }

  /* ---------- interface ---------- */

  function el(tag, classe, texte) {
    var e = document.createElement(tag);
    if (classe) { e.className = classe; }
    if (texte !== undefined && texte !== null) { e.textContent = texte; }
    return e;
  }

  function champNombre(id, libelle, min, max, valeur) {
    var div = el("div", "ligne");
    var lab = el("label", null, libelle);
    lab.setAttribute("for", id);
    var inp = document.createElement("input");
    inp.type = "number"; inp.id = id; inp.min = String(min); inp.max = String(max); inp.value = String(valeur);
    div.appendChild(lab); div.appendChild(inp);
    return { div: div, input: inp };
  }

  function entier(inp, min, max) {
    var n = parseInt(inp.value, 10);
    if (isNaN(n) || n < min || n > max) { return null; }
    return n;
  }

  function construireInterface(racine) {
    racine.textContent = "";
    var fmt = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

    /* bloc 1 : décoder */
    var b1 = el("div", "outil-bloc");
    b1.appendChild(el("h2", null, "Décoder une expression cron"));
    var lab = el("label", null, "Expression cron (5 champs, ou raccourci comme @daily)");
    lab.setAttribute("for", "cron-expr");
    var champ = document.createElement("input");
    champ.type = "text"; champ.id = "cron-expr"; champ.className = "champ-code"; champ.value = "*/5 * * * *";
    champ.spellcheck = false; champ.autocomplete = "off";
    b1.appendChild(lab); b1.appendChild(champ);

    var ex = el("div", "exemples");
    ex.appendChild(el("span", null, "Exemples : "));
    [["*/5 * * * *", "toutes les 5 min"], ["0 3 * * *", "tous les jours à 3 h"], ["30 2 * * 1", "lundi 2 h 30"],
     ["0 0 1 * *", "1er du mois"], ["0 */6 * * *", "toutes les 6 h"], ["0 9-17 * * 1-5", "heures de bureau"], ["@reboot", "au démarrage"]
    ].forEach(function (e) {
      var b = el("button", null, e[1]);
      b.type = "button";
      b.addEventListener("click", function () { champ.value = e[0]; afficher(); });
      ex.appendChild(b);
    });
    b1.appendChild(ex);

    var bCopier = el("button", null, "Copier l'expression");
    bCopier.type = "button";
    var etatCopie = el("span", null, "");
    b1.appendChild(bCopier); b1.appendChild(etatCopie);

    var sortie = el("div", "resultat");
    sortie.setAttribute("aria-live", "polite");
    b1.appendChild(sortie);
    var tableau = el("div", "tableau");
    b1.appendChild(tableau);
    b1.appendChild(el("h3", null, "5 prochaines exécutions"));
    var liste = el("ul", "prochaines");
    b1.appendChild(liste);
    b1.appendChild(el("p", "note", "Les dates sont calculées avec le fuseau horaire de votre navigateur ; cron utilise celui du serveur. " +
      "Un jour du mois ET un jour de la semaine renseignés ensemble : cron exécute la commande si l'un OU l'autre correspond."));
    racine.appendChild(b1);

    function afficher() {
      sortie.textContent = ""; liste.textContent = ""; tableau.textContent = "";
      var an;
      try { an = analyser(champ.value); } catch (err) {
        sortie.className = "resultat erreur"; sortie.textContent = err.message; return;
      }
      sortie.className = "resultat"; sortie.textContent = decrire(an);
      if (an.reboot) { liste.appendChild(el("li", null, "Pas de date prévue : la commande est lancée au démarrage de la machine.")); return; }
      var t = document.createElement("table");
      var tr1 = document.createElement("tr"), tr2 = document.createElement("tr");
      ["Minute", "Heure", "Jour du mois", "Mois", "Jour de la semaine"].forEach(function (n, i) {
        tr1.appendChild(el("th", null, n)); tr2.appendChild(el("td", null, an.texte[i]));
      });
      t.appendChild(tr1); t.appendChild(tr2); tableau.appendChild(t);
      var dates = prochaines(an.champs, 5);
      if (!dates.length) {
        liste.appendChild(el("li", null, "Aucune exécution dans les 9 prochaines années (date impossible, comme le 31 février ?)."));
      }
      dates.forEach(function (d) { liste.appendChild(el("li", null, fmt.format(d))); });
    }

    champ.addEventListener("input", afficher);
    bCopier.addEventListener("click", function () {
      var v = champ.value.trim();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(v).then(function () { etatCopie.textContent = "Copié."; },
          function () { etatCopie.textContent = "Copie impossible : sélectionnez le texte à la main."; });
      } else {
        champ.select(); etatCopie.textContent = "Texte sélectionné : faites Ctrl+C.";
      }
    });

    /* bloc 2 : assistant de création */
    var b2 = el("div", "outil-bloc");
    b2.appendChild(el("h2", null, "Créer une expression cron"));
    var labF = el("label", null, "Je veux exécuter ma commande :");
    labF.setAttribute("for", "cron-freq");
    var sel = document.createElement("select");
    sel.id = "cron-freq";
    [["minutes", "toutes les N minutes"], ["heures", "toutes les N heures"], ["jour", "tous les jours à une heure précise"],
     ["semaine", "certains jours de la semaine"], ["mois", "un jour précis du mois"]].forEach(function (o) {
      var op = document.createElement("option");
      op.value = o[0]; op.textContent = o[1]; sel.appendChild(op);
    });
    b2.appendChild(labF); b2.appendChild(sel);

    var fN = champNombre("cron-n", "Toutes les (nombre)", 1, 59, 15);
    var fMin = champNombre("cron-minute", "À la minute (0 à 59)", 0, 59, 0);
    var fJour = champNombre("cron-jourmois", "Le jour du mois (1 à 31)", 1, 31, 1);
    var fHeure = el("div", "ligne");
    var labH = el("label", null, "À l'heure");
    labH.setAttribute("for", "cron-heure");
    var inH = document.createElement("input");
    inH.type = "time"; inH.id = "cron-heure"; inH.value = "03:00";
    fHeure.appendChild(labH); fHeure.appendChild(inH);
    var fJours = el("div", "ligne jours");
    var checks = [];
    [["Lun", 1], ["Mar", 2], ["Mer", 3], ["Jeu", 4], ["Ven", 5], ["Sam", 6], ["Dim", 0]].forEach(function (j) {
      var l = document.createElement("label");
      var c = document.createElement("input");
      c.type = "checkbox"; c.value = String(j[1]);
      l.appendChild(c); l.appendChild(document.createTextNode(" " + j[0]));
      fJours.appendChild(l); checks.push(c);
    });
    [fN.div, fMin.div, fJours, fJour.div, fHeure].forEach(function (x) { b2.appendChild(x); });
    var msg = el("p", "note", "");
    b2.appendChild(msg);
    racine.appendChild(b2);

    function visibilite() {
      var f = sel.value;
      fN.div.style.display = (f === "minutes" || f === "heures") ? "" : "none";
      fMin.div.style.display = f === "heures" ? "" : "none";
      fJours.style.display = f === "semaine" ? "" : "none";
      fJour.div.style.display = f === "mois" ? "" : "none";
      fHeure.style.display = (f === "jour" || f === "semaine" || f === "mois") ? "" : "none";
      fN.input.max = f === "heures" ? "23" : "59";
    }

    function genere() {
      var f = sel.value, n, mn, hm, expr, jours;
      msg.textContent = "";
      if (f === "minutes" || f === "heures") {
        n = entier(fN.input, 1, f === "heures" ? 23 : 59);
        if (n === null) { msg.textContent = "Le nombre doit être un entier entre 1 et " + (f === "heures" ? 23 : 59) + "."; return; }
      }
      if (f === "minutes") {
        expr = (n === 1 ? "*" : "*/" + n) + " * * * *";
      } else if (f === "heures") {
        mn = entier(fMin.input, 0, 59);
        if (mn === null) { msg.textContent = "La minute doit être un entier entre 0 et 59."; return; }
        expr = mn + " " + (n === 1 ? "*" : "*/" + n) + " * * *";
      } else {
        hm = /^(\d{1,2}):(\d{2})$/.exec(inH.value);
        if (!hm) { msg.textContent = "Choisissez une heure."; return; }
        var base = parseInt(hm[2], 10) + " " + parseInt(hm[1], 10);
        if (f === "jour") {
          expr = base + " * * *";
        } else if (f === "semaine") {
          jours = checks.filter(function (c) { return c.checked; }).map(function (c) { return c.value; });
          if (!jours.length) { msg.textContent = "Cochez au moins un jour de la semaine."; return; }
          expr = base + " * * " + jours.join(",");
        } else {
          var dj = entier(fJour.input, 1, 31);
          if (dj === null) { msg.textContent = "Le jour du mois doit être un entier entre 1 et 31."; return; }
          expr = base + " " + dj + " * *";
          if (dj > 28) { msg.textContent = "Attention : les mois plus courts n'ont pas de jour " + dj + ", la commande n'y sera pas exécutée."; }
        }
      }
      champ.value = expr;
      afficher();
    }

    sel.addEventListener("change", function () { visibilite(); genere(); });
    [fN.input, fMin.input, fJour.input, inH].forEach(function (i) { i.addEventListener("input", genere); });
    checks.forEach(function (c) { c.addEventListener("change", genere); });
    visibilite();
    afficher();
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { analyser: analyser, decrire: decrire, prochaines: prochaines };
  }
  if (typeof document !== "undefined") {
    var demarrer = function () {
      var racine = document.getElementById("outil");
      if (racine) { construireInterface(racine); }
    };
    if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", demarrer); } else { demarrer(); }
  }
}());
