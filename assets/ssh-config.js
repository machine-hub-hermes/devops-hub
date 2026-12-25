// ssh-config.js : outil « générateur de ~/.ssh/config » (plusieurs hôtes, clé, rebond ProxyJump, maintien de connexion).
// Tourne entièrement dans le navigateur. Inséré par construire.py dans la page outils/ssh-config/ (élément #outil).
// Test avec Node (si installé) : node /home/machine/projet/outils/site/tester_outils2.js
(function () {
  "use strict";

  function hoteVide() {
    return { alias: "", hostname: "", user: "", port: "", cle: "", rebond: "" };
  }

  function defauts() {
    return {
      hotes: [{ alias: "maison", hostname: "192.168.1.10", user: "machine", port: "2222", cle: "~/.ssh/id_ed25519_maison", rebond: "" }],
      alive: "60", cleSeule: true
    };
  }

  function valider(o) {
    var e = [];
    var aliases = {};
    if (!o.hotes.length) { e.push("Ajoutez au moins un hôte."); }
    o.hotes.forEach(function (h, i) {
      var n = "Hôte " + (i + 1) + " : ";
      var a = String(h.alias).trim();
      if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(a)) {
        e.push(n + "le nom court est obligatoire (lettres, chiffres, point, tiret), exemple : maison.");
      } else if (aliases[a]) {
        e.push(n + "le nom court « " + a + " » est déjà utilisé.");
      } else {
        aliases[a] = true;
      }
      if (!/^[A-Za-z0-9._:-]+$/.test(String(h.hostname).trim())) {
        e.push(n + "l'adresse ou le nom du serveur est obligatoire (exemple : 192.168.1.10 ou serveur.exemple.fr).");
      }
      var u = String(h.user).trim();
      if (u !== "" && !/^[A-Za-z_][A-Za-z0-9._-]*$/.test(u)) { e.push(n + "le nom d'utilisateur est invalide."); }
      var p = String(h.port).trim();
      if (p !== "" && (!/^\d{1,5}$/.test(p) || parseInt(p, 10) < 1 || parseInt(p, 10) > 65535)) {
        e.push(n + "le port doit être un nombre entre 1 et 65535.");
      }
      var c = String(h.cle).trim();
      if (c !== "" && !/^[A-Za-z0-9_.\/~@+-]+$/.test(c)) {
        e.push(n + "le chemin de la clé ne doit pas contenir d'espace (exemple : ~/.ssh/id_ed25519_maison).");
      }
    });
    o.hotes.forEach(function (h, i) {
      var r = String(h.rebond).trim();
      if (r === "") { return; }
      var n = "Hôte " + (i + 1) + " : ";
      if (r === String(h.alias).trim()) { e.push(n + "un hôte ne peut pas servir de rebond pour lui-même."); }
      else if (!aliases[r]) { e.push(n + "le rebond « " + r + " » doit être le nom court d'un autre hôte de la liste."); }
    });
    var al = String(o.alive).trim();
    if (al !== "" && (!/^\d+$/.test(al) || parseInt(al, 10) < 1 || parseInt(al, 10) > 3600)) {
      e.push("L'intervalle de maintien de connexion doit être un nombre de secondes entre 1 et 3600 (60 conseillé), ou rester vide.");
    }
    return e;
  }

  function avertissements(o) {
    var a = [];
    a.push("Les droits comptent : ssh ignore une clé ou un fichier config lisible par d'autres. Lancez chmod 700 ~/.ssh puis chmod 600 sur la clé privée et sur config.");
    a.push("Ne partagez jamais la clé privée (le fichier sans .pub). Seule la clé publique (.pub) se copie sur les serveurs.");
    if (o.hotes.some(function (h) { return String(h.rebond).trim() !== ""; })) {
      a.push("ProxyJump : la connexion passe par l'hôte de rebond, qui doit être joignable et accepter votre clé.");
    }
    a.push("Une fois la connexion par clé testée, vous pouvez interdire le mot de passe sur le serveur : PasswordAuthentication no et PermitRootLogin no dans /etc/ssh/sshd_config, puis sudo sshd -t et sudo systemctl reload ssh. Gardez une session ouverte pendant le test.");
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

  function commandes(o) {
    var l = ["mkdir -p ~/.ssh", "chmod 700 ~/.ssh", "nano ~/.ssh/config", "chmod 600 ~/.ssh/config"];
    var vues = {};
    o.hotes.forEach(function (h) {
      var c = String(h.cle).trim();
      if (c === "" || vues[c]) { return; }
      vues[c] = true;
      l.push("");
      l.push("# Clé pour " + String(h.alias).trim() + " (à créer une seule fois)");
      l.push("ssh-keygen -t ed25519 -C \"" + String(h.alias).trim() + "\" -f " + c);
      l.push("ssh-copy-id -i " + c + ".pub " + String(h.alias).trim());
    });
    l.push("");
    l.push("# Se connecter");
    o.hotes.forEach(function (h) { l.push("ssh " + String(h.alias).trim()); });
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

  var CHAMPS_HOTE = [
    ["alias", "Nom court (celui que vous taperez après ssh)"],
    ["hostname", "Adresse ou nom du serveur (HostName)"],
    ["user", "Utilisateur (User, facultatif)"],
    ["port", "Port (facultatif, vide = 22)"],
    ["cle", "Fichier de clé (IdentityFile, facultatif), exemple : ~/.ssh/id_ed25519_maison"],
    ["rebond", "Passer par un autre hôte (ProxyJump, facultatif) : son nom court"]
  ];

  function construireInterface(racine) {
    racine.textContent = "";
    var d0 = defauts();
    var bloc = el("div", "outil-bloc");
    bloc.appendChild(el("h2", null, "Générer votre fichier ~/.ssh/config"));
    var zoneHotes = el("div", null);
    bloc.appendChild(zoneHotes);
    var rangs = [];

    function ajouterRang(h) {
      var cadre = el("div", "carte");
      var rang = { cadre: cadre, champs: {} };
      cadre.appendChild(el("h3", null, "Hôte"));
      CHAMPS_HOTE.forEach(function (c) {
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
      var retirer = el("button", null, "Retirer cet hôte");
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
    var ajouter = el("button", null, "Ajouter un hôte");
    ajouter.type = "button";
    ajouter.addEventListener("click", function () { ajouterRang(hoteVide()); rafraichir(); });
    bloc.appendChild(ajouter);

    var dA = el("div", "ligne");
    var labA = el("label", null, "Maintien de connexion : un signe de vie toutes les N secondes (ServerAliveInterval, vide = désactivé)");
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
    labC.appendChild(document.createTextNode(" N'essayer que la clé indiquée pour chaque hôte (IdentitiesOnly yes)"));
    dC.appendChild(labC);
    bloc.appendChild(dC);
    caseCle.addEventListener("change", rafraichir);

    var erreurs = el("div", "resultat erreur");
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
      bloc2("~/.ssh/config", genererConfig(o));
      bloc2("Commandes à lancer", commandes(o));
      var ul = el("ul", "note");
      avertissements(o).forEach(function (m) { ul.appendChild(el("li", null, m)); });
      sortie.appendChild(ul);
    }

    rafraichir();
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      defauts: defauts, hoteVide: hoteVide, valider: valider, avertissements: avertissements,
      genererConfig: genererConfig, commandes: commandes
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
