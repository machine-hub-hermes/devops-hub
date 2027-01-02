// docker-ports.js : outil « Docker passe-t-il à travers mon pare-feu ? ». On colle la sortie de docker ps (ou docker compose ps)
// ou un compose.yaml ; l'outil liste chaque port publié, dit s'il est ouvert à tout le réseau malgré UFW et écrit la correction.
// Tourne entièrement dans le navigateur. Inséré par construire.py dans outils/docker-ports/ (fr) et en/tools/docker-ports/ (en).
// Même règle que le point dk_ports de l'audit mini-serveur : 0.0.0.0 et [::] = tout le réseau, 80 et 443 tolérés (proxy web).
// Test avec Node : node /home/machine/projet/outils/site/tester_ports.js
(function () {
  "use strict";

  var TXT = {
    fr: {
      vide: "Collez la sortie de docker ps (avec la colonne PORTS) ou le contenu de votre compose.yaml.",
      rien: "Aucun port publié trouvé. Collez la sortie complète de docker ps (colonne PORTS) ou un compose.yaml qui contient une clé ports:.",
      illisible: function (s, v) { return "Service " + s + " : port illisible « " + v + " » (ignoré)."; },
      cidr: "Le réseau local doit être écrit comme 192.168.1.0/24 (adresse, barre oblique, longueur du masque).",
      iface: "Le nom de l'interface réseau ne doit contenir que des lettres, chiffres, points, tirets (exemples : eth0, enp1s0).",
      verdicts: {
        reseau: "Ouvert à tout le réseau, UFW ne le bloque pas",
        web: "Ouvert à tout le réseau : normal pour un proxy web (80, 443)",
        ip: "Publié sur une seule adresse ; UFW ne s'applique pas",
        local: "Local seulement : OK",
        inconnu: "Adresse dans une variable : vérifiez votre fichier .env"
      },
      toutes: "toutes (IPv4 et IPv6)", toutes4: "toutes (IPv4)", toutes6: "toutes (IPv6)", aleatoire: "au hasard",
      resume: function (n, liste) {
        return n === 1 ? "1 port est ouvert à tout le réseau malgré le pare-feu : " + liste + "."
          : n + " ports sont ouverts à tout le réseau malgré le pare-feu : " + liste + ".";
      },
      resumeOk: "Aucun port ouvert à tout le réseau (hors 80 et 443). Docker ne passe pas à travers votre pare-feu.",
      formatPs: "Format reconnu : sortie de docker ps.", formatCompose: "Format reconnu : fichier compose.yaml.",
      colonnes: ["Conteneur ou service", "Adresse", "Port hôte → conteneur", "Verdict"],
      hCorr: "Correction : publier sur 127.0.0.1",
      cCompose: function (s) { return "# " + s + " : dans compose.yaml, sous ports:"; },
      cRun: "# ou, si le conteneur est lancé avec docker run :",
      cApres: "# Puis recréez les conteneurs et vérifiez :",
      hLan: "Si un service doit rester joignable depuis le réseau local",
      aLan: "Publier sur 127.0.0.1 le rend invisible depuis vos autres appareils. Pour garder l'accès en réseau local seulement, ajoutez ces règles dans la chaîne DOCKER-USER (Docker la lit avant ses propres règles) :",
      lCidr: "Votre réseau local", lIface: "Interface réseau du serveur (ip -br a)",
      cLan1: "# Refuse tout ce qui arrive de l'extérieur du réseau local vers les conteneurs",
      cLan2: "# À placer en premier : laisse passer les réponses aux connexions sortantes des conteneurs",
      cLan3: "# Contrôle",
      nLan: "Ces règles disparaissent au redémarrage : pour les garder, lancez-les depuis un service systemd démarré après docker.service.",
      nWeb: "Les ports 80 et 443 sont tolérés : c'est l'entrée normale d'un proxy web (Caddy, Nginx, Traefik). Vérifiez seulement qu'il s'agit bien de lui.",
      nIp: "Un port publié sur une adresse précise (par exemple celle du serveur sur votre réseau) n'est joignable que par cette adresse, mais UFW ne le filtre toujours pas.",
      nV6: "Docker publie aussi ce port en IPv6 ([::]). Publier sur 127.0.0.1 règle les deux à la fois ; les règles DOCKER-USER ci-dessus ne couvrent que l'IPv4 (iptables), pas l'IPv6 (ip6tables).",
      nHost: function (l) { return "network_mode: host (" + l + ") : Docker ne publie aucun port pour ce service, il écoute directement sur le serveur ; UFW s'applique donc normalement."; },
      nCompose: "Analyse d'un fichier : elle suppose les réglages de Docker par défaut. La sortie de docker ps montre ce qui tourne réellement.",
      nVar: "Une adresse écrite avec une variable (${...}) dépend de votre fichier .env : lancez docker compose config pour voir la valeur réelle.",
      lEntree: "Sortie de docker ps ou contenu de compose.yaml",
      aEntree: "Sur le serveur : docker ps (ou sudo docker ps). Rien n'est envoyé : l'analyse se fait dans votre navigateur.",
      bPs: "Exemple : docker ps", bCompose: "Exemple : compose.yaml", bEffacer: "Effacer",
      titre: "Vérifier les ports publiés par Docker",
      copier: "Copier", copie: " Copié.", copieKo: " Copie impossible : sélectionnez le texte à la main.",
      copieAbs: " Copie automatique indisponible : sélectionnez le texte à la main."
    },
    en: {
      vide: "Paste the output of docker ps (with the PORTS column) or the contents of your compose.yaml.",
      rien: "No published port found. Paste the full output of docker ps (PORTS column) or a compose.yaml that has a ports: key.",
      illisible: function (s, v) { return "Service " + s + ": unreadable port \"" + v + "\" (skipped)."; },
      cidr: "Write your local network like 192.168.1.0/24 (address, slash, prefix length).",
      iface: "The network interface name may only contain letters, digits, dots and dashes (examples: eth0, enp1s0).",
      verdicts: {
        reseau: "Open to the whole network, UFW does not block it",
        web: "Open to the whole network: expected for a web proxy (80, 443)",
        ip: "Published on a single address; UFW does not apply",
        local: "Localhost only: OK",
        inconnu: "Address set by a variable: check your .env file"
      },
      toutes: "all (IPv4 and IPv6)", toutes4: "all (IPv4)", toutes6: "all (IPv6)", aleatoire: "random",
      resume: function (n, liste) {
        return n === 1 ? "1 port is open to the whole network despite the firewall: " + liste + "."
          : n + " ports are open to the whole network despite the firewall: " + liste + ".";
      },
      resumeOk: "No port open to the whole network (apart from 80 and 443). Docker is not bypassing your firewall.",
      formatPs: "Detected format: docker ps output.", formatCompose: "Detected format: compose.yaml file.",
      colonnes: ["Container or service", "Address", "Host port → container", "Verdict"],
      hCorr: "Fix: publish on 127.0.0.1",
      cCompose: function (s) { return "# " + s + ": in compose.yaml, under ports:"; },
      cRun: "# or, if the container is started with docker run:",
      cApres: "# Then recreate the containers and check:",
      hLan: "If a service must stay reachable from your home network",
      aLan: "Publishing on 127.0.0.1 hides the service from your other devices. To keep it reachable from your home network only, add these rules to the DOCKER-USER chain (Docker reads it before its own rules):",
      lCidr: "Your home network", lIface: "Server network interface (ip -br a)",
      cLan1: "# Drop anything coming from outside the home network to the containers",
      cLan2: "# Must come first: lets through replies to connections the containers opened",
      cLan3: "# Check",
      nLan: "These rules are gone after a reboot: to keep them, run them from a systemd service that starts after docker.service.",
      nWeb: "Ports 80 and 443 are tolerated: that is how a web proxy (Caddy, Nginx, Traefik) takes traffic in. Just make sure it really is your proxy.",
      nIp: "A port published on one specific address (such as the server's address on your home network) can only be reached through that address, but UFW still does not filter it.",
      nV6: "Docker also publishes this port over IPv6 ([::]). Publishing on 127.0.0.1 fixes both at once; the DOCKER-USER rules above only cover IPv4 (iptables), not IPv6 (ip6tables).",
      nHost: function (l) { return "network_mode: host (" + l + "): Docker publishes no port for this service, it listens on the server directly, so UFW applies as usual."; },
      nCompose: "File analysis assumes Docker's default settings. The output of docker ps shows what is actually running.",
      nVar: "An address written as a variable (${...}) depends on your .env file: run docker compose config to see the real value.",
      lEntree: "Output of docker ps or contents of compose.yaml",
      aEntree: "On the server: docker ps (or sudo docker ps). Nothing is sent anywhere: the analysis runs in your browser.",
      bPs: "Example: docker ps", bCompose: "Example: compose.yaml", bEffacer: "Clear",
      titre: "Check the ports Docker publishes",
      copier: "Copy", copie: " Copied.", copieKo: " Couldn't copy: select the text by hand.",
      copieAbs: " Clipboard not available: select the text by hand."
    }
  };
  function tx(langue) { return TXT[langue === "en" ? "en" : "fr"]; }

  var EXEMPLE_PS = [
    "CONTAINER ID   IMAGE                           COMMAND                  CREATED      STATUS      PORTS                                                NAMES",
    "3f2a1b9c8d7e   jellyfin/jellyfin:10.10.3       \"/jellyfin/jellyfin\"     2 days ago   Up 2 days   0.0.0.0:8096->8096/tcp, [::]:8096->8096/tcp          jellyfin",
    "a1b2c3d4e5f6   postgres:16-alpine              \"docker-entrypoint.s…\"   2 days ago   Up 2 days   127.0.0.1:5432->5432/tcp                             db",
    "9e8d7c6b5a4f   caddy:2.8                       \"caddy run --config …\"   5 days ago   Up 5 days   0.0.0.0:80->80/tcp, 0.0.0.0:443->443/tcp, 443/udp    caddy",
    "b5a4f3e2d1c0   adguard/adguardhome:v0.107.55   \"/opt/adguardhome/Ad…\"   5 days ago   Up 5 days   0.0.0.0:53->53/udp, 0.0.0.0:3000->3000/tcp, 53/tcp   adguard"
  ].join("\n");
  var EXEMPLE_COMPOSE = [
    "services:",
    "  uptime-kuma:",
    "    image: louislam/uptime-kuma:1.23.16",
    "    ports:",
    "      - \"3001:3001\"",
    "  vaultwarden:",
    "    image: vaultwarden/server:1.32.7",
    "    ports:",
    "      - \"127.0.0.1:8081:80\"",
    "  homeassistant:",
    "    image: ghcr.io/home-assistant/home-assistant:2024.12",
    "    network_mode: host",
    "  db:",
    "    image: postgres:16-alpine",
    "    ports:",
    "      - target: 5432",
    "        published: 5432",
    "        protocol: tcp"
  ].join("\n");

  // ---------- lecture de docker ps ----------

  var RE_PORT_PS = /((?:\d{1,3}\.){3}\d{1,3}|\[[0-9a-fA-F:.]*\]|::):(\d+)(?:-(\d+))?->(\d+)(?:-(\d+))?\/(tcp|udp|sctp)/g;

  function nomLignePs(ligne) {
    // shortcut: colonnes devinées (séparées par 2 espaces ou plus, ou par |) ; un --format exotique peut donner un mauvais nom.
    var cols = ligne.indexOf("|") >= 0 ? ligne.split("|") : ligne.trim().split(/\s{2,}/);
    cols = cols.map(function (c) { return c.trim(); }).filter(function (c) { return c; });
    if (!cols.length) { return "?"; }
    var dernier = cols[cols.length - 1];
    // docker ps : NAMES en dernier ; docker compose ps et --format '{{.Names}} {{.Ports}}' : nom en premier, ports en dernier.
    return (/->|\/(tcp|udp|sctp)/.test(dernier) ? cols[0] : dernier).split(/\s+/)[0];
  }

  function lirePs(texte) {
    var entrees = [];
    texte.replace(/\r/g, "").split("\n").forEach(function (ligne) {
      var m, nom = null;
      RE_PORT_PS.lastIndex = 0;
      while ((m = RE_PORT_PS.exec(ligne)) !== null) {
        if (nom === null) { nom = nomLignePs(ligne); }
        entrees.push({
          nom: nom, ip: m[1], hote: m[2] + (m[3] ? "-" + m[3] : ""),
          conteneur: m[4] + (m[5] ? "-" + m[5] : ""), proto: m[6]
        });
      }
    });
    return { entrees: entrees, hote: [], illisibles: [] };
  }

  // ---------- lecture de compose.yaml ----------

  function sansGuillemets(s) {
    s = String(s).trim();
    if (s.length >= 2 && (s[0] === "\"" || s[0] === "'") && s[s.length - 1] === s[0]) { s = s.slice(1, -1); }
    return s.trim();
  }

  function sansCommentaire(ligne) {
    // « # » précédé d'un espace et hors guillemets = commentaire YAML.
    var i, q = null;
    for (i = 0; i < ligne.length; i++) {
      var c = ligne[i];
      if (q) { if (c === q) { q = null; } } else if (c === "\"" || c === "'") { q = c; } else if (c === "#" && (i === 0 || /\s/.test(ligne[i - 1]))) {
        return ligne.slice(0, i);
      }
    }
    return ligne;
  }

  // Lecteur YAML COMMUN : docker-compose-security.js le lit aussi (window.DockerPortsOutil.lireYaml), pas de deuxième analyseur.
  // Sous-ensemble de YAML qui suffit à compose : tableaux et listes en retrait (liste au même retrait que sa clé comprise),
  // [..] et {..} sur une ou plusieurs lignes, ancres &x, alias *x, clé de fusion <<, blocs | et >.
  // Les valeurs restent en texte brut, guillemets compris (sansGuillemets() pour les retirer). Ne lève jamais d'exception.
  // shortcut: pas d'échappements "\n", de clés complexes (?), de scalaires simples sur plusieurs lignes ni de 2e document ;
  // à revoir si un compose réel en a besoin (les lignes concernées sont signalées dans erreurs).
  function estTiret(t) { return t === "-" || /^-\s/.test(t); }
  function cleValeur(t) {
    var m = /^("(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|[^\s"'#[\]{},*&!|>-][^#]*?|-[^\s#][^#]*?)\s*:(?:\s+(.*))?$/.exec(t);
    return m ? [sansGuillemets(m[1]), m[2] === undefined ? "" : m[2].trim()] : null;
  }
  function ouverts(s) {  // crochets et accolades non refermés, hors guillemets
    var n = 0, q = null, i;
    for (i = 0; i < s.length; i++) {
      var c = s[i];
      if (q) { if (c === q) { q = null; } } else if (c === "\"" || c === "'") { q = c; } else if (c === "[" || c === "{") { n++; } else if (c === "]" || c === "}") { n--; }
    }
    return n;
  }

  function lireYaml(texte) {
    var brutes = String(texte || "").replace(/\r/g, "").split("\n"), lignes = [], erreurs = [], ancres = Object.create(null), i;
    for (i = 0; i < brutes.length; i++) {
      var ligne = sansCommentaire(brutes[i].replace(/^\t+/, function (x) { return x.replace(/\t/g, "  "); })).replace(/\s+$/, "");
      var t = ligne.trim();
      if (!t) { continue; }
      if (/^(---|\.\.\.)(\s|$)/.test(t)) { if (lignes.length) { break; } continue; }
      var l = { n: i + 1, ind: /^ */.exec(ligne)[0].length, t: t };
      var sansTirets = t.replace(/^(-\s+)+/, ""), col = l.ind + t.length - sansTirets.length;
      var kv = cleValeur(sansTirets), reste = kv ? kv[1] : sansTirets;
      reste = reste.replace(/^&\S+\s*/, "");
      if (/^[|>][+-]?\d*$/.test(reste)) {  // bloc | ou > : lignes suivantes plus à droite que la clé (ou que le tiret), gardées telles quelles
        var contenu = [], base = kv ? col : col - 1;
        while (i + 1 < brutes.length && (!brutes[i + 1].trim() || /^ */.exec(brutes[i + 1])[0].length > base)) { contenu.push(brutes[++i].trim()); }
        l.bloc = contenu.join(reste[0] === "|" ? "\n" : " ").trim();
      } else if (ouverts(reste) > 0) {  // [..] ou {..} sur plusieurs lignes : recollées en une
        while (i + 1 < brutes.length && ouverts(l.t) > 0) { l.t += " " + sansCommentaire(brutes[++i]).trim(); }
      }
      lignes.push(l);
    }
    var pos = 0;
    function erreur(l) { erreurs.push(l.n); }
    function flux(s) {
      var k = 0;
      function blancs() { while (k < s.length && /\s/.test(s[k])) { k++; } }
      function scalaire(stops, cle) {  // cle : une clé de {..} s'arrête aussi au « : » suivi d'un blanc, d'une virgule ou de la fin
        blancs();
        var d = k;
        if (s[k] === "\"" || s[k] === "'") {
          var q = s[k++];
          while (k < s.length && s[k] !== q) { k += s[k] === "\\" && q === "\"" ? 2 : 1; }
          k++;
          return s.slice(d, k);
        }
        while (k < s.length && stops.indexOf(s[k]) < 0 && !(cle && s[k] === ":" && /^[\s,}]?$/.test(s[k + 1] || ""))) { k++; }
        var v = s.slice(d, k).trim();
        return v[0] === "*" ? ancres[v.slice(1)] : v;
      }
      function val(stops) {
        blancs();
        var c = s[k];
        if (c === "[") {
          var a = [];
          k++;
          while (k < s.length) { blancs(); if (s[k] === "]") { k++; break; } a.push(val(",]")); blancs(); if (s[k] === ",") { k++; } else if (s[k] !== "]") { k++; } }
          return a;
        }
        if (c === "{") {
          var o = Object.create(null);
          k++;
          while (k < s.length) {
            blancs();
            if (s[k] === "}") { k++; break; }
            var cle = sansGuillemets(scalaire(",}", true));
            blancs();
            var v = null;
            if (s[k] === ":") { k++; v = val(",}"); }
            o[cle] = v;
            blancs();
            if (s[k] === ",") { k++; } else if (s[k] !== "}") { k++; }
          }
          return o;
        }
        return scalaire(stops);
      }
      return val("");
    }
    function valeur(reste, l, ind) {
      var ancre = null, m = /^&(\S+)\s*(.*)$/.exec(reste), v;
      if (m) { ancre = m[1]; reste = m[2]; }
      reste = reste.replace(/^!\S*\s*/, "");  // étiquettes !!str, !reset...
      if (reste === "") {
        var s = lignes[pos];
        v = s && s.ind > ind ? bloc(s.ind) : (s && s.ind === ind && estTiret(s.t) ? liste(ind) : null);
      } else if (reste[0] === "*") { v = ancres[reste.slice(1)]; } else if (reste[0] === "[" || reste[0] === "{") { v = flux(reste); } else if (/^[|>]/.test(reste) && l.bloc !== undefined) { v = l.bloc; } else { v = reste; }
      if (ancre) { ancres[ancre] = v; }
      return v === undefined ? null : v;
    }
    function bloc(ind) { return estTiret(lignes[pos].t) ? liste(ind) : carte(ind); }
    function carte(ind) {
      var o = Object.create(null), fusions = [];
      while (pos < lignes.length) {
        var l = lignes[pos];
        if (l.ind < ind) { break; }
        pos++;
        var kv = l.ind === ind && !estTiret(l.t) ? cleValeur(l.t) : null;
        if (!kv) { erreur(l); continue; }
        var v = valeur(kv[1], l, ind);
        if (kv[0] === "<<") { fusions.push(v); } else { o[kv[0]] = v; }
      }
      fusions.forEach(function (f) {  // les clés écrites gagnent ; entre sources fusionnées, la première gagne
        (Array.isArray(f) ? f : [f]).forEach(function (x) {
          if (x && typeof x === "object" && !Array.isArray(x)) { Object.keys(x).forEach(function (k) { if (!(k in o)) { o[k] = x[k]; } }); }
        });
      });
      return o;
    }
    function liste(ind) {
      var a = [];
      while (pos < lignes.length) {
        var l = lignes[pos];
        if (l.ind < ind || (l.ind === ind && !estTiret(l.t))) { break; }
        if (l.ind > ind) { erreur(l); pos++; continue; }
        var reste = l.t.replace(/^-\s*/, ""), col = ind + l.t.length - reste.length;
        if (reste === "") { pos++; var s = lignes[pos]; a.push(s && s.ind > ind ? bloc(s.ind) : null); continue; }
        if (estTiret(reste) || (cleValeur(reste) && !/^[[{*&]/.test(reste))) {  // « - clé: v » ou « - - x » : la suite commence à col
          l.ind = col; l.t = reste; a.push(bloc(col)); continue;
        }
        pos++;
        a.push(valeur(reste, l, ind));
      }
      return a;
    }
    var racine = null;
    if (lignes.length) {
      racine = bloc(Math.min.apply(null, lignes.map(function (x) { return x.ind; })));
      while (pos < lignes.length) { erreur(lignes[pos++]); }
    }
    return { racine: racine, erreurs: erreurs };
  }

  function estCarte(x) { return !!x && typeof x === "object" && !Array.isArray(x); }

  // Services d'un compose.yaml : { services: {nom: objet} ou null, erreurs: [numéros de lignes ignorées] }.
  function lireServices(texte) {
    var y = lireYaml(texte);
    return { services: estCarte(y.racine) && estCarte(y.racine.services) ? y.racine.services : null, erreurs: y.erreurs };
  }

  var RE_NUM = /^(\d+(-\d+)?|\$\{?[A-Za-z_][^}]*\}?)$/;

  // Syntaxe courte : "8080:80", "127.0.0.1:8080:80/udp", "[::1]:8080:80", "3000" (port hôte au hasard), "${IP}:8080:80".
  function lireCourt(service, brut) {
    var s = sansGuillemets(brut), proto = "tcp", ip = "", parts;
    var m = /\/(tcp|udp|sctp)$/.exec(s);
    if (m) { proto = m[1]; s = s.slice(0, -m[0].length); }
    if (s[0] === "[") {
      var f = s.indexOf("]");
      if (f < 0 || s[f + 1] !== ":") { return null; }
      ip = s.slice(0, f + 1); s = s.slice(f + 2);
      parts = s.split(":");
      if (parts.length !== 2) { return null; }
      parts.unshift(ip);
    } else {
      parts = s.split(/:(?![^{]*\})/);  // les « : » dans ${VAR:-defaut} ne séparent rien
    }
    var hote = "", conteneur;
    if (parts.length === 1) { conteneur = parts[0]; } else if (parts.length === 2) { hote = parts[0]; conteneur = parts[1]; } else if (parts.length === 3) {
      ip = parts[0]; hote = parts[1]; conteneur = parts[2];
    } else { return null; }
    if (!RE_NUM.test(conteneur) || (hote && !RE_NUM.test(hote))) { return null; }
    return { nom: service, ip: ip, hote: hote, conteneur: conteneur, proto: proto };
  }

  function lireLong(service, champs) {
    if (!champs.target || !RE_NUM.test(champs.target)) { return null; }
    var hote = champs.published || "";
    if (hote && !RE_NUM.test(hote)) { return null; }
    return { nom: service, ip: champs.host_ip || "", hote: hote, conteneur: champs.target, proto: champs.protocol || "tcp" };
  }

  function lireCompose(texte) {
    var res = { entrees: [], hote: [], illisibles: [] }, services = lireServices(texte).services || {};
    Object.keys(services).forEach(function (service) {
      var s = services[service];
      if (!estCarte(s)) { return; }
      (Array.isArray(s.ports) ? s.ports : []).forEach(function (x) {
        var e, brut;
        if (estCarte(x)) {
          var champs = {};
          Object.keys(x).forEach(function (k) { champs[k] = sansGuillemets(x[k] === null ? "" : x[k]); });
          e = lireLong(service, champs); brut = JSON.stringify(champs);
        } else { brut = String(x === null ? "" : x).trim(); e = lireCourt(service, brut); }
        if (e) { res.entrees.push(e); } else { res.illisibles.push([service, brut]); }
      });
      if (sansGuillemets(s.network_mode || "") === "host") { res.hote.push(service); }
    });
    return res;
  }

  // ---------- verdict ----------

  function detecter(texte) {
    if (/^\s*services\s*:\s*$/m.test(texte)) { return "compose"; }
    RE_PORT_PS.lastIndex = 0;
    return RE_PORT_PS.test(texte) ? "ps" : (/^\s*ports\s*:/m.test(texte) ? "compose" : "");
  }

  function toutes(ip) { return ip === "" || ip === "0.0.0.0" || ip === "::" || ip === "[::]"; }

  function classer(e) {
    if (e.ip.indexOf("$") >= 0) { return "inconnu"; }
    if (/^127\./.test(e.ip) || e.ip === "::1" || e.ip === "[::1]" || /^localhost$/i.test(e.ip)) { return "local"; }
    if (toutes(e.ip)) { return (e.hote === "80" || e.hote === "443") ? "web" : "reseau"; }
    return "ip";
  }

  // Regroupe IPv4 et IPv6 d'un même port (docker ps affiche les deux lignes) ; ordre d'arrivée conservé.
  function regrouper(entrees) {
    var cles = {}, liste = [];
    entrees.forEach(function (e) {
      var tout = toutes(e.ip);
      var k = [e.nom, tout ? "*" : e.ip, e.hote, e.conteneur, e.proto].join("|");
      if (!cles[k]) { cles[k] = { nom: e.nom, ips: [], hote: e.hote, conteneur: e.conteneur, proto: e.proto }; liste.push(cles[k]); }
      if (cles[k].ips.indexOf(e.ip) < 0) { cles[k].ips.push(e.ip); }
    });
    liste.forEach(function (g) { g.ip = g.ips[0]; g.verdict = classer(g); g.v6 = g.ips.some(function (i) { return i === "" || i === "::" || i === "[::]"; }); });
    return liste;
  }

  function analyser(texte, langue) {
    var T = tx(langue);
    texte = String(texte || "");
    if (!texte.trim()) { return { erreur: T.vide }; }
    var format = detecter(texte);
    var lu = format === "compose" ? lireCompose(texte) : lirePs(texte);
    var res = {
      format: format, ports: regrouper(lu.entrees), hote: lu.hote,
      illisibles: lu.illisibles.map(function (x) { return T.illisible(x[0], x[1]); })
    };
    if (!res.ports.length && !res.hote.length) { res.erreur = T.rien; }
    return res;
  }

  function libelleAdresse(g, T) {
    if (!toutes(g.ip)) { return g.ips.join(", "); }
    var v4 = g.ips.indexOf("0.0.0.0") >= 0, v6 = g.ips.indexOf("::") >= 0 || g.ips.indexOf("[::]") >= 0;
    if (g.ips.indexOf("") >= 0 || (v4 && v6)) { return T.toutes; }  // compose sans adresse : Docker publie en IPv4 et en IPv6
    return v6 ? T.toutes6 : T.toutes4;
  }

  function libellePorts(g, T) { return (g.hote || T.aleatoire) + " → " + g.conteneur + "/" + g.proto; }

  function resume(res, langue) {
    var T = tx(langue);
    var ouverts = res.ports.filter(function (g) { return g.verdict === "reseau"; });
    if (!ouverts.length) { return T.resumeOk; }
    return T.resume(ouverts.length, ouverts.map(function (g) { return g.nom + " (" + (g.hote || T.aleatoire) + ")"; }).join(", "));
  }

  // Un port publié sur une adresse précise est souvent voulu (réseau local) : simple note, pas de correction imposée.
  function aCorriger(res) { return res.ports.filter(function (g) { return g.verdict === "reseau"; }); }

  function portLocal(g) { return "127.0.0.1:" + g.hote + ":" + g.conteneur + (g.proto === "tcp" ? "" : "/" + g.proto); }

  function corrections(res, langue) {
    var T = tx(langue), l = [], derniers = null;
    var liste = aCorriger(res);
    if (!liste.length) { return ""; }
    liste.forEach(function (g) {
      var p = portLocal(g);
      if (derniers !== g.nom) { if (l.length) { l.push(""); } l.push(T.cCompose(g.nom)); derniers = g.nom; }
      l.push("      - \"" + p + "\"");
    });
    if (res.format === "ps") {
      l.push(""); l.push(T.cRun);
      liste.forEach(function (g) { l.push("docker run ... -p " + portLocal(g) + " ..."); });
    }
    l.push(""); l.push(T.cApres);
    l.push("docker compose up -d");
    l.push("docker ps --format '{{.Names}}  {{.Ports}}'");
    return l.join("\n") + "\n";
  }

  var RE_CIDR = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/;
  function cidrValide(c) {
    var m = RE_CIDR.exec(String(c).trim()), i;
    if (!m) { return false; }
    for (i = 1; i <= 4; i++) { if (parseInt(m[i], 10) > 255) { return false; } }
    return parseInt(m[5], 10) <= 32;
  }
  function ifaceValide(i) { return /^[A-Za-z0-9][A-Za-z0-9._-]{0,14}$/.test(String(i).trim()); }  // pas de « - » en tête : iptables le lirait comme une option

  function validerLan(cidr, iface, langue) {
    var T = tx(langue), e = [];
    if (!cidrValide(cidr)) { e.push(T.cidr); }
    if (!ifaceValide(iface)) { e.push(T.iface); }
    return e;
  }

  function reglesLan(cidr, iface, langue) {
    var T = tx(langue);
    return [T.cLan1, "sudo iptables -I DOCKER-USER -i " + String(iface).trim() + " ! -s " + String(cidr).trim() + " -j DROP",
      T.cLan2, "sudo iptables -I DOCKER-USER -m conntrack --ctstate RELATED,ESTABLISHED -j RETURN",
      T.cLan3, "sudo iptables -L DOCKER-USER -n --line-numbers"].join("\n") + "\n";
  }

  function notes(res, langue) {
    var T = tx(langue), n = [];
    var a = function (v) { return res.ports.some(function (g) { return g.verdict === v; }); };
    if (a("web")) { n.push(T.nWeb); }
    if (a("ip")) { n.push(T.nIp); }
    if (res.ports.some(function (g) { return g.verdict === "reseau" && g.v6; })) { n.push(T.nV6); }
    if (a("inconnu")) { n.push(T.nVar); }
    if (res.hote.length) { n.push(T.nHost(res.hote.join(", "))); }
    if (res.format === "compose") { n.push(T.nCompose); }
    return n.concat(res.illisibles);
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

  function blocCode(parent, texte, T) {
    var pre = document.createElement("pre"), code = document.createElement("code");
    code.textContent = texte; pre.appendChild(code); parent.appendChild(pre);
    var b = el("button", null, T.copier), etat = el("span", "note", "");
    b.type = "button";
    b.addEventListener("click", function () {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(texte).then(function () { etat.textContent = T.copie; }, function () { etat.textContent = T.copieKo; });
      } else { etat.textContent = T.copieAbs; }
    });
    parent.appendChild(b); parent.appendChild(etat);
  }

  function champ(parent, id, libelle, valeur) {
    var lab = el("label", null, libelle);
    lab.setAttribute("for", id);
    var c = document.createElement("input");
    c.type = "text"; c.id = id; c.value = valeur; c.autocomplete = "off";
    parent.appendChild(lab); parent.appendChild(c);
    return c;
  }

  function construireInterface(racine) {
    var langue = languePage(), T = tx(langue);
    racine.textContent = "";
    var bloc = el("div", "outil-bloc");
    bloc.appendChild(el("h2", null, T.titre));
    var lab = el("label", null, T.lEntree);
    lab.setAttribute("for", "dp-entree");
    var zone = document.createElement("textarea");
    zone.id = "dp-entree"; zone.rows = 9; zone.spellcheck = false; zone.value = EXEMPLE_PS;
    zone.style.width = "100%"; zone.style.fontFamily = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"; zone.setAttribute("wrap", "off");  // 16 px (CSS commun) : pas de zoom iPhone ; les colonnes de docker ps défilent au lieu de se replier
    bloc.appendChild(lab); bloc.appendChild(zone);
    bloc.appendChild(el("p", "note", T.aEntree));
    var ligne = el("div", "ligne");
    [[T.bPs, EXEMPLE_PS], [T.bCompose, EXEMPLE_COMPOSE], [T.bEffacer, ""]].forEach(function (x) {
      var b = el("button", null, x[0]);
      b.type = "button";
      b.addEventListener("click", function () { zone.value = x[1]; rafraichir(); });
      ligne.appendChild(b);
    });
    bloc.appendChild(ligne);
    var sortie = el("div", null);
    bloc.appendChild(sortie);
    racine.appendChild(bloc);
    var cidr = "192.168.1.0/24", iface = "eth0";

    function rafraichir() {
      var res = analyser(zone.value, langue);
      sortie.textContent = "";
      if (res.erreur) { sortie.appendChild(el("div", "resultat erreur", res.erreur)); return; }
      var ouverts = res.ports.some(function (g) { return g.verdict === "reseau"; });
      sortie.appendChild(el("div", ouverts ? "resultat erreur" : "resultat", resume(res, langue)));
      sortie.appendChild(el("p", "note", res.format === "compose" ? T.formatCompose : T.formatPs));
      if (res.ports.length) {
        var tab = el("div", "tableau"), t = document.createElement("table"), tete = document.createElement("tr");
        T.colonnes.forEach(function (c) { tete.appendChild(el("th", null, c)); });
        t.appendChild(tete);
        res.ports.forEach(function (g) {
          var tr = document.createElement("tr");
          [g.nom, libelleAdresse(g, T), libellePorts(g, T), T.verdicts[g.verdict]].forEach(function (c) { tr.appendChild(el("td", null, c)); });
          t.appendChild(tr);
        });
        tab.appendChild(t); sortie.appendChild(tab);
      }
      var corr = corrections(res, langue);
      if (corr) {
        sortie.appendChild(el("h3", null, T.hCorr));
        blocCode(sortie, corr, T);
        sortie.appendChild(el("h3", null, T.hLan));
        sortie.appendChild(el("p", null, T.aLan));
        var cC = champ(sortie, "dp-cidr", T.lCidr, cidr), cI = champ(sortie, "dp-iface", T.lIface, iface);
        var zoneLan = el("div", null);
        sortie.appendChild(zoneLan);
        var majLan = function () {
          cidr = cC.value; iface = cI.value;
          zoneLan.textContent = "";
          var e = validerLan(cidr, iface, langue);
          if (e.length) { e.forEach(function (m) { zoneLan.appendChild(el("div", "resultat erreur", m)); }); return; }
          blocCode(zoneLan, reglesLan(cidr, iface, langue), T);
          zoneLan.appendChild(el("p", "note", T.nLan));
        };
        cC.addEventListener("input", majLan); cI.addEventListener("input", majLan);
        majLan();
      }
      var n = notes(res, langue);
      if (n.length) {
        var ul = el("ul", "note");
        n.forEach(function (m) { ul.appendChild(el("li", null, m)); });
        sortie.appendChild(ul);
      }
    }
    zone.addEventListener("input", rafraichir);
    rafraichir();
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      TXT: TXT, EXEMPLE_PS: EXEMPLE_PS, EXEMPLE_COMPOSE: EXEMPLE_COMPOSE, lirePs: lirePs, lireCompose: lireCompose, lireCourt: lireCourt,
      detecter: detecter, classer: classer, analyser: analyser, resume: resume, corrections: corrections, notes: notes,
      reglesLan: reglesLan, validerLan: validerLan, libelleAdresse: libelleAdresse, construireInterface: construireInterface,
      lireYaml: lireYaml, lireServices: lireServices, sansGuillemets: sansGuillemets, portLocal: portLocal
    };
  }
  // la page docker-compose-security charge aussi ce fichier : elle lit le même lecteur YAML et la même règle des ports
  if (typeof window !== "undefined") {
    window.DockerPortsOutil = { lireYaml: lireYaml, lireServices: lireServices, sansGuillemets: sansGuillemets, analyser: analyser, portLocal: portLocal, libellePorts: libellePorts };
  }
  if (typeof document !== "undefined") {
    var demarrer = function () {
      var racine = document.getElementById("outil");
      if (racine && (racine.getAttribute("data-slug") || "docker-ports") === "docker-ports") { construireInterface(racine); }
    };
    if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", demarrer); } else { demarrer(); }
  }
}());
