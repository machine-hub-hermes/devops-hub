/* cron.js : outil « expressions cron » (décodeur en clair, 5 prochaines exécutions, assistant de création), en français ou en anglais.
   Tourne entièrement dans le navigateur. Inséré par construire.py dans les pages outils/cron/ (fr) et en/tools/cron/ (en).
   Langue : celle de la page (<html lang="en"> = anglais, sinon français). Analyse et calcul des dates communs aux deux langues ;
   seules les phrases changent (PHRASES.fr / PHRASES.en) et les textes de l'interface (TXT.fr / TXT.en).
   Tests : node /home/machine/projet/outils/site/tester_cron.js (fr) et node /home/machine/projet/outils/site/tester_en.js (en) */
(function () {
  "use strict";

  var JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
  var MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var NOMS_JOURS = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
  var NOMS_MOIS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  var RACCOURCIS = {
    "@yearly": "0 0 1 1 *", "@annually": "0 0 1 1 *", "@monthly": "0 0 1 * *", "@weekly": "0 0 * * 0",
    "@daily": "0 0 * * *", "@midnight": "0 0 * * *", "@hourly": "0 * * * *"
  };
  var CHAMPS = [
    { nom: "minute", en: "minute", min: 0, max: 59, total: 60 },
    { nom: "heure", en: "hour", min: 0, max: 23, total: 24 },
    { nom: "jour du mois", en: "day-of-month", min: 1, max: 31, total: 31 },
    { nom: "mois", en: "month", min: 1, max: 12, total: 12, noms: NOMS_MOIS },
    { nom: "jour de la semaine", en: "day-of-week", min: 0, max: 7, total: 7, noms: NOMS_JOURS, dow: true, finEtoile: 6 }
  ];

  /* messages d'erreur de l'analyse */
  var ERR = {
    fr: {
      valeur: function (s, c) { return "Valeur invalide « " + s + " » dans le champ « " + c + " »."; },
      limites: function (n, c, a, b) { return "La valeur " + n + " est hors limites pour le champ « " + c + " » (de " + a + " à " + b + ")."; },
      virgule: function (c) { return "Virgule en trop dans le champ « " + c + " »."; },
      barres: function (p, c) { return "Trop de « / » dans « " + p + " » (champ « " + c + " »)."; },
      pas: function (p, c) { return "Pas invalide « " + p + " » dans le champ « " + c + " » : un nombre entier d'au moins 1 est attendu."; },
      plage: function (p, c) { return "Plage invalide « " + p + " » dans le champ « " + c + " »."; },
      inversee: function (p, c) { return "Plage inversée « " + p + " » dans le champ « " + c + " »."; },
      vide: "Saisissez une expression cron, par exemple */5 * * * *",
      raccourci: function (e) { return "Raccourci inconnu « " + e + " ». Raccourcis valides : @reboot, @hourly, @daily, @midnight, @weekly, @monthly, @yearly, @annually."; },
      nbChamps: function (n) {
        return "Une expression cron compte 5 champs (minute heure jour-du-mois mois jour-de-la-semaine) ; vous en avez " + n +
          ". Ne collez ni la commande ni le nom d'utilisateur ici.";
      }
    },
    en: {
      valeur: function (s, c) { return "Invalid value \"" + s + "\" in the " + c + " field."; },
      limites: function (n, c, a, b) { return "The value " + n + " is out of range for the " + c + " field (" + a + " to " + b + ")."; },
      virgule: function (c) { return "Extra comma in the " + c + " field."; },
      barres: function (p, c) { return "Too many \"/\" in \"" + p + "\" (" + c + " field)."; },
      pas: function (p, c) { return "Invalid step \"" + p + "\" in the " + c + " field: it must be a whole number, 1 or more."; },
      plage: function (p, c) { return "Invalid range \"" + p + "\" in the " + c + " field."; },
      inversee: function (p, c) { return "Backwards range \"" + p + "\" in the " + c + " field (the smaller number comes first)."; },
      vide: "Type a cron expression, for example */5 * * * *",
      raccourci: function (e) { return "Unknown shortcut \"" + e + "\". Valid shortcuts: @reboot, @hourly, @daily, @midnight, @weekly, @monthly, @yearly, @annually."; },
      nbChamps: function (n) {
        return "A cron expression has 5 fields (minute hour day-of-month month day-of-week); yours has " + n +
          ". Don't paste the command or the user name here.";
      }
    }
  };
  function lg(langue) { return langue === "en" ? "en" : "fr"; }

  function a(obj, cle) { return Object.prototype.hasOwnProperty.call(obj, cle); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function listeFr(el) {
    if (el.length === 1) { return el[0]; }
    return el.slice(0, -1).join(", ") + " et " + el[el.length - 1];
  }
  function listeEn(el) {
    if (el.length === 1) { return el[0]; }
    if (el.length === 2) { return el[0] + " and " + el[1]; }
    return el.slice(0, -1).join(", ") + " and " + el[el.length - 1];
  }
  function ordinal(n) {
    var d = n % 100;
    if (d >= 11 && d <= 13) { return n + "th"; }
    return n + ({ 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th");
  }
  function consecutif(v) { return v.length >= 3 && v[v.length - 1] - v[0] === v.length - 1; }

  /* ---------- analyse (commune aux deux langues) ---------- */

  function nombre(s, def, E, nomChamp) {
    var t = s.toLowerCase();
    if (def.noms && t.length === 3 && a(def.noms, t)) { return def.noms[t]; }
    if (!/^\d+$/.test(s)) { throw new Error(E.valeur(s, nomChamp)); }
    var n = parseInt(s, 10);
    if (n < def.min || n > def.max) { throw new Error(E.limites(n, nomChamp, def.min, def.max)); }
    return n;
  }

  function parseChamp(texte, def, langue) {
    var E = ERR[lg(langue)];
    var nomChamp = lg(langue) === "en" ? def.en : def.nom;
    var valeurs = {};
    var morceaux = texte.split(",");
    var i, k, p, parts, base, pas, debut, fin, ab;
    for (i = 0; i < morceaux.length; i++) {
      p = morceaux[i];
      if (p === "") { throw new Error(E.virgule(nomChamp)); }
      parts = p.split("/");
      if (parts.length > 2) { throw new Error(E.barres(p, nomChamp)); }
      base = parts[0];
      pas = 1;
      if (parts.length === 2) {
        if (!/^\d+$/.test(parts[1]) || parseInt(parts[1], 10) < 1) { throw new Error(E.pas(parts[1], nomChamp)); }
        pas = parseInt(parts[1], 10);
      }
      if (base === "*") {
        debut = def.min;
        fin = def.finEtoile !== undefined ? def.finEtoile : def.max;
      } else if (base.indexOf("-") >= 0) {
        ab = base.split("-");
        if (ab.length !== 2 || ab[0] === "" || ab[1] === "") { throw new Error(E.plage(base, nomChamp)); }
        debut = nombre(ab[0], def, E, nomChamp);
        fin = nombre(ab[1], def, E, nomChamp);
        if (debut > fin) { throw new Error(E.inversee(base, nomChamp)); }
      } else {
        debut = nombre(base, def, E, nomChamp);
        fin = parts.length === 2 ? def.max : debut;
      }
      for (k = debut; k <= fin; k += pas) { valeurs[(def.dow && k === 7) ? 0 : k] = true; }
    }
    var liste = Object.keys(valeurs).map(Number).sort(function (x, y) { return x - y; });
    return { texte: texte, valeurs: liste, etoile: texte.charAt(0) === "*", total: def.total };
  }

  function analyser(expr, langue) {
    var E = ERR[lg(langue)];
    var e = String(expr).trim().replace(/\s+/g, " ");
    if (e === "") { throw new Error(E.vide); }
    if (e.charAt(0) === "@") {
      var m = e.toLowerCase();
      if (m === "@reboot") { return { reboot: true }; }
      if (!a(RACCOURCIS, m)) { throw new Error(E.raccourci(e)); }
      e = RACCOURCIS[m];
    }
    var t = e.split(" ");
    if (t.length !== 5) { throw new Error(E.nbChamps(t.length)); }
    return { reboot: false, texte: t, champs: t.map(function (x, i) { return parseChamp(x, CHAMPS[i], langue); }) };
  }

  function typeChamp(c) {
    if (c.texte === "*" || c.texte === "*/1" || c.valeurs.length === c.total) { return "tout"; }
    if (/^\*\/\d+$/.test(c.texte) && c.valeurs.length > 1) { return "pas"; }
    if (c.valeurs.length === 1) { return "valeur"; }
    return "multi";
  }
  function pasDe(c) { return parseInt(c.texte.slice(2), 10); }
  // */7 en minutes = 0, 7, ... 56 puis 0 : l'écart n'est pas toujours de 7. Seuls les pas qui divisent 60 (ou 24) sont réguliers.
  function irregulier(c) { return (c.total === 60 || c.total === 24) && c.total % pasDe(c) !== 0; }

  /* ---------- phrases : une grammaire par langue, même découpage ---------- */

  var PHRASES = {};

  PHRASES.fr = {
    reboot: "Une seule fois, au démarrage de la machine (à chaque redémarrage).",
    tousLesJours: "tous les jours",
    effaceJour: /^(chaque minute|toutes les )/,
    repart: function (c, unite) {
      return irregulier(c) ? " (" + unite + " " + listeFr(c.valeurs.map(String)) + " : le compte repart de 0 chaque " +
        (unite === "minutes" ? "heure" : "jour") + ")" : "";
    },
    horaire: function (mi, he) {
      var tm = typeChamp(mi), th = typeChamp(he), m, h1, h2, R = PHRASES.fr.repart;
      if (tm === "valeur" && th === "valeur") { return "à " + pad(he.valeurs[0]) + ":" + pad(mi.valeurs[0]); }
      if (tm === "tout" && th === "tout") { return "chaque minute"; }
      if (th === "tout") {
        if (tm === "pas") { return "toutes les " + pasDe(mi) + " minutes" + R(mi, "minutes"); }
        if (tm === "valeur") {
          return mi.valeurs[0] === 0 ? "toutes les heures pile" : "à la minute " + mi.valeurs[0] + " de chaque heure";
        }
        return "aux minutes " + listeFr(mi.valeurs.map(String)) + " de chaque heure";
      }
      if (tm === "valeur") {
        m = mi.valeurs[0];
        if (th === "pas") {
          return (m === 0 ? "toutes les " + pasDe(he) + " heures pile" : "toutes les " + pasDe(he) + " heures, à la minute " + m) + R(he, "heures");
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
        tm === "pas" ? "toutes les " + pasDe(mi) + " minutes" + R(mi, "minutes") : "aux minutes " + listeFr(mi.valeurs.map(String));
      var heures;
      if (th === "valeur") {
        heures = "entre " + pad(he.valeurs[0]) + ":00 et " + pad(he.valeurs[0]) + ":59";
      } else if (consecutif(he.valeurs)) {
        heures = "entre " + pad(he.valeurs[0]) + ":00 et " + pad(he.valeurs[he.valeurs.length - 1]) + ":59";
      } else {
        heures = "pendant les heures " + listeFr(he.valeurs.map(function (h) { return h + "h"; }));
      }
      return debut + ", " + heures;
    },
    jourMois: function (c) {
      var t = typeChamp(c), v = c.valeurs;
      if (t === "valeur") { return v[0] === 1 ? "le 1er du mois" : "le " + v[0] + " du mois"; }
      if (t === "pas") { return "tous les " + pasDe(c) + " jours du mois"; }
      if (consecutif(v)) { return "du " + v[0] + " au " + v[v.length - 1] + " du mois"; }
      return "les " + listeFr(v.map(String)) + " du mois";
    },
    jourSemaine: function (c) {
      var t = typeChamp(c), v = c.valeurs;
      if (t === "valeur") { return "chaque " + JOURS[v[0]]; }
      if (consecutif(v)) { return "du " + JOURS[v[0]] + " au " + JOURS[v[v.length - 1]]; }
      return listeFr(v.map(function (j) { return "le " + JOURS[j]; }));
    },
    ou: function (d, s) { return d + " ou " + s + " (quand les deux champs sont renseignés, cron exécute la commande dès que l'un OU l'autre correspond)"; },
    et: function (d, s) { return d + ", mais seulement " + s; },
    mois: function (c) {
      var t = typeChamp(c), v = c.valeurs;
      if (t === "tout") { return ""; }
      if (t === "valeur") { return "en " + MOIS[v[0] - 1]; }
      if (consecutif(v)) { return "de " + MOIS[v[0] - 1] + " à " + MOIS[v[v.length - 1] - 1]; }
      return "en " + listeFr(v.map(function (x) { return MOIS[x - 1]; }));
    }
  };

  PHRASES.en = {
    reboot: "Once, when the machine starts (after every reboot).",
    tousLesJours: "every day",
    effaceJour: /^every |every hour/,
    repart: function (c, unite) {
      return irregulier(c) ? " (" + unite + " " + listeEn(c.valeurs.map(String)) + ": the count restarts at 0 every " +
        (unite === "minutes" ? "hour" : "day") + ")" : "";
    },
    horaire: function (mi, he) {
      var tm = typeChamp(mi), th = typeChamp(he), m, h1, h2, R = PHRASES.en.repart;
      if (tm === "valeur" && th === "valeur") { return "at " + pad(he.valeurs[0]) + ":" + pad(mi.valeurs[0]); }
      if (tm === "tout" && th === "tout") { return "every minute"; }
      if (th === "tout") {
        if (tm === "pas") { return "every " + pasDe(mi) + " minutes" + R(mi, "minutes"); }
        if (tm === "valeur") {
          return mi.valeurs[0] === 0 ? "every hour, on the hour" : "at " + mi.valeurs[0] + " minutes past every hour";
        }
        return "at minutes " + listeEn(mi.valeurs.map(String)) + " past every hour";
      }
      if (tm === "valeur") {
        m = mi.valeurs[0];
        if (th === "pas") {
          return (m === 0 ? "every " + pasDe(he) + " hours, on the hour" : "every " + pasDe(he) + " hours, at " + m + " minutes past the hour") + R(he, "hours");
        }
        if (consecutif(he.valeurs)) {
          h1 = he.valeurs[0];
          h2 = he.valeurs[he.valeurs.length - 1];
          return m === 0 ? "every hour on the hour, from " + pad(h1) + ":00 to " + pad(h2) + ":00" :
            "at " + m + " minutes past every hour, from " + pad(h1) + ":" + pad(m) + " to " + pad(h2) + ":" + pad(m);
        }
        return "at " + listeEn(he.valeurs.map(function (h) { return pad(h) + ":" + pad(m); }));
      }
      var debut = tm === "tout" ? "every minute" :
        tm === "pas" ? "every " + pasDe(mi) + " minutes" + R(mi, "minutes") : "at minutes " + listeEn(mi.valeurs.map(String));
      var heures;
      if (th === "valeur") {
        heures = "between " + pad(he.valeurs[0]) + ":00 and " + pad(he.valeurs[0]) + ":59";
      } else if (consecutif(he.valeurs)) {
        heures = "between " + pad(he.valeurs[0]) + ":00 and " + pad(he.valeurs[he.valeurs.length - 1]) + ":59";
      } else {
        heures = "during the " + listeEn(he.valeurs.map(function (h) { return pad(h) + ":00"; })) + " hours";
      }
      return debut + ", " + heures;
    },
    jourMois: function (c) {
      var t = typeChamp(c), v = c.valeurs;
      if (t === "valeur") { return "on the " + ordinal(v[0]) + " of the month"; }
      if (t === "pas") { return "every " + pasDe(c) + " days of the month, starting on the 1st"; }
      if (consecutif(v)) { return "from the " + ordinal(v[0]) + " to the " + ordinal(v[v.length - 1]) + " of the month"; }
      return "on the " + listeEn(v.map(ordinal)) + " of the month";
    },
    jourSemaine: function (c) {
      var t = typeChamp(c), v = c.valeurs;
      if (t === "valeur") { return "every " + DAYS[v[0]]; }
      if (consecutif(v)) { return DAYS[v[0]] + " through " + DAYS[v[v.length - 1]]; }
      return "on " + listeEn(v.map(function (j) { return DAYS[j]; }));
    },
    ou: function (d, s) { return d + " or " + s + " (when both day fields are set, cron runs the command as soon as EITHER one matches)"; },
    et: function (d, s) { return d + ", but only " + s.replace(/^every (\w+)$/, "on $1s"); },
    mois: function (c) {
      var t = typeChamp(c), v = c.valeurs;
      if (t === "tout") { return ""; }
      if (t === "valeur") { return "in " + MONTHS[v[0] - 1]; }
      if (consecutif(v)) { return "from " + MONTHS[v[0] - 1] + " to " + MONTHS[v[v.length - 1] - 1]; }
      return "in " + listeEn(v.map(function (x) { return MONTHS[x - 1]; }));
    }
  };

  function decrireJours(dm, ds, P) {
    var td = typeChamp(dm), ts = typeChamp(ds);
    if (td === "tout" && ts === "tout") { return P.tousLesJours; }
    // Deux champs renseignés (sans *) = OU : si l'un couvre tous les jours (1-31, 0-6, 1-7), la commande tourne chaque jour.
    if (!dm.etoile && !ds.etoile && (td === "tout" || ts === "tout")) { return P.tousLesJours; }
    var txtD = td === "tout" ? "" : P.jourMois(dm);
    var txtS = ts === "tout" ? "" : P.jourSemaine(ds);
    if (!txtD) { return txtS; }
    if (!txtS) { return txtD; }
    if (!dm.etoile && !ds.etoile) { return P.ou(txtD, txtS); }
    return P.et(txtD, txtS);
  }

  function decrire(an, langue) {
    var P = PHRASES[lg(langue)];
    if (an.reboot) { return P.reboot; }
    var c = an.champs;
    var horaire = P.horaire(c[0], c[1]);
    var jour = decrireJours(c[2], c[4], P);
    var mois = P.mois(c[3]);
    if (jour === P.tousLesJours && P.effaceJour.test(horaire)) { jour = ""; }
    var p = [horaire];
    if (jour) { p.push(jour); }
    if (mois) { p.push(mois); }
    var s = p.join(", ");
    return s.charAt(0).toUpperCase() + s.slice(1) + ".";
  }

  /* ---------- prochaines exécutions (communes) ---------- */

  function jourOk(d, dm, ds) {
    var okM = dm.valeurs.indexOf(d.getDate()) >= 0;
    var okS = ds.valeurs.indexOf(d.getDay()) >= 0;
    if (!dm.etoile && !ds.etoile) { return okM || okS; }  /* règle de cron : les deux renseignés = OU */
    return okM && okS;
  }

  function prochaines(champs, nb, depuis) {
    var res = [];
    var maintenant = depuis || new Date();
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

  /* ---------- textes de l'interface ---------- */

  var TXT = {
    fr: {
      locale: "fr-FR",
      hDecoder: "Décoder une expression cron", lExpr: "Expression cron (5 champs, ou raccourci comme @daily)", exemples: "Exemples : ",
      boutons: [["*/5 * * * *", "toutes les 5 min"], ["0 3 * * *", "tous les jours à 3 h"], ["30 2 * * 1", "lundi 2 h 30"],
        ["0 0 1 * *", "1er du mois"], ["0 */6 * * *", "toutes les 6 h"], ["0 9-17 * * 1-5", "heures de bureau"], ["@reboot", "au démarrage"]],
      copierExpr: "Copier l'expression", hProchaines: "5 prochaines exécutions",
      versSystemd: "Convertir cette ligne en timer systemd", versSystemdNote: " (le générateur systemd fait la conversion, règle du OU comprise)",
      noteDates: "Les dates sont calculées avec le fuseau horaire de votre navigateur ; cron utilise celui du serveur. " +
        "Un jour du mois ET un jour de la semaine renseignés ensemble : cron exécute la commande si l'un OU l'autre correspond.",
      liReboot: "Pas de date prévue : la commande est lancée au démarrage de la machine.",
      colonnes: ["Minute", "Heure", "Jour du mois", "Mois", "Jour de la semaine"],
      aucune: "Aucune exécution dans les 9 prochaines années (date impossible, comme le 31 février ?).",
      copie: "Copié.", copieKo: "Copie impossible : sélectionnez le texte à la main.", selection: "Texte sélectionné : faites Ctrl+C.",
      hCreer: "Créer une expression cron", lFreq: "Je veux exécuter ma commande :",
      frequences: [["minutes", "toutes les N minutes"], ["heures", "toutes les N heures"], ["jour", "tous les jours à une heure précise"],
        ["semaine", "certains jours de la semaine"], ["mois", "un jour précis du mois"]],
      lN: "Toutes les (nombre)", lMinute: "À la minute (0 à 59)", lJourMois: "Le jour du mois (1 à 31)", lHeure: "À l'heure",
      jours: [["Lun", 1], ["Mar", 2], ["Mer", 3], ["Jeu", 4], ["Ven", 5], ["Sam", 6], ["Dim", 0]],
      eN: function (max) { return "Le nombre doit être un entier entre 1 et " + max + "."; },
      eMinute: "La minute doit être un entier entre 0 et 59.", eHeure: "Choisissez une heure.",
      eJours: "Cochez au moins un jour de la semaine.", eJourMois: "Le jour du mois doit être un entier entre 1 et 31.",
      attention: function (j) { return "Attention : les mois plus courts n'ont pas de jour " + j + ", la commande n'y sera pas exécutée."; }
    },
    en: {
      locale: "en-US",
      hDecoder: "Decode a cron expression", lExpr: "Cron expression (5 fields, or a shortcut such as @daily)", exemples: "Examples: ",
      boutons: [["*/5 * * * *", "every 5 min"], ["0 3 * * *", "daily at 3 am"], ["30 2 * * 1", "Monday 2:30 am"],
        ["0 0 1 * *", "1st of the month"], ["0 */6 * * *", "every 6 hours"], ["0 9-17 * * 1-5", "office hours"], ["@reboot", "at boot"]],
      copierExpr: "Copy expression", hProchaines: "Next 5 runs",
      versSystemd: "Convert this line to a systemd timer", versSystemdNote: " (the systemd generator does the conversion, including the OR rule)",
      noteDates: "Dates use your browser's time zone; cron uses the server's. " +
        "If you set both a day of the month AND a day of the week, cron runs the command when EITHER one matches.",
      liReboot: "No scheduled date: the command runs when the machine boots.",
      colonnes: ["Minute", "Hour", "Day of month", "Month", "Day of week"],
      aucune: "No run in the next 9 years (impossible date, such as February 31?).",
      copie: "Copied.", copieKo: "Couldn't copy: select the text by hand.", selection: "Text selected: press Ctrl+C.",
      hCreer: "Build a cron expression", lFreq: "I want my command to run:",
      frequences: [["minutes", "every N minutes"], ["heures", "every N hours"], ["jour", "every day at a set time"],
        ["semaine", "on certain days of the week"], ["mois", "on one day of the month"]],
      lN: "Every (number)", lMinute: "At minute (0 to 59)", lJourMois: "Day of the month (1 to 31)", lHeure: "At",
      jours: [["Mon", 1], ["Tue", 2], ["Wed", 3], ["Thu", 4], ["Fri", 5], ["Sat", 6], ["Sun", 0]],
      eN: function (max) { return "The number must be a whole number between 1 and " + max + "."; },
      eMinute: "The minute must be a whole number between 0 and 59.", eHeure: "Pick a time.",
      eJours: "Tick at least one day of the week.", eJourMois: "The day of the month must be a whole number between 1 and 31.",
      attention: function (j) { return "Heads up: shorter months have no day " + j + ", so the command won't run in those months."; }
    }
  };

  function languePage() {
    var l = (typeof document !== "undefined" && document.documentElement && document.documentElement.lang) || "";
    return /^en/i.test(l) ? "en" : "fr";
  }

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
    var langue = languePage();
    var T = TXT[langue];
    racine.textContent = "";
    var fmt = new Intl.DateTimeFormat(T.locale, { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

    /* bloc 1 : décoder */
    var b1 = el("div", "outil-bloc");
    b1.appendChild(el("h2", null, T.hDecoder));
    var lab = el("label", null, T.lExpr);
    lab.setAttribute("for", "cron-expr");
    var champ = document.createElement("input");
    champ.type = "text"; champ.id = "cron-expr"; champ.className = "champ-code"; champ.value = "*/5 * * * *";
    champ.spellcheck = false; champ.autocomplete = "off";
    b1.appendChild(lab); b1.appendChild(champ);

    var ex = el("div", "exemples");
    ex.appendChild(el("span", null, T.exemples));
    T.boutons.forEach(function (e) {
      var b = el("button", null, e[1]);
      b.type = "button";
      b.addEventListener("click", function () { champ.value = e[0]; afficher(); });
      ex.appendChild(b);
    });
    b1.appendChild(ex);

    var bCopier = el("button", null, T.copierExpr);
    bCopier.type = "button";
    var etatCopie = el("span", null, "");
    b1.appendChild(bCopier); b1.appendChild(etatCopie);

    var sortie = el("div", "resultat");
    sortie.setAttribute("aria-live", "polite");
    b1.appendChild(sortie);
    var tableau = el("div", "tableau");
    b1.appendChild(tableau);
    b1.appendChild(el("h3", null, T.hProchaines));
    var liste = el("ul", "prochaines");
    b1.appendChild(liste);
    b1.appendChild(el("p", "note", T.noteDates));
    var pSystemd = el("p", "note");
    var lienSystemd = el("a", null, T.versSystemd);
    pSystemd.appendChild(lienSystemd); pSystemd.appendChild(document.createTextNode(T.versSystemdNote));
    b1.appendChild(pSystemd);
    racine.appendChild(b1);

    function afficher() {
      // même chemin relatif en fr (outils/cron/) et en en (en/tools/cron/) : la page systemd est la voisine
      lienSystemd.setAttribute("href", "../systemd/?cron=" + encodeURIComponent(champ.value.trim()) + "#outil");
      sortie.textContent = ""; liste.textContent = ""; tableau.textContent = "";
      var an;
      try { an = analyser(champ.value, langue); } catch (err) {
        sortie.className = "resultat erreur"; sortie.textContent = err.message; return;
      }
      sortie.className = "resultat"; sortie.textContent = decrire(an, langue);
      if (an.reboot) { liste.appendChild(el("li", null, T.liReboot)); return; }
      var t = document.createElement("table");
      var tr1 = document.createElement("tr"), tr2 = document.createElement("tr");
      T.colonnes.forEach(function (n, i) {
        tr1.appendChild(el("th", null, n)); tr2.appendChild(el("td", null, an.texte[i]));
      });
      t.appendChild(tr1); t.appendChild(tr2); tableau.appendChild(t);
      var dates = prochaines(an.champs, 5);
      if (!dates.length) { liste.appendChild(el("li", null, T.aucune)); }
      dates.forEach(function (d) { liste.appendChild(el("li", null, fmt.format(d))); });
    }

    champ.addEventListener("input", afficher);
    bCopier.addEventListener("click", function () {
      var v = champ.value.trim();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(v).then(function () { etatCopie.textContent = T.copie; },
          function () { etatCopie.textContent = T.copieKo; });
      } else {
        champ.select(); etatCopie.textContent = T.selection;
      }
    });

    /* bloc 2 : assistant de création */
    var b2 = el("div", "outil-bloc");
    b2.appendChild(el("h2", null, T.hCreer));
    var labF = el("label", null, T.lFreq);
    labF.setAttribute("for", "cron-freq");
    var sel = document.createElement("select");
    sel.id = "cron-freq";
    T.frequences.forEach(function (o) {
      var op = document.createElement("option");
      op.value = o[0]; op.textContent = o[1]; sel.appendChild(op);
    });
    b2.appendChild(labF); b2.appendChild(sel);

    var fN = champNombre("cron-n", T.lN, 1, 59, 15);
    var fMin = champNombre("cron-minute", T.lMinute, 0, 59, 0);
    var fJour = champNombre("cron-jourmois", T.lJourMois, 1, 31, 1);
    var fHeure = el("div", "ligne");
    var labH = el("label", null, T.lHeure);
    labH.setAttribute("for", "cron-heure");
    var inH = document.createElement("input");
    inH.type = "time"; inH.id = "cron-heure"; inH.value = "03:00";
    fHeure.appendChild(labH); fHeure.appendChild(inH);
    var fJours = el("div", "ligne jours");
    var checks = [];
    T.jours.forEach(function (j) {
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
        if (n === null) { msg.textContent = T.eN(f === "heures" ? 23 : 59); return; }
      }
      if (f === "minutes") {
        expr = (n === 1 ? "*" : "*/" + n) + " * * * *";
      } else if (f === "heures") {
        mn = entier(fMin.input, 0, 59);
        if (mn === null) { msg.textContent = T.eMinute; return; }
        expr = mn + " " + (n === 1 ? "*" : "*/" + n) + " * * *";
      } else {
        hm = /^(\d{1,2}):(\d{2})$/.exec(inH.value);
        if (!hm) { msg.textContent = T.eHeure; return; }
        var base = parseInt(hm[2], 10) + " " + parseInt(hm[1], 10);
        if (f === "jour") {
          expr = base + " * * *";
        } else if (f === "semaine") {
          jours = checks.filter(function (c) { return c.checked; }).map(function (c) { return c.value; });
          if (!jours.length) { msg.textContent = T.eJours; return; }
          expr = base + " * * " + jours.join(",");
        } else {
          var dj = entier(fJour.input, 1, 31);
          if (dj === null) { msg.textContent = T.eJourMois; return; }
          expr = base + " " + dj + " * *";
          if (dj > 28) { msg.textContent = T.attention(dj); }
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
    module.exports = { analyser: analyser, decrire: decrire, prochaines: prochaines, TXT: TXT, construireInterface: construireInterface };
  }
  // la page systemd charge aussi ce fichier pour son mode « depuis une ligne cron » : elle lit le même analyseur
  if (typeof window !== "undefined") { window.CronOutil = { analyser: analyser, prochaines: prochaines }; }
  if (typeof document !== "undefined") {
    var demarrer = function () {
      var racine = document.getElementById("outil");
      if (racine && (racine.getAttribute("data-slug") || "cron") === "cron") { construireInterface(racine); }
    };
    if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", demarrer); } else { demarrer(); }
  }
}());
