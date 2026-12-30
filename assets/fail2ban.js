// fail2ban.js : outil « générateur de jail.local » pour fail2ban (formulaire, fichier commenté, commandes).
// Tourne entièrement dans le navigateur. Inséré par construire.py dans les pages outils/fail2ban/ (fr) et en/tools/fail2ban/ (en).
// Langue : celle de la page (<html lang="en"> = anglais, sinon français). Une seule logique ; seuls les textes changent (TXT.fr / TXT.en).
// Test avec Node : node /home/machine/projet/outils/site/tester_outils.js (fr) et node /home/machine/projet/outils/site/tester_en.js (en)
(function () {
  "use strict";

  var TXT = {
    fr: {
      eBantime: "Durée de bannissement invalide : écrivez par exemple 1h, 30m ou 1d (unités : s, m, h, d, w).",
      eFindtime: "Fenêtre de détection invalide : écrivez par exemple 10m ou 1h.",
      eMaxretry: "Le nombre d'essais doit être un entier entre 1 et 100.",
      eAucuneIp: "Indiquez au moins une adresse à ne jamais bannir (127.0.0.1/8 au minimum).",
      eIp: function (a) { return "Adresse invalide dans la liste à ignorer : « " + a + " »."; },
      ePort: "Le port SSH doit être « ssh » ou un nombre entre 1 et 65535 (plusieurs ports séparés par des virgules).",
      avLan: "Aucun réseau local dans la liste à ignorer : si vous faites des erreurs de mot de passe depuis chez vous, vous pouvez vous bannir vous-même.",
      avMaxretry: "Avec moins de 3 essais, une simple faute de frappe peut vous bannir.",
      avSystemd: "Avec backend = systemd, fail2ban lit le journal de systemd. Si fail2ban signale un problème de journal, installez le paquet python3-systemd avec apt.",
      avNginx: "La prison nginx-http-auth lit le journal d'erreurs de nginx : elle ne fonctionne que si nginx est installé et écrit dans /var/log/nginx/error.log.",
      jBantime: "# Durée du bannissement", jFindtime: "# Fenêtre pendant laquelle les échecs sont comptés",
      jMaxretry: "# Nombre d'échecs avant le bannissement", jIgnoreip: "# Adresses à ne jamais bannir (vous-même, votre réseau local)",
      jIncrement: "# Bannissement de plus en plus long pour les récidivistes",
      cUnban: "# Débannir une adresse (remplacez ADRESSE)", adresse: "ADRESSE",
      copier: "Copier", copie: " Copié.", copieKo: " Copie impossible : sélectionnez le texte à la main.",
      copieAbs: " Copie automatique indisponible : sélectionnez le texte à la main.",
      titre: "Générer votre fichier jail.local",
      lBantime: "Durée du bannissement (bantime)", aBantime: "Exemples : 30m, 1h, 1d.",
      lFindtime: "Fenêtre de détection (findtime)", aFindtime: "Les échecs sont comptés pendant cette durée.",
      lMaxretry: "Nombre d'échecs avant bannissement (maxretry)",
      lIgnoreip: "Adresses à ne jamais bannir (ignoreip, séparées par des espaces)",
      aIgnoreip: "Gardez 127.0.0.1/8 et ajoutez votre réseau local, par exemple 192.168.1.0/24.",
      lPort: "Port SSH (« ssh » pour le port 22, ou le numéro si vous l'avez changé)",
      lBackend: "Source des journaux SSH (backend)",
      backends: [["systemd", "systemd (Debian et Ubuntu récents : recommandé)"], ["auto", "auto (fichier /var/log/auth.log)"]],
      lIncrement: "Bannissement de plus en plus long pour les récidivistes (bantime.increment)",
      lNginx: "Ajouter la protection nginx-http-auth (si vous utilisez nginx avec une authentification)",
      hCommandes: "Commandes à lancer",
      noteFin: "Ne modifiez jamais jail.conf : il est remplacé à chaque mise à jour du paquet. Vos réglages vont dans jail.local."
    },
    en: {
      eBantime: "Invalid ban time: write something like 1h, 30m or 1d (units: s, m, h, d, w).",
      eFindtime: "Invalid detection window: write something like 10m or 1h.",
      eMaxretry: "The number of attempts must be a whole number between 1 and 100.",
      eAucuneIp: "Give at least one address that must never be banned (127.0.0.1/8 at minimum).",
      eIp: function (a) { return "Invalid address in the ignore list: \"" + a + "\"."; },
      ePort: "The SSH port must be \"ssh\" or a number between 1 and 65535 (several ports separated by commas).",
      avLan: "No local network in the ignore list: if you mistype your password a few times from home, you can ban yourself.",
      avMaxretry: "With fewer than 3 attempts, a single typo can get you banned.",
      avSystemd: "With backend = systemd, fail2ban reads the systemd journal. If fail2ban reports a journal problem, install the python3-systemd package with apt.",
      avNginx: "The nginx-http-auth jail reads the nginx error log: it only works if nginx is installed and writes to /var/log/nginx/error.log.",
      jBantime: "# How long a ban lasts", jFindtime: "# Window in which failures are counted",
      jMaxretry: "# Number of failures before a ban", jIgnoreip: "# Addresses that are never banned (yourself, your local network)",
      jIncrement: "# Longer and longer bans for repeat offenders",
      cUnban: "# Unban an address (replace ADDRESS)", adresse: "ADDRESS",
      copier: "Copy", copie: " Copied.", copieKo: " Couldn't copy: select the text by hand.",
      copieAbs: " Clipboard not available: select the text by hand.",
      titre: "Generate your jail.local file",
      lBantime: "Ban time (bantime)", aBantime: "Examples: 30m, 1h, 1d.",
      lFindtime: "Detection window (findtime)", aFindtime: "Failures are counted over this period.",
      lMaxretry: "Failures before a ban (maxretry)",
      lIgnoreip: "Addresses never to ban (ignoreip, separated by spaces)",
      aIgnoreip: "Keep 127.0.0.1/8 and add your local network, for example 192.168.1.0/24.",
      lPort: "SSH port (\"ssh\" for port 22, or the number if you changed it)",
      lBackend: "Where SSH logs are read from (backend)",
      backends: [["systemd", "systemd (current Debian and Ubuntu: recommended)"], ["auto", "auto (the /var/log/auth.log file)"]],
      lIncrement: "Longer and longer bans for repeat offenders (bantime.increment)",
      lNginx: "Add the nginx-http-auth jail (if you use nginx with password protection)",
      hCommandes: "Commands to run",
      noteFin: "Never edit jail.conf: package updates overwrite it. Your settings go in jail.local."
    }
  };
  function tx(langue) { return TXT[langue === "en" ? "en" : "fr"]; }

  function defauts() {
    return {
      bantime: "1h", findtime: "10m", maxretry: "5", ignoreip: "127.0.0.1/8 ::1 192.168.1.0/24",
      sshPort: "ssh", backend: "systemd", incrementer: false, nginx: false
    };
  }

  function dureeValide(d) {
    var m = /^(\d+)(s|m|h|d|w|mo|y)?$/.exec(String(d).trim());
    return !!m && parseInt(m[1], 10) > 0;
  }

  function adresseValide(a) {
    var m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?:\/(\d{1,2}))?$/.exec(a);
    var i;
    if (m) {
      for (i = 1; i <= 4; i++) { if (parseInt(m[i], 10) > 255) { return false; } }
      return m[5] === undefined || parseInt(m[5], 10) <= 32;
    }
    m = /^([0-9a-fA-F:]+)(?:\/(\d{1,3}))?$/.exec(a);
    if (!m || !ipv6Valide(m[1])) { return false; }
    return m[2] === undefined || parseInt(m[2], 10) <= 128;
  }

  // 8 groupes de 1 à 4 chiffres hexadécimaux, ou moins avec un seul « :: ».
  function ipv6Valide(s) {
    var deux = s.split("::");
    if (deux.length > 2) { return false; }
    var groupes = function (x) { return x === "" ? [] : x.split(":"); };
    var g = groupes(deux[0]).concat(deux.length === 2 ? groupes(deux[1]) : []);
    if (!g.every(function (x) { return /^[0-9a-fA-F]{1,4}$/.test(x); })) { return false; }
    return deux.length === 2 ? g.length <= 7 : g.length === 8;
  }

  function adresses(texte) {
    return String(texte).split(/[\s,]+/).filter(function (x) { return x !== ""; });
  }

  function portValide(p) {
    var t = String(p).trim();
    if (t === "ssh") { return true; }
    if (!/^\d{1,5}(,\d{1,5})*$/.test(t)) { return false; }
    return t.split(",").every(function (n) { var v = parseInt(n, 10); return v >= 1 && v <= 65535; });
  }

  function valider(o, langue) {
    var T = tx(langue);
    var e = [];
    if (!dureeValide(o.bantime)) { e.push(T.eBantime); }
    if (!dureeValide(o.findtime)) { e.push(T.eFindtime); }
    var n = parseInt(o.maxretry, 10);
    if (!/^\d+$/.test(String(o.maxretry).trim()) || n < 1 || n > 100) { e.push(T.eMaxretry); }
    var ips = adresses(o.ignoreip);
    if (ips.length === 0) { e.push(T.eAucuneIp); }
    ips.forEach(function (a) { if (!adresseValide(a)) { e.push(T.eIp(a)); } });
    if (!portValide(o.sshPort)) { e.push(T.ePort); }
    return e;
  }

  function avertissements(o, langue) {
    var T = tx(langue);
    var a = [];
    var ips = adresses(o.ignoreip);
    var prive = ips.some(function (x) { return /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(x); });
    if (!prive) { a.push(T.avLan); }
    if (parseInt(o.maxretry, 10) < 3) { a.push(T.avMaxretry); }
    if (o.backend === "systemd") {
      a.push(T.avSystemd);
    }
    if (o.nginx) {
      a.push(T.avNginx);
    }
    return a;
  }

  function genererJail(o, langue) {
    var T = tx(langue);
    var l = ["[DEFAULT]",
             T.jBantime,
             "bantime = " + String(o.bantime).trim(),
             T.jFindtime,
             "findtime = " + String(o.findtime).trim(),
             T.jMaxretry,
             "maxretry = " + String(o.maxretry).trim(),
             T.jIgnoreip,
             "ignoreip = " + adresses(o.ignoreip).join(" ")];
    if (o.incrementer) {
      l.push(T.jIncrement);
      l.push("bantime.increment = true");
      l.push("bantime.maxtime = 1w");
    }
    l.push("");
    l.push("[sshd]");
    l.push("enabled = true");
    l.push("port = " + String(o.sshPort).trim());
    l.push("backend = " + o.backend);
    if (o.nginx) {
      l.push("");
      l.push("[nginx-http-auth]");
      l.push("enabled = true");
      l.push("backend = auto");  // lit /var/log/nginx/error.log, même si un défaut du système impose systemd
    }
    return l.join("\n") + "\n";
  }

  function commandes(o, langue) {
    var T = tx(langue);
    var l = ["sudo apt install fail2ban",
             "sudo nano /etc/fail2ban/jail.local",
             "sudo fail2ban-client -t",
             "sudo systemctl enable --now fail2ban",
             "sudo systemctl restart fail2ban",
             "sudo fail2ban-client status",
             "sudo fail2ban-client status sshd"];
    if (o.nginx) { l.push("sudo fail2ban-client status nginx-http-auth"); }
    l.push("");
    l.push(T.cUnban);
    l.push("sudo fail2ban-client set sshd unbanip " + T.adresse);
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
    var d0 = defauts();
    var champs = {};
    var bloc = el("div", "outil-bloc");
    bloc.appendChild(el("h2", null, T.titre));

    function texte(cle, libelle, valeur, aide) {
      var d = el("div", "ligne");
      var lab = el("label", null, libelle);
      lab.setAttribute("for", "f2b-" + cle);
      var inp = document.createElement("input");
      inp.type = "text"; inp.id = "f2b-" + cle; inp.value = valeur; inp.autocomplete = "off"; inp.spellcheck = false;
      inp.style.width = "100%";
      d.appendChild(lab);
      d.appendChild(inp);
      if (aide) { d.appendChild(el("span", "note", aide)); }
      bloc.appendChild(d);
      champs[cle] = inp;
      inp.addEventListener("input", rafraichir);
    }

    function coche(cle, libelle, valeur) {
      var d = el("div", "ligne");
      var lab = document.createElement("label");
      var c = document.createElement("input");
      c.type = "checkbox"; c.checked = valeur; c.id = "f2b-" + cle;
      lab.appendChild(c);
      lab.appendChild(document.createTextNode(" " + libelle));
      d.appendChild(lab);
      bloc.appendChild(d);
      champs[cle] = c;
      c.addEventListener("change", rafraichir);
    }

    texte("bantime", T.lBantime, d0.bantime, T.aBantime);
    texte("findtime", T.lFindtime, d0.findtime, T.aFindtime);
    texte("maxretry", T.lMaxretry, d0.maxretry);
    texte("ignoreip", T.lIgnoreip, d0.ignoreip, T.aIgnoreip);
    texte("sshPort", T.lPort, d0.sshPort);

    var dB = el("div", "ligne");
    var labB = el("label", null, T.lBackend);
    labB.setAttribute("for", "f2b-backend");
    var selB = document.createElement("select");
    selB.id = "f2b-backend";
    T.backends.forEach(function (o) {
      var op = document.createElement("option");
      op.value = o[0]; op.textContent = o[1];
      selB.appendChild(op);
    });
    selB.value = d0.backend;
    dB.appendChild(labB);
    dB.appendChild(selB);
    bloc.appendChild(dB);
    champs.backend = selB;
    selB.addEventListener("change", rafraichir);

    coche("incrementer", T.lIncrement, d0.incrementer);
    coche("nginx", T.lNginx, d0.nginx);

    var erreurs = el("div", "resultat erreur");
    erreurs.setAttribute("role", "status");  // lu par les lecteurs d'écran quand une erreur apparaît
    var sortie = el("div", null);
    bloc.appendChild(erreurs);
    bloc.appendChild(sortie);
    racine.appendChild(bloc);

    function lire() {
      return {
        bantime: champs.bantime.value, findtime: champs.findtime.value, maxretry: champs.maxretry.value,
        ignoreip: champs.ignoreip.value, sshPort: champs.sshPort.value, backend: champs.backend.value,
        incrementer: champs.incrementer.checked, nginx: champs.nginx.checked
      };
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
      bloc2("/etc/fail2ban/jail.local", genererJail(o, langue));
      bloc2(T.hCommandes, commandes(o, langue));
      var ul = el("ul", "note");
      avertissements(o, langue).forEach(function (m) { ul.appendChild(el("li", null, m)); });
      sortie.appendChild(ul);
      sortie.appendChild(el("p", "note", T.noteFin));
    }

    rafraichir();
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      TXT: TXT, construireInterface: construireInterface,
      defauts: defauts, valider: valider, avertissements: avertissements, genererJail: genererJail, commandes: commandes,
      dureeValide: dureeValide, adresseValide: adresseValide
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
