// systemd.js : outil « générateur de service et de timer systemd » (formulaire, fichiers .service et .timer, commandes).
// Tourne entièrement dans le navigateur. Inséré par construire.py dans les pages outils/systemd/ (fr) et en/tools/systemd/ (en).
// Langue : celle de la page (<html lang="en"> = anglais, sinon français). Une seule logique ; seuls les textes changent (TXT.fr / TXT.en).
// Test avec Node : node /home/machine/projet/outils/site/tester_outils.js (fr) et node /home/machine/projet/outils/site/tester_en.js (en)
(function () {
  "use strict";

  var JOURS = [["Mon", "lundi", "Monday"], ["Tue", "mardi", "Tuesday"], ["Wed", "mercredi", "Wednesday"], ["Thu", "jeudi", "Thursday"],
    ["Fri", "vendredi", "Friday"], ["Sat", "samedi", "Saturday"], ["Sun", "dimanche", "Sunday"]];

  var TXT = {
    fr: {
      defauts: { nom: "mon-script", description: "Mon script", commande: "/opt/mon-script/run.sh", utilisateur: "machine", dossier: "/opt/mon-script" },
      jour: function (j) { return j[1]; },
      eNom: "Le nom du service doit contenir seulement des lettres minuscules, des chiffres, des tirets et des tirets bas (exemple : mon-script).",
      eDescription: "La description doit tenir sur une ligne et ne pas être vide.",
      eCommande: "La commande (ExecStart) doit tenir sur une ligne et ne pas être vide.",
      eAbsolu: "La commande doit commencer par un chemin absolu (par exemple /opt/mon-script/run.sh) : systemd ne cherche pas dans votre PATH.",
      eUtilisateur: "Nom d'utilisateur invalide : lettres minuscules, chiffres, tirets et tirets bas seulement.",
      eDossier: "Le dossier de travail doit être un chemin absolu (il commence par /).",
      eOneshot: "Restart=always n'est pas autorisé avec Type=oneshot : choisissez « en cas d'échec » ou « jamais ».",
      eEnv: function (n) { return "Variable d'environnement ligne " + n + " : le format attendu est NOM=valeur."; },
      ePlanif: "Planification invalide : vérifiez l'heure (HH:MM), le nombre de minutes (1 à 59), le jour du mois (1 à 28) ou la valeur personnalisée.",
      eDelai: "Délai aléatoire invalide : écrivez par exemple 5min ou 30s.",
      avRoot: "Sans ligne User= (ou avec root), le service s'exécute en administrateur : préférez un utilisateur dédié aux droits limités.",
      avSimple: "Avec un timer, Type=oneshot convient mieux à un script qui se termine : systemd attend la fin avant de relancer.",
      avOneshot: "Un service Type=oneshot sans timer s'exécute une fois au démarrage puis s'arrête : c'est voulu ?",
      avPourcent: "Le signe % a un sens spécial dans systemd (%h, %n...) : pour un % ordinaire, par exemple dans date +%F, écrivez %% dans le fichier.",
      descTimer: "Minuteur : ",
      c1: "# 1. Créer le ou les fichiers (collez le contenu affiché ci-dessus)",
      c2: "# 2. Faire relire les fichiers par systemd, puis activer",
      c3: "# 3. Vérifier",
      copier: "Copier", copie: " Copié.", copieKo: " Copie impossible : sélectionnez le texte à la main.",
      copieAbs: " Copie automatique indisponible : sélectionnez le texte à la main.",
      titre: "Générer un service systemd (et son timer)",
      lNom: "Nom du service (sans espace)", aNom: "Les fichiers s'appelleront nom.service et nom.timer.",
      lDescription: "Description",
      lCommande: "Commande à lancer (chemin absolu)", aCommande: "Exemple : /opt/mon-script/run.sh ou /usr/bin/python3 /opt/app/main.py",
      lUtilisateur: "Utilisateur qui lance le service (laisser vide = root)",
      lDossier: "Dossier de travail (facultatif)",
      lType: "Type de service",
      types: [["simple", "simple : un programme qui reste en marche"], ["oneshot", "oneshot : un script qui s'exécute puis se termine"]],
      lRedemarrage: "Redémarrage automatique",
      redemarrages: [["no", "jamais"], ["on-failure", "en cas d'échec (recommandé)"], ["always", "toujours"]],
      lReseau: "Attendre que le réseau soit disponible avant de démarrer",
      lEnv: "Variables d'environnement (une par ligne, NOM=valeur, facultatif)",
      lTimer: "Planifier avec un timer (remplace une ligne cron)",
      lFrequence: "Fréquence",
      frequences: [["quotidien", "tous les jours à une heure précise"], ["minutes", "toutes les N minutes"],
        ["hebdo", "une fois par semaine"], ["mensuel", "une fois par mois"], ["perso", "valeur OnCalendar personnalisée"]],
      lHeure: "Heure (HH:MM)", lMinutes: "Toutes les (minutes, de 1 à 59)", lJour: "Jour de la semaine",
      lJourMois: "Jour du mois (de 1 à 28)", lPerso: "OnCalendar personnalisé", aPerso: "Exemple : Mon..Fri *-*-* 09:00:00",
      lPersistent: "Rattraper un lancement manqué si la machine était éteinte (Persistent=true)",
      lAlea: "Délai aléatoire maximal (facultatif)", aAlea: "Exemple : 5min. Évite que plusieurs minuteurs partent à la même seconde.",
      noteFin: "Les fichiers vont dans /etc/systemd/system. Testez d'abord la commande à la main avec l'utilisateur choisi. Après chaque modification d'un fichier, relancez sudo systemctl daemon-reload.",
      hCommandes: "Commandes à lancer"
    },
    en: {
      defauts: { nom: "my-script", description: "My script", commande: "/opt/my-script/run.sh", utilisateur: "app", dossier: "/opt/my-script" },
      jour: function (j) { return j[2]; },
      eNom: "The service name can only contain lowercase letters, digits, hyphens and underscores (example: my-script).",
      eDescription: "The description must fit on one line and can't be empty.",
      eCommande: "The command (ExecStart) must fit on one line and can't be empty.",
      eAbsolu: "The command must start with an absolute path (for example /opt/my-script/run.sh): systemd doesn't search your PATH.",
      eUtilisateur: "Invalid user name: lowercase letters, digits, hyphens and underscores only.",
      eDossier: "The working directory must be an absolute path (starting with /).",
      eOneshot: "Restart=always isn't allowed with Type=oneshot: choose \"on failure\" or \"never\".",
      eEnv: function (n) { return "Environment variable on line " + n + ": the expected format is NAME=value."; },
      ePlanif: "Invalid schedule: check the time (HH:MM), the number of minutes (1 to 59), the day of the month (1 to 28) or the custom value.",
      eDelai: "Invalid random delay: write something like 5min or 30s.",
      avRoot: "Without a User= line (or with root), the service runs as the administrator: a dedicated user with limited rights is safer.",
      avSimple: "With a timer, Type=oneshot suits a script that finishes: systemd waits for it to end before the next run.",
      avOneshot: "A Type=oneshot service without a timer runs once at boot and then stops: is that what you want?",
      avPourcent: "The % sign means something special to systemd (%h, %n...): for a plain %, for example in date +%F, write %% in the file.",
      descTimer: "Timer: ",
      c1: "# 1. Create the file(s) (paste the content shown above)",
      c2: "# 2. Make systemd reload its files, then enable",
      c3: "# 3. Check",
      copier: "Copy", copie: " Copied.", copieKo: " Couldn't copy: select the text by hand.",
      copieAbs: " Clipboard not available: select the text by hand.",
      titre: "Generate a systemd service (and its timer)",
      lNom: "Service name (no spaces)", aNom: "The files will be called name.service and name.timer.",
      lDescription: "Description",
      lCommande: "Command to run (absolute path)", aCommande: "Example: /opt/my-script/run.sh or /usr/bin/python3 /opt/app/main.py",
      lUtilisateur: "User that runs the service (leave empty = root)",
      lDossier: "Working directory (optional)",
      lType: "Service type",
      types: [["simple", "simple: a program that keeps running"], ["oneshot", "oneshot: a script that runs and then exits"]],
      lRedemarrage: "Automatic restart",
      redemarrages: [["no", "never"], ["on-failure", "on failure (recommended)"], ["always", "always"]],
      lReseau: "Wait until the network is up before starting",
      lEnv: "Environment variables (one per line, NAME=value, optional)",
      lTimer: "Schedule it with a timer (replaces a cron line)",
      lFrequence: "Frequency",
      frequences: [["quotidien", "every day at a set time"], ["minutes", "every N minutes"],
        ["hebdo", "once a week"], ["mensuel", "once a month"], ["perso", "custom OnCalendar value"]],
      lHeure: "Time (HH:MM, 24-hour)", lMinutes: "Every (minutes, 1 to 59)", lJour: "Day of the week",
      lJourMois: "Day of the month (1 to 28)", lPerso: "Custom OnCalendar", aPerso: "Example: Mon..Fri *-*-* 09:00:00",
      lPersistent: "Catch up on a missed run if the machine was off (Persistent=true)",
      lAlea: "Maximum random delay (optional)", aAlea: "Example: 5min. Stops several timers from firing at the same second.",
      noteFin: "The files go in /etc/systemd/system. Test the command by hand as the chosen user first. After every change to a file, run sudo systemctl daemon-reload again.",
      hCommandes: "Commands to run"
    }
  };
  function tx(langue) { return TXT[langue === "en" ? "en" : "fr"]; }

  function defauts(langue) {
    var D = tx(langue).defauts;
    return {
      nom: D.nom, description: D.description, commande: D.commande, utilisateur: D.utilisateur,
      dossier: D.dossier, type: "simple", redemarrage: "on-failure", reseau: true, environnement: "",
      timer: false, frequence: "quotidien", heure: "03:00", minutes: 15, jour: "Mon", jourMois: 1, calendrier: "",
      persistent: true, delaiAleatoire: ""
    };
  }

  function pad(n) { return (n < 10 ? "0" : "") + n; }

  function heureValide(h) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(h).trim());
    if (!m) { return null; }
    var hh = parseInt(m[1], 10), mm = parseInt(m[2], 10);
    if (hh > 23 || mm > 59) { return null; }
    return pad(hh) + ":" + pad(mm) + ":00";
  }

  function calendrier(o) {
    var h, n, j;
    if (o.frequence === "quotidien") {
      h = heureValide(o.heure);
      return h ? "*-*-* " + h : null;
    }
    if (o.frequence === "minutes") {
      if (!/^\d{1,2}$/.test(String(o.minutes).trim())) { return null; }
      n = parseInt(o.minutes, 10);
      return (n >= 1 && n <= 59) ? "*:0/" + n : null;
    }
    if (o.frequence === "hebdo") {
      h = heureValide(o.heure);
      return h ? o.jour + " *-*-* " + h : null;
    }
    if (o.frequence === "mensuel") {
      h = heureValide(o.heure);
      j = /^\d{1,2}$/.test(String(o.jourMois).trim()) ? parseInt(o.jourMois, 10) : 0;
      return (h && j >= 1 && j <= 28) ? "*-*-" + pad(j) + " " + h : null;
    }
    var c = String(o.calendrier || "").trim();
    return (c !== "" && !/[\r\n]/.test(c)) ? c : null;
  }

  function valider(o, langue) {
    var T = tx(langue);
    var e = [];
    if (!/^[a-z0-9][a-z0-9_-]{0,60}$/.test(String(o.nom))) {
      e.push(T.eNom);
    }
    if (String(o.description).trim() === "" || /[\r\n]/.test(String(o.description))) {
      e.push(T.eDescription);
    }
    var c = String(o.commande).trim();
    if (c === "" || /[\r\n]/.test(c)) {
      e.push(T.eCommande);
    } else if (c.charAt(0) !== "/") {
      e.push(T.eAbsolu);
    }
    if (String(o.utilisateur).trim() !== "" && !/^[a-z_][a-z0-9_-]*\$?$/.test(String(o.utilisateur).trim())) {
      e.push(T.eUtilisateur);
    }
    if (String(o.dossier).trim() !== "" && (String(o.dossier).trim().charAt(0) !== "/" || /[\r\n]/.test(String(o.dossier).trim()))) {
      e.push(T.eDossier);
    }
    if (o.type === "oneshot" && o.redemarrage === "always") {
      e.push(T.eOneshot);
    }
    String(o.environnement || "").split("\n").forEach(function (l, i) {
      var t = l.trim();
      if (t !== "" && !/^[A-Za-z_][A-Za-z0-9_]*=/.test(t)) {
        e.push(T.eEnv(i + 1));
      }
    });
    if (o.timer) {
      if (calendrier(o) === null) {
        e.push(T.ePlanif);
      }
      var d = String(o.delaiAleatoire || "").trim();
      if (d !== "" && !/^\d+(s|sec|min|m|h|d)?$/.test(d)) {
        e.push(T.eDelai);
      }
    }
    return e;
  }

  function avertissements(o, langue) {
    var T = tx(langue);
    var a = [];
    if (String(o.utilisateur).trim() === "" || String(o.utilisateur).trim() === "root") {
      a.push(T.avRoot);
    }
    if (o.timer && o.type === "simple") {
      a.push(T.avSimple);
    }
    if (!o.timer && o.type === "oneshot") {
      a.push(T.avOneshot);
    }
    if (/%/.test(String(o.commande) + String(o.environnement || "") + String(o.description) + String(o.dossier))) {
      a.push(T.avPourcent);
    }
    return a;
  }

  function genererService(o) {
    var l = ["[Unit]", "Description=" + String(o.description).trim()];
    if (o.reseau) {
      l.push("After=network-online.target");
      l.push("Wants=network-online.target");
    }
    l.push("");
    l.push("[Service]");
    l.push("Type=" + o.type);
    if (String(o.utilisateur).trim() !== "") { l.push("User=" + String(o.utilisateur).trim()); }
    if (String(o.dossier).trim() !== "") { l.push("WorkingDirectory=" + String(o.dossier).trim()); }
    String(o.environnement || "").split("\n").forEach(function (v) {
      var t = v.trim();
      if (t !== "") { l.push("Environment=\"" + t.replace(/\\/g, "\\\\").replace(/"/g, "\\\"") + "\""); }
    });
    l.push("ExecStart=" + String(o.commande).trim());
    if (o.redemarrage !== "no") { l.push("Restart=" + o.redemarrage); }
    if (!o.timer) {
      l.push("");
      l.push("[Install]");
      l.push("WantedBy=multi-user.target");
    }
    return l.join("\n") + "\n";
  }

  function genererTimer(o, langue) {
    var l = ["[Unit]", "Description=" + tx(langue).descTimer + String(o.description).trim(), "", "[Timer]", "OnCalendar=" + calendrier(o)];
    if (o.persistent) { l.push("Persistent=true"); }
    if (String(o.delaiAleatoire || "").trim() !== "") { l.push("RandomizedDelaySec=" + String(o.delaiAleatoire).trim()); }
    l.push("");
    l.push("[Install]");
    l.push("WantedBy=timers.target");
    return l.join("\n") + "\n";
  }

  function commandes(o, langue) {
    var T = tx(langue);
    var n = o.nom;
    var l = [T.c1, "sudo nano /etc/systemd/system/" + n + ".service"];
    if (o.timer) { l.push("sudo nano /etc/systemd/system/" + n + ".timer"); }
    l.push("");
    l.push(T.c2);
    l.push("sudo systemctl daemon-reload");
    l.push("sudo systemctl enable --now " + n + (o.timer ? ".timer" : ".service"));
    l.push("");
    l.push(T.c3);
    if (o.timer) {
      l.push("systemctl list-timers");
      l.push("sudo systemctl start " + n + ".service");
    }
    l.push("systemctl status " + n + ".service");
    l.push("journalctl -u " + n + ".service -n 50");
    return l.join("\n") + "\n";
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
    var champs = {};
    var bloc = el("div", "outil-bloc");
    bloc.appendChild(el("h2", null, T.titre));

    function ajouterTexte(cle, libelle, valeur, aide) {
      var d = el("div", "ligne");
      var lab = el("label", null, libelle);
      lab.setAttribute("for", "sd-" + cle);
      var inp = document.createElement("input");
      inp.type = "text"; inp.id = "sd-" + cle; inp.value = valeur; inp.autocomplete = "off"; inp.spellcheck = false;
      inp.style.width = "100%";
      d.appendChild(lab);
      d.appendChild(inp);
      if (aide) { d.appendChild(el("span", "note", aide)); }
      bloc.appendChild(d);
      champs[cle] = inp;
      inp.addEventListener("input", rafraichir);
      return d;
    }

    function ajouterChoix(cle, libelle, options, valeur) {
      var d = el("div", "ligne");
      var lab = el("label", null, libelle);
      lab.setAttribute("for", "sd-" + cle);
      var sel = document.createElement("select");
      sel.id = "sd-" + cle;
      options.forEach(function (o) {
        var op = document.createElement("option");
        op.value = o[0]; op.textContent = o[1];
        sel.appendChild(op);
      });
      sel.value = valeur;
      d.appendChild(lab);
      d.appendChild(sel);
      bloc.appendChild(d);
      champs[cle] = sel;
      sel.addEventListener("change", function () { visibilite(); rafraichir(); });
      return d;
    }

    function ajouterCase(cle, libelle, valeur) {
      var d = el("div", "ligne");
      var lab = document.createElement("label");
      var c = document.createElement("input");
      c.type = "checkbox"; c.checked = valeur; c.id = "sd-" + cle;
      lab.appendChild(c);
      lab.appendChild(document.createTextNode(" " + libelle));
      d.appendChild(lab);
      bloc.appendChild(d);
      champs[cle] = c;
      c.addEventListener("change", function () { visibilite(); rafraichir(); });
      return d;
    }

    var d0 = defauts(langue);
    ajouterTexte("nom", T.lNom, d0.nom, T.aNom);
    ajouterTexte("description", T.lDescription, d0.description);
    ajouterTexte("commande", T.lCommande, d0.commande, T.aCommande);
    ajouterTexte("utilisateur", T.lUtilisateur, d0.utilisateur);
    ajouterTexte("dossier", T.lDossier, d0.dossier);
    ajouterChoix("type", T.lType, T.types, d0.type);
    ajouterChoix("redemarrage", T.lRedemarrage, T.redemarrages, d0.redemarrage);
    ajouterCase("reseau", T.lReseau, d0.reseau);
    var dEnv = el("div", "ligne");
    var labEnv = el("label", null, T.lEnv);
    labEnv.setAttribute("for", "sd-environnement");
    var zoneEnv = document.createElement("textarea");
    zoneEnv.id = "sd-environnement"; zoneEnv.rows = 3; zoneEnv.style.width = "100%"; zoneEnv.spellcheck = false;
    dEnv.appendChild(labEnv);
    dEnv.appendChild(zoneEnv);
    bloc.appendChild(dEnv);
    champs.environnement = zoneEnv;
    zoneEnv.addEventListener("input", rafraichir);

    ajouterCase("timer", T.lTimer, d0.timer);
    var dFreq = ajouterChoix("frequence", T.lFrequence, T.frequences, d0.frequence);
    var dHeure = ajouterTexte("heure", T.lHeure, d0.heure);
    var dMin = ajouterTexte("minutes", T.lMinutes, String(d0.minutes));
    var dJour = ajouterChoix("jour", T.lJour, JOURS.map(function (j) { return [j[0], T.jour(j)]; }), d0.jour);
    var dJm = ajouterTexte("jourMois", T.lJourMois, String(d0.jourMois));
    var dPerso = ajouterTexte("calendrier", T.lPerso, "", T.aPerso);
    var dPers = ajouterCase("persistent", T.lPersistent, d0.persistent);
    var dAlea = ajouterTexte("delaiAleatoire", T.lAlea, "", T.aAlea);

    var erreurs = el("div", "resultat erreur");
    erreurs.setAttribute("role", "status");  // lu par les lecteurs d'écran quand une erreur apparaît
    var sortie = el("div", null);
    bloc.appendChild(erreurs);
    bloc.appendChild(sortie);
    bloc.appendChild(el("p", "note", T.noteFin));
    racine.appendChild(bloc);

    function lire() {
      var o = defauts(langue);
      o.nom = champs.nom.value.trim();
      o.description = champs.description.value;
      o.commande = champs.commande.value;
      o.utilisateur = champs.utilisateur.value;
      o.dossier = champs.dossier.value;
      o.type = champs.type.value;
      o.redemarrage = champs.redemarrage.value;
      o.reseau = champs.reseau.checked;
      o.environnement = champs.environnement.value;
      o.timer = champs.timer.checked;
      o.frequence = champs.frequence.value;
      o.heure = champs.heure.value;
      o.minutes = champs.minutes.value;
      o.jour = champs.jour.value;
      o.jourMois = champs.jourMois.value;
      o.calendrier = champs.calendrier.value;
      o.persistent = champs.persistent.checked;
      o.delaiAleatoire = champs.delaiAleatoire.value;
      return o;
    }

    function visibilite() {
      var t = champs.timer.checked, f = champs.frequence.value;
      dFreq.style.display = t ? "" : "none";
      dHeure.style.display = (t && (f === "quotidien" || f === "hebdo" || f === "mensuel")) ? "" : "none";
      dMin.style.display = (t && f === "minutes") ? "" : "none";
      dJour.style.display = (t && f === "hebdo") ? "" : "none";
      dJm.style.display = (t && f === "mensuel") ? "" : "none";
      dPerso.style.display = (t && f === "perso") ? "" : "none";
      dPers.style.display = t ? "" : "none";
      dAlea.style.display = t ? "" : "none";
    }

    function afficherFichier(titre, texte) {
      var h = el("h3", null, titre);
      var pre = document.createElement("pre");
      var code = document.createElement("code");
      code.textContent = texte;
      pre.appendChild(code);
      sortie.appendChild(h);
      sortie.appendChild(pre);
      sortie.appendChild(boutonCopier(function () { return texte; }, T));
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
      afficherFichier("/etc/systemd/system/" + o.nom + ".service", genererService(o));
      if (o.timer) { afficherFichier("/etc/systemd/system/" + o.nom + ".timer", genererTimer(o, langue)); }
      afficherFichier(T.hCommandes, commandes(o, langue));
      var a = avertissements(o, langue);
      if (a.length) {
        var ul = el("ul", "note");
        a.forEach(function (m) { ul.appendChild(el("li", null, m)); });
        sortie.appendChild(ul);
      }
    }

    // Quand on active le timer, on propose Type=oneshot (adapté à un script qui se termine).
    champs.timer.addEventListener("change", function () {
      if (champs.timer.checked && champs.type.value === "simple") { champs.type.value = "oneshot"; champs.redemarrage.value = "no"; }
      visibilite();
      rafraichir();
    });
    visibilite();
    rafraichir();
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      TXT: TXT, JOURS: JOURS,
      defauts: defauts, calendrier: calendrier, valider: valider, avertissements: avertissements,
      genererService: genererService, genererTimer: genererTimer, commandes: commandes, construireInterface: construireInterface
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
