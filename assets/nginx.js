// nginx.js : outil « générateur de reverse proxy Nginx » (bloc server, activation du site, HTTPS avec certbot).
// Tourne entièrement dans le navigateur. Inséré par construire.py dans les pages outils/nginx/ (fr) et en/tools/nginx/ (en).
// Langue : celle de la page (<html lang="en"> = anglais, sinon français). Une seule logique ; seuls les textes changent (TXT.fr / TXT.en).
// Test avec Node : node /home/machine/projet/outils/site/tester_outils2.js (fr) et node /home/machine/projet/outils/site/tester_en.js (en)
(function () {
  "use strict";

  var TXT = {
    fr: {
      domaine: "exemple.fr",
      eAucun: "Indiquez au moins un nom de domaine (exemple : exemple.fr). Séparez-en plusieurs par des espaces.",
      eDomaine: function (d) { return "Nom de domaine invalide : « " + d + " »."; },
      eHttps: function (d) { return "HTTPS demande un vrai nom de domaine avec un point (exemple : exemple.fr) : « " + d + " »."; },
      eHote: "L'adresse du service est invalide (exemple : 127.0.0.1 ou le nom d'un conteneur).",
      ePort: "Le port du service doit être un nombre entre 1 et 65535.",
      eTaille: "La taille maximale d'envoi s'écrit par exemple 100M, 2G ou reste vide (1M par défaut dans Nginx).",
      avHote: "Le service est sur une autre adresse que 127.0.0.1 : s'il écoute aussi sur le réseau, il reste joignable sans passer par Nginx. Faites-le écouter sur 127.0.0.1 si possible.",
      av502: function (hp) { return "Erreur 502 Bad Gateway : le service ne répond pas sur " + hp + ". Vérifiez qu'il tourne, avec sudo ss -tlnp."; },
      avCertbot: "Avant certbot : le nom de domaine doit pointer vers l'adresse IP publique de votre box, et les ports 80 et 443 doivent être redirigés vers ce serveur.",
      cHttps: "# HTTPS avec Let's Encrypt",
      copier: "Copier", copie: " Copié.", copieKo: " Copie impossible : sélectionnez le texte à la main.",
      copieAbs: " Copie automatique indisponible : sélectionnez le texte à la main.",
      titre: "Générer votre configuration Nginx",
      lDomaine: "Nom de domaine (plusieurs : séparés par des espaces)", aDomaine: "Exemple : exemple.fr www.exemple.fr",
      lHote: "Adresse du service à protéger", aHote: "127.0.0.1 si le service tourne sur le même serveur.",
      lPort: "Port du service", aPort: "Le port sur lequel votre application écoute (exemple : 8080).",
      lHttps: "Ajouter les commandes HTTPS (Let's Encrypt avec certbot)",
      lWebsocket: "L'application utilise des WebSocket (Home Assistant, Jellyfin, Nextcloud Talk...)",
      lTaille: "Taille maximale d'un envoi de fichier (facultatif)", aTaille: "Exemple : 100M. Vide = 1M, la valeur par défaut de Nginx.",
      hFichier: "Fichier /etc/nginx/sites-available/", hCommandes: "Commandes à lancer, dans cet ordre",
      noteFin: "Lancez toujours sudo nginx -t avant de recharger : si le test échoue, Nginx continue de tourner avec l'ancienne configuration."
    },
    en: {
      domaine: "example.com",
      eAucun: "Enter at least one domain name (example: example.com). Separate several with spaces.",
      eDomaine: function (d) { return "Invalid domain name: \"" + d + "\"."; },
      eHttps: function (d) { return "HTTPS needs a real domain name with a dot in it (example: example.com): \"" + d + "\"."; },
      eHote: "The service address is invalid (example: 127.0.0.1 or a container name).",
      ePort: "The service port must be a number between 1 and 65535.",
      eTaille: "Write the maximum upload size like 100M or 2G, or leave it empty (Nginx's default is 1M).",
      avHote: "The service is on an address other than 127.0.0.1: if it also listens on the network, it can be reached without going through Nginx. Make it listen on 127.0.0.1 if you can.",
      av502: function (hp) { return "502 Bad Gateway: the service isn't answering on " + hp + ". Check that it is running, with sudo ss -tlnp."; },
      avCertbot: "Before certbot: the domain name must point to your public IP address, and ports 80 and 443 must be forwarded to this server.",
      cHttps: "# HTTPS with Let's Encrypt",
      copier: "Copy", copie: " Copied.", copieKo: " Couldn't copy: select the text by hand.",
      copieAbs: " Clipboard not available: select the text by hand.",
      titre: "Generate your Nginx configuration",
      lDomaine: "Domain name (several: separate them with spaces)", aDomaine: "Example: example.com www.example.com",
      lHote: "Address of the service to put behind Nginx", aHote: "127.0.0.1 if the service runs on this same server.",
      lPort: "Service port", aPort: "The port your application listens on (example: 8080).",
      lHttps: "Add the HTTPS commands (Let's Encrypt with certbot)",
      lWebsocket: "The application uses WebSockets (Home Assistant, Jellyfin, Nextcloud Talk...)",
      lTaille: "Maximum upload size (optional)", aTaille: "Example: 100M. Empty = 1M, Nginx's default.",
      hFichier: "File /etc/nginx/sites-available/", hCommandes: "Commands to run, in this order",
      noteFin: "Always run sudo nginx -t before reloading: if the test fails, Nginx keeps running with the previous configuration."
    }
  };
  function tx(langue) { return TXT[langue === "en" ? "en" : "fr"]; }

  function defauts(langue) {
    return { domaine: tx(langue).domaine, hote: "127.0.0.1", port: "8080", https: true, websocket: false, tailleMax: "" };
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

  function valider(o, langue) {
    var T = tx(langue);
    var e = [];
    var ds = domaines(o);
    if (ds.length === 0) {
      e.push(T.eAucun);
    }
    ds.forEach(function (d) {
      if (!domaineValide(d)) { e.push(T.eDomaine(d)); }
      else if (o.https && (d.indexOf(".") < 0 || /^[\d.]+$/.test(d))) { e.push(T.eHttps(d)); }  // certbot --nginx : pas d'adresse IP
    });
    if (!hoteValide(o.hote)) { e.push(T.eHote); }
    if (!portValide(o.port)) { e.push(T.ePort); }
    var t = String(o.tailleMax).trim();
    if (t !== "" && (!/^\d+[kKmMgG]?$/.test(t) || parseInt(t, 10) < 1)) {
      e.push(T.eTaille);
    }
    return e;
  }

  function avertissements(o, langue) {
    var T = tx(langue);
    var a = [];
    var h = String(o.hote).trim();
    if (h !== "127.0.0.1" && h !== "localhost") {
      a.push(T.avHote);
    }
    a.push(T.av502(h + ":" + String(o.port).trim()));
    if (o.https) {
      a.push(T.avCertbot);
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

  function commandes(o, langue) {
    var ds = domaines(o);
    var nom = ds[0];
    var l = ["sudo apt install nginx",
             "sudo nano /etc/nginx/sites-available/" + nom,
             "sudo ln -s /etc/nginx/sites-available/" + nom + " /etc/nginx/sites-enabled/" + nom,
             "sudo nginx -t",
             "sudo systemctl reload nginx"];
    if (o.https) {
      l.push("");
      l.push(tx(langue).cHttps);
      l.push("sudo apt install certbot python3-certbot-nginx");
      l.push("sudo certbot --nginx " + ds.map(function (d) { return "-d " + d; }).join(" "));
      l.push("sudo certbot renew --dry-run");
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
    var d0 = defauts(langue);
    var champs = {};
    var bloc = el("div", "outil-bloc");
    bloc.appendChild(el("h2", null, T.titre));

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

    texte("domaine", T.lDomaine, T.aDomaine);
    texte("hote", T.lHote, T.aHote);
    texte("port", T.lPort, T.aPort);
    coche("https", T.lHttps);
    coche("websocket", T.lWebsocket);
    texte("tailleMax", T.lTaille, T.aTaille);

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
      bloc2(T.hFichier + domaines(o)[0], genererServer(o));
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
