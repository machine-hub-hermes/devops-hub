// docker-compose.js : outil « générateur de compose.yaml » (un service, version d'image fixe, port local, volume nommé, .env, healthcheck).
// Tourne entièrement dans le navigateur. Inséré par construire.py dans la page outils/docker-compose/ (élément #outil).
// Test avec Node (si installé) : node /home/machine/projet/outils/site/tester_outils2.js
(function () {
  "use strict";

  var REDEMARRAGES = [["unless-stopped", "unless-stopped (recommandé)"], ["always", "always"], ["on-failure", "on-failure"], ["no", "no (jamais)"]];

  function defauts() {
    return {
      service: "web", image: "nginx", tag: "1.27-alpine", portHote: "8080", portConteneur: "80", exposition: "local",
      volume: "donnees", cheminVolume: "/usr/share/nginx/html", environnement: "", redemarrage: "unless-stopped",
      healthcheck: false, commandeSante: "wget -q --spider http://localhost/ || exit 1"
    };
  }

  function portValide(p) {
    var t = String(p).trim();
    if (!/^\d{1,5}$/.test(t)) { return false; }
    var n = parseInt(t, 10);
    return n >= 1 && n <= 65535;
  }

  function lignesEnv(o) {
    return String(o.environnement).split("\n").map(function (x) { return x.trim(); }).filter(function (x) { return x !== ""; });
  }

  function valider(o) {
    var e = [];
    if (!/^[a-z0-9][a-z0-9_-]*$/.test(String(o.service).trim())) {
      e.push("Le nom du service doit être en minuscules, chiffres, tirets ou soulignés (exemple : web).");
    }
    if (!/^[a-z0-9][a-z0-9._\/-]*$/.test(String(o.image).trim())) {
      e.push("Le nom de l'image est invalide (exemple : nginx ou ghcr.io/utilisateur/projet).");
    }
    var tag = String(o.tag).trim();
    if (tag === "") {
      e.push("Indiquez la version de l'image (exemple : 1.27-alpine). Une version fixe évite les mauvaises surprises à la mise à jour.");
    } else if (tag.toLowerCase() === "latest") {
      e.push("N'utilisez pas « latest » : elle change sans prévenir. Indiquez un numéro de version précis.");
    } else if (!/^[A-Za-z0-9_][A-Za-z0-9._-]*$/.test(tag)) {
      e.push("La version de l'image est invalide (lettres, chiffres, points, tirets).");
    }
    if (String(o.portHote).trim() !== "") {
      if (!portValide(o.portHote)) { e.push("Le port de la machine doit être un nombre entre 1 et 65535."); }
      if (!portValide(o.portConteneur)) { e.push("Le port du conteneur doit être un nombre entre 1 et 65535."); }
    }
    if (String(o.volume).trim() !== "") {
      if (!/^[a-z0-9][a-z0-9_-]*$/.test(String(o.volume).trim())) {
        e.push("Le nom du volume doit être en minuscules, chiffres, tirets ou soulignés (exemple : donnees).");
      }
      if (!/^\/[A-Za-z0-9_.\/-]*$/.test(String(o.cheminVolume).trim())) {
        e.push("Le chemin dans le conteneur doit commencer par / et ne pas contenir d'espace (exemple : /data).");
      }
    }
    String(o.environnement).split("\n").forEach(function (l, i) {
      var t = l.trim();
      if (t !== "" && !/^[A-Za-z_][A-Za-z0-9_]*=.*$/.test(t)) {
        e.push("Variables : la ligne " + (i + 1) + " doit être de la forme NOM=valeur.");
      }
    });
    if (o.healthcheck && String(o.commandeSante).trim() === "") {
      e.push("Indiquez la commande de contrôle de santé, ou décochez cette option.");
    }
    return e;
  }

  function avertissements(o) {
    var a = [];
    if (String(o.portHote).trim() !== "" && o.exposition !== "local") {
      a.push("Le port est publié sur toutes les interfaces. Docker contourne UFW : il restera joignable même sans règle de pare-feu. Préférez 127.0.0.1 et un reverse proxy.");
    }
    if (lignesEnv(o).length) {
      a.push("Le fichier .env contient des secrets : ne l'ajoutez jamais à Git (echo .env >> .gitignore) et protégez-le avec chmod 600 .env.");
    }
    if (o.healthcheck) {
      a.push("La commande de contrôle de santé s'exécute DANS le conteneur : l'outil utilisé (wget ou curl) doit exister dans l'image.");
    }
    a.push("Vérifiez le numéro de version sur la page officielle de l'image avant de l'utiliser.");
    return a;
  }

  function genererCompose(o) {
    var s = String(o.service).trim();
    var vol = String(o.volume).trim();
    var l = ["services:", "  " + s + ":",
             "    image: " + String(o.image).trim() + ":" + String(o.tag).trim(),
             "    container_name: " + s,
             "    restart: " + o.redemarrage];
    if (String(o.portHote).trim() !== "") {
      l.push("    ports:");
      l.push("      - \"" + (o.exposition === "local" ? "127.0.0.1:" : "") + String(o.portHote).trim() + ":" + String(o.portConteneur).trim() + "\"");
    }
    if (lignesEnv(o).length) {
      l.push("    env_file:");
      l.push("      - .env");
    }
    if (vol !== "") {
      l.push("    volumes:");
      l.push("      - " + vol + ":" + String(o.cheminVolume).trim());
    }
    if (o.healthcheck) {
      l.push("    healthcheck:");
      l.push("      test: [\"CMD-SHELL\", " + JSON.stringify(String(o.commandeSante).trim()) + "]");
      l.push("      interval: 30s");
      l.push("      timeout: 5s");
      l.push("      retries: 3");
    }
    if (vol !== "") {
      l.push("");
      l.push("volumes:");
      l.push("  " + vol + ":");
    }
    return l.join("\n") + "\n";
  }

  function genererEnv(o) {
    var l = lignesEnv(o);
    return l.length ? l.join("\n") + "\n" : "";
  }

  function commandes(o) {
    var s = String(o.service).trim();
    return ["docker compose config", "docker compose up -d", "docker compose ps", "docker compose logs -f " + s, "",
            "# Mettre à jour (après avoir changé la version dans compose.yaml)",
            "docker compose pull", "docker compose up -d", "",
            "# Arrêter et supprimer les conteneurs (les volumes nommés sont conservés)",
            "docker compose down"].join("\n") + "\n";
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
    bloc.appendChild(el("h2", null, "Générer votre fichier compose.yaml"));

    function texte(cle, libelle, aide) {
      var d = el("div", "ligne");
      var lab = el("label", null, libelle);
      lab.setAttribute("for", "dc-" + cle);
      var inp = document.createElement("input");
      inp.type = "text"; inp.id = "dc-" + cle; inp.value = d0[cle]; inp.autocomplete = "off"; inp.spellcheck = false;
      inp.style.width = "100%";
      d.appendChild(lab);
      d.appendChild(inp);
      if (aide) { d.appendChild(el("span", "note", aide)); }
      bloc.appendChild(d);
      champs[cle] = inp;
      inp.addEventListener("input", rafraichir);
    }

    function liste(cle, libelle, options) {
      var d = el("div", "ligne");
      var lab = el("label", null, libelle);
      lab.setAttribute("for", "dc-" + cle);
      var sel = document.createElement("select");
      sel.id = "dc-" + cle;
      options.forEach(function (o) {
        var op = document.createElement("option");
        op.value = o[0]; op.textContent = o[1];
        sel.appendChild(op);
      });
      sel.value = d0[cle];
      d.appendChild(lab);
      d.appendChild(sel);
      bloc.appendChild(d);
      champs[cle] = sel;
      sel.addEventListener("change", rafraichir);
    }

    function coche(cle, libelle) {
      var d = el("div", "ligne");
      var lab = document.createElement("label");
      var c = document.createElement("input");
      c.type = "checkbox"; c.checked = d0[cle]; c.id = "dc-" + cle;
      lab.appendChild(c);
      lab.appendChild(document.createTextNode(" " + libelle));
      d.appendChild(lab);
      bloc.appendChild(d);
      champs[cle] = c;
      c.addEventListener("change", rafraichir);
    }

    function zone(cle, libelle, aide) {
      var d = el("div", "ligne");
      var lab = el("label", null, libelle);
      lab.setAttribute("for", "dc-" + cle);
      var z = document.createElement("textarea");
      z.id = "dc-" + cle; z.rows = 3; z.value = d0[cle]; z.spellcheck = false; z.style.width = "100%";
      d.appendChild(lab);
      d.appendChild(z);
      if (aide) { d.appendChild(el("span", "note", aide)); }
      bloc.appendChild(d);
      champs[cle] = z;
      z.addEventListener("input", rafraichir);
    }

    texte("service", "Nom du service", "Exemple : web, nextcloud, jellyfin.");
    texte("image", "Image Docker", "Exemple : nginx. Cherchez le nom exact sur la page officielle du logiciel.");
    texte("tag", "Version de l'image (jamais « latest »)", "Exemple : 1.27-alpine.");
    texte("portHote", "Port sur votre machine (vide = aucun port publié)");
    texte("portConteneur", "Port dans le conteneur");
    liste("exposition", "Qui peut joindre ce port ?", [["local", "Cette machine seulement (127.0.0.1) : recommandé"], ["tout", "Tout le réseau (0.0.0.0)"]]);
    texte("volume", "Nom du volume de données (vide = aucun)");
    texte("cheminVolume", "Dossier de données dans le conteneur");
    liste("redemarrage", "Redémarrage automatique", REDEMARRAGES);
    zone("environnement", "Variables d'environnement (une par ligne, NOM=valeur) : elles iront dans un fichier .env", "Facultatif. Exemple : TZ=Europe/Paris");
    coche("healthcheck", "Ajouter un contrôle de santé (healthcheck)");
    texte("commandeSante", "Commande du contrôle de santé (lancée dans le conteneur)");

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
      bloc2("compose.yaml", genererCompose(o));
      var env = genererEnv(o);
      if (env) { bloc2(".env (dans le même dossier)", env); }
      bloc2("Commandes utiles", commandes(o));
      var ul = el("ul", "note");
      avertissements(o).forEach(function (m) { ul.appendChild(el("li", null, m)); });
      sortie.appendChild(ul);
    }

    rafraichir();
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      defauts: defauts, valider: valider, avertissements: avertissements, genererCompose: genererCompose,
      genererEnv: genererEnv, commandes: commandes, portValide: portValide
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
