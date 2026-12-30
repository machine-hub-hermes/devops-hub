// ssh-config.js : outil « générateur de ~/.ssh/config » (plusieurs hôtes, clé, rebond ProxyJump, maintien de connexion).
// Tourne entièrement dans le navigateur. Inséré par construire.py dans les pages outils/ssh-config/ (fr) et en/tools/ssh-config/ (en).
// Langue : celle de la page (<html lang="en"> = anglais, sinon français). Une seule logique ; seuls les textes changent (TXT.fr / TXT.en).
// Test avec Node : node /home/machine/projet/outils/site/tester_outils2.js (fr) et node /home/machine/projet/outils/site/tester_en.js (en)
(function () {
  "use strict";

  var TXT = {
    fr: {
      exemple: { alias: "maison", hostname: "192.168.1.10", user: "machine", port: "2222", cle: "~/.ssh/id_ed25519_maison", rebond: "" },
      aucun: "Ajoutez au moins un hôte.",
      hote: function (i) { return "Hôte " + i + " : "; },
      alias: "le nom court est obligatoire (lettres, chiffres, point, tiret), exemple : maison.",
      double: function (a) { return "le nom court « " + a + " » est déjà utilisé."; },
      hostname: "l'adresse ou le nom du serveur est obligatoire (exemple : 192.168.1.10 ou serveur.exemple.fr).",
      user: "le nom d'utilisateur est invalide.",
      port: "le port doit être un nombre entre 1 et 65535.",
      cle: "le chemin de la clé ne doit pas contenir d'espace (exemple : ~/.ssh/id_ed25519_maison).",
      luiMeme: "un hôte ne peut pas servir de rebond pour lui-même.",
      boucle: "les rebonds (ProxyJump) forment une boucle : un hôte finit par passer par lui-même.",
      rebond: function (r) { return "le rebond « " + r + " » doit être le nom court d'un autre hôte de la liste."; },
      alive: "L'intervalle de maintien de connexion doit être un nombre de secondes entre 1 et 3600 (60 conseillé), ou rester vide.",
      avDroits: "Les droits comptent : ssh ignore une clé ou un fichier config lisible par d'autres. Lancez chmod 700 ~/.ssh puis chmod 600 sur la clé privée et sur config.",
      avPrivee: "Ne partagez jamais la clé privée (le fichier sans .pub). Seule la clé publique (.pub) se copie sur les serveurs.",
      avJump: "ProxyJump : la connexion passe par l'hôte de rebond, qui doit être joignable et accepter votre clé.",
      avMdp: "Une fois la connexion par clé testée, vous pouvez interdire le mot de passe sur le serveur : PasswordAuthentication no et PermitRootLogin no dans /etc/ssh/sshd_config, puis sudo sshd -t et sudo systemctl reload ssh. Gardez une session ouverte pendant le test.",
      cCle: function (a) { return "# Clé pour " + a + " (à créer une seule fois)"; },
      cConnexion: "# Se connecter",
      copier: "Copier", copie: " Copié.", copieKo: " Copie impossible : sélectionnez le texte à la main.",
      copieAbs: " Copie automatique indisponible : sélectionnez le texte à la main.",
      champs: [
        ["alias", "Nom court (celui que vous taperez après ssh)"],
        ["hostname", "Adresse ou nom du serveur (HostName)"],
        ["user", "Utilisateur (User, facultatif)"],
        ["port", "Port (facultatif, vide = 22)"],
        ["cle", "Fichier de clé (IdentityFile, facultatif), exemple : ~/.ssh/id_ed25519_maison"],
        ["rebond", "Passer par un autre hôte (ProxyJump, facultatif) : son nom court"]
      ],
      titre: "Générer votre fichier ~/.ssh/config", hHote: "Hôte", retirer: "Retirer cet hôte", ajouter: "Ajouter un hôte",
      lAlive: "Maintien de connexion : un signe de vie toutes les N secondes (ServerAliveInterval, vide = désactivé)",
      lCleSeule: " N'essayer que la clé indiquée pour chaque hôte (IdentitiesOnly yes)",
      hCommandes: "Commandes à lancer"
    },
    en: {
      exemple: { alias: "homelab", hostname: "192.168.1.10", user: "admin", port: "2222", cle: "~/.ssh/id_ed25519_homelab", rebond: "" },
      aucun: "Add at least one host.",
      hote: function (i) { return "Host " + i + ": "; },
      alias: "the short name is required (letters, digits, dot, hyphen), for example: homelab.",
      double: function (a) { return "the short name \"" + a + "\" is already used."; },
      hostname: "the server address or hostname is required (for example: 192.168.1.10 or server.example.com).",
      user: "the user name is not valid.",
      port: "the port must be a number between 1 and 65535.",
      cle: "the key path must not contain spaces (for example: ~/.ssh/id_ed25519_homelab).",
      luiMeme: "a host can't be its own jump host.",
      boucle: "the jump hosts (ProxyJump) form a loop: a host ends up going through itself.",
      rebond: function (r) { return "the jump host \"" + r + "\" must be the short name of another host in the list."; },
      alive: "The keep-alive interval must be a number of seconds between 1 and 3600 (60 works well), or left empty.",
      avDroits: "Permissions matter: ssh ignores a key or config file that other users can read. Run chmod 700 ~/.ssh, then chmod 600 on the private key and on config.",
      avPrivee: "Never share the private key (the file without .pub). Only the public key (.pub) goes onto servers.",
      avJump: "ProxyJump: the connection goes through the jump host, which must be reachable and accept your key.",
      avMdp: "Once key login works, you can turn off passwords on the server: set PasswordAuthentication no and PermitRootLogin no in /etc/ssh/sshd_config, then run sudo sshd -t and sudo systemctl reload ssh. Keep a session open while you test.",
      cCle: function (a) { return "# Key for " + a + " (create it once)"; },
      cConnexion: "# Connect",
      copier: "Copy", copie: " Copied.", copieKo: " Couldn't copy: select the text by hand.",
      copieAbs: " Clipboard not available: select the text by hand.",
      champs: [
        ["alias", "Short name (what you will type after ssh)"],
        ["hostname", "Server address or hostname (HostName)"],
        ["user", "User (User, optional)"],
        ["port", "Port (optional, empty = 22)"],
        ["cle", "Key file (IdentityFile, optional), for example: ~/.ssh/id_ed25519_homelab"],
        ["rebond", "Go through another host (ProxyJump, optional): its short name"]
      ],
      titre: "Generate your ~/.ssh/config", hHote: "Host", retirer: "Remove this host", ajouter: "Add a host",
      lAlive: "Keep-alive: send a heartbeat every N seconds (ServerAliveInterval, empty = off)",
      lCleSeule: " Only try the key given for each host (IdentitiesOnly yes)",
      hCommandes: "Commands to run"
    }
  };
  function tx(langue) { return TXT[langue === "en" ? "en" : "fr"]; }

  function hoteVide() {
    return { alias: "", hostname: "", user: "", port: "", cle: "", rebond: "" };
  }

  function defauts(langue) {
    var ex = tx(langue).exemple, h = {};
    Object.keys(ex).forEach(function (k) { h[k] = ex[k]; });
    return { hotes: [h], alive: "60", cleSeule: true };
  }

  function valider(o, langue) {
    var T = tx(langue);
    var e = [];
    var aliases = {};
    if (!o.hotes.length) { e.push(T.aucun); }
    o.hotes.forEach(function (h, i) {
      var n = T.hote(i + 1);
      var a = String(h.alias).trim();
      if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(a)) {
        e.push(n + T.alias);
      } else if (aliases[a]) {
        e.push(n + T.double(a));
      } else {
        aliases[a] = true;
      }
      // Premier caractère sans « - » : ssh pourrait le lire comme une option.
      if (!/^[A-Za-z0-9:][A-Za-z0-9._:-]*$/.test(String(h.hostname).trim())) { e.push(n + T.hostname); }
      var u = String(h.user).trim();
      if (u !== "" && !/^[A-Za-z_][A-Za-z0-9._-]*$/.test(u)) { e.push(n + T.user); }
      var p = String(h.port).trim();
      if (p !== "" && (!/^\d{1,5}$/.test(p) || parseInt(p, 10) < 1 || parseInt(p, 10) > 65535)) { e.push(n + T.port); }
      var c = String(h.cle).trim();
      if (c !== "" && !/^[A-Za-z0-9_.\/~@+][A-Za-z0-9_.\/~@+-]*$/.test(c)) { e.push(n + T.cle); }  // pas de « - » en tête (option)
    });
    o.hotes.forEach(function (h, i) {
      var r = String(h.rebond).trim();
      if (r === "") { return; }
      var n = T.hote(i + 1);
      if (r === String(h.alias).trim()) { e.push(n + T.luiMeme); }
      else if (!aliases[r]) { e.push(n + T.rebond(r)); }
    });
    // A passe par B qui passe par A : ssh tournerait en rond.
    var vers = {};
    o.hotes.forEach(function (h) { vers[String(h.alias).trim()] = String(h.rebond).trim(); });
    o.hotes.forEach(function (h, i) {
      var depart = String(h.alias).trim(), x = vers[depart], k;
      if (x === depart) { return; }  // déjà signalé (luiMeme)
      for (k = 0; x && k < o.hotes.length; k++) {
        if (x === depart) { e.push(T.hote(i + 1) + T.boucle); return; }
        x = vers[x];
      }
    });
    var al = String(o.alive).trim();
    if (al !== "" && (!/^\d+$/.test(al) || parseInt(al, 10) < 1 || parseInt(al, 10) > 3600)) { e.push(T.alive); }
    return e;
  }

  function avertissements(o, langue) {
    var T = tx(langue);
    var a = [T.avDroits, T.avPrivee];
    if (o.hotes.some(function (h) { return String(h.rebond).trim() !== ""; })) { a.push(T.avJump); }
    a.push(T.avMdp);
    return a;
  }

  function genererConfig(o) {
    var blocs = [];
    o.hotes.forEach(function (h) {
      var l = ["Host " + String(h.alias).trim(), "    HostName " + String(h.hostname).trim()];
      if (String(h.user).trim() !== "") { l.push("    User " + String(h.user).trim()); }
      if (String(h.port).trim() !== "") { l.push("    Port " + String(h.port).trim()); }
      if (String(h.cle).trim() !== "") {
        l.push("    IdentityFile " + String(h.cle).trim());
        if (o.cleSeule) { l.push("    IdentitiesOnly yes"); }
      }
      if (String(h.rebond).trim() !== "") { l.push("    ProxyJump " + String(h.rebond).trim()); }
      blocs.push(l);
    });
    if (String(o.alive).trim() !== "") {
      blocs.push(["Host *", "    ServerAliveInterval " + String(o.alive).trim(), "    ServerAliveCountMax 3"]);
    }
    return blocs.map(function (b) { return b.join("\n"); }).join("\n\n") + "\n";
  }

  function commandes(o, langue) {
    var T = tx(langue);
    var l = ["mkdir -p ~/.ssh", "chmod 700 ~/.ssh", "nano ~/.ssh/config", "chmod 600 ~/.ssh/config"];
    var vues = {};
    o.hotes.forEach(function (h) {
      var c = String(h.cle).trim();
      if (c === "" || vues[c]) { return; }
      vues[c] = true;
      l.push("");
      l.push(T.cCle(String(h.alias).trim()));
      l.push("ssh-keygen -t ed25519 -C \"" + String(h.alias).trim() + "\" -f " + c);
      l.push("ssh-copy-id -i " + c + ".pub " + String(h.alias).trim());
    });
    l.push("");
    l.push(T.cConnexion);
    o.hotes.forEach(function (h) { l.push("ssh " + String(h.alias).trim()); });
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
    var d0 = defauts(langue);
    var bloc = el("div", "outil-bloc");
    bloc.appendChild(el("h2", null, T.titre));
    var zoneHotes = el("div", null);
    bloc.appendChild(zoneHotes);
    var rangs = [];

    function ajouterRang(h) {
      var cadre = el("div", "carte");
      var rang = { cadre: cadre, champs: {} };
      cadre.appendChild(el("h3", null, T.hHote));
      T.champs.forEach(function (c) {
        var lab = el("label", null, c[1]);
        var inp = document.createElement("input");
        inp.type = "text"; inp.value = h[c[0]]; inp.autocomplete = "off"; inp.spellcheck = false;
        inp.style.width = "100%";
        inp.setAttribute("aria-label", c[1]);
        inp.addEventListener("input", rafraichir);
        lab.appendChild(document.createElement("br"));
        lab.appendChild(inp);
        cadre.appendChild(lab);
        rang.champs[c[0]] = inp;
      });
      var retirer = el("button", null, T.retirer);
      retirer.type = "button";
      retirer.addEventListener("click", function () {
        var i = rangs.indexOf(rang);
        if (i >= 0) { rangs.splice(i, 1); }
        if (cadre.parentNode) { cadre.parentNode.removeChild(cadre); }
        rafraichir();
      });
      cadre.appendChild(retirer);
      zoneHotes.appendChild(cadre);
      rangs.push(rang);
    }

    d0.hotes.forEach(ajouterRang);
    var ajouter = el("button", null, T.ajouter);
    ajouter.type = "button";
    ajouter.addEventListener("click", function () { ajouterRang(hoteVide()); rafraichir(); });
    bloc.appendChild(ajouter);

    var dA = el("div", "ligne");
    var labA = el("label", null, T.lAlive);
    labA.setAttribute("for", "sc-alive");
    var champAlive = document.createElement("input");
    champAlive.type = "text"; champAlive.id = "sc-alive"; champAlive.value = d0.alive; champAlive.autocomplete = "off";
    dA.appendChild(labA);
    dA.appendChild(champAlive);
    bloc.appendChild(dA);
    champAlive.addEventListener("input", rafraichir);

    var dC = el("div", "ligne");
    var labC = document.createElement("label");
    var caseCle = document.createElement("input");
    caseCle.type = "checkbox"; caseCle.checked = d0.cleSeule; caseCle.id = "sc-cleseule";
    labC.appendChild(caseCle);
    labC.appendChild(document.createTextNode(T.lCleSeule));
    dC.appendChild(labC);
    bloc.appendChild(dC);
    caseCle.addEventListener("change", rafraichir);

    var erreurs = el("div", "resultat erreur");
    erreurs.setAttribute("role", "status");  // lu par les lecteurs d'écran quand une erreur apparaît
    var sortie = el("div", null);
    bloc.appendChild(erreurs);
    bloc.appendChild(sortie);
    racine.appendChild(bloc);

    function lire() {
      return {
        hotes: rangs.map(function (r) {
          var h = {};
          Object.keys(r.champs).forEach(function (k) { h[k] = r.champs[k].value; });
          return h;
        }),
        alive: champAlive.value,
        cleSeule: caseCle.checked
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
      bloc2("~/.ssh/config", genererConfig(o));
      bloc2(T.hCommandes, commandes(o, langue));
      var ul = el("ul", "note");
      avertissements(o, langue).forEach(function (m) { ul.appendChild(el("li", null, m)); });
      sortie.appendChild(ul);
    }

    rafraichir();
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      TXT: TXT, defauts: defauts, hoteVide: hoteVide, valider: valider, avertissements: avertissements,
      genererConfig: genererConfig, commandes: commandes, construireInterface: construireInterface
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
