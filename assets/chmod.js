// chmod.js : outil « permissions Linux » (cases à cocher, notation octale, rwx, commande chmod expliquée).
// Tourne entièrement dans le navigateur. Inséré par construire.py dans la page outils/chmod/ (élément #outil).
// Test avec Node (si installé) : node /home/machine/projet/outils/site/tester_outils.js
(function () {
  "use strict";

  var CLASSES = ["Propriétaire", "Groupe", "Autres"];
  var DROITS = ["lecture", "écriture", "exécution"];
  var USAGES = {
    "400": "Lecture seule, pour vous seul : clé privée très protégée.",
    "444": "Lecture seule pour tout le monde.",
    "600": "Fichier privé : vous seul pouvez le lire et le modifier (clé privée SSH, fichier de secrets).",
    "640": "Vous modifiez, le groupe lit, les autres n'ont aucun accès (configuration partagée avec un service).",
    "644": "Fichier ordinaire : vous le modifiez, tout le monde peut le lire (page web, fichier de configuration public).",
    "664": "Le propriétaire et le groupe modifient, les autres lisent (fichier partagé par un groupe).",
    "700": "Dossier ou script privé : vous seul y avez accès (dossier ~/.ssh).",
    "750": "Vous avez tous les droits, le groupe lit et exécute, les autres n'ont rien.",
    "755": "Script, programme ou dossier : vous le modifiez, tout le monde peut l'exécuter ou y entrer.",
    "775": "Dossier partagé par un groupe : le propriétaire et le groupe peuvent écrire.",
    "777": "Tous les droits pour tout le monde : à éviter, cela ne résout presque jamais le vrai problème.",
    "1777": "Dossier partagé avec bit collant (comme /tmp) : chacun ne peut supprimer que ses propres fichiers."
  };

  function listeFr(el) {
    if (el.length === 1) { return el[0]; }
    return el.slice(0, -1).join(", ") + " et " + el[el.length - 1];
  }

  function modeVide() {
    return { bits: [false, false, false, false, false, false, false, false, false], suid: false, sgid: false, sticky: false };
  }

  function depuisOctal(texte) {
    var t = String(texte).trim();
    if (!/^[0-7]{3,4}$/.test(t)) {
      throw new Error("Saisissez 3 ou 4 chiffres de 0 à 7, par exemple 755 ou 644.");
    }
    var m = modeVide();
    var chiffres = t.length === 4 ? t.slice(1) : t;
    var special = t.length === 4 ? parseInt(t.charAt(0), 10) : 0;
    var i, v;
    for (i = 0; i < 3; i++) {
      v = parseInt(chiffres.charAt(i), 10);
      m.bits[i * 3] = (v & 4) !== 0;
      m.bits[i * 3 + 1] = (v & 2) !== 0;
      m.bits[i * 3 + 2] = (v & 1) !== 0;
    }
    m.suid = (special & 4) !== 0;
    m.sgid = (special & 2) !== 0;
    m.sticky = (special & 1) !== 0;
    return m;
  }

  function versOctal(m) {
    var s = "", i, v;
    for (i = 0; i < 3; i++) {
      v = (m.bits[i * 3] ? 4 : 0) + (m.bits[i * 3 + 1] ? 2 : 0) + (m.bits[i * 3 + 2] ? 1 : 0);
      s += String(v);
    }
    var special = (m.suid ? 4 : 0) + (m.sgid ? 2 : 0) + (m.sticky ? 1 : 0);
    return special ? String(special) + s : s;
  }

  function versRwx(m) {
    var out = "", i, c;
    for (i = 0; i < 9; i++) {
      c = (i % 3 === 0) ? "r" : (i % 3 === 1) ? "w" : "x";
      if (i === 2) {
        out += m.suid ? (m.bits[2] ? "s" : "S") : (m.bits[2] ? "x" : "-");
      } else if (i === 5) {
        out += m.sgid ? (m.bits[5] ? "s" : "S") : (m.bits[5] ? "x" : "-");
      } else if (i === 8) {
        out += m.sticky ? (m.bits[8] ? "t" : "T") : (m.bits[8] ? "x" : "-");
      } else {
        out += m.bits[i] ? c : "-";
      }
    }
    return out;
  }

  function depuisRwx(texte) {
    var t = String(texte).trim();
    if (t.length === 10 && /^[-dlcbps]/.test(t)) { t = t.slice(1); }
    if (t.length !== 9) {
      throw new Error("Saisissez 9 caractères comme rwxr-xr-x (ou 10 avec le type, comme -rwxr-xr-x).");
    }
    var m = modeVide(), i, c, permis;
    for (i = 0; i < 9; i++) {
      c = t.charAt(i);
      if (i % 3 === 0) { permis = "r-"; } else if (i % 3 === 1) { permis = "w-"; } else { permis = (i === 8) ? "x-tT" : "x-sS"; }
      if (permis.indexOf(c) < 0) {
        throw new Error("Caractère « " + c + " » inattendu en position " + (i + 1) + " : attendu " + permis.split("").join(" ou ") + ".");
      }
      if (i % 3 === 0) { m.bits[i] = (c === "r"); }
      else if (i % 3 === 1) { m.bits[i] = (c === "w"); }
      else { m.bits[i] = (c === "x" || c === "s" || c === "t"); }
      if (i === 2 && (c === "s" || c === "S")) { m.suid = true; }
      if (i === 5 && (c === "s" || c === "S")) { m.sgid = true; }
      if (i === 8 && (c === "t" || c === "T")) { m.sticky = true; }
    }
    return m;
  }

  function versSymbolique(m) {
    var lettres = ["u", "g", "o"], parts = [], i, d;
    for (i = 0; i < 3; i++) {
      d = (m.bits[i * 3] ? "r" : "") + (m.bits[i * 3 + 1] ? "w" : "") + (m.bits[i * 3 + 2] ? "x" : "");
      parts.push(lettres[i] + "=" + d);
    }
    if (m.suid) { parts.push("u+s"); }
    if (m.sgid) { parts.push("g+s"); }
    if (m.sticky) { parts.push("+t"); }
    return parts.join(",");
  }

  function decrireClasse(m, i) {
    var d = [], k;
    for (k = 0; k < 3; k++) {
      if (m.bits[i * 3 + k]) { d.push(DROITS[k]); }
    }
    return CLASSES[i] + " : " + (d.length ? listeFr(d) : "aucun droit") + ".";
  }

  function decrire(m) {
    return [decrireClasse(m, 0), decrireClasse(m, 1), decrireClasse(m, 2)];
  }

  function usage(m) {
    var o = versOctal(m);
    return Object.prototype.hasOwnProperty.call(USAGES, o) ? USAGES[o] : "";
  }

  function avertissements(m) {
    var a = [];
    if (m.bits[7]) { a.push("Tous les utilisateurs de la machine peuvent modifier ce fichier : à éviter, sauf pour un dossier volontairement partagé."); }
    if (m.bits[7] && m.bits[8] && !m.sticky) { a.push("Un dossier modifiable par tous devrait avoir le bit collant (1777), comme /tmp."); }
    if (m.suid) { a.push("Bit setuid : le programme s'exécute avec les droits de son propriétaire. À réserver aux cas maîtrisés."); }
    if (m.sgid) { a.push("Bit setgid : le programme s'exécute avec les droits de son groupe (sur un dossier, les nouveaux fichiers héritent du groupe)."); }
    if (!m.bits[0] && (m.bits[1] || m.bits[2])) { a.push("Le propriétaire ne peut pas lire alors qu'il peut écrire ou exécuter : vérifiez que c'est voulu."); }
    return a;
  }

  function citer(nom) {
    var n = String(nom || "").trim();
    if (n === "") { n = "fichier"; }
    if (/^[A-Za-z0-9_.\/~-]+$/.test(n)) { return n; }
    return "'" + n.replace(/'/g, "'\\''") + "'";
  }

  function commandes(m, cible, recursif) {
    var c = citer(cible);
    var r = recursif ? "-R " : "";
    return [
      "chmod " + r + versOctal(m) + " " + c,
      "chmod " + r + versSymbolique(m) + " " + c,
      "stat -c '%a %A %n' " + c
    ];
  }

  // ---------- interface ----------

  function el(tag, classe, texte) {
    var e = document.createElement(tag);
    if (classe) { e.className = classe; }
    if (texte !== undefined && texte !== null) { e.textContent = texte; }
    return e;
  }

  function boutonCopier(getTexte) {
    var span = el("span", null, "");
    var b = el("button", null, "Copier");
    b.type = "button";
    var etat = el("span", "note", "");
    b.addEventListener("click", function () {
      var t = getTexte();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(t).then(function () { etat.textContent = " Copié."; },
          function () { etat.textContent = " Copie impossible : sélectionnez le texte à la main."; });
      } else {
        etat.textContent = " Copie automatique indisponible : sélectionnez le texte à la main.";
      }
    });
    span.appendChild(b);
    span.appendChild(etat);
    return span;
  }

  function construireInterface(racine) {
    racine.textContent = "";
    var m = depuisOctal("644");
    var cases = [];
    var special = [];

    var bloc = el("div", "outil-bloc");
    bloc.appendChild(el("h2", null, "Calculateur de permissions chmod"));

    var tableau = el("div", "tableau");
    var t = document.createElement("table");
    var tr = document.createElement("tr");
    tr.appendChild(el("th", null, ""));
    DROITS.forEach(function (d) { tr.appendChild(el("th", null, d.charAt(0).toUpperCase() + d.slice(1))); });
    t.appendChild(tr);
    CLASSES.forEach(function (nom, i) {
      var ligne = document.createElement("tr");
      ligne.appendChild(el("th", null, nom));
      DROITS.forEach(function (d, k) {
        var td = document.createElement("td");
        var c = document.createElement("input");
        c.type = "checkbox";
        c.id = "chmod-" + i + "-" + k;
        c.setAttribute("aria-label", nom + " : " + d);
        cases[i * 3 + k] = c;
        c.addEventListener("change", function () { lireCases(); appliquer("cases"); });
        td.appendChild(c);
        ligne.appendChild(td);
      });
      t.appendChild(ligne);
    });
    tableau.appendChild(t);
    bloc.appendChild(tableau);

    var ligneSpec = el("div", "ligne jours");
    ligneSpec.appendChild(el("span", null, "Bits spéciaux (rarement utiles) : "));
    [["setuid", "suid"], ["setgid", "sgid"], ["sticky (bit collant)", "sticky"]].forEach(function (s) {
      var l = document.createElement("label");
      var c = document.createElement("input");
      c.type = "checkbox";
      c.addEventListener("change", function () { lireCases(); appliquer("cases"); });
      l.appendChild(c);
      l.appendChild(document.createTextNode(" " + s[0]));
      ligneSpec.appendChild(l);
      special.push({ cle: s[1], boite: c });
    });
    bloc.appendChild(ligneSpec);

    var labO = el("label", null, "Notation octale (3 ou 4 chiffres)");
    labO.setAttribute("for", "chmod-octal");
    var champO = document.createElement("input");
    champO.type = "text"; champO.id = "chmod-octal"; champO.className = "champ-code"; champO.spellcheck = false; champO.autocomplete = "off";
    bloc.appendChild(labO);
    bloc.appendChild(champO);

    var labR = el("label", null, "Notation rwx, comme dans ls -l (9 caractères)");
    labR.setAttribute("for", "chmod-rwx");
    var champR = document.createElement("input");
    champR.type = "text"; champR.id = "chmod-rwx"; champR.className = "champ-code"; champR.spellcheck = false; champR.autocomplete = "off";
    bloc.appendChild(labR);
    bloc.appendChild(champR);

    var ex = el("div", "exemples");
    ex.appendChild(el("span", null, "Exemples : "));
    ["600", "644", "664", "700", "750", "755", "775"].forEach(function (o) {
      var b = el("button", null, o);
      b.type = "button";
      b.addEventListener("click", function () { m = depuisOctal(o); appliquer("exemple"); });
      ex.appendChild(b);
    });
    bloc.appendChild(ex);

    var labC = el("label", null, "Nom du fichier ou du dossier (pour la commande)");
    labC.setAttribute("for", "chmod-cible");
    var champC = document.createElement("input");
    champC.type = "text"; champC.id = "chmod-cible"; champC.value = "fichier"; champC.autocomplete = "off";
    bloc.appendChild(labC);
    bloc.appendChild(champC);
    var ligneR = el("div", "ligne");
    var labRec = document.createElement("label");
    var caseRec = document.createElement("input");
    caseRec.type = "checkbox";
    labRec.appendChild(caseRec);
    labRec.appendChild(document.createTextNode(" Appliquer aussi à tout le contenu du dossier (option -R)"));
    ligneR.appendChild(labRec);
    bloc.appendChild(ligneR);

    var message = el("div", "resultat");
    message.setAttribute("aria-live", "polite");
    bloc.appendChild(message);
    var explications = el("ul", null);
    bloc.appendChild(explications);
    var avert = el("ul", "note");
    bloc.appendChild(avert);
    bloc.appendChild(el("h3", null, "Commandes"));
    var zoneCmd = el("div", null);
    bloc.appendChild(zoneCmd);
    bloc.appendChild(el("p", "note", "Les commandes sont à lancer sur le serveur. Pour un fichier qui ne vous appartient pas, ajoutez sudo devant. Vérifiez toujours le résultat avec ls -l ou la commande stat."));
    racine.appendChild(bloc);

    function lireCases() {
      var i;
      for (i = 0; i < 9; i++) { m.bits[i] = cases[i].checked; }
      special.forEach(function (s) { m[s.cle] = s.boite.checked; });
    }

    function appliquer(source) {
      var i;
      for (i = 0; i < 9; i++) { cases[i].checked = m.bits[i]; }
      special.forEach(function (s) { s.boite.checked = m[s.cle]; });
      if (source !== "octal") { champO.value = versOctal(m); }
      if (source !== "rwx") { champR.value = versRwx(m); }
      message.className = "resultat";
      message.textContent = "chmod " + versOctal(m) + "  =  " + versRwx(m);
      explications.textContent = "";
      decrire(m).forEach(function (l) { explications.appendChild(el("li", null, l)); });
      var u = usage(m);
      if (u) { explications.appendChild(el("li", null, "Usage typique : " + u)); }
      avert.textContent = "";
      avertissements(m).forEach(function (a) { avert.appendChild(el("li", null, a)); });
      zoneCmd.textContent = "";
      commandes(m, champC.value, caseRec.checked).forEach(function (cmd) {
        var p = el("div", "ligne");
        var pre = document.createElement("pre");
        var code = document.createElement("code");
        code.textContent = cmd;
        pre.appendChild(code);
        p.appendChild(pre);
        p.appendChild(boutonCopier(function () { return cmd; }));
        zoneCmd.appendChild(p);
      });
    }

    function erreur(msg) {
      message.className = "resultat erreur";
      message.textContent = msg;
    }

    champO.addEventListener("input", function () {
      try { m = depuisOctal(champO.value); appliquer("octal"); } catch (e) { erreur(e.message); }
    });
    champR.addEventListener("input", function () {
      try { m = depuisRwx(champR.value); appliquer("rwx"); } catch (e) { erreur(e.message); }
    });
    champC.addEventListener("input", function () { appliquer("cible"); });
    caseRec.addEventListener("change", function () { appliquer("cible"); });
    appliquer("debut");
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      depuisOctal: depuisOctal, versOctal: versOctal, versRwx: versRwx, depuisRwx: depuisRwx,
      versSymbolique: versSymbolique, decrire: decrire, usage: usage, avertissements: avertissements,
      citer: citer, commandes: commandes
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
