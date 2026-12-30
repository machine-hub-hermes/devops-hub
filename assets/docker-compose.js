// docker-compose.js : outil « générateur de compose.yaml » (un service, version d'image fixe, port local, volume nommé, .env, healthcheck).
// Tourne entièrement dans le navigateur. Inséré par construire.py dans les pages outils/docker-compose/ (fr) et en/tools/docker-compose/ (en).
// Langue : celle de la page (<html lang="en"> = anglais, sinon français). Une seule logique ; seuls les textes changent (TXT.fr / TXT.en).
// Test avec Node : node /home/machine/projet/outils/site/tester_outils2.js (fr) et node /home/machine/projet/outils/site/tester_en.js (en)
(function () {
  "use strict";

  var TXT = {
    fr: {
      redemarrages: [["unless-stopped", "unless-stopped (recommandé)"], ["always", "always"], ["on-failure", "on-failure"], ["no", "no (jamais)"]],
      volumeDefaut: "donnees",
      service: "Le nom du service doit faire au moins 2 caractères : minuscules, chiffres, tirets ou soulignés (exemple : web).",
      avDollar: "Une valeur du .env contient $ ou # : Docker Compose peut la modifier (variable ou commentaire). Entourez-la d'apostrophes, par exemple MDP='a$b#c'.",
      image: "Le nom de l'image est invalide (exemple : nginx ou ghcr.io/utilisateur/projet).",
      tagVide: "Indiquez la version de l'image (exemple : 1.27-alpine). Une version fixe évite les mauvaises surprises à la mise à jour.",
      latest: "N'utilisez pas « latest » : elle change sans prévenir. Indiquez un numéro de version précis.",
      tag: "La version de l'image est invalide (lettres, chiffres, points, tirets).",
      portHote: "Le port de la machine doit être un nombre entre 1 et 65535.",
      portConteneur: "Le port du conteneur doit être un nombre entre 1 et 65535.",
      volume: "Le nom du volume doit être en minuscules, chiffres, tirets ou soulignés (exemple : donnees).",
      chemin: "Le chemin dans le conteneur doit commencer par / et ne pas contenir d'espace (exemple : /data).",
      env: function (n) { return "Variables : la ligne " + n + " doit être de la forme NOM=valeur."; },
      sante: "Indiquez la commande de contrôle de santé, ou décochez cette option.",
      avTout: "Le port est publié sur toutes les interfaces. Docker contourne UFW : il restera joignable même sans règle de pare-feu. Préférez 127.0.0.1 et un reverse proxy.",
      avEnv: "Le fichier .env contient des secrets : ne l'ajoutez jamais à Git (echo .env >> .gitignore) et protégez-le avec chmod 600 .env.",
      avSante: "La commande de contrôle de santé s'exécute DANS le conteneur : l'outil utilisé (wget ou curl) doit exister dans l'image.",
      avVersion: "Vérifiez le numéro de version sur la page officielle de l'image avant de l'utiliser.",
      cMaj: "# Mettre à jour (après avoir changé la version dans compose.yaml)",
      cDown: "# Arrêter et supprimer les conteneurs (les volumes nommés sont conservés)",
      copier: "Copier", copie: " Copié.", copieKo: " Copie impossible : sélectionnez le texte à la main.",
      copieAbs: " Copie automatique indisponible : sélectionnez le texte à la main.",
      titre: "Générer votre fichier compose.yaml",
      lService: "Nom du service", aService: "Exemple : web, nextcloud, jellyfin.",
      lImage: "Image Docker", aImage: "Exemple : nginx. Cherchez le nom exact sur la page officielle du logiciel.",
      lTag: "Version de l'image (jamais « latest »)", aTag: "Exemple : 1.27-alpine.",
      lPortHote: "Port sur votre machine (vide = aucun port publié)", lPortConteneur: "Port dans le conteneur",
      lExposition: "Qui peut joindre ce port ?",
      expositions: [["local", "Cette machine seulement (127.0.0.1) : recommandé"], ["tout", "Tout le réseau (0.0.0.0)"]],
      lVolume: "Nom du volume de données (vide = aucun)", lChemin: "Dossier de données dans le conteneur",
      lRedemarrage: "Redémarrage automatique",
      lEnv: "Variables d'environnement (une par ligne, NOM=valeur) : elles iront dans un fichier .env", aEnv: "Facultatif. Exemple : TZ=Europe/Paris",
      lHealth: "Ajouter un contrôle de santé (healthcheck)", lSante: "Commande du contrôle de santé (lancée dans le conteneur)",
      hEnv: ".env (dans le même dossier)", hCommandes: "Commandes utiles"
    },
    en: {
      redemarrages: [["unless-stopped", "unless-stopped (recommended)"], ["always", "always"], ["on-failure", "on-failure"], ["no", "no (never)"]],
      volumeDefaut: "data",
      service: "The service name needs at least 2 characters: lowercase letters, digits, hyphens or underscores (for example: web).",
      avDollar: "A value in .env contains $ or #: Docker Compose may change it (variable or comment). Wrap it in single quotes, for example PASSWORD='a$b#c'.",
      image: "The image name is not valid (for example: nginx or ghcr.io/user/project).",
      tagVide: "Enter the image version (for example: 1.27-alpine). A pinned version means no surprise upgrades.",
      latest: "Don't use \"latest\": it changes without warning. Pin an exact version number instead.",
      tag: "The image version is not valid (letters, digits, dots, hyphens).",
      portHote: "The host port must be a number between 1 and 65535.",
      portConteneur: "The container port must be a number between 1 and 65535.",
      volume: "The volume name must use lowercase letters, digits, hyphens or underscores (for example: data).",
      chemin: "The path inside the container must start with / and contain no spaces (for example: /data).",
      env: function (n) { return "Variables: line " + n + " must look like NAME=value."; },
      sante: "Enter the healthcheck command, or untick this option.",
      avTout: "The port is published on every interface. Docker bypasses UFW, so it stays reachable even without a firewall rule. Prefer 127.0.0.1 behind a reverse proxy.",
      avEnv: "The .env file holds secrets: never commit it to Git (echo .env >> .gitignore) and lock it down with chmod 600 .env.",
      avSante: "The healthcheck command runs INSIDE the container, so the tool it calls (wget or curl) must exist in the image.",
      avVersion: "Check the version number on the image's official page before you use it.",
      cMaj: "# Update (after changing the version in compose.yaml)",
      cDown: "# Stop and remove the containers (named volumes are kept)",
      copier: "Copy", copie: " Copied.", copieKo: " Couldn't copy: select the text by hand.",
      copieAbs: " Clipboard not available: select the text by hand.",
      titre: "Generate your compose.yaml",
      lService: "Service name", aService: "For example: web, nextcloud, jellyfin.",
      lImage: "Docker image", aImage: "For example: nginx. Copy the exact name from the project's official page.",
      lTag: "Image version (never \"latest\")", aTag: "For example: 1.27-alpine.",
      lPortHote: "Port on your server (empty = no published port)", lPortConteneur: "Port inside the container",
      lExposition: "Who can reach this port?",
      expositions: [["local", "This machine only (127.0.0.1): recommended"], ["tout", "The whole network (0.0.0.0)"]],
      lVolume: "Data volume name (empty = none)", lChemin: "Data folder inside the container",
      lRedemarrage: "Restart policy",
      lEnv: "Environment variables (one per line, NAME=value): they go into a .env file", aEnv: "Optional. For example: TZ=America/New_York",
      lHealth: "Add a healthcheck", lSante: "Healthcheck command (runs inside the container)",
      hEnv: ".env (same folder)", hCommandes: "Useful commands"
    }
  };
  function tx(langue) { return TXT[langue === "en" ? "en" : "fr"]; }
  var REDEMARRAGES = TXT.fr.redemarrages;

  function defauts(langue) {
    return {
      service: "web", image: "nginx", tag: "1.27-alpine", portHote: "8080", portConteneur: "80", exposition: "local",
      volume: tx(langue).volumeDefaut, cheminVolume: "/usr/share/nginx/html", environnement: "", redemarrage: "unless-stopped",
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

  function valider(o, langue) {
    var T = tx(langue);
    var e = [];
    // 2 caractères au moins : Docker refuse un container_name d'une seule lettre.
    if (!/^[a-z0-9][a-z0-9_-]+$/.test(String(o.service).trim())) { e.push(T.service); }
    if (!/^[a-z0-9][a-z0-9._\/-]*$/.test(String(o.image).trim())) { e.push(T.image); }
    var tag = String(o.tag).trim();
    if (tag === "") {
      e.push(T.tagVide);
    } else if (tag.toLowerCase() === "latest") {
      e.push(T.latest);
    } else if (!/^[A-Za-z0-9_][A-Za-z0-9._-]*$/.test(tag)) {
      e.push(T.tag);
    }
    if (String(o.portHote).trim() !== "") {
      if (!portValide(o.portHote)) { e.push(T.portHote); }
      if (!portValide(o.portConteneur)) { e.push(T.portConteneur); }
    }
    if (String(o.volume).trim() !== "") {
      if (!/^[a-z0-9][a-z0-9_-]*$/.test(String(o.volume).trim())) { e.push(T.volume); }
      if (!/^\/[A-Za-z0-9_.\/-]*[A-Za-z0-9_.-][A-Za-z0-9_.\/-]*$/.test(String(o.cheminVolume).trim())) { e.push(T.chemin); }  // pas « / » seul
    }
    String(o.environnement).split("\n").forEach(function (l, i) {
      var t = l.trim();
      if (t !== "" && !/^[A-Za-z_][A-Za-z0-9_]*=.*$/.test(t)) { e.push(T.env(i + 1)); }
    });
    if (o.healthcheck && String(o.commandeSante).trim() === "") { e.push(T.sante); }
    return e;
  }

  function avertissements(o, langue) {
    var T = tx(langue);
    var a = [];
    if (String(o.portHote).trim() !== "" && o.exposition !== "local") { a.push(T.avTout); }
    if (lignesEnv(o).length) { a.push(T.avEnv); }
    if (lignesEnv(o).some(function (l) { var v = l.slice(l.indexOf("=") + 1); return !/^'.*'$/.test(v) && /\$|\s#/.test(v); })) { a.push(T.avDollar); }
    if (o.healthcheck) { a.push(T.avSante); }
    a.push(T.avVersion);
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

  function commandes(o, langue) {
    var T = tx(langue);
    var s = String(o.service).trim();
    return ["docker compose config", "docker compose up -d", "docker compose ps", "docker compose logs -f " + s, "",
            T.cMaj, "docker compose pull", "docker compose up -d", "",
            T.cDown, "docker compose down"].join("\n") + "\n";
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

    texte("service", T.lService, T.aService);
    texte("image", T.lImage, T.aImage);
    texte("tag", T.lTag, T.aTag);
    texte("portHote", T.lPortHote);
    texte("portConteneur", T.lPortConteneur);
    liste("exposition", T.lExposition, T.expositions);
    texte("volume", T.lVolume);
    texte("cheminVolume", T.lChemin);
    liste("redemarrage", T.lRedemarrage, T.redemarrages);
    zone("environnement", T.lEnv, T.aEnv);
    coche("healthcheck", T.lHealth);
    texte("commandeSante", T.lSante);

    var erreurs = el("div", "resultat erreur");
    erreurs.setAttribute("role", "status");  // lu par les lecteurs d'écran quand une erreur apparaît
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
      bloc2("compose.yaml", genererCompose(o));
      var env = genererEnv(o);
      if (env) { bloc2(T.hEnv, env); }
      bloc2(T.hCommandes, commandes(o, langue));
      var ul = el("ul", "note");
      avertissements(o, langue).forEach(function (m) { ul.appendChild(el("li", null, m)); });
      sortie.appendChild(ul);
    }

    rafraichir();
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      TXT: TXT, REDEMARRAGES: REDEMARRAGES, defauts: defauts, valider: valider, avertissements: avertissements,
      genererCompose: genererCompose, genererEnv: genererEnv, commandes: commandes, portValide: portValide,
      construireInterface: construireInterface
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
