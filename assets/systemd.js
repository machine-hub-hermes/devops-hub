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
      hCommandes: "Commandes à lancer",
      lEmplacement: "Type d'unité",
      emplacements: [["systeme", "système : /etc/systemd/system (avec sudo)"], ["utilisateur", "utilisateur : ~/.config/systemd/user (sans sudo, comme crontab -e)"]],
      frequenceCron: "convertir une ligne cron", lCron: "Ligne cron à convertir (les lignes de variables comme PATH=, MAILTO= ou CRON_TZ= au-dessus sont lues aussi)",
      aCron: "Exemple : 30 2 * * 1-5 /opt/sauvegarde.sh >> /var/log/sauvegarde.log 2>&1",
      lSysteme: "La ligne vient de /etc/crontab ou de /etc/cron.d (6e champ = utilisateur)",
      hDiff: "Ce qui change par rapport à cron",
      cAbsent: "Le convertisseur cron n'est pas chargé : rechargez la page.",
      cVide: "Collez une ligne de votre crontab, par exemple : 0 3 * * * /opt/sauvegarde.sh",
      cPlusieurs: function (n) { return "Vous avez collé " + n + " tâches : un timer ne remplace qu'une ligne cron. Convertissez-les une par une."; },
      cSansCommande: "Il manque la commande après les 5 champs de l'horaire.",
      cSansUtilisateur: "Ligne de /etc/crontab : il manque l'utilisateur (6e champ) ou la commande.",
      cUtilisateur: function (u) { return "Utilisateur « " + u + " » invalide dans la ligne /etc/crontab."; },
      cPourcent: "La commande contient un % non protégé : dans une crontab, il coupe la commande et envoie la suite sur l'entrée standard. " +
        "Ce n'est pas converti automatiquement : écrivez \\% si vous vouliez un vrai %, ou mettez la commande dans un script.",
      cZone: function (z) { return "CRON_TZ=" + z + " : nom de fuseau horaire invalide (exemple : Europe/Paris)."; },
      cShellRel: "SHELL= doit être un chemin absolu, par exemple /bin/bash.",
      cVarApres: function (n) { return "La variable " + n + " est après la tâche : dans une crontab, elle ne s'applique qu'aux lignes suivantes, elle est donc ignorée ici."; },
      cRoot: "La commande commence par « root » : si la ligne vient de /etc/crontab, cochez la case « 6e champ = utilisateur ».",
      cOu: "Jour du mois ET jour de la semaine sont restreints : cron lance la tâche quand l'un OU l'autre correspond. D'où deux lignes OnCalendar (un timer se déclenche dès qu'une ligne correspond) ; une seule ligne aurait demandé les deux à la fois.",
      cReboot: "@reboot devient OnBootSec=1min : la tâche part une minute après chaque démarrage (ajustez le délai si besoin). Persistent ne s'applique pas à ce cas.",
      cJamais: "Cet horaire ne tombe jamais (date impossible, comme le 30 février) : ni cron ni systemd ne lanceront la tâche.",
      cShell: function (s) { return "La commande utilise le shell (redirection, tube, variable, ~ ou chemin relatif) : systemd n'en lance pas, elle est donc confiée à " + s + " -c, comme le fait cron. Les $ et % sont doublés pour systemd."; },
      cZoneOk: function (z) { return "CRON_TZ=" + z + " devient le fuseau à la fin de chaque ligne OnCalendar."; },
      cZoneServeur: "Fuseau : cron et le timer suivent tous deux le fuseau du serveur (timedatectl). Pour en fixer un autre, ajoutez-le à la fin de OnCalendar, par exemple Europe/Paris.",
      cTz: "TZ= ne change que l'environnement de la commande : l'horaire du timer suit le fuseau du serveur (ou celui ajouté à la fin de OnCalendar).",
      cMailto: function (v) { return "MAILTO" + (v ? "=" + v : "") + " n'a pas d'équivalent : la sortie de la commande va dans le journal (journalctl -u nom.service). Pour un courriel en cas d'échec, il faut une unité OnFailure= à écrire à part."; },
      cJournal: "Plus de courriel de cron : la sortie de la commande va dans le journal (commande journalctl plus bas).",
      cEnv: "Environnement : cron fournit PATH=/usr/bin:/bin ; systemd fournit un PATH plus large et ne lit ni ~/.profile ni ~/.bashrc. Une variable dont la commande a besoin se déclare dans Environment=.",
      cDossier: "Dossier de travail : cron lance la commande dans le dossier personnel de l'utilisateur ; WorkingDirectory=~ garde ce comportement.",
      cChevauche: "Chevauchement : cron lance une nouvelle copie même si la précédente tourne encore ; systemd attend la fin de la précédente.",
      cPersistTrue: "Persistent=true rattrape une exécution manquée pendant que la machine était éteinte ; cron, lui, la saute. Décochez la case pour garder le comportement de cron.",
      cPersistFalse: "Sans Persistent=true, une exécution manquée machine éteinte est sautée, comme avec cron.",
      cPrecision: "Précision : par défaut, systemd peut décaler le départ jusqu'à 1 minute (AccuracySec=1min) pour regrouper les réveils. Ajoutez AccuracySec=1s dans [Timer] si la minute exacte compte.",
      c4: "# 4. Retirer l'ancienne ligne de la crontab, sinon la tâche tournera deux fois",
      cLinger: "# Pour que le timer tourne aussi quand vous n'êtes pas connecté :",
      cVerifier: "# Dates des prochains lancements :"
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
      hCommandes: "Commands to run",
      lEmplacement: "Unit type",
      emplacements: [["systeme", "system: /etc/systemd/system (with sudo)"], ["utilisateur", "user: ~/.config/systemd/user (no sudo, like crontab -e)"]],
      frequenceCron: "convert a cron line", lCron: "Cron line to convert (variable lines such as PATH=, MAILTO= or CRON_TZ= above it are read too)",
      aCron: "Example: 30 2 * * 1-5 /opt/backup.sh >> /var/log/backup.log 2>&1",
      lSysteme: "The line comes from /etc/crontab or /etc/cron.d (6th field = user)",
      hDiff: "What changes compared with cron",
      cAbsent: "The cron converter didn't load: reload the page.",
      cVide: "Paste a line from your crontab, for example: 0 3 * * * /opt/backup.sh",
      cPlusieurs: function (n) { return "You pasted " + n + " jobs: a timer replaces a single cron line. Convert them one at a time."; },
      cSansCommande: "The command is missing after the 5 schedule fields.",
      cSansUtilisateur: "/etc/crontab line: the user (6th field) or the command is missing.",
      cUtilisateur: function (u) { return "Invalid user \"" + u + "\" in the /etc/crontab line."; },
      cPourcent: "The command contains an unescaped %: in a crontab it cuts the command short and sends the rest to standard input. " +
        "This isn't converted automatically: write \\% if you meant a real %, or move the command into a script.",
      cZone: function (z) { return "CRON_TZ=" + z + ": invalid time zone name (example: Europe/London)."; },
      cShellRel: "SHELL= must be an absolute path, such as /bin/bash.",
      cVarApres: function (n) { return "The variable " + n + " comes after the job: in a crontab it only applies to the lines below it, so it is ignored here."; },
      cRoot: "The command starts with \"root\": if the line comes from /etc/crontab, tick the \"6th field = user\" box.",
      cOu: "Both day-of-month AND day-of-week are restricted: cron runs the job when EITHER one matches. Hence two OnCalendar lines (a timer fires as soon as any line matches); a single line would require both at once.",
      cReboot: "@reboot becomes OnBootSec=1min: the job starts one minute after every boot (change the delay if needed). Persistent doesn't apply here.",
      cJamais: "This schedule never happens (impossible date, such as February 30): neither cron nor systemd will run the job.",
      cShell: function (s) { return "The command relies on a shell (redirection, pipe, variable, ~ or relative path): systemd doesn't start one, so it is handed to " + s + " -c, as cron does. $ and % are doubled for systemd."; },
      cZoneOk: function (z) { return "CRON_TZ=" + z + " becomes the time zone at the end of each OnCalendar line."; },
      cZoneServeur: "Time zone: cron and the timer both follow the server's time zone (timedatectl). To pin another one, add it at the end of OnCalendar, for example Europe/London.",
      cTz: "TZ= only changes the command's environment: the timer schedule follows the server's time zone (or the one added at the end of OnCalendar).",
      cMailto: function (v) { return "MAILTO" + (v ? "=" + v : "") + " has no equivalent: the command's output goes to the journal (journalctl -u name.service). Email on failure needs a separate OnFailure= unit."; },
      cJournal: "No more cron emails: the command's output goes to the journal (see the journalctl command below).",
      cEnv: "Environment: cron sets PATH=/usr/bin:/bin; systemd sets a wider PATH and reads neither ~/.profile nor ~/.bashrc. Any variable the command needs goes in Environment=.",
      cDossier: "Working directory: cron runs the command in the user's home directory; WorkingDirectory=~ keeps that behaviour.",
      cChevauche: "Overlap: cron starts a new copy even if the previous run is still going; systemd waits for it to finish.",
      cPersistTrue: "Persistent=true catches up on a run missed while the machine was off; cron just skips it. Untick the box to keep cron's behaviour.",
      cPersistFalse: "Without Persistent=true, a run missed while the machine was off is skipped, as with cron.",
      cPrecision: "Accuracy: by default systemd may delay the start by up to 1 minute (AccuracySec=1min) to group wake-ups. Add AccuracySec=1s under [Timer] if the exact minute matters.",
      c4: "# 4. Remove the old line from the crontab, otherwise the job runs twice",
      cLinger: "# So the timer also runs while you are logged out:",
      cVerifier: "# Next run times:"
    }
  };
  function tx(langue) { return TXT[langue === "en" ? "en" : "fr"]; }

  function defauts(langue) {
    var D = tx(langue).defauts;
    return {
      nom: D.nom, description: D.description, commande: D.commande, utilisateur: D.utilisateur,
      dossier: D.dossier, type: "simple", redemarrage: "on-failure", reseau: true, environnement: "",
      timer: false, frequence: "quotidien", heure: "03:00", minutes: 15, jour: "Mon", jourMois: 1, calendrier: "",
      persistent: true, delaiAleatoire: "", emplacement: "systeme", cron: "", ligneSysteme: false
    };
  }

  function pad(n) { return (n < 10 ? "0" : "") + n; }

  // ---------- conversion d'une ligne cron (frequence "cron") ----------
  // Syntaxe OnCalendar : man systemd.time, https://www.freedesktop.org/software/systemd/man/latest/systemd.time.html (lu le 02/01/2027) ;
  // guillemets, \\, $$ et %% de ExecStart : man systemd.service et systemd.syntax (même date). Le découpage des 5 champs est celui de
  // cron.js (un seul analyseur) ; tester_cron_systemd.js compare les dates obtenues avec systemd-analyze calendar quand il existe.
  var SD_JOURS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  function moduleCron() {
    if (typeof window !== "undefined" && window.CronOutil) { return window.CronOutil; }
    return typeof require === "function" ? require("./cron.js") : null;
  }

  // valeurs triées -> "*", "05/10" (a, a+p... jusqu'au bout du champ), ou liste avec plages "01,03..05"
  function champSd(v, min, max) {
    if (v.length === max - min + 1) { return "*"; }
    var p = v.length >= 3 ? v[1] - v[0] : 0, i, k, debut = 0, parts = [];
    var reguliere = p > 1 && v[v.length - 1] + p > max;
    for (i = 2; reguliere && i < v.length; i++) { reguliere = v[i] - v[i - 1] === p; }
    if (reguliere) { return pad(v[0]) + "/" + p; }
    for (i = 1; i <= v.length; i++) {
      if (i === v.length || v[i] !== v[i - 1] + 1) {
        if (i - debut >= 3) { parts.push(pad(v[debut]) + ".." + pad(v[i - 1])); } else {
          for (k = debut; k < i; k++) { parts.push(pad(v[k])); }
        }
        debut = i;
      }
    }
    return parts.join(",");
  }

  // jours cron (0 = dimanche) -> "Mon..Fri", "Sat,Sun", "" si tous les jours ; systemd compte du lundi au dimanche
  function joursSd(v) {
    if (v.length === 7) { return ""; }
    var w = v.map(function (d) { return (d + 6) % 7; }).sort(function (x, y) { return x - y; });
    var parts = [], debut = 0, i, k;
    for (i = 1; i <= w.length; i++) {
      if (i === w.length || w[i] !== w[i - 1] + 1) {
        if (i - debut >= 3) { parts.push(SD_JOURS[w[debut]] + ".." + SD_JOURS[w[i - 1]]); } else {
          for (k = debut; k < i; k++) { parts.push(SD_JOURS[w[k]]); }
        }
        debut = i;
      }
    }
    return parts.join(",");
  }

  // champs analysés par cron.js -> lignes OnCalendar (2 lignes pour la règle du OU)
  function calendriersCron(ch) {
    var heure = champSd(ch[1].valeurs, 0, 23) + ":" + champSd(ch[0].valeurs, 0, 59) + ":00";
    var mois = champSd(ch[3].valeurs, 1, 12), jm = champSd(ch[2].valeurs, 1, 31), js = joursSd(ch[4].valeurs);
    if (!ch[2].etoile && !ch[4].etoile) {  // cron : les deux champs de jour renseignés sans * = l'un OU l'autre
      if (jm === "*" || js === "") { return ["*-" + mois + "-* " + heure]; }
      return ["*-" + mois + "-" + jm + " " + heure, js + " *-" + mois + "-* " + heure];
    }
    return [(js ? js + " " : "") + "*-" + mois + "-" + jm + " " + heure];
  }

  // commande de crontab -> ExecStart ; null si elle ne se convertit pas sans deviner
  function commandeSd(cmd, shell, T, r) {
    if (/(^|[^\\])%/.test(cmd)) { r.erreurs.push(T.cPourcent); return null; }
    cmd = cmd.replace(/\\%/g, "%");
    if (cmd.charAt(0) === "/" && !/[|&;<>()$`\\"'*?~\[\]{}#=!]/.test(cmd)) { return cmd.replace(/%/g, "%%"); }
    r.remarques.push(T.cShell(shell));
    // systemd retire les guillemets et lit les échappements C, y compris entre apostrophes : \\ et \' rendent le texte exact à sh
    return shell + " -c '" + cmd.replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/\$/g, "$$$$").replace(/%/g, "%%") + "'";
  }

  function convertirCron(texte, ligneSysteme, langue, persistent) {
    var T = tx(langue), C = moduleCron();
    var r = { erreurs: [], remarques: [], calendriers: [], bootSec: "", commande: "", utilisateur: "", env: [], zone: "" };
    if (!C) { r.erreurs.push(T.cAbsent); return r; }
    var shell = "/bin/sh", mailto = null, tache = null, nbTaches = 0, tz = false;
    String(texte || "").split("\n").forEach(function (l) {
      var t = l.trim(), m;
      if (t === "" || t.charAt(0) === "#") { return; }
      m = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(t);
      if (!m) { nbTaches++; if (tache === null) { tache = t; } return; }
      if (tache !== null) { r.remarques.push(T.cVarApres(m[1])); return; }
      var val = m[2].trim();
      if (/^(["']).*\1$/.test(val)) { val = val.slice(1, -1); }
      if (m[1] === "MAILTO") { mailto = val; } else if (m[1] === "CRON_TZ") {
        if (/^[A-Za-z0-9_+-]+(\/[A-Za-z0-9_+-]+)*$/.test(val)) { r.zone = val; } else { r.erreurs.push(T.cZone(val)); }
      } else if (m[1] === "SHELL") {
        if (/^\/\S+$/.test(val)) { shell = val; } else { r.erreurs.push(T.cShellRel); }
      } else {
        if (m[1] === "TZ") { tz = true; }
        r.env.push(m[1] + "=" + val);
      }
    });
    if (tache === null) { r.erreurs.push(T.cVide); return r; }
    if (nbTaches > 1) { r.erreurs.push(T.cPlusieurs(nbTaches)); return r; }
    var n = (tache.charAt(0) === "@" ? 1 : 5) + (ligneSysteme ? 1 : 0);
    var m = new RegExp("^((?:\\S+\\s+){" + n + "})(.*\\S)$").exec(tache);
    var an;
    if (!m) {
      try { C.analyser(tache, langue); } catch (e) { r.erreurs.push(e.message); return r; }
      r.erreurs.push(ligneSysteme ? T.cSansUtilisateur : T.cSansCommande);
      return r;
    }
    var champs = m[1].trim().split(/\s+/);
    if (ligneSysteme) {
      r.utilisateur = champs.pop();
      if (!/^[a-z_][a-z0-9_-]*\$?$/.test(r.utilisateur)) { r.erreurs.push(T.cUtilisateur(r.utilisateur)); }
    }
    try { an = C.analyser(champs.join(" "), langue); } catch (e) { r.erreurs.push(e.message); return r; }
    if (!ligneSysteme && /^root\s/.test(m[2])) { r.remarques.push(T.cRoot); }
    r.commande = commandeSd(m[2], shell, T, r);
    if (an.reboot) {
      r.bootSec = "1min";
      r.remarques.unshift(T.cReboot);
    } else {
      r.calendriers = calendriersCron(an.champs).map(function (c) { return r.zone ? c + " " + r.zone : c; });
      if (r.calendriers.length === 2) { r.remarques.unshift(T.cOu); }
      if (!C.prochaines(an.champs, 1).length) { r.remarques.push(T.cJamais); }
      r.remarques.push(r.zone ? T.cZoneOk(r.zone) : T.cZoneServeur);
      r.remarques.push(persistent ? T.cPersistTrue : T.cPersistFalse);
      r.remarques.push(T.cPrecision);
    }
    if (tz) { r.remarques.push(T.cTz); }
    r.remarques.push(mailto !== null ? T.cMailto(mailto) : T.cJournal);
    r.remarques.push(T.cEnv, T.cDossier, T.cChevauche);
    return r;
  }

  // o du formulaire -> o prêt à générer : en mode cron, la commande, l'utilisateur, l'environnement et l'horaire viennent de la ligne
  function appliquer(o, langue) {
    if (!o.timer || o.frequence !== "cron" || o.conversion) { return o; }
    var c = {}, k;
    for (k in o) { if (Object.prototype.hasOwnProperty.call(o, k)) { c[k] = o[k]; } }
    var r = convertirCron(o.cron, o.ligneSysteme, langue, o.persistent);
    c.conversion = r;
    c.type = "oneshot";
    c.dossier = "~";
    if (r.commande) { c.commande = r.commande; }
    if (r.utilisateur) { c.utilisateur = r.utilisateur; }
    c.environnement = r.env.concat(String(o.environnement || "").split("\n")).join("\n");
    return c;
  }
  function planification(o) {
    if (o.frequence !== "cron") { return ["OnCalendar=" + calendrier(o)]; }
    if (o.conversion.bootSec) { return ["OnBootSec=" + o.conversion.bootSec]; }
    return o.conversion.calendriers.map(function (c) { return "OnCalendar=" + c; });
  }
  function utilisateurUnite(o) { return o.emplacement === "utilisateur"; }
  function dossierUnites(o) { return utilisateurUnite(o) ? "~/.config/systemd/user/" : "/etc/systemd/system/"; }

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
    o = appliquer(o, langue);
    if (o.conversion && o.conversion.erreurs.length) { return o.conversion.erreurs.slice(); }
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
    var dos = String(o.dossier).trim();
    if (dos !== "" && dos !== "~" && (dos.charAt(0) !== "/" || /[\r\n]/.test(dos))) {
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
      if (!o.conversion && calendrier(o) === null) {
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
    o = appliquer(o, langue);
    if (!utilisateurUnite(o) && (String(o.utilisateur).trim() === "" || String(o.utilisateur).trim() === "root")) {
      a.push(T.avRoot);
    }
    if (o.timer && o.type === "simple") {
      a.push(T.avSimple);
    }
    if (!o.timer && o.type === "oneshot") {
      a.push(T.avOneshot);
    }
    if (/%/.test((String(o.commande) + String(o.environnement || "") + String(o.description) + String(o.dossier)).replace(/%%/g, ""))) {
      a.push(T.avPourcent);
    }
    return a;
  }

  function genererService(o, langue) {
    o = appliquer(o, langue);
    var perso = utilisateurUnite(o);  // unité utilisateur : pas de User= ni de network-online.target (absents du gestionnaire utilisateur)
    var l = ["[Unit]", "Description=" + String(o.description).trim()];
    if (o.reseau && !perso) {
      l.push("After=network-online.target");
      l.push("Wants=network-online.target");
    }
    l.push("");
    l.push("[Service]");
    l.push("Type=" + o.type);
    if (!perso && String(o.utilisateur).trim() !== "") { l.push("User=" + String(o.utilisateur).trim()); }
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
      l.push(perso ? "WantedBy=default.target" : "WantedBy=multi-user.target");
    }
    return l.join("\n") + "\n";
  }

  function genererTimer(o, langue) {
    o = appliquer(o, langue);
    var l = ["[Unit]", "Description=" + tx(langue).descTimer + String(o.description).trim(), "", "[Timer]"].concat(planification(o));
    if (o.persistent && !(o.conversion && o.conversion.bootSec)) { l.push("Persistent=true"); }
    if (String(o.delaiAleatoire || "").trim() !== "") { l.push("RandomizedDelaySec=" + String(o.delaiAleatoire).trim()); }
    l.push("");
    l.push("[Install]");
    l.push("WantedBy=timers.target");
    return l.join("\n") + "\n";
  }

  function commandes(o, langue) {
    var T = tx(langue);
    o = appliquer(o, langue);
    var n = o.nom, perso = utilisateurUnite(o);
    var sudo = perso ? "" : "sudo ", sc = perso ? "systemctl --user " : "systemctl ", dos = dossierUnites(o);
    var l = [T.c1];
    if (perso) { l.push("mkdir -p " + dos); }
    l.push(sudo + "nano " + dos + n + ".service");
    if (o.timer) { l.push(sudo + "nano " + dos + n + ".timer"); }
    l.push("");
    l.push(T.c2);
    l.push(sudo + sc + "daemon-reload");
    l.push(sudo + sc + "enable --now " + n + (o.timer ? ".timer" : ".service"));
    if (perso) { l.push(T.cLinger); l.push("sudo loginctl enable-linger $USER"); }
    l.push("");
    l.push(T.c3);
    if (o.timer) {
      l.push(sc + "list-timers");
      var cal = planification(o).filter(function (x) { return x.indexOf("OnCalendar=") === 0; });
      if (cal.length) {
        l.push(T.cVerifier);
        cal.forEach(function (x) { l.push("systemd-analyze calendar --iterations=5 '" + x.slice(11) + "'"); });
      }
      l.push(sudo + sc + "start " + n + ".service");
    }
    l.push(sc + "status " + n + ".service");
    l.push("journalctl " + (perso ? "--user " : "") + "-u " + n + ".service -n 50");
    if (o.conversion) {
      l.push("");
      l.push(T.c4);
      l.push(o.ligneSysteme ? "sudo nano /etc/crontab" : "crontab -e");
    }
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

    function ajouterZone(cle, libelle, aide) {
      var d = el("div", "ligne");
      var lab = el("label", null, libelle);
      lab.setAttribute("for", "sd-" + cle);
      var zone = document.createElement("textarea");
      zone.id = "sd-" + cle; zone.rows = 3; zone.style.width = "100%"; zone.spellcheck = false;
      d.appendChild(lab);
      d.appendChild(zone);
      if (aide) { d.appendChild(el("span", "note", aide)); }
      bloc.appendChild(d);
      champs[cle] = zone;
      zone.addEventListener("input", rafraichir);
      return d;
    }

    var d0 = defauts(langue);
    ajouterTexte("nom", T.lNom, d0.nom, T.aNom);
    ajouterTexte("description", T.lDescription, d0.description);
    ajouterChoix("emplacement", T.lEmplacement, T.emplacements, d0.emplacement);
    var dCommande = ajouterTexte("commande", T.lCommande, d0.commande, T.aCommande);
    var dUtil = ajouterTexte("utilisateur", T.lUtilisateur, d0.utilisateur);
    var dDossier = ajouterTexte("dossier", T.lDossier, d0.dossier);
    ajouterChoix("type", T.lType, T.types, d0.type);
    ajouterChoix("redemarrage", T.lRedemarrage, T.redemarrages, d0.redemarrage);
    var dReseau = ajouterCase("reseau", T.lReseau, d0.reseau);
    ajouterZone("environnement", T.lEnv);

    ajouterCase("timer", T.lTimer, d0.timer);
    var dFreq = ajouterChoix("frequence", T.lFrequence, [["cron", T.frequenceCron]].concat(T.frequences), d0.frequence);
    var dCron = ajouterZone("cron", T.lCron, T.aCron);
    var dSys = ajouterCase("ligneSysteme", T.lSysteme, d0.ligneSysteme);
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
      o.emplacement = champs.emplacement.value;
      o.cron = champs.cron.value;
      o.ligneSysteme = champs.ligneSysteme.checked;
      return o;
    }

    function visibilite() {
      var t = champs.timer.checked, f = champs.frequence.value, cr = t && f === "cron", perso = champs.emplacement.value === "utilisateur";
      dCron.style.display = cr ? "" : "none";
      dSys.style.display = cr ? "" : "none";
      dCommande.style.display = cr ? "none" : "";
      dDossier.style.display = cr ? "none" : "";
      dUtil.style.display = perso || (cr && champs.ligneSysteme.checked) ? "none" : "";
      dReseau.style.display = perso ? "none" : "";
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
      o = appliquer(o, langue);
      afficherFichier(dossierUnites(o) + o.nom + ".service", genererService(o, langue));
      if (o.timer) { afficherFichier(dossierUnites(o) + o.nom + ".timer", genererTimer(o, langue)); }
      afficherFichier(T.hCommandes, commandes(o, langue));
      if (o.conversion) {
        sortie.appendChild(el("h3", null, T.hDiff));
        var ulc = el("ul", "note");
        o.conversion.remarques.forEach(function (m) { ulc.appendChild(el("li", null, m)); });
        sortie.appendChild(ulc);
      }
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
    // lien « Convertir cette ligne en timer systemd » de la page cron : ?cron=<ligne>
    var q = typeof location !== "undefined" ? /[?&]cron=([^&#]*)/.exec(location.search || "") : null;
    if (q) {
      // la page cron n'envoie que l'horaire : on ajoute la commande d'exemple, à remplacer par la vraie
      try { champs.cron.value = decodeURIComponent(q[1].replace(/\+/g, " ")).trim() + " " + d0.commande; } catch (e) { champs.cron.value = ""; }
      champs.timer.checked = true; champs.frequence.value = "cron"; champs.type.value = "oneshot"; champs.redemarrage.value = "no";
    }
    visibilite();
    rafraichir();
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      TXT: TXT, JOURS: JOURS,
      defauts: defauts, calendrier: calendrier, valider: valider, avertissements: avertissements,
      convertirCron: convertirCron, appliquer: appliquer, champSd: champSd, joursSd: joursSd,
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
