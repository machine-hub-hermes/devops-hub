// nginx.js : outil « générateur de reverse proxy Nginx » (bloc server, activation du site, HTTPS avec certbot).
// Tourne entièrement dans le navigateur. Inséré par construire.py dans la page outils/nginx/ (élément #outil).
// Test avec Node (si installé) : node /home/machine/projet/outils/site/tester_outils2.js
(function () {
  "use strict";

  function defauts() {
    return { domaine: "exemple.fr", hote: "127.0.0.1", port: "8080", https: true, websocket: false, tailleMax: "" };
  }

  function domaines(o) {
    return String(o.domaine).split(/\s+/).filter(function (x) { return x !== ""; });
  }

  function portValide(p) {
    var t = String(p).trim();
    if (!/^\d{1,5}$/.test(t)) { return false; }
    var n = parseInt(t, 10);
    return n >= 1 && n <= 65535;
  }

  function domaineValide(d) {
    return /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*$/.test(d);
  }

  function hoteValide(h) {
    var t = String(h).trim();
    var m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(t);
    var i;
    if (m) {
      for (i = 1; i <= 4; i++) { if (parseInt(m[i], 10) > 255) { return false; } }
      return true;
    }
    return /^[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?$/.test(t);
  }

  function valider(o) {
    var e = [];
    var ds = domaines(o);
    if (ds.length === 0) {
      e.push("Indiquez au moins un nom de domaine (exemple : exemple.fr). Séparez-en plusieurs par des espaces.");
    }
    ds.forEach(function (d) {
      if (!domaineValide(d)) { e.push("Nom de domaine invalide : « " + d + " »."); }
      else if (o.https && d.indexOf(".") < 0) { e.push("HTTPS demande un vrai nom de domaine avec un point (exemple : exemple.fr) : « " + d + " »."); }
    });
    if (!hoteValide(o.hote)) { e.push("L'adresse du service est invalide (exemple : 127.0.0.1 ou le nom d'un conteneur)."); }
    if (!portValide(o.port)) { e.push("Le port du service doit être un nombre entre 1 et 65535."); }
    var t = String(o.tailleMax).trim();
    if (t !== "" && (!/^\d+[kKmMgG]?$/.test(t) || parseInt(t, 10) < 1)) {
      e.push("La taille maximale d'envoi s'écrit par exemple 100M, 2G ou reste vide (1M par défaut dans Nginx).");
    }
    return e;
  }

  function avertissements(o) {
    var a = [];
    var h = String(o.hote).trim();
    if (h !== "127.0.0.1" && h !== "localhost") {
      a.push("Le service est sur une autre adresse que 127.0.0.1 : s'il écoute aussi sur le réseau, il reste joignable sans passer par Nginx. Faites-le écouter sur 127.0.0.1 si possible.");
    }
    a.push("Erreur 502 Bad Gateway : le service ne répond pas sur " + h + ":" + String(o.port).trim() + ". Vérifiez qu'il tourne, avec sudo ss -tlnp.");
    if (o.https) {
      a.push("Avant certbot : le nom de domaine doit pointer vers l'adresse IP publique de votre box, et les ports 80 et 443 doivent être redirigés vers ce serveur.");
    }
    return a;
  }

  function genererServer(o) {
    var ds = domaines(o);
    var t = String(o.tailleMax).trim();
    var l = ["server {", "    listen 80;", "    listen [::]:80;", "    server_name " + ds.join(" ") + ";", ""];
    if (t !== "") {
      l.push("    client_max_body_size " + t + ";");
      l.push("");
    }
    l.push("    location / {");
    l.push("        proxy_pass http://" + String(o.hote).trim() + ":" + String(o.port).trim() + ";");
    l.push("        proxy_set_header Host $host;");
    l.push("        proxy_set_header X-Real-IP $remote_addr;");
    l.push("        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;");
    l.push("        proxy_set_header X-Forwarded-Proto $scheme;");
    if (o.websocket) {
      l.push("");
      l.push("        # WebSocket");
      l.push("        proxy_http_version 1.1;");
      l.push("        proxy_set_header Upgrade $http_upgrade;");
      l.push("        proxy_set_header Connection \"upgrade\";");
    }
    l.push("    }");
    l.push("}");
    return l.join("\n") + "\n";
  }

  function commandes(o) {
    var ds = domaines(o);
    var nom = ds[0];
    var l = ["sudo apt install nginx",
             "sudo nano /etc/nginx/sites-available/" + nom,
             "sudo ln -s /etc/nginx/sites-available/" + nom + " /etc/nginx/sites-enabled/" + nom,
             "sudo nginx -t",
             "sudo systemctl reload nginx"];
    if (o.https) {
      l.push("");
      l.push("# HTTPS avec Let's Encrypt");
      l.push("sudo apt install certbot python3-certbot-nginx");
      l.push("sudo certbot --nginx " + ds.map(function (d) { return "-d " + d; }).join(" "));
      l.push("sudo certbot renew --dry-run");
    }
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
    var d0 = defauts();
    var champs = {};
    var bloc = el("div", "outil-bloc");
    bloc.appendChild(el("h2", null, "Générer votre configuration Nginx"));

    function texte(cle, libelle, aide) {
      var d = el("div", "ligne");
      var lab = el("label", null, libelle);
      lab.setAttribute("for", "ng-" + cle);
      var inp = document.createElement("input");
      inp.type = "text"; inp.id = "ng-" + cle; inp.value = d0[cle]; inp.autocomplete = "off"; inp.spellcheck = false;
      inp.style.width = "100%";
      d.appendChild(lab);
      d.appendChild(inp);
      if (aide) { d.appendChild(el("span", "note", aide)); }
      bloc.appendChild(d);
      champs[cle] = inp;
      inp.addEventListener("input", rafraichir);
    }

    function coche(cle, libelle) {
      var d = el("div", "ligne");
      var lab = document.createElement("label");
      var c = document.createElement("input");
      c.type = "checkbox"; c.checked = d0[cle]; c.id = "ng-" + cle;
      lab.appendChild(c);
      lab.appendChild(document.createTextNode(" " + libelle));
      d.appendChild(lab);
      bloc.appendChild(d);
      champs[cle] = c;
      c.addEventListener("change", rafraichir);
    }

    texte("domaine", "Nom de domaine (plusieurs : séparés par des espaces)", "Exemple : exemple.fr www.exemple.fr");
    texte("hote", "Adresse du service à protéger", "127.0.0.1 si le service tourne sur le même serveur.");
    texte("port", "Port du service", "Le port sur lequel votre application écoute (exemple : 8080).");
    coche("https", "Ajouter les commandes HTTPS (Let's Encrypt avec certbot)");
    coche("websocket", "L'application utilise des WebSocket (Home Assistant, Jellyfin, Nextcloud Talk...)");
    texte("tailleMax", "Taille maximale d'un envoi de fichier (facultatif)", "Exemple : 100M. Vide = 1M, la valeur par défaut de Nginx.");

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
      bloc2("Fichier /etc/nginx/sites-available/" + domaines(o)[0], genererServer(o));
      bloc2("Commandes à lancer, dans cet ordre", commandes(o));
      var ul = el("ul", "note");
      avertissements(o).forEach(function (m) { ul.appendChild(el("li", null, m)); });
      sortie.appendChild(ul);
      sortie.appendChild(el("p", "note", "Lancez toujours sudo nginx -t avant de recharger : si le test échoue, Nginx continue de tourner avec l'ancienne configuration."));
    }

    rafraichir();
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      defauts: defauts, valider: valider, avertissements: avertissements, genererServer: genererServer, commandes: commandes,
      domaineValide: domaineValide, hoteValide: hoteValide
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
