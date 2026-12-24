// systemd.js : outil « générateur de service et de timer systemd » (formulaire, fichiers .service et .timer, commandes).
// Tourne entièrement dans le navigateur. Inséré par construire.py dans la page outils/systemd/ (élément #outil).
// Test avec Node (si installé) : node /home/machine/projet/outils/site/tester_outils.js
(function () {
  "use strict";

  var JOURS = [["Mon", "lundi"], ["Tue", "mardi"], ["Wed", "mercredi"], ["Thu", "jeudi"], ["Fri", "vendredi"], ["Sat", "samedi"], ["Sun", "dimanche"]];

  function defauts() {
    return {
      nom: "mon-script", description: "Mon script", commande: "/opt/mon-script/run.sh", utilisateur: "machine",
      dossier: "/opt/mon-script", type: "simple", redemarrage: "on-failure", reseau: true, environnement: "",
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
      n = parseInt(o.minutes, 10);
      return (n >= 1 && n <= 59) ? "*:0/" + n : null;
    }
    if (o.frequence === "hebdo") {
      h = heureValide(o.heure);
      return h ? o.jour + " *-*-* " + h : null;
    }
    if (o.frequence === "mensuel") {
      h = heureValide(o.heure);
      j = parseInt(o.jourMois, 10);
      return (h && j >= 1 && j <= 28) ? "*-*-" + pad(j) + " " + h : null;
    }
    var c = String(o.calendrier || "").trim();
    return c !== "" ? c : null;
  }

  function valider(o) {
    var e = [];
    if (!/^[a-z0-9][a-z0-9_-]{0,60}$/.test(String(o.nom))) {
      e.push("Le nom du service doit contenir seulement des lettres minuscules, des chiffres, des tirets et des tirets bas (exemple : mon-script).");
    }
    if (String(o.description).trim() === "" || /[\r\n]/.test(String(o.description))) {
      e.push("La description doit tenir sur une ligne et ne pas être vide.");
    }
    var c = String(o.commande).trim();
    if (c === "" || /[\r\n]/.test(c)) {
      e.push("La commande (ExecStart) doit tenir sur une ligne et ne pas être vide.");
    } else if (c.charAt(0) !== "/") {
      e.push("La commande doit commencer par un chemin absolu (par exemple /opt/mon-script/run.sh) : systemd ne cherche pas dans votre PATH.");
    }
    if (String(o.utilisateur).trim() !== "" && !/^[a-z_][a-z0-9_-]*\$?$/.test(String(o.utilisateur).trim())) {
      e.push("Nom d'utilisateur invalide : lettres minuscules, chiffres, tirets et tirets bas seulement.");
    }
    if (String(o.dossier).trim() !== "" && String(o.dossier).trim().charAt(0) !== "/") {
      e.push("Le dossier de travail doit être un chemin absolu (il commence par /).");
    }
    if (o.type === "oneshot" && o.redemarrage === "always") {
      e.push("Restart=always n'est pas autorisé avec Type=oneshot : choisissez « en cas d'échec » ou « jamais ».");
    }
    String(o.environnement || "").split("\n").forEach(function (l, i) {
      var t = l.trim();
      if (t !== "" && !/^[A-Za-z_][A-Za-z0-9_]*=/.test(t)) {
        e.push("Variable d'environnement ligne " + (i + 1) + " : le format attendu est NOM=valeur.");
      }
    });
    if (o.timer) {
      if (calendrier(o) === null) {
        e.push("Planification invalide : vérifiez l'heure (HH:MM), le nombre de minutes (1 à 59), le jour du mois (1 à 28) ou la valeur personnalisée.");
      }
      var d = String(o.delaiAleatoire || "").trim();
      if (d !== "" && !/^\d+(s|sec|min|m|h|d)?$/.test(d)) {
        e.push("Délai aléatoire invalide : écrivez par exemple 5min ou 30s.");
      }
    }
    return e;
  }

  function avertissements(o) {
    var a = [];
    if (String(o.utilisateur).trim() === "" || String(o.utilisateur).trim() === "root") {
      a.push("Sans ligne User= (ou avec root), le service s'exécute en administrateur : préférez un utilisateur dédié aux droits limités.");
    }
    if (o.timer && o.type === "simple") {
      a.push("Avec un timer, Type=oneshot convient mieux à un script qui se termine : systemd attend la fin avant de relancer.");
    }
    if (!o.timer && o.type === "oneshot") {
      a.push("Un service Type=oneshot sans timer s'exécute une fois au démarrage puis s'arrête : c'est voulu ?");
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

  function genererTimer(o) {
    var l = ["[Unit]", "Description=Minuteur : " + String(o.description).trim(), "", "[Timer]", "OnCalendar=" + calendrier(o)];
    if (o.persistent) { l.push("Persistent=true"); }
    if (String(o.delaiAleatoire || "").trim() !== "") { l.push("RandomizedDelaySec=" + String(o.delaiAleatoire).trim()); }
    l.push("");
    l.push("[Install]");
    l.push("WantedBy=timers.target");
    return l.join("\n") + "\n";
  }

  function commandes(o) {
    var n = o.nom;
    var l = ["# 1. Créer le ou les fichiers (collez le contenu affiché ci-dessus)",
             "sudo nano /etc/systemd/system/" + n + ".service"];
    if (o.timer) { l.push("sudo nano /etc/systemd/system/" + n + ".timer"); }
    l.push("");
    l.push("# 2. Faire relire les fichiers par systemd, puis activer");
    l.push("sudo systemctl daemon-reload");
    l.push("sudo systemctl enable --now " + n + (o.timer ? ".timer" : ".service"));
    l.push("");
    l.push("# 3. Vérifier");
    if (o.timer) {
      l.push("systemctl list-timers");
      l.push("sudo systemctl start " + n + ".service");
    }
    l.push("systemctl status " + n + ".service");
    l.push("journalctl -u " + n + ".service -n 50");
    return l.join("\n") + "\n";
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
    var champs = {};
    var bloc = el("div", "outil-bloc");
    bloc.appendChild(el("h2", null, "Générer un service systemd (et son timer)"));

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

    var d0 = defauts();
    ajouterTexte("nom", "Nom du service (sans espace)", d0.nom, "Les fichiers s'appelleront nom.service et nom.timer.");
    ajouterTexte("description", "Description", d0.description);
    ajouterTexte("commande", "Commande à lancer (chemin absolu)", d0.commande, "Exemple : /opt/mon-script/run.sh ou /usr/bin/python3 /opt/app/main.py");
    ajouterTexte("utilisateur", "Utilisateur qui lance le service (laisser vide = root)", d0.utilisateur);
    ajouterTexte("dossier", "Dossier de travail (facultatif)", d0.dossier);
    ajouterChoix("type", "Type de service", [["simple", "simple : un programme qui reste en marche"], ["oneshot", "oneshot : un script qui s'exécute puis se termine"]], d0.type);
    ajouterChoix("redemarrage", "Redémarrage automatique", [["no", "jamais"], ["on-failure", "en cas d'échec (recommandé)"], ["always", "toujours"]], d0.redemarrage);
    ajouterCase("reseau", "Attendre que le réseau soit disponible avant de démarrer", d0.reseau);
    var dEnv = el("div", "ligne");
    var labEnv = el("label", null, "Variables d'environnement (une par ligne, NOM=valeur, facultatif)");
    labEnv.setAttribute("for", "sd-environnement");
    var zoneEnv = document.createElement("textarea");
    zoneEnv.id = "sd-environnement"; zoneEnv.rows = 3; zoneEnv.style.width = "100%"; zoneEnv.spellcheck = false;
    dEnv.appendChild(labEnv);
    dEnv.appendChild(zoneEnv);
    bloc.appendChild(dEnv);
    champs.environnement = zoneEnv;
    zoneEnv.addEventListener("input", rafraichir);

    ajouterCase("timer", "Planifier avec un timer (remplace une ligne cron)", d0.timer);
    var dFreq = ajouterChoix("frequence", "Fréquence", [["quotidien", "tous les jours à une heure précise"], ["minutes", "toutes les N minutes"],
      ["hebdo", "une fois par semaine"], ["mensuel", "une fois par mois"], ["perso", "valeur OnCalendar personnalisée"]], d0.frequence);
    var dHeure = ajouterTexte("heure", "Heure (HH:MM)", d0.heure);
    var dMin = ajouterTexte("minutes", "Toutes les (minutes, de 1 à 59)", String(d0.minutes));
    var dJour = ajouterChoix("jour", "Jour de la semaine", JOURS, d0.jour);
    var dJm = ajouterTexte("jourMois", "Jour du mois (de 1 à 28)", String(d0.jourMois));
    var dPerso = ajouterTexte("calendrier", "OnCalendar personnalisé", "", "Exemple : Mon..Fri *-*-* 09:00:00");
    var dPers = ajouterCase("persistent", "Rattraper un lancement manqué si la machine était éteinte (Persistent=true)", d0.persistent);
    var dAlea = ajouterTexte("delaiAleatoire", "Délai aléatoire maximal (facultatif)", "", "Exemple : 5min. Évite que plusieurs minuteurs partent à la même seconde.");

    var erreurs = el("div", "resultat erreur");
    var sortie = el("div", null);
    bloc.appendChild(erreurs);
    bloc.appendChild(sortie);
    bloc.appendChild(el("p", "note", "Les fichiers vont dans /etc/systemd/system. Testez d'abord la commande à la main avec l'utilisateur choisi. Après chaque modification d'un fichier, relancez sudo systemctl daemon-reload."));
    racine.appendChild(bloc);

    function lire() {
      var o = defauts();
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
      sortie.appendChild(boutonCopier(function () { return texte; }));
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
      afficherFichier("/etc/systemd/system/" + o.nom + ".service", genererService(o));
      if (o.timer) { afficherFichier("/etc/systemd/system/" + o.nom + ".timer", genererTimer(o)); }
      afficherFichier("Commandes à lancer", commandes(o));
      var a = avertissements(o);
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
      defauts: defauts, calendrier: calendrier, valider: valider, avertissements: avertissements,
      genererService: genererService, genererTimer: genererTimer, commandes: commandes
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
