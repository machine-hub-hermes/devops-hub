// rsync.js : outil « constructeur de commande rsync » (options cochées, simulation, exclusions, SSH, ligne crontab).
// Tourne entièrement dans le navigateur. Inséré par construire.py dans la page outils/rsync/ (élément #outil).
// Test avec Node (si installé) : node /home/machine/projet/outils/site/tester_outils2.js
(function () {
  "use strict";

  var OPTIONS = [
    { cle: "a", nom: "-a (archive)", texte: "garde les droits, les dates, les propriétaires et copie les dossiers en entier." },
    { cle: "v", nom: "-v (verbeux)", texte: "affiche chaque fichier traité." },
    { cle: "h", nom: "-h (lisible)", texte: "affiche les tailles en Ko, Mo, Go." },
    { cle: "z", nom: "-z (compression)", texte: "compresse pendant le transfert : utile par Internet, inutile sur un disque local." },
    { cle: "P", nom: "-P (progression)", texte: "affiche l'avancement et permet de reprendre un fichier interrompu (équivaut à --partial --progress)." }
  ];

  function defauts() {
    return {
      source: "/home/machine/documents/", destination: "/mnt/usb/documents/",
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

  function valider(o) {
    var e = [];
    var s = String(o.source).trim();
    var d = String(o.destination).trim();
    if (s === "") { e.push("Indiquez la source (le dossier ou fichier à copier)."); }
    if (d === "") { e.push("Indiquez la destination."); }
    if (s !== "" && d !== "" && s === d) { e.push("La source et la destination sont identiques."); }
    if (s !== "" && d !== "" && estDistant(s) && estDistant(d)) {
      e.push("rsync ne copie pas d'un serveur distant vers un autre : l'un des deux chemins doit être sur cette machine.");
    }
    var p = String(o.portSsh).trim();
    if (p !== "") {
      if (!/^\d{1,5}$/.test(p) || parseInt(p, 10) < 1 || parseInt(p, 10) > 65535) {
        e.push("Le port SSH doit être un nombre entre 1 et 65535.");
      } else if (!estDistant(s) && !estDistant(d)) {
        e.push("Le port SSH ne sert que si la source ou la destination est sur un autre serveur (forme utilisateur@serveur:/chemin).");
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
    p.push(citer(String(o.source).trim()));
    p.push(citer(String(o.destination).trim()));
    return p.join(" ");
  }

  function crontab(o) {
    return "0 2 * * * " + commande(o, true) + " >> /var/log/rsync-sauvegarde.log 2>&1";
  }

  function explications(o) {
    var l = [];
    OPTIONS.forEach(function (x) { if (o[x.cle]) { l.push(x.nom + " : " + x.texte); } });
    if (o.supprimer) { l.push("--delete : supprime dans la destination ce qui n'existe plus dans la source."); }
    if (o.essai) { l.push("--dry-run : simulation, rien n'est copié ni supprimé."); }
    if (String(o.portSsh).trim() !== "") { l.push("-e 'ssh -p " + String(o.portSsh).trim() + "' : se connecte en SSH sur ce port."); }
    exclusions(o).forEach(function (x) { l.push("--exclude=" + x + " : ignore les fichiers qui correspondent à ce motif."); });
    return l;
  }

  function avertissements(o) {
    var a = [];
    var s = String(o.source).trim();
    if (o.supprimer && !o.essai) {
      a.push("--delete efface des fichiers dans la destination. Lancez d'abord la commande avec la simulation cochée (--dry-run), lisez la liste, puis décochez-la.");
    }
    if (o.essai) {
      a.push("Mode simulation : rien n'est copié. Une fois le résultat vérifié, décochez la simulation pour copier réellement.");
    }
    if (/\/$/.test(s)) {
      a.push("La source se termine par une barre oblique : le CONTENU du dossier est copié directement dans la destination.");
    } else if (s !== "") {
      a.push("La source ne se termine pas par une barre oblique : le dossier lui-même est copié DANS la destination, qui reçoit un sous-dossier du même nom.");
    }
    a.push("rsync n'est pas une sauvegarde : il n'a pas d'historique, et une suppression ou une erreur est recopiée à l'identique. Pour un historique, utilisez restic.");
    return a;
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
    var d0 = defauts();
    var champs = {};
    var bloc = el("div", "outil-bloc");
    bloc.appendChild(el("h2", null, "Construire votre commande rsync"));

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

    texte("source", "Source", "Exemples : /home/machine/documents/ ou utilisateur@serveur:/donnees/. Avec une barre oblique finale, on copie le contenu du dossier.");
    texte("destination", "Destination", "Exemples : /mnt/usb/documents/ ou utilisateur@serveur:/sauvegarde/.");
    bloc.appendChild(el("h3", null, "Options"));
    OPTIONS.forEach(function (x) { coche(x.cle, x.nom + " : " + x.texte); });
    coche("supprimer", "--delete : supprime dans la destination ce qui n'existe plus dans la source (miroir exact, à utiliser avec précaution)");
    coche("essai", "--dry-run : simulation, rien n'est copié (recommandé pour le premier essai)");
    texte("portSsh", "Port SSH (seulement pour un serveur distant, vide = 22)");
    var dz = el("div", "ligne");
    var labz = el("label", null, "À ne pas copier (--exclude), un motif par ligne");
    labz.setAttribute("for", "rs-exclusions");
    var z = document.createElement("textarea");
    z.id = "rs-exclusions"; z.rows = 3; z.value = d0.exclusions; z.spellcheck = false; z.style.width = "100%";
    dz.appendChild(labz);
    dz.appendChild(z);
    dz.appendChild(el("span", "note", "Exemples : *.tmp, node_modules, .cache"));
    bloc.appendChild(dz);
    champs.exclusions = z;
    z.addEventListener("input", rafraichir);

    var erreurs = el("div", "resultat erreur");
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
      sortie.appendChild(boutonCopier(function () { return contenu; }));
    }

    function rafraichir() {
      var o = lire();
      var e = valider(o);
      erreurs.textContent = "";
      sortie.textContent = "";
      if (e.length) {
        erreurs.style.display = "";
        e.forEach(function (m) { erreurs.appendChild(el("div", null, m)); });
        return;
      }
      erreurs.style.display = "none";
      bloc2("Votre commande", commande(o, false) + "\n");
      var ex = explications(o);
      if (ex.length) {
        sortie.appendChild(el("h3", null, "Ce que fait chaque partie"));
        var ulx = el("ul", null);
        ex.forEach(function (m) { ulx.appendChild(el("li", null, m)); });
        sortie.appendChild(ulx);
      }
      bloc2("Pour l'automatiser chaque nuit à 2 h (sudo crontab -e, sans simulation)", crontab(o) + "\n");
      var ul = el("ul", "note");
      avertissements(o).forEach(function (m) { ul.appendChild(el("li", null, m)); });
      sortie.appendChild(ul);
    }

    rafraichir();
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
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
