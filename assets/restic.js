// restic.js : outil « générateur de sauvegarde restic » (dépôt, script, service + minuteur systemd, test de restauration).
// Tourne entièrement dans le navigateur. Inséré par construire.py dans la page outils/restic/ (élément #outil).
// Test avec Node (si installé) : node /home/machine/projet/outils/site/tester_outils2.js
(function () {
  "use strict";

  var RE_CHEMIN = /^\/[A-Za-z0-9_.\/@+=,:-]*$/;

  function defauts() {
    return {
      depot: "/mnt/sauvegarde/restic", dossiers: "/etc\n/home", exclusions: "", fichierMdp: "/root/.restic-mdp",
      jours: "7", semaines: "4", mois: "6", heure: "03:00", nom: "restic-sauvegarde"
    };
  }

  function lignes(texte) {
    return String(texte).split("\n").map(function (x) { return x.trim(); }).filter(function (x) { return x !== ""; });
  }

  function heureNormalisee(h) {
    var m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(h).trim());
    if (!m) { return null; }
    return (m[1].length === 1 ? "0" + m[1] : m[1]) + ":" + m[2];
  }

  function valider(o) {
    var e = [];
    var depot = String(o.depot).trim();
    if (!RE_CHEMIN.test(depot) || depot === "/") {
      e.push("Le dépôt doit être un chemin absolu sans espace, par exemple /mnt/sauvegarde/restic (un disque séparé de préférence).");
    }
    var dossiers = lignes(o.dossiers);
    if (dossiers.length === 0) { e.push("Indiquez au moins un dossier à sauvegarder (exemple : /etc)."); }
    dossiers.forEach(function (d) {
      if (!RE_CHEMIN.test(d)) {
        e.push("Dossier à sauvegarder invalide : « " + d + " » (chemin absolu, sans espace).");
      } else if (RE_CHEMIN.test(depot) && (d === "/" || depot === d || depot.indexOf(d + "/") === 0)) {
        e.push("Le dépôt (" + depot + ") ne doit pas se trouver dans un dossier sauvegardé (" + d + ").");
      }
    });
    lignes(o.exclusions).forEach(function (x) {
      if (!/^[A-Za-z0-9_.\/*?-]+$/.test(x)) { e.push("Motif à exclure invalide : « " + x + " » (lettres, chiffres, point, *, ?, /, tiret)."); }
    });
    if (!RE_CHEMIN.test(String(o.fichierMdp).trim()) || String(o.fichierMdp).trim() === "/") {
      e.push("Le fichier du mot de passe doit être un chemin absolu sans espace, par exemple /root/.restic-mdp.");
    }
    var total = 0;
    [["jours", "journaliers"], ["semaines", "hebdomadaires"], ["mois", "mensuels"]].forEach(function (c) {
      var v = String(o[c[0]]).trim();
      if (!/^\d{1,3}$/.test(v)) { e.push("Le nombre d'instantanés " + c[1] + " à garder doit être un nombre entre 0 et 999."); }
      else { total += parseInt(v, 10); }
    });
    if (total === 0 && e.length === 0) { e.push("Gardez au moins un instantané (un des trois nombres doit être supérieur à 0)."); }
    if (heureNormalisee(o.heure) === null) { e.push("L'heure doit s'écrire sous la forme 03:00."); }
    if (!/^[a-z0-9][a-z0-9-]*$/.test(String(o.nom).trim())) {
      e.push("Le nom du service doit être en minuscules, chiffres et tirets (exemple : restic-sauvegarde).");
    }
    return e;
  }

  function avertissements() {
    return [
      "Le mot de passe du dépôt ne peut pas être retrouvé : si vous le perdez, les sauvegardes sont définitivement illisibles. Gardez-en une copie ailleurs (gestionnaire de mots de passe).",
      "Un dépôt sur le même disque que vos données n'est pas une vraie sauvegarde (règle 3-2-1 : 3 copies, 2 supports, 1 copie hors de la maison).",
      "Une base de données ouverte se sauvegarde mal en copiant ses fichiers : exportez-la d'abord (dump) ou arrêtez le service un instant.",
      "Une sauvegarde jamais restaurée n'est pas une sauvegarde : testez la restauration (commandes ci-dessous) après la première exécution."
    ];
  }

  function genererScript(o) {
    var l = ["#!/bin/bash",
             "# Sauvegarde restic, lancée chaque jour par le minuteur systemd.",
             "set -euo pipefail",
             "export RESTIC_REPOSITORY=" + String(o.depot).trim(),
             "export RESTIC_PASSWORD_FILE=" + String(o.fichierMdp).trim(),
             ""];
    var cmd = "restic backup " + lignes(o.dossiers).join(" ") + " --exclude-caches";
    lignes(o.exclusions).forEach(function (x) { cmd += " --exclude '" + x + "'"; });
    l.push(cmd);
    var oubli = "restic forget";
    [["jours", "daily"], ["semaines", "weekly"], ["mois", "monthly"]].forEach(function (c) {
      if (parseInt(o[c[0]], 10) > 0) { oubli += " --keep-" + c[1] + " " + parseInt(o[c[0]], 10); }
    });
    l.push(oubli + " --prune");
    l.push("restic check");
    return l.join("\n") + "\n";
  }

  function genererService(o) {
    return "[Unit]\nDescription=Sauvegarde restic\n\n[Service]\nType=oneshot\nExecStart=/usr/local/bin/" + String(o.nom).trim() + ".sh\n";
  }

  function genererTimer(o) {
    return "[Unit]\nDescription=Minuteur : sauvegarde restic\n\n[Timer]\nOnCalendar=*-*-* " + heureNormalisee(o.heure) +
      ":00\nPersistent=true\n\n[Install]\nWantedBy=timers.target\n";
  }

  function commandesInstallation(o) {
    var n = String(o.nom).trim();
    return ["sudo apt install restic",
            "sudo nano " + String(o.fichierMdp).trim() + "      # écrivez le mot de passe du dépôt, sur une seule ligne",
            "sudo chmod 600 " + String(o.fichierMdp).trim(),
            "sudo restic init --repo " + String(o.depot).trim() + " --password-file " + String(o.fichierMdp).trim(),
            "",
            "sudo nano /usr/local/bin/" + n + ".sh",
            "sudo chmod 750 /usr/local/bin/" + n + ".sh",
            "sudo nano /etc/systemd/system/" + n + ".service",
            "sudo nano /etc/systemd/system/" + n + ".timer",
            "sudo systemctl daemon-reload",
            "sudo systemctl enable --now " + n + ".timer",
            "sudo systemctl list-timers",
            "",
            "# Premier essai tout de suite, puis lecture du journal",
            "sudo systemctl start " + n + ".service",
            "sudo journalctl -u " + n + ".service -e"].join("\n") + "\n";
  }

  function commandesRestauration(o) {
    var base = "sudo restic --repo " + String(o.depot).trim() + " --password-file " + String(o.fichierMdp).trim();
    return [base + " snapshots",
            base + " restore latest --target /tmp/test-restauration",
            "sudo ls /tmp/test-restauration",
            base + " check"].join("\n") + "\n";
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
    bloc.appendChild(el("h2", null, "Générer votre sauvegarde restic"));

    function texte(cle, libelle, aide) {
      var d = el("div", "ligne");
      var lab = el("label", null, libelle);
      lab.setAttribute("for", "rt-" + cle);
      var inp = document.createElement("input");
      inp.type = "text"; inp.id = "rt-" + cle; inp.value = d0[cle]; inp.autocomplete = "off"; inp.spellcheck = false;
      inp.style.width = "100%";
      d.appendChild(lab);
      d.appendChild(inp);
      if (aide) { d.appendChild(el("span", "note", aide)); }
      bloc.appendChild(d);
      champs[cle] = inp;
      inp.addEventListener("input", rafraichir);
    }

    function zone(cle, libelle, aide) {
      var d = el("div", "ligne");
      var lab = el("label", null, libelle);
      lab.setAttribute("for", "rt-" + cle);
      var z = document.createElement("textarea");
      z.id = "rt-" + cle; z.rows = 3; z.value = d0[cle]; z.spellcheck = false; z.style.width = "100%";
      d.appendChild(lab);
      d.appendChild(z);
      if (aide) { d.appendChild(el("span", "note", aide)); }
      bloc.appendChild(d);
      champs[cle] = z;
      z.addEventListener("input", rafraichir);
    }

    texte("depot", "Dossier du dépôt de sauvegarde", "Idéalement un disque séparé, par exemple monté dans /mnt/sauvegarde.");
    zone("dossiers", "Dossiers à sauvegarder (un par ligne)");
    zone("exclusions", "À exclure (un motif par ligne, facultatif)", "Exemples : *.tmp, /home/machine/.cache");
    texte("fichierMdp", "Fichier qui contiendra le mot de passe du dépôt", "Lisible par root seulement (droits 600).");
    texte("jours", "Instantanés journaliers à garder");
    texte("semaines", "Instantanés hebdomadaires à garder");
    texte("mois", "Instantanés mensuels à garder");
    texte("heure", "Heure de la sauvegarde quotidienne", "Format 03:00.");
    texte("nom", "Nom du script et du service systemd");

    var erreurs = el("div", "resultat erreur");
    var sortie = el("div", null);
    bloc.appendChild(erreurs);
    bloc.appendChild(sortie);
    racine.appendChild(bloc);

    function lire() {
      var o = {};
      Object.keys(champs).forEach(function (k) { o[k] = champs[k].value; });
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
      var n = String(o.nom).trim();
      bloc2("1. Installation, dépôt et activation (dans cet ordre)", commandesInstallation(o));
      bloc2("2. Contenu de /usr/local/bin/" + n + ".sh", genererScript(o));
      bloc2("3. Contenu de /etc/systemd/system/" + n + ".service", genererService(o));
      bloc2("4. Contenu de /etc/systemd/system/" + n + ".timer", genererTimer(o));
      bloc2("5. Tester la restauration", commandesRestauration(o));
      var ul = el("ul", "note");
      avertissements().forEach(function (m) { ul.appendChild(el("li", null, m)); });
      sortie.appendChild(ul);
    }

    rafraichir();
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      defauts: defauts, valider: valider, avertissements: avertissements, genererScript: genererScript,
      genererService: genererService, genererTimer: genererTimer, commandesInstallation: commandesInstallation,
      commandesRestauration: commandesRestauration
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
