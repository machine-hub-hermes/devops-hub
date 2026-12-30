// restic.js : outil « générateur de sauvegarde restic » (dépôt, script, service + minuteur systemd, test de restauration).
// Tourne entièrement dans le navigateur. Inséré par construire.py dans les pages outils/restic/ (fr) et en/tools/restic/ (en).
// Langue : celle de la page (<html lang="en"> = anglais, sinon français). Une seule logique ; seuls les textes changent (TXT.fr / TXT.en).
// Test avec Node : node /home/machine/projet/outils/site/tester_outils2.js (fr) et node /home/machine/projet/outils/site/tester_en.js (en)
(function () {
  "use strict";

  var RE_CHEMIN = /^\/[A-Za-z0-9_.\/@+=,:-]*$/;

  var TXT = {
    fr: {
      defauts: { depot: "/mnt/sauvegarde/restic", fichierMdp: "/root/.restic-mdp", nom: "restic-sauvegarde" },
      eDepot: "Le dépôt doit être un chemin absolu sans espace, par exemple /mnt/sauvegarde/restic (un disque séparé de préférence).",
      eAucunDossier: "Indiquez au moins un dossier à sauvegarder (exemple : /etc).",
      eDossier: function (d) { return "Dossier à sauvegarder invalide : « " + d + " » (chemin absolu, sans espace)."; },
      eDepotDedans: function (depot, d) { return "Le dépôt (" + depot + ") ne doit pas se trouver dans un dossier sauvegardé (" + d + ")."; },
      eMotif: function (x) { return "Motif à exclure invalide : « " + x + " » (lettres, chiffres, point, *, ?, /, tiret)."; },
      eMdp: "Le fichier du mot de passe doit être un chemin absolu sans espace, par exemple /root/.restic-mdp.",
      eNombre: function (k) { return "Le nombre d'instantanés " + { jours: "journaliers", semaines: "hebdomadaires", mois: "mensuels" }[k] + " à garder doit être un nombre entre 0 et 999."; },
      eZero: "Gardez au moins un instantané (un des trois nombres doit être supérieur à 0).",
      eHeure: "L'heure doit s'écrire sous la forme 03:00.",
      eNom: "Le nom du service doit être en minuscules, chiffres et tirets (exemple : restic-sauvegarde).",
      avertissements: [
        "Le mot de passe du dépôt ne peut pas être retrouvé : si vous le perdez, les sauvegardes sont définitivement illisibles. Gardez-en une copie ailleurs (gestionnaire de mots de passe).",
        "Un dépôt sur le même disque que vos données n'est pas une vraie sauvegarde (règle 3-2-1 : 3 copies, 2 supports, 1 copie hors de la maison).",
        "Une base de données ouverte se sauvegarde mal en copiant ses fichiers : exportez-la d'abord (dump) ou arrêtez le service un instant.",
        "Une sauvegarde jamais restaurée n'est pas une sauvegarde : testez la restauration (commandes ci-dessous) après la première exécution."
      ],
      sEntete: "# Sauvegarde restic, lancée chaque jour par le minuteur systemd.",
      descService: "Sauvegarde restic", descTimer: "Minuteur : sauvegarde restic",
      cMdp: "      # écrivez le mot de passe du dépôt, sur une seule ligne",
      cEssai: "# Premier essai tout de suite, puis lecture du journal",
      cibleTest: "/tmp/test-restauration",
      copier: "Copier", copie: " Copié.", copieKo: " Copie impossible : sélectionnez le texte à la main.",
      copieAbs: " Copie automatique indisponible : sélectionnez le texte à la main.",
      titre: "Générer votre sauvegarde restic",
      lDepot: "Dossier du dépôt de sauvegarde", aDepot: "Idéalement un disque séparé, par exemple monté dans /mnt/sauvegarde.",
      lDossiers: "Dossiers à sauvegarder (un par ligne)",
      lExclusions: "À exclure (un motif par ligne, facultatif)", aExclusions: "Exemples : *.tmp, /home/machine/.cache",
      lMdp: "Fichier qui contiendra le mot de passe du dépôt", aMdp: "Lisible par root seulement (droits 600).",
      lJours: "Instantanés journaliers à garder", lSemaines: "Instantanés hebdomadaires à garder", lMois: "Instantanés mensuels à garder",
      lHeure: "Heure de la sauvegarde quotidienne", aHeure: "Format 03:00.",
      lNom: "Nom du script et du service systemd",
      h1: "1. Installation, dépôt et activation (dans cet ordre)", h2: "2. Contenu de ", h3: "3. Contenu de ", h4: "4. Contenu de ",
      h5: "5. Tester la restauration"
    },
    en: {
      defauts: { depot: "/mnt/backup/restic", fichierMdp: "/root/.restic-password", nom: "restic-backup" },
      eDepot: "The repository must be an absolute path without spaces, for example /mnt/backup/restic (ideally on a separate disk).",
      eAucunDossier: "Enter at least one folder to back up (example: /etc).",
      eDossier: function (d) { return "Invalid folder to back up: \"" + d + "\" (absolute path, no spaces)."; },
      eDepotDedans: function (depot, d) { return "The repository (" + depot + ") must not be inside a folder you back up (" + d + ")."; },
      eMotif: function (x) { return "Invalid exclude pattern: \"" + x + "\" (letters, digits, dot, *, ?, /, hyphen)."; },
      eMdp: "The password file must be an absolute path without spaces, for example /root/.restic-password.",
      eNombre: function (k) { return "The number of " + { jours: "daily", semaines: "weekly", mois: "monthly" }[k] + " snapshots to keep must be a number from 0 to 999."; },
      eZero: "Keep at least one snapshot (one of the three numbers must be above 0).",
      eHeure: "Write the time like 03:00.",
      eNom: "The service name must use lowercase letters, digits and hyphens (example: restic-backup).",
      avertissements: [
        "The repository password can't be recovered: if you lose it, the backups are unreadable for good. Keep a copy somewhere else (a password manager).",
        "A repository on the same disk as your data is not a real backup (3-2-1 rule: 3 copies, 2 different media, 1 copy away from home).",
        "Copying the files of a running database gives a poor backup: export it first (dump) or stop the service for a moment.",
        "A backup you have never restored is not a backup: test a restore (commands below) after the first run."
      ],
      sEntete: "# restic backup, started every day by the systemd timer.",
      descService: "restic backup", descTimer: "Timer: restic backup",
      cMdp: "      # type the repository password, on a single line",
      cEssai: "# First run right now, then read the log",
      cibleTest: "/tmp/restore-test",
      copier: "Copy", copie: " Copied.", copieKo: " Couldn't copy: select the text by hand.",
      copieAbs: " Clipboard not available: select the text by hand.",
      titre: "Generate your restic backup",
      lDepot: "Backup repository folder", aDepot: "Ideally a separate disk, for example mounted on /mnt/backup.",
      lDossiers: "Folders to back up (one per line)",
      lExclusions: "Exclude (one pattern per line, optional)", aExclusions: "Examples: *.tmp, /home/*/.cache",
      lMdp: "File that will hold the repository password", aMdp: "Readable by root only (permissions 600).",
      lJours: "Daily snapshots to keep", lSemaines: "Weekly snapshots to keep", lMois: "Monthly snapshots to keep",
      lHeure: "Time of the daily backup", aHeure: "24-hour format, like 03:00.",
      lNom: "Name of the script and systemd service",
      h1: "1. Install, create the repository, enable (in this order)", h2: "2. Contents of ", h3: "3. Contents of ", h4: "4. Contents of ",
      h5: "5. Test a restore"
    }
  };
  function tx(langue) { return TXT[langue === "en" ? "en" : "fr"]; }

  function defauts(langue) {
    var D = tx(langue).defauts;
    return {
      depot: D.depot, dossiers: "/etc\n/home", exclusions: "", fichierMdp: D.fichierMdp,
      jours: "7", semaines: "4", mois: "6", heure: "03:00", nom: D.nom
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

  function valider(o, langue) {
    var T = tx(langue);
    var e = [];
    var depot = String(o.depot).trim().replace(/(.)\/+$/, "$1");  // /mnt/x/ = /mnt/x pour la comparaison
    if (!RE_CHEMIN.test(depot) || depot === "/") {
      e.push(T.eDepot);
    }
    var dossiers = lignes(o.dossiers);
    if (dossiers.length === 0) { e.push(T.eAucunDossier); }
    dossiers.forEach(function (d) {
      d = d.replace(/(.)\/+$/, "$1");
      if (!RE_CHEMIN.test(d)) {
        e.push(T.eDossier(d));
      } else if (RE_CHEMIN.test(depot) && (d === "/" || depot === d || depot.indexOf(d + "/") === 0)) {
        e.push(T.eDepotDedans(depot, d));
      }
    });
    lignes(o.exclusions).forEach(function (x) {
      if (!/^[A-Za-z0-9_.\/*?-]+$/.test(x)) { e.push(T.eMotif(x)); }
    });
    if (!RE_CHEMIN.test(String(o.fichierMdp).trim()) || String(o.fichierMdp).trim() === "/") {
      e.push(T.eMdp);
    }
    var total = 0;
    ["jours", "semaines", "mois"].forEach(function (k) {
      var v = String(o[k]).trim();
      if (!/^\d{1,3}$/.test(v)) { e.push(T.eNombre(k)); }
      else { total += parseInt(v, 10); }
    });
    if (total === 0 && e.length === 0) { e.push(T.eZero); }
    if (heureNormalisee(o.heure) === null) { e.push(T.eHeure); }
    if (!/^[a-z0-9][a-z0-9-]*$/.test(String(o.nom).trim())) {
      e.push(T.eNom);
    }
    return e;
  }

  function avertissements(langue) {
    return tx(langue).avertissements.slice();
  }

  function genererScript(o, langue) {
    var l = ["#!/bin/bash",
             tx(langue).sEntete,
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

  function genererService(o, langue) {
    return "[Unit]\nDescription=" + tx(langue).descService + "\n\n[Service]\nType=oneshot\nExecStart=/usr/local/bin/" + String(o.nom).trim() + ".sh\n";
  }

  function genererTimer(o, langue) {
    return "[Unit]\nDescription=" + tx(langue).descTimer + "\n\n[Timer]\nOnCalendar=*-*-* " + heureNormalisee(o.heure) +
      ":00\nPersistent=true\n\n[Install]\nWantedBy=timers.target\n";
  }

  function commandesInstallation(o, langue) {
    var T = tx(langue);
    var n = String(o.nom).trim();
    return ["sudo apt install restic",
            "sudo nano " + String(o.fichierMdp).trim() + T.cMdp,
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
            T.cEssai,
            "sudo systemctl start " + n + ".service",
            "sudo journalctl -u " + n + ".service -e"].join("\n") + "\n";
  }

  function commandesRestauration(o, langue) {
    var cible = tx(langue).cibleTest;
    var base = "sudo restic --repo " + String(o.depot).trim() + " --password-file " + String(o.fichierMdp).trim();
    // --include : un seul dossier, pour ne pas remplir /tmp (souvent en mémoire vive) avec toute la sauvegarde.
    return [base + " snapshots",
            base + " restore latest --target " + cible + " --include " + lignes(o.dossiers)[0],
            "sudo ls " + cible,
            base + " check"].join("\n") + "\n";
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

    texte("depot", T.lDepot, T.aDepot);
    zone("dossiers", T.lDossiers);
    zone("exclusions", T.lExclusions, T.aExclusions);
    texte("fichierMdp", T.lMdp, T.aMdp);
    texte("jours", T.lJours);
    texte("semaines", T.lSemaines);
    texte("mois", T.lMois);
    texte("heure", T.lHeure, T.aHeure);
    texte("nom", T.lNom);

    var erreurs = el("div", "resultat erreur");
    erreurs.setAttribute("role", "status");  // lu par les lecteurs d'écran quand une erreur apparaît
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
      var n = String(o.nom).trim();
      bloc2(T.h1, commandesInstallation(o, langue));
      bloc2(T.h2 + "/usr/local/bin/" + n + ".sh", genererScript(o, langue));
      bloc2(T.h3 + "/etc/systemd/system/" + n + ".service", genererService(o, langue));
      bloc2(T.h4 + "/etc/systemd/system/" + n + ".timer", genererTimer(o, langue));
      bloc2(T.h5, commandesRestauration(o, langue));
      var ul = el("ul", "note");
      avertissements(langue).forEach(function (m) { ul.appendChild(el("li", null, m)); });
      sortie.appendChild(ul);
    }

    rafraichir();
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      TXT: TXT, construireInterface: construireInterface,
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
