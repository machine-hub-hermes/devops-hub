// restic-retention.js : simulateur de « restic forget --keep-… » (quels instantanés restic garde, et pourquoi).
// Tourne entièrement dans le navigateur. Inséré par construire.py dans outils/restic-retention/ (fr) et en/tools/restic-retention/ (en).
// Langue : celle de la page (<html lang="en"> = anglais, sinon français). Une seule logique ; seuls les textes changent (TXT.fr / TXT.en).
// Test avec Node : node /home/machine/projet/outils/site/tester_retention.js
//
// Algorithme repris de restic, internal/restic/snapshot_policy.go (ApplyPolicy, ymdh/ymd/yw/ym/y, ParseDuration),
// https://github.com/restic/restic, licence BSD-2-Clause, Copyright (c) 2014, Alexander Neumann <alexander@bumpern.de>.
// Réécrit en JavaScript d'après la doc officielle (https://restic.readthedocs.io/en/stable/060_forget.html) et ce code :
// instantanés triés du plus récent au plus ancien ; pour chaque règle, un instantané est gardé quand sa période (heure, jour,
// semaine ISO, mois, année, selon l'heure locale) diffère de celle du dernier gardé par cette règle, tant qu'il reste des
// « places » ; le plus ancien est gardé en plus s'il reste des places (« oldest ») ; --keep-within* compte à rebours depuis
// l'instantané le plus récent (AddDate sur années, mois, jours, puis heures) ; un instantané gardé par une règle l'est pour de bon.
(function () {
  "use strict";

  var JOUR = 86400000, HEURE = 3600000;
  var COMPTES = ["last", "hourly", "daily", "weekly", "monthly", "yearly"];
  var DUREES = ["within", "withinHourly", "withinDaily", "withinWeekly", "withinMonthly", "withinYearly"];
  var OPTION = {
    last: "--keep-last", hourly: "--keep-hourly", daily: "--keep-daily", weekly: "--keep-weekly", monthly: "--keep-monthly",
    yearly: "--keep-yearly", within: "--keep-within", withinHourly: "--keep-within-hourly", withinDaily: "--keep-within-daily",
    withinWeekly: "--keep-within-weekly", withinMonthly: "--keep-within-monthly", withinYearly: "--keep-within-yearly",
    tags: "--keep-tag"
  };

  // ---------- fuseaux horaires (restic découpe les périodes selon l'heure locale de chaque instantané) ----------
  // shortcut: trois fuseaux seulement (UTC, règle de l'UE, règle des États-Unis) ; d'autres si des visiteurs le demandent.
  function nemeDimanche(a, mois, rang) {  // mois 0-11 ; rang 1 = premier, 2 = deuxième, -1 = dernier
    if (rang > 0) {
      var premier = new Date(Date.UTC(a, mois, 1)).getUTCDay();
      return 1 + (7 - premier) % 7 + 7 * (rang - 1);
    }
    var fin = new Date(Date.UTC(a, mois + 1, 0));
    return fin.getUTCDate() - fin.getUTCDay();
  }
  var ZONES = {
    utc: { decalages: [0], decalage: function () { return 0; } },
    europe: { decalages: [120, 60], decalage: function (t) {
      var a = new Date(t).getUTCFullYear();
      return (t >= Date.UTC(a, 2, nemeDimanche(a, 2, -1), 1) && t < Date.UTC(a, 9, nemeDimanche(a, 9, -1), 1)) ? 120 : 60;
    } },
    us: { decalages: [-240, -300], decalage: function (t) {
      var a = new Date(t).getUTCFullYear();
      return (t >= Date.UTC(a, 2, nemeDimanche(a, 2, 2), 7) && t < Date.UTC(a, 10, nemeDimanche(a, 10, 1), 6)) ? -240 : -300;
    } }
  };
  function zoneDe(z) { return ZONES[z] || ZONES.utc; }

  function mur(zone, t) {  // heure locale (« murale ») d'un instant
    var d = new Date(t + zoneDe(zone).decalage(t) * 60000);
    return { a: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, j: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(),
             s: d.getUTCSeconds(), ms: d.getUTCMilliseconds(), js: d.getUTCDay() };
  }

  // Instant d'une heure locale (composantes normalisées comme Date.UTC et Go time.Date : 29 février 2023 = 1er mars).
  // Heure en double (passage à l'heure d'hiver) : la première ; heure inexistante (passage à l'heure d'été) : une heure plus tard.
  function versUTC(zone, a, mo, j, h, mi, s, ms) {
    var Z = zoneDe(zone);
    var w = Date.UTC(a, mo - 1, j, h || 0, mi || 0, s || 0, ms || 0);
    for (var i = 0; i < Z.decalages.length; i++) {
      var t = w - Z.decalages[i] * 60000;
      if (Z.decalage(t) === Z.decalages[i]) { return t; }
    }
    return w - Math.min.apply(null, Z.decalages) * 60000;
  }

  function semaineISO(a, mo, j) {
    var d = new Date(Date.UTC(a, mo - 1, j));
    d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));  // jeudi de la même semaine (lundi-dimanche)
    var an = d.getUTCFullYear();
    return an * 100 + Math.ceil(((d - Date.UTC(an, 0, 1)) / JOUR + 1) / 7);
  }

  var CLES = {
    hourly: function (w) { return w.a * 1000000 + w.mo * 10000 + w.j * 100 + w.h; },
    daily: function (w) { return w.a * 10000 + w.mo * 100 + w.j; },
    weekly: function (w) { return semaineISO(w.a, w.mo, w.j); },
    monthly: function (w) { return w.a * 100 + w.mo; },
    yearly: function (w) { return w.a; }
  };

  // ---------- durées de --keep-within (restic ParseDuration : nombre + y, m, d ou h, répétés ; m = mois) ----------
  function lireDuree(s) {
    s = String(s === undefined || s === null ? "" : s).trim();
    if (s === "") { return { erreur: "vide" }; }
    var d = { y: 0, m: 0, d: 0, h: 0 };
    var re = /(\d+)([a-zA-Z]?)/y, reste = s;
    while (reste !== "") {
      re.lastIndex = 0;
      var m = re.exec(reste);
      if (!m) { return { erreur: "nombre", texte: s }; }
      if (m[2] === "") { return { erreur: "sansUnite", texte: s }; }
      if ("ymdh".indexOf(m[2]) < 0) { return { erreur: "unite", unite: m[2], texte: s }; }
      d[m[2]] = parseInt(m[1], 10);
      reste = reste.slice(m[0].length);
    }
    return { duree: d };
  }
  function texteDuree(d) {
    return (d.y ? d.y + "y" : "") + (d.m ? d.m + "m" : "") + (d.d ? d.d + "d" : "") + (d.h ? d.h + "h" : "");
  }
  function dureeNulle(d) { return !d || (!d.y && !d.m && !d.d && !d.h); }

  // --keep-tag a,b : liste de tags qui doivent tous être présents (restic TagList, virgules, espaces retirés)
  function lireTags(s) { return String(s).split(",").map(function (x) { return x.trim(); }); }
  function aLesTags(tags, liste) {  // restic Snapshot.HasTags
    for (var i = 0; i < liste.length; i++) {
      if (liste[i] === "" && tags.length === 0) { return true; }
      if (tags.indexOf(liste[i]) < 0) { return false; }
    }
    return true;
  }

  // ---------- le cœur : restic ApplyPolicy ----------
  // liste : [{t: instant en ms, tags: [...]}] ; pol : {last..yearly: n (0 = absent, -1 = unlimited), within..withinYearly:
  // {y,m,d,h} ou null, tags: [[...], ...]}. Rend [{t, tags, garde, raisons: [texte restic], regles: [clé]}], du plus récent au plus ancien.
  function politiqueVide(pol) {
    return COMPTES.every(function (k) { return !pol[k]; }) && DUREES.every(function (k) { return dureeNulle(pol[k]); }) &&
      !(pol.tags && pol.tags.length);
  }

  function appliquer(liste, pol, zone) {
    var l = liste.map(function (x) { return { t: x.t, tags: x.tags || [], garde: false, raisons: [], regles: [] }; });
    l.sort(function (a, b) { return b.t - a.t; });
    if (politiqueVide(pol)) {
      l.forEach(function (x) { x.garde = true; x.raisons.push("policy is empty"); x.regles.push("vide"); });
      return l;
    }
    if (!l.length) { return l; }
    var dernier = l[0].t;  // l'outil ne simule pas d'instantané dans le futur : le plus récent est la référence
    var wd = mur(zone, dernier);
    function borne(d) {
      return versUTC(zone, wd.a - d.y, wd.mo - d.m, wd.j - d.d, wd.h, wd.mi, wd.s, wd.ms) - d.h * HEURE;
    }
    var seaux = COMPTES.map(function (k) {
      return { k: k, reste: pol[k] || 0, cle: k === "last" ? null : CLES[k], der: null, raison: k + " snapshot" };
    });
    var seauxDuree = DUREES.slice(1).map(function (k) {
      var per = k.slice(6).toLowerCase();
      var d = pol[k];
      return dureeNulle(d) ? null : { k: k, cle: CLES[per], der: null, raison: per + " within " + texteDuree(d), borne: borne(d) };
    }).filter(Boolean);
    var borneWithin = dureeNulle(pol.within) ? null : borne(pol.within);
    var n = l.length;
    l.forEach(function (cur, nr) {
      var w = mur(zone, cur.t);
      function garder(regle, raison) { cur.garde = true; cur.raisons.push(raison); cur.regles.push(regle); }
      (pol.tags || []).forEach(function (liste) {
        if (aLesTags(cur.tags, liste)) { garder("tags", "has tags [" + liste.join(" ") + "]"); }
      });
      if (borneWithin !== null && cur.t > borneWithin) { garder("within", "within " + texteDuree(pol.within)); }
      seaux.forEach(function (b) {
        if (b.reste > 0 || b.reste === -1) {
          var v = b.cle ? b.cle(w) : nr;
          if (v !== b.der || nr === n - 1) {
            var ancien = v === b.der;  // gardé seulement parce que c'est le plus ancien et qu'il reste des places
            b.der = v;
            if (b.reste > 0) { b.reste--; }
            garder(b.k, (ancien ? "oldest " : "") + b.raison);
          }
        }
      });
      seauxDuree.forEach(function (b) {
        if (cur.t > b.borne) {
          var v = b.cle(w);
          if (v !== b.der || nr === n - 1) {
            var ancien = v === b.der;
            b.der = v;
            garder(b.k, (ancien ? "oldest " : "") + b.raison);
          }
        }
      });
    });
    return l;
  }

  // ---------- sauvegardes simulées ----------
  function hasard(graine) {  // mulberry32 : suite pseudo-aléatoire reproductible (mêmes sauvegardes manquées à chaque calcul)
    return function () {
      graine = (graine + 0x6D2B79F5) | 0;
      var t = Math.imul(graine ^ (graine >>> 15), 1 | graine);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // cfg : {frequence: horaire|heures|quotidienne|ouvres|hebdo, heure "03:00", pas (heures), jour (0 = dimanche), duree (jours),
  // fin "AAAA-MM-JJ" (dernier jour simulé), manquees (%), zone, tagNom, tagQuand: aucun|dimanche|premier}
  function generer(cfg) {
    var f = /^(\d{4})-(\d{2})-(\d{2})$/.exec(cfg.fin);
    var hm = /^(\d{1,2}):(\d{2})$/.exec(cfg.heure || "03:00");
    var h = parseInt(hm[1], 10), mi = parseInt(hm[2], 10);
    var a = +f[1], mo = +f[2], j = +f[3], duree = cfg.duree, zone = cfg.zone;
    var rnd = hasard(20270102), pct = (cfg.manquees || 0) / 100;
    var res = [];
    function ajouter(t) {
      if (pct && rnd() < pct) { return; }
      var w = mur(zone, t), tags = [];
      if (cfg.tagNom && ((cfg.tagQuand === "dimanche" && w.js === 0) || (cfg.tagQuand === "premier" && w.j === 1))) {
        tags.push(cfg.tagNom);
      }
      res.push({ t: t, tags: tags });
    }
    if (cfg.frequence === "horaire" || cfg.frequence === "heures") {
      var pas = (cfg.frequence === "horaire" ? 1 : cfg.pas) * HEURE;  // un minuteur compte en vraies heures : le changement d'heure se voit
      var fin = versUTC(zone, a, mo, j + 1, 0, 0);
      for (var t = versUTC(zone, a, mo, j - duree + 1, 0, mi); t < fin; t += pas) { ajouter(t); }
    } else {
      for (var k = duree - 1; k >= 0; k--) {
        var jsj = new Date(Date.UTC(a, mo - 1, j - k)).getUTCDay();
        if (cfg.frequence === "ouvres" && (jsj === 0 || jsj === 6)) { continue; }
        if (cfg.frequence === "hebdo" && jsj !== cfg.jour) { continue; }
        ajouter(versUTC(zone, a, mo, j - k, h, mi));
      }
    }
    return res;
  }

  // ---------- règles saisies (formulaire ou commande) -> politique ----------
  function champsVides() {
    var c = {};
    COMPTES.concat(DUREES).forEach(function (k) { c[k] = ""; });
    c.tags = "";
    return c;
  }

  function politique(champs, langue) {
    var T = tx(langue), pol = { tags: [] }, erreurs = [], remarques = [];
    COMPTES.forEach(function (k) {
      var v = String(champs[k] || "").trim().toLowerCase();
      if (v === "") { pol[k] = 0; return; }
      if (v === "unlimited" || v === "-1") {
        pol[k] = -1;
        if (v === "-1") { remarques.push(T.rMoinsUn(OPTION[k])); }
        return;
      }
      if (!/^\d{1,6}$/.test(v)) { erreurs.push(T.eCompte(OPTION[k], champs[k])); pol[k] = 0; return; }
      pol[k] = parseInt(v, 10);
    });
    DUREES.forEach(function (k) {
      var v = String(champs[k] || "").trim();
      pol[k] = null;
      if (v === "") { return; }
      var r = lireDuree(v);
      if (r.erreur) { erreurs.push(T.eDuree(OPTION[k], v, r)); return; }
      pol[k] = r.duree;
      if (r.duree.m && r.duree.h) { remarques.push(T.rMois(OPTION[k], v)); }
      if (dureeNulle(r.duree)) { remarques.push(T.rZero(OPTION[k], v)); }
    });
    String(champs.tags || "").split("\n").forEach(function (ligne) {
      var l = ligne.trim();  // '' = instantanés sans aucun tag
      if (l !== "") { pol.tags.push(lireTags(l === "''" || l === '""' ? "" : l)); }
    });
    return { pol: pol, erreurs: erreurs, remarques: remarques };
  }

  // ---------- lecture d'une commande collée ----------
  var COURTES = { l: "last", H: "hourly", d: "daily", w: "weekly", m: "monthly", y: "yearly" };
  var AVEC_VALEUR = ["repo", "r", "password-file", "p", "password-command", "repository-file", "cache-dir", "host", "tag",
                     "path", "max-unused", "max-repack-size", "o", "option", "retry-lock", "limit-upload", "limit-download",
                     "pack-size", "compression", "tls-client-cert", "cacert", "key-hint"];

  function decouper(texte) {
    var mots = [], re = /"((?:[^"\\]|\\.)*)"|'([^']*)'|(\S+)/g, m;
    texte = String(texte).replace(/\\\r?\n/g, " ").replace(/#[^\n]*/g, function (c, i, s) { return (i === 0 || /\s/.test(s[i - 1])) ? "" : c; });
    while ((m = re.exec(texte)) !== null) { mots.push(m[1] !== undefined ? m[1] : (m[2] !== undefined ? m[2] : m[3])); }
    return mots;
  }

  function lireCommande(texte, langue) {
    var T = tx(langue), mots = decouper(texte), champs = champsVides(), tags = [];
    var r = { champs: champs, prune: false, dryRun: false, groupBy: null, remarques: [], erreurs: [] };
    var i = mots.indexOf("forget");
    if (i < 0) {
      if (!mots.some(function (x) { return /^--?keep|^-[lHdwmy]$/.test(x); })) { r.erreurs.push(T.eCommande); return r; }
      i = -1;
    }
    var ids = [], inconnues = [];
    for (var k = i + 1; k < mots.length; k++) {
      var mot = mots[k], nom, val = null, eg;
      if (mot === ";" || mot === "&&" || mot === "|" || mot === "||") { break; }
      if (mot.charAt(0) !== "-" || mot === "-") { ids.push(mot); continue; }
      if (mot.slice(0, 2) === "--") {
        eg = mot.indexOf("=");
        nom = eg > 0 ? mot.slice(2, eg) : mot.slice(2);
        if (eg > 0) { val = mot.slice(eg + 1); }
      } else {
        nom = mot.slice(1, 2);
        if (mot.length > 2) { val = mot.slice(2).replace(/^=/, ""); }
      }
      var cle = null;
      if (COURTES[nom] && mot.slice(0, 2) !== "--") { cle = COURTES[nom]; }
      else if (/^keep-(last|hourly|daily|weekly|monthly|yearly)$/.test(nom)) { cle = nom.slice(5); }
      else if (nom === "keep-within") { cle = "within"; }
      else if (/^keep-within-(hourly|daily|weekly|monthly|yearly)$/.test(nom)) {
        cle = "within" + nom.charAt(12).toUpperCase() + nom.slice(13);
      }
      function valeur() {
        if (val === null) { val = k + 1 < mots.length ? mots[++k] : ""; }
        return val;
      }
      if (cle) { champs[cle] = valeur(); }
      else if (nom === "keep-tag") { tags.push(valeur() === "" ? "''" : val); }
      else if (nom === "prune") { r.prune = true; }
      else if (nom === "dry-run" || nom === "n") { r.dryRun = true; }
      else if (nom === "group-by" || nom === "g") { r.groupBy = valeur(); }
      else if (AVEC_VALEUR.indexOf(nom) >= 0) { valeur(); }
      else if (["verbose", "v", "quiet", "q", "json", "no-cache", "no-lock", "compact", "c", "unsafe-allow-remove-all",
                "insecure-tls", "cleanup-cache", "repack-cacheable-only", "repack-small", "repack-uncompressed", "h", "help"].indexOf(nom) < 0) {
        inconnues.push(mot);
      }
    }
    champs.tags = tags.join("\n");
    if (ids.length) { r.remarques.push(T.rIds(ids.join(" "))); }
    if (inconnues.length) { r.remarques.push(T.rInconnues(inconnues.join(" "))); }
    return r;
  }

  // ---------- commande finale ----------
  function guillemets(v) { return /^[A-Za-z0-9_.,:@+=\/-]+$/.test(v) ? v : "'" + String(v).replace(/'/g, "'\\''") + "'"; }

  function commande(pol, groupBy, essai) {
    var c = ["restic forget"];
    COMPTES.forEach(function (k) { if (pol[k]) { c.push(OPTION[k] + " " + (pol[k] === -1 ? "unlimited" : pol[k])); } });
    DUREES.forEach(function (k) { if (!dureeNulle(pol[k])) { c.push(OPTION[k] + " " + texteDuree(pol[k])); } });
    (pol.tags || []).forEach(function (l) { c.push("--keep-tag " + guillemets(l.join(","))); });
    if (groupBy !== null && groupBy !== undefined) { c.push("--group-by " + guillemets(groupBy)); }
    c.push(essai ? "--dry-run" : "--prune");
    return c.join(" ");
  }

  // ---------- bilan ----------
  function bilan(res, pol) {
    var gardes = res.filter(function (x) { return x.garde; });
    var asc = gardes.map(function (x) { return x.t; }).sort(function (a, b) { return a - b; });
    var trous = [];
    for (var i = 1; i < asc.length; i++) { trous.push({ de: asc[i - 1], a: asc[i], duree: asc[i] - asc[i - 1] }); }
    trous.sort(function (a, b) { return b.duree - a.duree || b.de - a.de; });
    var regles = [];
    COMPTES.concat(DUREES, ["tags"]).forEach(function (k) {
      var actif = k === "tags" ? pol.tags.length > 0 : (COMPTES.indexOf(k) >= 0 ? pol[k] !== 0 : !dureeNulle(pol[k]));
      if (!actif) { return; }
      var siens = res.filter(function (x) { return x.regles.indexOf(k) >= 0; });
      var seuls = siens.filter(function (x) { return x.regles.every(function (r) { return r === k; }); });
      regles.push({ cle: k, nombre: siens.length, seuls: seuls.length,
                    plusAncien: siens.length ? siens[siens.length - 1].t : null });
    });
    return { total: res.length, gardes: gardes.length, supprimes: res.length - gardes.length,
             plusAncien: asc.length ? asc[0] : null, plusRecent: asc.length ? asc[asc.length - 1] : null,
             trous: trous.slice(0, 3), regles: regles };
  }

  function intervalle(cfg) {
    return { horaire: HEURE, heures: (cfg.pas || 1) * HEURE, quotidienne: JOUR, ouvres: 1.4 * JOUR, hebdo: 7 * JOUR }[cfg.frequence] || JOUR;
  }

  // Avertissements : [{niveau: erreur|attention|info, texte}]
  function avertir(res, b, pol, cfg, lu, langue) {
    var T = tx(langue), a = [];
    function av(n, t) { a.push({ niveau: n, texte: t }); }
    if (politiqueVide(pol)) { av("erreur", T.wVide); return a; }
    if (b.total && b.gardes === 0) { av("erreur", T.wRien); }
    if (lu && !lu.prune && !lu.dryRun) { av("attention", T.wPrune); }
    if (lu && lu.groupBy !== null) { av("info", T.wGroupBy(lu.groupBy)); }
    b.regles.forEach(function (r) {
      if (r.nombre === 0) { av("attention", T.wInutile(OPTION[r.cle])); }
      else if (r.seuls === 0 && b.regles.length > 1) { av("info", T.wRedondante(OPTION[r.cle])); }
    });
    COMPTES.forEach(function (k) {  // plus de places que de périodes : restic garde tout ce qu'il peut, plus le plus ancien
      if (pol[k] > 0) {
        var r = b.regles.filter(function (x) { return x.cle === k; })[0];
        if (r && r.nombre > 0 && r.nombre < pol[k]) { av("info", T.wManque(OPTION[k], pol[k], r.nombre)); }
      }
    });
    var iv = intervalle(cfg);
    [["hourly", HEURE], ["daily", JOUR]].forEach(function (c) {
      if (pol[c[0]] > 0 && iv > c[1] * 1.5) { av("info", T.wPeriodes(OPTION[c[0]], pol[c[0]])); }
    });
    if (pol.last > 0 && COMPTES.every(function (k) { return k === "last" || !pol[k]; }) && DUREES.every(function (k) { return dureeNulle(pol[k]); })) {
      av("info", T.wDernier(pol.last));
    }
    if (pol.hourly) {  // passage à l'heure d'hiver : deux sauvegardes dans la même heure locale
      for (var i = 1; i < res.length; i++) {
        if (res[i - 1].t - res[i].t >= HEURE && CLES.hourly(mur(cfg.zone, res[i - 1].t)) === CLES.hourly(mur(cfg.zone, res[i].t))) {
          av("info", T.wHeure(formater(cfg.zone, res[i].t).slice(0, 10)));
          break;
        }
      }
    }
    return a;
  }

  function deux(n) { return (n < 10 ? "0" : "") + n; }
  function formater(zone, t) {
    var w = mur(zone, t);
    return w.a + "-" + deux(w.mo) + "-" + deux(w.j) + " " + deux(w.h) + ":" + deux(w.mi);
  }
  function duree(ms, langue) {
    var T = tx(langue), j = Math.round(ms / JOUR);
    if (ms < 2 * JOUR) { return T.heures(Math.round(ms / HEURE)); }
    return T.jours(j);
  }

  // ---------- textes ----------
  var MOIS_FR = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  var MOIS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var TXT = {
    fr: {
      mois: MOIS_FR,
      titre1: "1. Vos sauvegardes", titre2: "2. Vos règles de conservation", titre3: "Ou collez votre commande restic forget",
      lFreq: "Fréquence des sauvegardes",
      freqs: [["horaire", "Toutes les heures"], ["heures", "Toutes les N heures"], ["quotidienne", "Chaque jour"],
              ["ouvres", "Du lundi au vendredi"], ["hebdo", "Une fois par semaine"]],
      lHeure: "Heure de la sauvegarde", aHeure: "Format 03:00 (pour les sauvegardes horaires : seules les minutes comptent).",
      lPas: "Intervalle, en heures", lJour: "Jour de la sauvegarde hebdomadaire",
      joursSemaine: ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"],
      lDuree: "Durée simulée", durees: [[30, "1 mois"], [90, "3 mois"], [182, "6 mois"], [365, "1 an"], [730, "2 ans"], [1095, "3 ans"]],
      lFin: "Date de la dernière sauvegarde", aFin: "Format AAAA-MM-JJ ; le calcul part de cette sauvegarde, comme restic.",
      lManquees: "Sauvegardes manquées (%)", aManquees: "Machine éteinte, coupure… 0 à 90. Tirage fixe : le même à chaque calcul.",
      lZone: "Fuseau horaire du serveur", zones: [["europe", "Europe (heure d'été de l'UE)"], ["utc", "UTC (aucun changement d'heure)"],
                                                 ["us", "États-Unis, côte est (New York)"]],
      lTag: "Tag posé sur certaines sauvegardes (facultatif)", aTag: "Nom du tag, par exemple mensuel, puis quand il est posé.",
      tagQuand: [["aucun", "jamais"], ["dimanche", "les sauvegardes du dimanche"], ["premier", "les sauvegardes du 1er du mois"]],
      lCompte: { last: "--keep-last (les N dernières)", hourly: "--keep-hourly (N heures)", daily: "--keep-daily (N jours)",
                 weekly: "--keep-weekly (N semaines)", monthly: "--keep-monthly (N mois)", yearly: "--keep-yearly (N années)" },
      aComptes: "Un nombre, ou unlimited pour tout garder. Vide = règle absente.",
      lDurees: { within: "--keep-within (tout garder sur…)", withinHourly: "--keep-within-hourly", withinDaily: "--keep-within-daily",
                 withinWeekly: "--keep-within-weekly", withinMonthly: "--keep-within-monthly", withinYearly: "--keep-within-yearly" },
      aDurees: "Durée comptée depuis la dernière sauvegarde : 1y2m3d4h (y = années, m = mois, d = jours, h = heures). Exemple : 30d.",
      sDurees: "Règles par durée : --keep-within… (facultatif)",
      lTags: "--keep-tag (un par ligne ; a,b = les deux tags à la fois)",
      lCommande: "Commande (les options --keep-…, --prune et --group-by sont lues ; le reste est ignoré)",
      bLire: "Lire la commande", lu: "Commande lue : le formulaire a été rempli.",
      eCommande: "Je ne trouve ni « forget » ni option --keep-… dans ce texte.",
      eCompte: function (o, v) { return o + " : « " + v + " » n'est pas un nombre (ou unlimited)."; },
      eDuree: function (o, v, r) {
        var base = o + " " + v + " : restic refusera cette durée. ";
        if (r.erreur === "unite") {
          return base + (r.unite === "w" ? "Il n'y a pas d'unité w (semaines) : écrivez des jours, par exemple 14d." :
            (r.unite === "M" ? "Écrivez m en minuscule (mois)." : "Unités permises : y (années), m (mois), d (jours), h (heures)."));
        }
        if (r.erreur === "sansUnite") { return base + "Il manque l'unité après le nombre (par exemple 30d)."; }
        return base + "Forme attendue : un nombre suivi d'une unité, sans espace, par exemple 30d ou 1y6m.";
      },
      rMoinsUn: function (o) { return o + " -1 : restic 0.17 et plus attend unlimited (même effet : tout garder)."; },
      rMois: function (o, v) { return o + " " + v + " : dans restic, m veut dire mois, pas minutes. 1h30m = 1 heure et 30 mois."; },
      rZero: function (o, v) { return o + " " + v + " vaut zéro : restic fait comme si la règle était absente."; },
      rIds: function (ids) { return "Identifiants d'instantanés trouvés (" + ids + ") : avec des identifiants, forget supprime ces instantanés-là ; le simulateur ne calcule que la politique --keep-…."; },
      rInconnues: function (x) { return "Options ignorées par le simulateur : " + x + "."; },
      wVide: "Aucune règle --keep-… : restic refuse alors de travailler (« no policy was specified ») et ne supprime rien. Ajoutez au moins une règle.",
      wRien: "Cette politique ne garde aucun instantané. restic s'arrête alors avec une erreur au lieu de tout supprimer ; vérifiez vos tags.",
      wPrune: "Votre commande n'a pas --prune : forget enlève les instantanés de la liste mais ne libère pas l'espace disque. Ajoutez --prune (ou lancez restic prune ensuite).",
      wGroupBy: function (g) { return "--group-by " + (g === "" ? "''" : g) + " : restic applique les règles à chaque groupe séparément" + (g === "" ? " ; avec '' tous vos serveurs et dossiers forment UN seul groupe : --keep-last 7 gardera 7 instantanés au total, pas 7 par machine." : ". Le simulateur montre un seul groupe (une machine, les mêmes dossiers)."); },
      wInutile: function (o) { return o + " ne garde aucun instantané ici : aucune sauvegarde simulée ne porte ce tag (réglez le tag au point 1)."; },
      wRedondante: function (o) { return o + " ne garde rien de plus que vos autres règles : vous pouvez l'enlever ou l'allonger."; },
      wManque: function (o, n, k) { return o + " " + n + " : seulement " + k + " gardés, faute de périodes plus anciennes avec une sauvegarde. Normal au début ; restic garde aussi la plus ancienne (raison « oldest »)."; },
      wPeriodes: function (o, n) { return o + " " + n + " ne veut pas dire « les " + n + " dernières heures ou jours » : restic compte les périodes qui ont une sauvegarde. Avec vos sauvegardes espacées, cette règle remonte bien plus loin."; },
      wDernier: function (n) { return "Avec --keep-last " + n + " seul, votre plus vieux point de restauration n'a que " + n + " sauvegardes d'âge. Un fichier abîmé remarqué tard sera perdu : ajoutez --keep-weekly et --keep-monthly."; },
      wHeure: function (j) { return "Changement d'heure le " + j + " : deux sauvegardes tombent dans la même heure locale, et --keep-hourly n'en garde qu'une. C'est le comportement de restic, pas une erreur."; },
      rGardes: function (g, t) { return g + " instantanés gardés sur " + t; },
      rSupprimes: function (s) { return s + " supprimés"; },
      rAncien: "Plus ancien point de restauration : ", rAge: function (d) { return " (" + d + " avant la dernière sauvegarde)"; },
      rTrous: "Plus grands trous entre deux instantanés gardés : ",
      du: function (a, b, d) { return "du " + a + " au " + b + " (" + d + ")"; },
      heures: function (n) { return n + " h"; }, jours: function (n) { return n + (n > 1 ? " jours" : " jour"); },
      hRegles: "Règle par règle", cRegle: "Règle", cNombre: "Instantanés gardés", cSeuls: "Dont gardés par elle seule", cAncien: "Remonte jusqu'au",
      hFrise: "Frise : un carré par jour", lGarde: "au moins un instantané gardé", lSupprime: "sauvegardes toutes supprimées", lVide: "aucune sauvegarde",
      hListe: "Instantanés gardés et raisons", aListe: "Raisons écrites comme restic les affiche avec --dry-run. Heure locale du fuseau choisi.",
      cDate: "Date", cRaisons: "Raisons", plus: function (n) { return "… et " + n + " autres instantanés gardés."; },
      hCommande: "Votre commande", aEssai: "1. Essai à blanc, qui ne supprime rien : comparez sa liste « keep » à celle-ci.",
      aVraie: "2. Puis la vraie commande (supprime et libère la place) :",
      note: "Simulation d'un seul groupe (une machine, les mêmes dossiers : le --group-by host,paths par défaut). Même logique que restic 0.17 et 0.18 ; lancez toujours --dry-run sur votre dépôt avant de supprimer.",
      copier: "Copier", copie: " Copié.", copieKo: " Copie impossible : sélectionnez le texte à la main.",
      copieAbs: " Copie automatique indisponible : sélectionnez le texte à la main.",
      eHeure: "L'heure doit s'écrire sous la forme 03:00.", eFin: "La date doit s'écrire AAAA-MM-JJ, par exemple 2027-01-02.",
      ePas: "L'intervalle doit être un nombre d'heures entre 1 et 168.", eManquees: "Les sauvegardes manquées vont de 0 à 90 %.",
      eTag: "Le nom du tag : lettres, chiffres, point, tiret ou soulignement."
    },
    en: {
      mois: MOIS_EN,
      titre1: "1. Your backups", titre2: "2. Your retention rules", titre3: "Or paste your restic forget command",
      lFreq: "Backup frequency",
      freqs: [["horaire", "Every hour"], ["heures", "Every N hours"], ["quotidienne", "Every day"],
              ["ouvres", "Monday to Friday"], ["hebdo", "Once a week"]],
      lHeure: "Backup time", aHeure: "24-hour format like 03:00 (for hourly backups only the minutes count).",
      lPas: "Interval, in hours", lJour: "Day of the weekly backup",
      joursSemaine: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
      lDuree: "Simulated period", durees: [[30, "1 month"], [90, "3 months"], [182, "6 months"], [365, "1 year"], [730, "2 years"], [1095, "3 years"]],
      lFin: "Date of the latest backup", aFin: "Format YYYY-MM-DD; like restic, everything counts back from this backup.",
      lManquees: "Missed backups (%)", aManquees: "Machine off, outage… 0 to 90. Fixed draw: the same on every run.",
      lZone: "Server time zone", zones: [["us", "US Eastern (New York)"], ["utc", "UTC (no daylight saving)"],
                                         ["europe", "Europe (EU daylight saving)"]],
      lTag: "Tag added to some backups (optional)", aTag: "Tag name, for example monthly, then when it is added.",
      tagQuand: [["aucun", "never"], ["dimanche", "Sunday backups"], ["premier", "backups on the 1st of the month"]],
      lCompte: { last: "--keep-last (last N)", hourly: "--keep-hourly (N hours)", daily: "--keep-daily (N days)",
                 weekly: "--keep-weekly (N weeks)", monthly: "--keep-monthly (N months)", yearly: "--keep-yearly (N years)" },
      aComptes: "A number, or unlimited to keep them all. Empty = rule not used.",
      lDurees: { within: "--keep-within (keep everything for…)", withinHourly: "--keep-within-hourly", withinDaily: "--keep-within-daily",
                 withinWeekly: "--keep-within-weekly", withinMonthly: "--keep-within-monthly", withinYearly: "--keep-within-yearly" },
      aDurees: "Counted back from the latest backup: 1y2m3d4h (y = years, m = months, d = days, h = hours). Example: 30d.",
      sDurees: "Time-window rules: --keep-within… (optional)",
      lTags: "--keep-tag (one per line; a,b = both tags at once)",
      lCommande: "Command (--keep-…, --prune and --group-by are read; everything else is ignored)",
      bLire: "Read the command", lu: "Command read: the form has been filled in.",
      eCommande: "I can't find \"forget\" or any --keep-… option in this text.",
      eCompte: function (o, v) { return o + ": \"" + v + "\" is not a number (or unlimited)."; },
      eDuree: function (o, v, r) {
        var base = o + " " + v + ": restic will reject this duration. ";
        if (r.erreur === "unite") {
          return base + (r.unite === "w" ? "There is no w (weeks) unit: use days, for example 14d." :
            (r.unite === "M" ? "Write m in lowercase (months)." : "Allowed units: y (years), m (months), d (days), h (hours)."));
        }
        if (r.erreur === "sansUnite") { return base + "The unit is missing after the number (for example 30d)."; }
        return base + "Expected: a number followed by a unit, no spaces, for example 30d or 1y6m.";
      },
      rMoinsUn: function (o) { return o + " -1: restic 0.17 and later expect unlimited (same effect: keep all)."; },
      rMois: function (o, v) { return o + " " + v + ": in restic, m means months, not minutes. 1h30m = 1 hour and 30 months."; },
      rZero: function (o, v) { return o + " " + v + " is zero: restic treats the rule as absent."; },
      rIds: function (ids) { return "Snapshot IDs found (" + ids + "): with IDs, forget removes those exact snapshots; the simulator only works out the --keep-… policy."; },
      rInconnues: function (x) { return "Options ignored by the simulator: " + x + "."; },
      wVide: "No --keep-… rule: restic then refuses to run (\"no policy was specified\") and removes nothing. Add at least one rule.",
      wRien: "This policy keeps no snapshot at all. restic then stops with an error instead of removing everything; check your tags.",
      wPrune: "Your command has no --prune: forget drops the snapshots from the list but frees no disk space. Add --prune (or run restic prune afterwards).",
      wGroupBy: function (g) { return "--group-by " + (g === "" ? "''" : g) + ": restic applies the rules to each group separately" + (g === "" ? "; with '' all your hosts and folders form ONE group: --keep-last 7 keeps 7 snapshots in total, not 7 per machine." : ". The simulator shows a single group (one host, the same folders)."); },
      wInutile: function (o) { return o + " keeps no snapshot here: none of the simulated backups has this tag (set the tag in step 1)."; },
      wRedondante: function (o) { return o + " keeps nothing your other rules don't already keep: drop it or make it longer."; },
      wManque: function (o, n, k) { return o + " " + n + ": only " + k + " kept, because there are no older periods with a backup. Normal at first; restic also keeps the oldest one (reason \"oldest\")."; },
      wPeriodes: function (o, n) { return o + " " + n + " does not mean \"the last " + n + " hours or days\": restic counts periods that have a backup. With your spaced-out backups, this rule reaches much further back."; },
      wDernier: function (n) { return "With --keep-last " + n + " alone, your oldest restore point is only " + n + " backups old. A damaged file noticed late will be lost: add --keep-weekly and --keep-monthly."; },
      wHeure: function (j) { return "Clock change on " + j + ": two backups fall in the same local hour, and --keep-hourly keeps only one. That is how restic works, not a bug."; },
      rGardes: function (g, t) { return g + " snapshots kept out of " + t; },
      rSupprimes: function (s) { return s + " removed"; },
      rAncien: "Oldest restore point: ", rAge: function (d) { return " (" + d + " before the latest backup)"; },
      rTrous: "Largest gaps between two kept snapshots: ",
      du: function (a, b, d) { return "from " + a + " to " + b + " (" + d + ")"; },
      heures: function (n) { return n + " h"; }, jours: function (n) { return n + (n > 1 ? " days" : " day"); },
      hRegles: "Rule by rule", cRegle: "Rule", cNombre: "Snapshots kept", cSeuls: "Kept by this rule only", cAncien: "Reaches back to",
      hFrise: "Timeline: one square per day", lGarde: "at least one snapshot kept", lSupprime: "all backups removed", lVide: "no backup",
      hListe: "Kept snapshots and reasons", aListe: "Reasons as restic prints them with --dry-run. Local time of the chosen time zone.",
      cDate: "Date", cRaisons: "Reasons", plus: function (n) { return "… and " + n + " more kept snapshots."; },
      hCommande: "Your command", aEssai: "1. Dry run, which removes nothing: compare its \"keep\" list with this one.",
      aVraie: "2. Then the real command (removes and frees the space):",
      note: "Simulates a single group (one host, the same folders: restic's default --group-by host,paths). Same logic as restic 0.17 and 0.18; always run --dry-run on your repository before removing anything.",
      copier: "Copy", copie: " Copied.", copieKo: " Couldn't copy: select the text by hand.",
      copieAbs: " Clipboard not available: select the text by hand.",
      eHeure: "Write the time like 03:00.", eFin: "Write the date as YYYY-MM-DD, for example 2027-01-02.",
      ePas: "The interval must be a number of hours from 1 to 168.", eManquees: "Missed backups go from 0 to 90%.",
      eTag: "Tag name: letters, digits, dot, hyphen or underscore."
    }
  };
  function tx(langue) { return TXT[langue === "en" ? "en" : "fr"]; }

  function defauts(langue, aujourdhui) {
    var c = champsVides();
    c.daily = "7"; c.weekly = "4"; c.monthly = "6";
    return { frequence: "quotidienne", heure: "03:00", pas: "6", jour: "0", duree: "365", fin: aujourdhui || "2027-01-02",
             manquees: "0", zone: langue === "en" ? "us" : "europe", tagNom: "", tagQuand: "aucun", regles: c };
  }

  // Contrôle des réglages de simulation ; rend {cfg, erreurs}
  function lireReglages(o, langue) {
    var T = tx(langue), e = [];
    var heure = /^([01]?\d|2[0-3]):([0-5]\d)$/.test(String(o.heure).trim()) ? String(o.heure).trim() : null;
    if (!heure) { e.push(T.eHeure); }
    var fin = String(o.fin).trim(), mf = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fin);
    if (!mf || +mf[2] < 1 || +mf[2] > 12 || +mf[3] < 1 || +mf[3] > new Date(Date.UTC(+mf[1], +mf[2], 0)).getUTCDate() || +mf[1] < 1971) { e.push(T.eFin); }
    var pas = String(o.pas).trim();
    if (o.frequence === "heures" && (!/^\d{1,3}$/.test(pas) || +pas < 1 || +pas > 168)) { e.push(T.ePas); }
    var manq = String(o.manquees).trim();
    if (!/^\d{1,2}$/.test(manq) || +manq > 90) { e.push(T.eManquees); }
    var tag = String(o.tagNom || "").trim();
    if (o.tagQuand !== "aucun" && tag !== "" && !/^[A-Za-z0-9_.-]+$/.test(tag)) { e.push(T.eTag); }
    var duree = Math.min(1095, Math.max(1, parseInt(o.duree, 10) || 365));
    return { erreurs: e, cfg: { frequence: o.frequence, heure: heure || "03:00", pas: +pas || 1, jour: parseInt(o.jour, 10) || 0,
                              duree: duree, fin: fin, manquees: +manq || 0, zone: o.zone,
                              tagNom: o.tagQuand === "aucun" ? "" : tag, tagQuand: o.tagQuand } };
  }

  // Calcul complet (utilisé par l'interface et les tests)
  function simuler(o, langue, lu) {
    var r = lireReglages(o, langue), p = politique(o.regles, langue);
    var sortie = { erreurs: r.erreurs.concat(p.erreurs), remarques: p.remarques.concat(lu ? lu.remarques : []) };
    if (sortie.erreurs.length) { return sortie; }
    var res = appliquer(generer(r.cfg), p.pol, r.cfg.zone);
    var b = bilan(res, p.pol);
    sortie.res = res; sortie.bilan = b; sortie.pol = p.pol; sortie.cfg = r.cfg;
    sortie.avertissements = avertir(res, b, p.pol, r.cfg, lu, langue);
    var gb = lu ? lu.groupBy : null;
    sortie.essai = politiqueVide(p.pol) ? "" : commande(p.pol, gb, true);
    sortie.commande = politiqueVide(p.pol) ? "" : commande(p.pol, gb, false);
    return sortie;
  }

  // ---------- interface ----------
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
  function boutonCopier(getTexte, T) {
    var span = el("span", null, ""), b = el("button", null, T.copier), etat = el("span", "note", "");
    b.type = "button";
    b.addEventListener("click", function () {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(getTexte()).then(function () { etat.textContent = T.copie; },
          function () { etat.textContent = T.copieKo; });
      } else { etat.textContent = T.copieAbs; }
    });
    span.appendChild(b); span.appendChild(etat);
    return span;
  }
  function aujourdhui() {
    var d = new Date();
    return d.getFullYear() + "-" + deux(d.getMonth() + 1) + "-" + deux(d.getDate());
  }

  function construireInterface(racine) {
    var langue = languePage(), T = tx(langue), d0 = defauts(langue, aujourdhui());
    var champs = {}, regles = {}, lu = null;
    racine.textContent = "";
    var bloc = el("div", "outil-bloc");
    racine.appendChild(bloc);

    function ligne(id, libelle, aide, controle, parent) {
      var d = el("div", "ligne"), lab = el("label", null, libelle);
      lab.setAttribute("for", id);
      controle.id = id;
      d.appendChild(lab); d.appendChild(controle);
      if (aide) { d.appendChild(el("span", "note", aide)); }
      (parent || bloc).appendChild(d);
      return d;
    }
    function texte(valeur, large) {
      var i = document.createElement("input");
      i.type = "text"; i.value = valeur; i.autocomplete = "off"; i.spellcheck = false;
      if (large) { i.style.width = "100%"; }
      i.addEventListener("input", function () { lu = null; rafraichir(); });
      return i;
    }
    function choix(options, valeur) {
      var s = document.createElement("select");
      options.forEach(function (o) { var op = el("option", null, o[1]); op.value = String(o[0]); s.appendChild(op); });
      s.value = String(valeur);
      s.addEventListener("change", function () { lu = null; rafraichir(); });
      return s;
    }

    bloc.appendChild(el("h2", null, T.titre1));
    champs.frequence = choix(T.freqs, d0.frequence);
    ligne("rr-frequence", T.lFreq, null, champs.frequence);
    champs.heure = texte(d0.heure);
    var lHeure = ligne("rr-heure", T.lHeure, T.aHeure, champs.heure);
    champs.pas = texte(d0.pas);
    var lPas = ligne("rr-pas", T.lPas, null, champs.pas);
    champs.jour = choix(T.joursSemaine.map(function (j, i) { return [i, j]; }), d0.jour);
    var lJour = ligne("rr-jour", T.lJour, null, champs.jour);
    champs.duree = choix(T.durees, d0.duree);
    ligne("rr-duree", T.lDuree, null, champs.duree);
    champs.fin = texte(d0.fin);
    ligne("rr-fin", T.lFin, T.aFin, champs.fin);
    champs.manquees = texte(d0.manquees);
    ligne("rr-manquees", T.lManquees, T.aManquees, champs.manquees);
    champs.zone = choix(T.zones, d0.zone);
    ligne("rr-zone", T.lZone, null, champs.zone);
    champs.tagNom = texte("");
    ligne("rr-tag", T.lTag, T.aTag, champs.tagNom);
    champs.tagQuand = choix(T.tagQuand, "aucun");
    champs.tagQuand.setAttribute("aria-label", T.lTag);
    champs.tagNom.parentNode.appendChild(champs.tagQuand);

    bloc.appendChild(el("h2", null, T.titre2));
    bloc.appendChild(el("p", "note", T.aComptes));
    var grille = el("div", "grille-regles");
    bloc.appendChild(grille);
    COMPTES.forEach(function (k) { regles[k] = texte(d0.regles[k]); ligne("rr-" + k, T.lCompte[k], null, regles[k], grille); });
    var plus = el("details"), grille2 = el("div", "grille-regles");
    plus.appendChild(el("summary", null, T.sDurees));
    plus.appendChild(el("p", "note", T.aDurees));
    plus.appendChild(grille2);
    bloc.appendChild(plus);
    DUREES.forEach(function (k) { regles[k] = texte(""); ligne("rr-" + k, T.lDurees[k], null, regles[k], grille2); });
    regles.tags = document.createElement("textarea");
    regles.tags.rows = 2; regles.tags.style.width = "100%"; regles.tags.spellcheck = false;
    regles.tags.addEventListener("input", function () { lu = null; rafraichir(); });
    ligne("rr-tags", T.lTags, null, regles.tags);

    bloc.appendChild(el("h3", null, T.titre3));
    var zoneCmd = document.createElement("textarea");
    zoneCmd.rows = 2; zoneCmd.style.width = "100%"; zoneCmd.spellcheck = false;
    zoneCmd.placeholder = "restic forget --keep-daily 7 --keep-weekly 4 --keep-monthly 6 --prune";
    ligne("rr-commande", T.lCommande, null, zoneCmd);
    var bLire = el("button", null, T.bLire);
    bLire.type = "button";
    var etatLu = el("span", "note", "");
    etatLu.setAttribute("role", "status");
    bloc.appendChild(bLire); bloc.appendChild(etatLu);
    bLire.addEventListener("click", function () {
      var r = lireCommande(zoneCmd.value, langue);
      if (r.erreurs.length) { etatLu.textContent = " " + r.erreurs.join(" "); return; }
      Object.keys(regles).forEach(function (k) { regles[k].value = r.champs[k]; });
      plus.open = plus.open || DUREES.some(function (k) { return r.champs[k] !== ""; });
      etatLu.textContent = " " + T.lu;
      lu = r;  // les valeurs posées par le script ne déclenchent pas « input » : lu reste jusqu'à la prochaine saisie
      rafraichir();
    });

    var erreurs = el("div", "resultat erreur");
    erreurs.setAttribute("role", "status");
    var sortie = el("div", null);
    racine.appendChild(erreurs);
    racine.appendChild(sortie);

    function lire() {
      var o = {};
      Object.keys(champs).forEach(function (k) { o[k] = champs[k].value; });
      o.regles = {};
      Object.keys(regles).forEach(function (k) { o.regles[k] = regles[k].value; });
      return o;
    }

    function blocCode(contenu) {
      var pre = document.createElement("pre"), code = document.createElement("code");
      code.textContent = contenu; pre.appendChild(code);
      sortie.appendChild(pre);
      sortie.appendChild(boutonCopier(function () { return contenu; }, T));
    }

    function frise(s) {
      var zone = s.cfg.zone, etat = {};
      s.res.forEach(function (x) {
        var w = mur(zone, x.t), k = w.a * 10000 + w.mo * 100 + w.j;
        etat[k] = etat[k] === "g" || x.garde ? "g" : "s";
      });
      var f = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.cfg.fin), a = +f[1], mo = +f[2], j = +f[3];
      var debut = new Date(Date.UTC(a, mo - 1, j - s.cfg.duree + 1));
      var div = el("div", "frise");
      div.setAttribute("role", "img");
      div.setAttribute("aria-label", T.hFrise);
      for (var y = a, m = mo; y * 100 + m >= debut.getUTCFullYear() * 100 + debut.getUTCMonth() + 1; m--) {
        if (m === 0) { m = 12; y--; }
        var rang = el("div", "frise-mois");
        rang.appendChild(el("span", "frise-nom", T.mois[m - 1] + " " + y));
        var nj = new Date(Date.UTC(y, m, 0)).getUTCDate();
        for (var d = 1; d <= 31; d++) {
          var t = Date.UTC(y, m - 1, d), dans = d <= nj && t >= debut.getTime() && t <= Date.UTC(a, mo - 1, j);
          var e = etat[y * 10000 + m * 100 + d];
          var c = el("span", "jour " + (!dans ? "hors" : e === "g" ? "garde" : e === "s" ? "supprime" : "vide"));
          if (dans) { c.title = y + "-" + deux(m) + "-" + deux(d) + " : " + (e === "g" ? T.lGarde : e === "s" ? T.lSupprime : T.lVide); }
          rang.appendChild(c);
        }
        div.appendChild(rang);
      }
      sortie.appendChild(div);
      var leg = el("p", "frise-legende");
      [["garde", T.lGarde], ["supprime", T.lSupprime], ["vide", T.lVide]].forEach(function (x) {
        leg.appendChild(el("span", "jour " + x[0])); leg.appendChild(document.createTextNode(" " + x[1] + "  "));
      });
      sortie.appendChild(leg);
    }

    function rafraichir() {
      var o = lire(), s = simuler(o, langue, lu);
      lHeure.style.display = o.frequence === "heures" ? "none" : "";
      lPas.style.display = o.frequence === "heures" ? "" : "none";
      lJour.style.display = o.frequence === "hebdo" ? "" : "none";
      erreurs.textContent = ""; sortie.textContent = "";
      if (s.erreurs.length) {
        erreurs.style.display = "";
        s.erreurs.forEach(function (m) { erreurs.appendChild(el("div", null, m)); });
        return;
      }
      erreurs.style.display = "none";
      var b = s.bilan, zone = s.cfg.zone;
      var res = el("div", "resultat");
      res.setAttribute("role", "status");
      res.appendChild(el("div", null, T.rGardes(b.gardes, b.total) + " · " + T.rSupprimes(b.supprimes)));
      if (b.plusAncien !== null) {
        res.appendChild(el("div", null, T.rAncien + formater(zone, b.plusAncien) + T.rAge(duree(b.plusRecent - b.plusAncien, langue))));
      }
      sortie.appendChild(res);
      var msgs = s.avertissements.concat(s.remarques.map(function (r) { return { niveau: "info", texte: r }; }));
      if (msgs.length) {
        var ul = el("ul", "avertissements");
        msgs.forEach(function (m) { ul.appendChild(el("li", "av-" + m.niveau, m.texte)); });
        sortie.appendChild(ul);
      }
      if (b.trous.length) {
        sortie.appendChild(el("p", null, T.rTrous + b.trous.map(function (x) {
          return T.du(formater(zone, x.de), formater(zone, x.a), duree(x.duree, langue));
        }).join(" ; ") + "."));
      }
      if (s.commande) {
        sortie.appendChild(el("h3", null, T.hCommande));
        sortie.appendChild(el("p", null, T.aEssai));
        blocCode(s.essai + "\n");
        sortie.appendChild(el("p", null, T.aVraie));
        blocCode(s.commande + "\n");
      }
      if (b.regles.length) {
        sortie.appendChild(el("h3", null, T.hRegles));
        var tab = el("table"), tr = el("tr");
        [T.cRegle, T.cNombre, T.cSeuls, T.cAncien].forEach(function (h) { tr.appendChild(el("th", null, h)); });
        tab.appendChild(tr);
        b.regles.forEach(function (r) {
          var l = el("tr");
          l.appendChild(el("td", null, OPTION[r.cle]));
          l.appendChild(el("td", null, String(r.nombre)));
          l.appendChild(el("td", null, String(r.seuls)));
          l.appendChild(el("td", null, r.plusAncien === null ? "—" : formater(zone, r.plusAncien)));
          tab.appendChild(l);
        });
        var t1 = el("div", "tableau"); t1.appendChild(tab); sortie.appendChild(t1);
      }
      sortie.appendChild(el("h3", null, T.hFrise));
      frise(s);
      sortie.appendChild(el("h3", null, T.hListe));
      sortie.appendChild(el("p", "note", T.aListe));
      var liste = el("table"), tete = el("tr");
      [T.cDate, T.cRaisons].forEach(function (h) { tete.appendChild(el("th", null, h)); });
      liste.appendChild(tete);
      var gardes = s.res.filter(function (x) { return x.garde; }), MAX = 300;
      gardes.slice(0, MAX).forEach(function (x) {
        var l = el("tr");
        l.appendChild(el("td", null, formater(zone, x.t)));
        l.appendChild(el("td", null, x.raisons.join(", ")));
        liste.appendChild(l);
      });
      var t2 = el("div", "tableau"); t2.appendChild(liste); sortie.appendChild(t2);
      if (gardes.length > MAX) { sortie.appendChild(el("p", "note", T.plus(gardes.length - MAX))); }
      sortie.appendChild(el("p", "note", T.note));
    }

    rafraichir();
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      TXT: TXT, ZONES: ZONES, mur: mur, versUTC: versUTC, semaineISO: semaineISO, lireDuree: lireDuree, texteDuree: texteDuree,
      appliquer: appliquer, generer: generer, politique: politique, champsVides: champsVides, lireCommande: lireCommande,
      commande: commande, bilan: bilan, avertir: avertir, defauts: defauts, lireReglages: lireReglages, simuler: simuler,
      formater: formater, construireInterface: construireInterface
    };
  }
  if (typeof document !== "undefined") {
    var demarrer = function () {
      var racine = document.getElementById("outil");
      if (racine) { construireInterface(racine); }
    };
    if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", demarrer); } else { demarrer(); }
  }
}());
