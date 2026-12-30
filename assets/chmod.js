// chmod.js : outil « permissions Linux » (cases à cocher, notation octale, rwx, commande chmod expliquée).
// Tourne entièrement dans le navigateur. Inséré par construire.py dans les pages outils/chmod/ (fr) et en/tools/chmod/ (en).
// Langue : celle de la page (<html lang="en"> = anglais, sinon français). Une seule logique ; seuls les textes changent (TXT.fr / TXT.en).
// Test avec Node : node /home/machine/projet/outils/site/tester_outils.js (fr) et node /home/machine/projet/outils/site/tester_en.js (en)
(function () {
  "use strict";

  var TXT = {
    fr: {
      classes: ["Propriétaire", "Groupe", "Autres"],
      droits: ["lecture", "écriture", "exécution"],
      usages: {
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
      },
      liste: function (el) { return el.length === 1 ? el[0] : el.slice(0, -1).join(", ") + " et " + el[el.length - 1]; },
      aucun: "aucun droit", sep: " : ",
      errOctal: "Saisissez 3 ou 4 chiffres de 0 à 7, par exemple 755 ou 644.",
      errRwx: "Saisissez 9 caractères comme rwxr-xr-x (ou 10 avec le type, comme -rwxr-xr-x).",
      errCar: function (c, pos, permis) { return "Caractère « " + c + " » inattendu en position " + pos + " : attendu " + permis.join(" ou ") + "."; },
      av777: "Tous les utilisateurs de la machine peuvent modifier ce fichier : à éviter, sauf pour un dossier volontairement partagé.",
      avSticky: "Un dossier modifiable par tous devrait avoir le bit collant (1777), comme /tmp.",
      avSuid: "Bit setuid : le programme s'exécute avec les droits de son propriétaire. À réserver aux cas maîtrisés.",
      avSgid: "Bit setgid : le programme s'exécute avec les droits de son groupe (sur un dossier, les nouveaux fichiers héritent du groupe).",
      avLecture: "Le propriétaire ne peut pas lire alors qu'il peut écrire ou exécuter : vérifiez que c'est voulu.",
      cibleDefaut: "fichier",
      copier: "Copier", copie: " Copié.", copieKo: " Copie impossible : sélectionnez le texte à la main.",
      copieAbs: " Copie automatique indisponible : sélectionnez le texte à la main.",
      titre: "Calculateur de permissions chmod",
      speciaux: "Bits spéciaux (rarement utiles) : ",
      nomsSpeciaux: ["setuid", "setgid", "sticky (bit collant)"],
      lOctal: "Notation octale (3 ou 4 chiffres)",
      lRwx: "Notation rwx, comme dans ls -l (9 caractères)",
      exemples: "Exemples : ",
      lCible: "Nom du fichier ou du dossier (pour la commande)",
      lRecursif: " Appliquer aussi à tout le contenu du dossier (option -R)",
      usageTypique: "Usage typique : ",
      hCommandes: "Commandes",
      noteFin: "Les commandes sont à lancer sur le serveur. Pour un fichier qui ne vous appartient pas, ajoutez sudo devant. Vérifiez toujours le résultat avec ls -l ou la commande stat."
    },
    en: {
      classes: ["Owner", "Group", "Others"],
      droits: ["read", "write", "execute"],
      usages: {
        "400": "Read-only, for you alone: a tightly locked private key.",
        "444": "Read-only for everyone.",
        "600": "Private file: only you can read and change it (SSH private key, secrets file).",
        "640": "You can edit it, the group can read it, others get nothing (config shared with a service).",
        "644": "Regular file: you can edit it, everyone can read it (web page, public config file).",
        "664": "Owner and group can edit, others can read (file shared within a group).",
        "700": "Private folder or script: only you have access (the ~/.ssh folder).",
        "750": "You have full rights, the group can read and execute, others get nothing.",
        "755": "Script, program or folder: you can edit it, everyone can run it or enter it.",
        "775": "Folder shared by a group: owner and group can write.",
        "777": "Full rights for everyone: avoid it, it almost never fixes the real problem.",
        "1777": "Shared folder with the sticky bit (like /tmp): each user can only delete their own files."
      },
      liste: function (el) {
        if (el.length === 1) { return el[0]; }
        if (el.length === 2) { return el[0] + " and " + el[1]; }
        return el.slice(0, -1).join(", ") + " and " + el[el.length - 1];
      },
      aucun: "no rights", sep: ": ",
      errOctal: "Type 3 or 4 digits from 0 to 7, for example 755 or 644.",
      errRwx: "Type 9 characters like rwxr-xr-x (or 10 including the file type, like -rwxr-xr-x).",
      errCar: function (c, pos, permis) { return "Unexpected character \"" + c + "\" at position " + pos + ": expected " + permis.join(" or ") + "."; },
      av777: "Every user on the machine can modify this: avoid it, except for a folder that is shared on purpose.",
      avSticky: "A folder that everyone can write to should have the sticky bit (1777), like /tmp.",
      avSuid: "setuid bit: the program runs with its owner's rights. Only use it when you know exactly why.",
      avSgid: "setgid bit: the program runs with its group's rights (on a folder, new files inherit the folder's group).",
      avLecture: "The owner can't read but can write or execute: check that this is intended.",
      cibleDefaut: "file",
      copier: "Copy", copie: " Copied.", copieKo: " Couldn't copy: select the text by hand.",
      copieAbs: " Clipboard not available: select the text by hand.",
      titre: "chmod permissions calculator",
      speciaux: "Special bits (rarely needed): ",
      nomsSpeciaux: ["setuid", "setgid", "sticky"],
      lOctal: "Octal notation (3 or 4 digits)",
      lRwx: "rwx notation, as shown by ls -l (9 characters)",
      exemples: "Examples: ",
      lCible: "File or folder name (for the command)",
      lRecursif: " Also apply to everything inside the folder (-R option)",
      usageTypique: "Typical use: ",
      hCommandes: "Commands",
      noteFin: "Run the commands on the server. For a file you don't own, put sudo in front. Always check the result with ls -l or stat."
    }
  };
  function tx(langue) { return TXT[langue === "en" ? "en" : "fr"]; }

  // Compatibilité : anciens noms (français) toujours exportés.
  var CLASSES = TXT.fr.classes;
  var DROITS = TXT.fr.droits;
  var USAGES = TXT.fr.usages;

  function modeVide() {
    return { bits: [false, false, false, false, false, false, false, false, false], suid: false, sgid: false, sticky: false };
  }

  function depuisOctal(texte, langue) {
    var t = String(texte).trim();
    if (!/^[0-7]{3,4}$/.test(t)) {
      throw new Error(tx(langue).errOctal);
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

  function depuisRwx(texte, langue) {
    var T = tx(langue);
    var t = String(texte).trim();
    if (t.length === 10 && /^[-dlcbps]/.test(t)) { t = t.slice(1); }
    if (t.length !== 9) {
      throw new Error(T.errRwx);
    }
    var m = modeVide(), i, c, permis;
    for (i = 0; i < 9; i++) {
      c = t.charAt(i);
      if (i % 3 === 0) { permis = "r-"; } else if (i % 3 === 1) { permis = "w-"; } else { permis = (i === 8) ? "x-tT" : "x-sS"; }
      if (permis.indexOf(c) < 0) {
        throw new Error(T.errCar(c, i + 1, permis.split("")));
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

  function decrireClasse(m, i, T) {
    var d = [], k;
    for (k = 0; k < 3; k++) {
      if (m.bits[i * 3 + k]) { d.push(T.droits[k]); }
    }
    return T.classes[i] + T.sep + (d.length ? T.liste(d) : T.aucun) + ".";
  }

  function decrire(m, langue) {
    var T = tx(langue);
    return [decrireClasse(m, 0, T), decrireClasse(m, 1, T), decrireClasse(m, 2, T)];
  }

  function usage(m, langue) {
    var o = versOctal(m), u = tx(langue).usages;
    return Object.prototype.hasOwnProperty.call(u, o) ? u[o] : "";
  }

  function avertissements(m, langue) {
    var T = tx(langue);
    var a = [];
    if (m.bits[7]) { a.push(T.av777); }
    if (m.bits[7] && m.bits[8] && !m.sticky) { a.push(T.avSticky); }
    if (m.suid) { a.push(T.avSuid); }
    if (m.sgid) { a.push(T.avSgid); }
    if (!m.bits[0] && (m.bits[1] || m.bits[2])) { a.push(T.avLecture); }
    return a;
  }

  function citer(nom, langue) {
    var n = String(nom || "").trim();
    if (n === "") { n = tx(langue).cibleDefaut; }
    if (n.charAt(0) === "-") { n = "./" + n; }  // sinon chmod lirait « -rf » comme une option
    if (/^[A-Za-z0-9_.\/~-]+$/.test(n)) { return n; }
    return "'" + n.replace(/'/g, "'\\''") + "'";
  }

  function commandes(m, cible, recursif, langue) {
    var c = citer(cible, langue);
    var r = recursif ? "-R " : "";
    return [
      "chmod " + r + versOctal(m) + " " + c,
      "chmod " + r + versSymbolique(m) + " " + c,
      "stat -c '%a %A %n' " + c
    ];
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
    var span = el("span", null, "");
    var b = el("button", null, T.copier);
    b.type = "button";
    var etat = el("span", "note", "");
    b.addEventListener("click", function () {
      var t = getTexte();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(t).then(function () { etat.textContent = T.copie; },
          function () { etat.textContent = T.copieKo; });
      } else {
        etat.textContent = T.copieAbs;
      }
    });
    span.appendChild(b);
    span.appendChild(etat);
    return span;
  }

  function construireInterface(racine) {
    var langue = languePage();
    var T = tx(langue);
    racine.textContent = "";
    var m = depuisOctal("644");
    var cases = [];
    var special = [];

    var bloc = el("div", "outil-bloc");
    bloc.appendChild(el("h2", null, T.titre));

    var tableau = el("div", "tableau");
    var t = document.createElement("table");
    var tr = document.createElement("tr");
    tr.appendChild(el("th", null, ""));
    T.droits.forEach(function (d) { tr.appendChild(el("th", null, d.charAt(0).toUpperCase() + d.slice(1))); });
    t.appendChild(tr);
    T.classes.forEach(function (nom, i) {
      var ligne = document.createElement("tr");
      ligne.appendChild(el("th", null, nom));
      T.droits.forEach(function (d, k) {
        var td = document.createElement("td");
        var c = document.createElement("input");
        c.type = "checkbox";
        c.id = "chmod-" + i + "-" + k;
        c.setAttribute("aria-label", nom + T.sep + d);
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
    ligneSpec.appendChild(el("span", null, T.speciaux));
    ["suid", "sgid", "sticky"].forEach(function (cle, k) {
      var l = document.createElement("label");
      var c = document.createElement("input");
      c.type = "checkbox";
      c.addEventListener("change", function () { lireCases(); appliquer("cases"); });
      l.appendChild(c);
      l.appendChild(document.createTextNode(" " + T.nomsSpeciaux[k]));
      ligneSpec.appendChild(l);
      special.push({ cle: cle, boite: c });
    });
    bloc.appendChild(ligneSpec);

    var labO = el("label", null, T.lOctal);
    labO.setAttribute("for", "chmod-octal");
    var champO = document.createElement("input");
    champO.type = "text"; champO.id = "chmod-octal"; champO.className = "champ-code"; champO.spellcheck = false; champO.autocomplete = "off";
    bloc.appendChild(labO);
    bloc.appendChild(champO);

    var labR = el("label", null, T.lRwx);
    labR.setAttribute("for", "chmod-rwx");
    var champR = document.createElement("input");
    champR.type = "text"; champR.id = "chmod-rwx"; champR.className = "champ-code"; champR.spellcheck = false; champR.autocomplete = "off";
    bloc.appendChild(labR);
    bloc.appendChild(champR);

    var ex = el("div", "exemples");
    ex.appendChild(el("span", null, T.exemples));
    ["600", "644", "664", "700", "750", "755", "775"].forEach(function (o) {
      var b = el("button", null, o);
      b.type = "button";
      b.addEventListener("click", function () { m = depuisOctal(o); appliquer("exemple"); });
      ex.appendChild(b);
    });
    bloc.appendChild(ex);

    var labC = el("label", null, T.lCible);
    labC.setAttribute("for", "chmod-cible");
    var champC = document.createElement("input");
    champC.type = "text"; champC.id = "chmod-cible"; champC.value = T.cibleDefaut; champC.autocomplete = "off";
    bloc.appendChild(labC);
    bloc.appendChild(champC);
    var ligneR = el("div", "ligne");
    var labRec = document.createElement("label");
    var caseRec = document.createElement("input");
    caseRec.type = "checkbox";
    labRec.appendChild(caseRec);
    labRec.appendChild(document.createTextNode(T.lRecursif));
    ligneR.appendChild(labRec);
    bloc.appendChild(ligneR);

    var message = el("div", "resultat");
    message.setAttribute("aria-live", "polite");
    bloc.appendChild(message);
    var explications = el("ul", null);
    bloc.appendChild(explications);
    var avert = el("ul", "note");
    bloc.appendChild(avert);
    bloc.appendChild(el("h3", null, T.hCommandes));
    var zoneCmd = el("div", null);
    bloc.appendChild(zoneCmd);
    bloc.appendChild(el("p", "note", T.noteFin));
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
      decrire(m, langue).forEach(function (l) { explications.appendChild(el("li", null, l)); });
      var u = usage(m, langue);
      if (u) { explications.appendChild(el("li", null, T.usageTypique + u)); }
      avert.textContent = "";
      avertissements(m, langue).forEach(function (a) { avert.appendChild(el("li", null, a)); });
      zoneCmd.textContent = "";
      commandes(m, champC.value, caseRec.checked, langue).forEach(function (cmd) {
        var p = el("div", "ligne");
        var pre = document.createElement("pre");
        var code = document.createElement("code");
        code.textContent = cmd;
        pre.appendChild(code);
        p.appendChild(pre);
        p.appendChild(boutonCopier(function () { return cmd; }, T));
        zoneCmd.appendChild(p);
      });
    }

    function erreur(msg) {
      message.className = "resultat erreur";
      message.textContent = msg;
    }

    champO.addEventListener("input", function () {
      try { m = depuisOctal(champO.value, langue); appliquer("octal"); } catch (e) { erreur(e.message); }
    });
    champR.addEventListener("input", function () {
      try { m = depuisRwx(champR.value, langue); appliquer("rwx"); } catch (e) { erreur(e.message); }
    });
    champC.addEventListener("input", function () { appliquer("cible"); });
    caseRec.addEventListener("change", function () { appliquer("cible"); });
    appliquer("debut");
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      TXT: TXT, CLASSES: CLASSES, DROITS: DROITS, USAGES: USAGES,
      depuisOctal: depuisOctal, versOctal: versOctal, versRwx: versRwx, depuisRwx: depuisRwx,
      versSymbolique: versSymbolique, decrire: decrire, usage: usage, avertissements: avertissements,
      citer: citer, commandes: commandes, construireInterface: construireInterface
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
