// rsync.js : outil « constructeur de commande rsync » (options cochées, simulation, exclusions, SSH, ligne crontab).
// Tourne entièrement dans le navigateur. Inséré par construire.py dans les pages outils/rsync/ (fr) et en/tools/rsync/ (en).
// Langue : celle de la page (<html lang="en"> = anglais, sinon français). Une seule logique ; seuls les textes changent (TXT.fr / TXT.en).
// Test avec Node : node /home/machine/projet/outils/site/tester_outils2.js (fr) et node /home/machine/projet/outils/site/tester_en.js (en)
(function () {
  "use strict";

  var OPTIONS = [
    { cle: "a", nom: "-a (archive)", texte: "garde les droits, les dates, les propriétaires et copie les dossiers en entier.",
      en: "-a (archive)", texteEn: "copies folders recursively and keeps permissions, times, symlinks and (when run as root) owners." },
    { cle: "v", nom: "-v (verbeux)", texte: "affiche chaque fichier traité.",
      en: "-v (verbose)", texteEn: "lists every file it transfers." },
    { cle: "h", nom: "-h (lisible)", texte: "affiche les tailles en Ko, Mo, Go.",
      en: "-h (human-readable)", texteEn: "shows sizes in K, M, G." },
    { cle: "z", nom: "-z (compression)", texte: "compresse pendant le transfert : utile par Internet, inutile sur un disque local.",
      en: "-z (compress)", texteEn: "compresses data in transit: useful over the internet, pointless for a local disk." },
    { cle: "P", nom: "-P (progression)", texte: "affiche l'avancement et permet de reprendre un fichier interrompu (équivaut à --partial --progress).",
      en: "-P (progress)", texteEn: "shows progress and lets an interrupted file resume (same as --partial --progress)." }
  ];

  var TXT = {
    fr: {
      defauts: { source: "/home/machine/documents/", destination: "/mnt/usb/documents/" },
      journal: "/var/log/rsync-sauvegarde.log",
      nomOption: function (x) { return x.nom; }, texteOption: function (x) { return x.texte; },
      eSource: "Indiquez la source (le dossier ou fichier à copier).",
      eDestination: "Indiquez la destination.",
      eIdentiques: "La source et la destination sont identiques.",
      eDeuxDistants: "rsync ne copie pas d'un serveur distant vers un autre : l'un des deux chemins doit être sur cette machine.",
      ePort: "Le port SSH doit être un nombre entre 1 et 65535.",
      ePortLocal: "Le port SSH ne sert que si la source ou la destination est sur un autre serveur (forme utilisateur@serveur:/chemin).",
      xDelete: "--delete : supprime dans la destination ce qui n'existe plus dans la source.",
      xDryRun: "--dry-run : simulation, rien n'est copié ni supprimé.",
      xPort: function (p) { return "-e 'ssh -p " + p + "' : se connecte en SSH sur ce port."; },
      xExclude: function (x) { return "--exclude=" + x + " : ignore les fichiers qui correspondent à ce motif."; },
      avDelete: "--delete efface des fichiers dans la destination. Lancez d'abord la commande avec la simulation cochée (--dry-run), lisez la liste, puis décochez-la.",
      avEssai: "Mode simulation : rien n'est copié. Une fois le résultat vérifié, décochez la simulation pour copier réellement.",
      avBarre: "La source se termine par une barre oblique : le CONTENU du dossier est copié directement dans la destination.",
      avSansBarre: "La source ne se termine pas par une barre oblique : le dossier lui-même est copié DANS la destination, qui reçoit un sous-dossier du même nom.",
      avDedans: "La destination est à l'intérieur de la source : chaque copie recopierait aussi les copies précédentes. Choisissez une destination en dehors, ou excluez-la (--exclude).",
      avSauvegarde: "rsync n'est pas une sauvegarde : il n'a pas d'historique, et une suppression ou une erreur est recopiée à l'identique. Pour un historique, utilisez restic.",
      copier: "Copier", copie: " Copié.", copieKo: " Copie impossible : sélectionnez le texte à la main.",
      copieAbs: " Copie automatique indisponible : sélectionnez le texte à la main.",
      titre: "Construire votre commande rsync",
      lSource: "Source", aSource: "Exemples : /home/machine/documents/ ou utilisateur@serveur:/donnees/. Avec une barre oblique finale, on copie le contenu du dossier.",
      lDestination: "Destination", aDestination: "Exemples : /mnt/usb/documents/ ou utilisateur@serveur:/sauvegarde/.",
      hOptions: "Options",
      lDelete: "--delete : supprime dans la destination ce qui n'existe plus dans la source (miroir exact, à utiliser avec précaution)",
      lDryRun: "--dry-run : simulation, rien n'est copié (recommandé pour le premier essai)",
      lPort: "Port SSH (seulement pour un serveur distant, vide = 22)",
      lExclusions: "À ne pas copier (--exclude), un motif par ligne", aExclusions: "Exemples : *.tmp, node_modules, .cache",
      hCommande: "Votre commande", hExplications: "Ce que fait chaque partie",
      hCron: "Pour l'automatiser chaque nuit à 2 h (sudo crontab -e, sans simulation)"
    },
    en: {
      defauts: { source: "/home/alice/documents/", destination: "/mnt/usb/documents/" },
      journal: "/var/log/rsync-backup.log",
      nomOption: function (x) { return x.en; }, texteOption: function (x) { return x.texteEn; },
      eSource: "Enter the source (the folder or file to copy).",
      eDestination: "Enter the destination.",
      eIdentiques: "The source and the destination are the same.",
      eDeuxDistants: "rsync can't copy from one remote server to another: one of the two paths must be on this machine.",
      ePort: "The SSH port must be a number between 1 and 65535.",
      ePortLocal: "The SSH port only matters when the source or the destination is on another server (user@server:/path).",
      xDelete: "--delete: removes from the destination whatever no longer exists in the source.",
      xDryRun: "--dry-run: simulation, nothing is copied or deleted.",
      xPort: function (p) { return "-e 'ssh -p " + p + "': connects over SSH on this port."; },
      xExclude: function (x) { return "--exclude=" + x + ": skips files that match this pattern."; },
      avDelete: "--delete erases files in the destination. Run the command with the simulation ticked first (--dry-run), read the list, then untick it.",
      avEssai: "Simulation mode: nothing is copied. Once the output looks right, untick the simulation to copy for real.",
      avBarre: "The source ends with a slash: the CONTENTS of the folder are copied straight into the destination.",
      avSansBarre: "The source doesn't end with a slash: the folder itself is copied INTO the destination, which gets a subfolder with the same name.",
      avDedans: "The destination is inside the source: every run would also copy the previous copies. Pick a destination outside it, or exclude it (--exclude).",
      avSauvegarde: "rsync is not a backup: it keeps no history, so a deletion or a mistake is copied over as is. For history, use restic.",
      copier: "Copy", copie: " Copied.", copieKo: " Couldn't copy: select the text by hand.",
      copieAbs: " Clipboard not available: select the text by hand.",
      titre: "Build your rsync command",
      lSource: "Source", aSource: "Examples: /home/alice/documents/ or user@server:/data/. With a trailing slash, the folder's contents are copied.",
      lDestination: "Destination", aDestination: "Examples: /mnt/usb/documents/ or user@server:/backup/.",
      hOptions: "Options",
      lDelete: "--delete: remove from the destination whatever no longer exists in the source (exact mirror, use with care)",
      lDryRun: "--dry-run: simulation, nothing is copied (recommended for the first run)",
      lPort: "SSH port (remote server only, empty = 22)",
      lExclusions: "Don't copy (--exclude), one pattern per line", aExclusions: "Examples: *.tmp, node_modules, .cache",
      hCommande: "Your command", hExplications: "What each part does",
      hCron: "To run it every night at 2:00 (sudo crontab -e, without the simulation)"
    }
  };
  function tx(langue) { return TXT[langue === "en" ? "en" : "fr"]; }

  function defauts(langue) {
    var D = tx(langue).defauts;
    return {
      source: D.source, destination: D.destination,
      a: true, v: true, h: true, z: false, P: false, supprimer: false, essai: true, exclusions: "", portSsh: ""
    };
  }

  function citer(s) {
    var t = String(s);
    if (t !== "" && /^[A-Za-z0-9_@%+=:,.\/~-]+$/.test(t)) { return t; }
    return "'" + t.replace(/'/g, "'\\''") + "'";
  }

  function estDistant(chemin) {
    return /^[^\/]+:/.test(String(chemin).trim());
  }

  function exclusions(o) {
    return String(o.exclusions).split("\n").map(function (x) { return x.trim(); }).filter(function (x) { return x !== ""; });
  }

  function valider(o, langue) {
    var T = tx(langue);
    var e = [];
    var s = String(o.source).trim();
    var d = String(o.destination).trim();
    if (s === "") { e.push(T.eSource); }
    if (d === "") { e.push(T.eDestination); }
    if (s !== "" && d !== "" && s === d) { e.push(T.eIdentiques); }
    if (s !== "" && d !== "" && estDistant(s) && estDistant(d)) {
      e.push(T.eDeuxDistants);
    }
    var p = String(o.portSsh).trim();
    if (p !== "") {
      if (!/^\d{1,5}$/.test(p) || parseInt(p, 10) < 1 || parseInt(p, 10) > 65535) {
        e.push(T.ePort);
      } else if (!estDistant(s) && !estDistant(d)) {
        e.push(T.ePortLocal);
      }
    }
    return e;
  }

  // pourCron = true : sans simulation, sans affichage détaillé (-v, -P) pour garder un journal lisible.
  function commande(o, pourCron) {
    var lettres = "";
    OPTIONS.forEach(function (x) {
      if (o[x.cle] && !(pourCron && (x.cle === "v" || x.cle === "P"))) { lettres += x.cle; }
    });
    var p = ["rsync"];
    if (lettres) { p.push("-" + lettres); }
    if (o.supprimer) { p.push("--delete"); }
    if (o.essai && !pourCron) { p.push("--dry-run"); }
    if (String(o.portSsh).trim() !== "") { p.push("-e"); p.push(citer("ssh -p " + String(o.portSsh).trim())); }
    exclusions(o).forEach(function (x) { p.push("--exclude=" + citer(x)); });
    p.push(citer(sansTiret(String(o.source).trim())));
    p.push(citer(sansTiret(String(o.destination).trim())));
    return p.join(" ");
  }

  // Un chemin qui commence par « - » serait lu comme une option par rsync.
  function sansTiret(s) { return s.charAt(0) === "-" ? "./" + s : s; }

  // Dans une crontab, « % » non échappé devient un saut de ligne (même entre apostrophes).
  function crontab(o, langue) {
    return "0 2 * * * " + commande(o, true).replace(/%/g, "\\%") + " >> " + tx(langue).journal + " 2>&1";
  }

  function explications(o, langue) {
    var T = tx(langue);
    var l = [];
    OPTIONS.forEach(function (x) { if (o[x.cle]) { l.push(T.nomOption(x) + (langue === "en" ? ": " : " : ") + T.texteOption(x)); } });
    if (o.supprimer) { l.push(T.xDelete); }
    if (o.essai) { l.push(T.xDryRun); }
    if (String(o.portSsh).trim() !== "") { l.push(T.xPort(String(o.portSsh).trim())); }
    exclusions(o).forEach(function (x) { l.push(T.xExclude(x)); });
    return l;
  }

  function avertissements(o, langue) {
    var T = tx(langue);
    var a = [];
    var s = String(o.source).trim();
    if (o.supprimer && !o.essai) {
      a.push(T.avDelete);
    }
    if (o.essai) {
      a.push(T.avEssai);
    }
    var d = String(o.destination).trim().replace(/\/+$/, "");
    if (s !== "" && !estDistant(s) && !estDistant(d) && d.indexOf(s.replace(/\/+$/, "") + "/") === 0) {
      a.push(T.avDedans);
    }
    if (/\/$/.test(s)) {
      a.push(T.avBarre);
    } else if (s !== "") {
      a.push(T.avSansBarre);
    }
    a.push(T.avSauvegarde);
    return a;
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
    var d0 = defauts(langue);
    var champs = {};
    var bloc = el("div", "outil-bloc");
    bloc.appendChild(el("h2", null, T.titre));

    function texte(cle, libelle, aide) {
      var d = el("div", "ligne");
      var lab = el("label", null, libelle);
      lab.setAttribute("for", "rs-" + cle);
      var inp = document.createElement("input");
      inp.type = "text"; inp.id = "rs-" + cle; inp.value = d0[cle]; inp.autocomplete = "off"; inp.spellcheck = false;
      inp.style.width = "100%";
      d.appendChild(lab);
      d.appendChild(inp);
      if (aide) { d.appendChild(el("span", "note", aide)); }
      bloc.appendChild(d);
      champs[cle] = inp;
      inp.addEventListener("input", rafraichir);
    }

    function coche(cle, libelle) {
      var d = el("div", "ligne");
      var lab = document.createElement("label");
      var c = document.createElement("input");
      c.type = "checkbox"; c.checked = d0[cle]; c.id = "rs-" + cle;
      lab.appendChild(c);
      lab.appendChild(document.createTextNode(" " + libelle));
      d.appendChild(lab);
      bloc.appendChild(d);
      champs[cle] = c;
      c.addEventListener("change", rafraichir);
    }

    texte("source", T.lSource, T.aSource);
    texte("destination", T.lDestination, T.aDestination);
    bloc.appendChild(el("h3", null, T.hOptions));
    OPTIONS.forEach(function (x) { coche(x.cle, T.nomOption(x) + (langue === "en" ? ": " : " : ") + T.texteOption(x)); });
    coche("supprimer", T.lDelete);
    coche("essai", T.lDryRun);
    texte("portSsh", T.lPort);
    var dz = el("div", "ligne");
    var labz = el("label", null, T.lExclusions);
    labz.setAttribute("for", "rs-exclusions");
    var z = document.createElement("textarea");
    z.id = "rs-exclusions"; z.rows = 3; z.value = d0.exclusions; z.spellcheck = false; z.style.width = "100%";
    dz.appendChild(labz);
    dz.appendChild(z);
    dz.appendChild(el("span", "note", T.aExclusions));
    bloc.appendChild(dz);
    champs.exclusions = z;
    z.addEventListener("input", rafraichir);

    var erreurs = el("div", "resultat erreur");
    erreurs.setAttribute("role", "status");  // lu par les lecteurs d'écran quand une erreur apparaît
    var sortie = el("div", null);
    bloc.appendChild(erreurs);
    bloc.appendChild(sortie);
    racine.appendChild(bloc);

    function lire() {
      var o = {};
      Object.keys(champs).forEach(function (k) { o[k] = champs[k].type === "checkbox" ? champs[k].checked : champs[k].value; });
      return o;
    }

    function bloc2(titre, contenu) {
      sortie.appendChild(el("h3", null, titre));
      var pre = document.createElement("pre");
      var code = document.createElement("code");
      code.textContent = contenu;
      pre.appendChild(code);
      sortie.appendChild(pre);
      sortie.appendChild(boutonCopier(function () { return contenu; }, T));
    }

    function rafraichir() {
      var o = lire();
      var e = valider(o, langue);
      erreurs.textContent = "";
      sortie.textContent = "";
      if (e.length) {
        erreurs.style.display = "";
        e.forEach(function (m) { erreurs.appendChild(el("div", null, m)); });
        return;
      }
      erreurs.style.display = "none";
      bloc2(T.hCommande, commande(o, false) + "\n");
      var ex = explications(o, langue);
      if (ex.length) {
        sortie.appendChild(el("h3", null, T.hExplications));
        var ulx = el("ul", null);
        ex.forEach(function (m) { ulx.appendChild(el("li", null, m)); });
        sortie.appendChild(ulx);
      }
      bloc2(T.hCron, crontab(o, langue) + "\n");
      var ul = el("ul", "note");
      avertissements(o, langue).forEach(function (m) { ul.appendChild(el("li", null, m)); });
      sortie.appendChild(ul);
    }

    rafraichir();
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      TXT: TXT, construireInterface: construireInterface,
      OPTIONS: OPTIONS, defauts: defauts, valider: valider, avertissements: avertissements, commande: commande,
      crontab: crontab, explications: explications, citer: citer, estDistant: estDistant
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
