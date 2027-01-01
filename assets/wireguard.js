// wireguard.js : outil « générateur de configuration WireGuard » (un serveur, 1 à 10 clients, clés créées dans le navigateur).
// Tourne entièrement dans le navigateur : les clés ne quittent jamais la page (aucune requête réseau dans ce fichier).
// Inséré par construire.py dans les pages outils/wireguard/ (fr) et en/tools/wireguard/ (en). Langue : celle de la page.
// Une seule logique ; seuls les textes changent (TXT.fr / TXT.en).
// Clés : WebCrypto X25519 si le navigateur la propose (generateKey + export JWK), sinon 32 octets de crypto.getRandomValues
// et la clé publique calculée par x25519() ci-dessous, transcription directe de l'échelle de Montgomery de la RFC 7748,
// section 5 (texte de l'IETF, libre de reprise ; vérifiée par les vecteurs officiels dans tester_wireguard.js).
// shortcut: x25519() en BigInt n'est pas à temps constant ; sans risque ici (calcul unique, dans le navigateur de la personne,
// aucun tiers ne mesure le temps), à remplacer par TweetNaCl (domaine public, audité par Cure53) si la clé servait en ligne.
// Test avec Node : node /home/machine/projet/outils/site/tester_wireguard.js
(function () {
  "use strict";

  // ---------- X25519 (RFC 7748, section 5) ----------
  var P = (1n << 255n) - 19n;
  function md(a) { var r = a % P; return r < 0n ? r + P : r; }
  function puiss(b, e) {
    var r = 1n;
    b = md(b);
    while (e > 0n) { if (e & 1n) { r = md(r * b); } b = md(b * b); e >>= 1n; }
    return r;
  }
  function lireLE(o) { var n = 0n, i; for (i = o.length - 1; i >= 0; i--) { n = (n << 8n) | BigInt(o[i]); } return n; }
  function ecrireLE(n) { var o = new Uint8Array(32), i; for (i = 0; i < 32; i++) { o[i] = Number(n & 255n); n >>= 8n; } return o; }
  function borner(k) {  // decodeScalar25519
    var c = Uint8Array.from(k);
    c[0] &= 248; c[31] &= 127; c[31] |= 64;
    return c;
  }
  function x25519(scalaire, u) {
    var k = lireLE(borner(scalaire));
    var uu = Uint8Array.from(u);
    uu[31] &= 127;  // decodeUCoordinate : bit de poids fort ignoré
    var x1 = md(lireLE(uu)), x2 = 1n, z2 = 0n, x3 = x1, z3 = 1n, swap = 0n, t, kt, A, AA, B, BB, E, C, D, DA, CB;
    for (t = 254; t >= 0; t--) {
      kt = (k >> BigInt(t)) & 1n;
      if (swap ^ kt) { A = x2; x2 = x3; x3 = A; A = z2; z2 = z3; z3 = A; }
      swap = kt;
      A = md(x2 + z2); AA = md(A * A); B = md(x2 - z2); BB = md(B * B); E = md(AA - BB);
      C = md(x3 + z3); D = md(x3 - z3); DA = md(D * A); CB = md(C * B);
      x3 = md((DA + CB) * (DA + CB)); z3 = md(x1 * md((DA - CB) * (DA - CB)));
      x2 = md(AA * BB); z2 = md(E * md(AA + 121665n * E));
    }
    if (swap) { x2 = x3; z2 = z3; }
    return ecrireLE(md(x2 * puiss(z2, P - 2n)));
  }
  var BASE = new Uint8Array(32); BASE[0] = 9;

  function b64(o) { var s = "", i; for (i = 0; i < o.length; i++) { s += String.fromCharCode(o[i]); } return btoa(s); }
  function deB64(s) {
    var t = atob(String(s).replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "") + "===".slice((String(s).replace(/=+$/, "").length + 3) % 4));
    var o = new Uint8Array(t.length), i;
    for (i = 0; i < t.length; i++) { o[i] = t.charCodeAt(i); }
    return o;
  }
  function clePublique(privB64) { return b64(x25519(deB64(privB64), BASE)); }

  function hasard(n) {
    var c = typeof crypto !== "undefined" ? crypto : null;
    if (!c || !c.getRandomValues) { throw new Error("alea"); }  // jamais de Math.random pour une clé
    return c.getRandomValues(new Uint8Array(n));
  }
  // Paire de clés en base64 standard, comme wg genkey / wg pubkey. Rend une promesse {prive, public, source}.
  function paireCles() {
    var s = typeof crypto !== "undefined" && crypto.subtle;
    var secours = function () {
      var prive = b64(borner(hasard(32)));  // bornée comme wg genkey
      return { prive: prive, public: clePublique(prive), source: "js" };
    };
    if (!s) { return Promise.resolve().then(secours); }
    return s.generateKey({ name: "X25519" }, true, ["deriveBits"]).then(function (p) {
      return s.exportKey("jwk", p.privateKey);
    }).then(function (j) {
      return { prive: b64(deB64(j.d)), public: b64(deB64(j.x)), source: "webcrypto" };
    }).catch(secours);
  }
  function clePartagee() { return b64(hasard(32)); }  // comme wg genpsk

  // Jeu complet : serveur + n clients (+ clé partagée par client). Garde les clés déjà créées quand n augmente.
  function completerCles(cles, n) {
    cles = cles || { serveur: null, clients: [] };
    var attente = [];
    if (!cles.serveur) { attente.push(paireCles().then(function (k) { cles.serveur = k; })); }
    var i;
    for (i = cles.clients.length; i < n; i++) {
      (function (j) {
        cles.clients[j] = null;
        attente.push(paireCles().then(function (k) { k.psk = clePartagee(); cles.clients[j] = k; }));
      }(i));
    }
    return Promise.all(attente).then(function () { return cles; });
  }

  // ---------- textes ----------
  var TXT = {
    fr: {
      eEndpoint: "Adresse publique du serveur : indiquez un nom de domaine (maison.duckdns.org) ou une adresse IP, sans espace ni « http:// ».",
      ePort: "Le port doit être un nombre entre 1 et 65535 (51820 par défaut).",
      eSousReseau: "Le sous-réseau du VPN doit s'écrire comme 10.8.0.0/24 : adresse de réseau, barre oblique, longueur de 16 à 30.",
      eHote: function (r) { return "Le sous-réseau du VPN doit commencer sur une adresse de réseau : vouliez-vous dire " + r + " ?"; },
      ePlace: function (n, max) { return "Ce sous-réseau n'a de place que pour " + max + " client(s) ; il en faut " + n + ". Prenez un masque plus court (/24)."; },
      eLan: "Le réseau de la maison doit s'écrire comme 192.168.1.0/24 (il sert au mode « seulement le réseau de la maison »).",
      eChevauche: "Le sous-réseau du VPN recouvre celui de la maison : choisissez-en un autre, par exemple 10.8.0.0/24.",
      eDns: "DNS : une ou plusieurs adresses IP séparées par des virgules (1.1.1.1, 9.9.9.9), ou rien.",
      eKeep: "PersistentKeepalive : un nombre de secondes entre 0 et 65535 (25 conseillé ; 0 ou vide pour ne pas l'écrire).",
      eNb: "Le nombre de clients va de 1 à 10.",
      eNom: function (n) { return "Nom de client « " + n + " » : 1 à 15 caractères parmi lettres, chiffres, _ = + . - (il devient le nom du fichier et de l'interface)."; },
      eDouble: function (n) { return "Deux clients portent le nom « " + n + " »."; },
      eIface: "Carte réseau du serveur : un nom comme eth0 ou enp1s0 (commande ip route, après « dev »).",
      aPrive: "Cette adresse est une adresse du réseau local : un client en 4G ou chez un ami ne la joindra pas. Mettez l'adresse publique de la box ou un nom DNS dynamique.",
      aCgnat: "100.64.x.x à 100.127.x.x : c'est une adresse de CGNAT (box partagée entre plusieurs abonnés). La redirection de port ne marchera pas ; voyez la section CGNAT plus bas.",
      aDnsVide: "Tout le trafic passe par le VPN mais aucun DNS n'est donné : le téléphone risque d'interroger un DNS injoignable. Mettez 1.1.1.1 ou l'adresse de votre Pi-hole.",
      aIpv6: "::/0 envoie aussi l'IPv6 dans le tunnel : sans IPv6 côté serveur, il est bloqué plutôt que de fuir hors du VPN. C'est voulu.",
      aCles: "Les fichiers clients contiennent une clé privée : ne les envoyez pas par e-mail ni par messagerie, supprimez-les du téléchargement une fois importés.",
      aRedir: function (port) { return "Sur la box : redirigez le port " + port + " en UDP vers l'adresse locale du serveur (réservez-lui une adresse fixe dans le DHCP)."; },
      titre: "Générer votre configuration WireGuard",
      lEndpoint: "Adresse publique du serveur (IP ou nom de domaine)", phEndpoint: "maison.duckdns.org",
      lPort: "Port UDP", lSous: "Sous-réseau du VPN", lNb: "Nombre de clients",
      lNoms: "Noms des clients (facultatif, séparés par des virgules)", phNoms: "telephone, portable, tablette",
      lMode: "Ce qui passe par le VPN (AllowedIPs)",
      modes: [["tout", "Tout le trafic, via la maison"], ["maison", "Seulement le réseau de la maison"]],
      lLan: "Réseau de la maison", aLan: "Sert au mode « seulement le réseau de la maison ». Commande ip a sur le serveur : 192.168.1.50/24 correspond au réseau 192.168.1.0/24.",
      lDns: "DNS des clients (facultatif)", lKeep: "PersistentKeepalive (secondes)",
      aKeep: "25 garde le tunnel ouvert derrière une box ou un réseau mobile ; 0 ou vide si le client n'a jamais besoin d'être joint.",
      lIface: "Carte réseau du serveur (pour le NAT)", lPsk: " Ajouter une clé partagée par client (PresharedKey, couche de sécurité en plus)",
      nouvelles: "Nouvelles clés", enCours: "Création des clés…",
      sourceWeb: "Clés créées par WebCrypto (X25519) de votre navigateur. Rien n'est envoyé : la page fonctionne même hors ligne.",
      sourceJs: "Votre navigateur ne propose pas X25519 dans WebCrypto : clés créées par le code de cette page (RFC 7748) avec le générateur aléatoire du navigateur. Rien n'est envoyé.",
      eAlea: "Votre navigateur ne fournit pas de générateur aléatoire sûr (crypto.getRandomValues) : aucune clé n'a été créée. Utilisez wg genkey sur le serveur.",
      hServeur: "Fichier du serveur : /etc/wireguard/wg0.conf", hClient: function (n) { return "Client « " + n + " » : " + n + ".conf"; },
      hCommandes: "Commandes d'installation sur le serveur (Debian, Ubuntu)",
      telecharger: function (f) { return "Télécharger " + f; },
      copier: "Copier", copie: " Copié.", copieKo: " Copie impossible : sélectionnez le texte à la main.",
      copieAbs: " Copie automatique indisponible : sélectionnez le texte à la main.",
      cServeur: "# Serveur WireGuard. Fichier : /etc/wireguard/wg0.conf (chmod 600)",
      cNat: "# NAT : les clients sortent par la carte réseau du serveur",
      cClientFichier: function (n) { return "# Client " + n + ". Importer dans l'application WireGuard ou copier dans /etc/wireguard/" + n + ".conf"; },
      cMode: function (m) { return m === "tout" ? "# Tout le trafic passe par le VPN" : "# Seuls le VPN et le réseau de la maison passent par le tunnel"; },
      cInstall: "# 1. Installer WireGuard (iptables sert au NAT, qrencode aux QR codes)",
      cForward: "# 2. Laisser le serveur faire passer les paquets des clients",
      cFichier: "# 3. Coller le contenu de wg0.conf ci-dessus, puis protéger le fichier",
      cUfw: "# 4. Pare-feu UFW : ouvrir le port du VPN et laisser passer le trafic des clients",
      cDemarrer: "# 5. Démarrer maintenant et à chaque démarrage, puis vérifier",
      cQr: "# 6. Téléphone : afficher un QR code à scanner dans l'application WireGuard",
      cLinux: "# Client Linux : copier le fichier puis",
      cAjout: "# Ajouter un client plus tard sans couper les autres : modifier wg0.conf, puis",
      hCgnat: "Avant de tester : redirection de port et CGNAT",
      cgnat: [
        "Depuis l'extérieur, la box doit laisser entrer le port UDP choisi : créez une redirection (NAT/PAT) vers l'adresse locale du serveur.",
        "CGNAT : comparez l'adresse « WAN » affichée par la box avec votre adresse publique vue par un site comme ifconfig.me. Si elles diffèrent, ou si la box affiche 100.64.x.x à 100.127.x.x, vous êtes derrière un CGNAT et aucune redirection ne marchera. Solutions : demander une IPv4 publique à votre opérateur (souvent gratuit, parfois appelé « IP fullstack »), passer par l'IPv6, ou par un relais (petit serveur loué, Tailscale).",
        "Adresse publique qui change : utilisez un nom DNS dynamique (DuckDNS, celui de la box) dans le champ ci-dessus."
      ],
      test: "Test : coupez le Wi-Fi du téléphone, activez le tunnel, puis sudo wg show sur le serveur : une ligne « latest handshake » doit apparaître."
    },
    en: {
      eEndpoint: "Server public address: enter a domain name (home.duckdns.org) or an IP address, with no spaces and no \"http://\".",
      ePort: "The port must be a number between 1 and 65535 (51820 by default).",
      eSousReseau: "Write the VPN subnet like 10.8.0.0/24: network address, slash, prefix length from 16 to 30.",
      eHote: function (r) { return "The VPN subnet must start on a network address: did you mean " + r + "?"; },
      ePlace: function (n, max) { return "This subnet only has room for " + max + " client(s); you need " + n + ". Use a shorter prefix (/24)."; },
      eLan: "Write your home network like 192.168.1.0/24 (used by the \"home network only\" mode).",
      eChevauche: "The VPN subnet overlaps your home network: pick another one, for example 10.8.0.0/24.",
      eDns: "DNS: one or more IP addresses separated by commas (1.1.1.1, 9.9.9.9), or leave it empty.",
      eKeep: "PersistentKeepalive: a number of seconds between 0 and 65535 (25 recommended; 0 or empty to leave it out).",
      eNb: "The number of clients goes from 1 to 10.",
      eNom: function (n) { return "Client name \"" + n + "\": 1 to 15 characters among letters, digits, _ = + . - (it becomes the file and interface name)."; },
      eDouble: function (n) { return "Two clients are named \"" + n + "\"."; },
      eIface: "Server network interface: a name such as eth0 or enp1s0 (run ip route and read the word after \"dev\").",
      aPrive: "This is a local network address: a client on 4G or at a friend's place won't reach it. Use your router's public address or a dynamic DNS name.",
      aCgnat: "100.64.x.x to 100.127.x.x is a CGNAT address (one public IP shared by several customers). Port forwarding won't work; see the CGNAT section below.",
      aDnsVide: "All traffic goes through the VPN but no DNS is set: the phone may keep asking a DNS server it can no longer reach. Set 1.1.1.1 or your Pi-hole address.",
      aIpv6: "::/0 sends IPv6 into the tunnel too: if the server has no IPv6, it is blocked instead of leaking outside the VPN. That is on purpose.",
      aCles: "Client files contain a private key: don't send them by email or chat, and delete the downloads once they are imported.",
      aRedir: function (port) { return "On your router: forward UDP port " + port + " to the server's local address (give the server a fixed DHCP reservation)."; },
      titre: "Generate your WireGuard configuration",
      lEndpoint: "Server public address (IP or domain name)", phEndpoint: "home.duckdns.org",
      lPort: "UDP port", lSous: "VPN subnet", lNb: "Number of clients",
      lNoms: "Client names (optional, comma-separated)", phNoms: "phone, laptop, tablet",
      lMode: "What goes through the VPN (AllowedIPs)",
      modes: [["tout", "All traffic, through home"], ["maison", "Home network only"]],
      lLan: "Home network", aLan: "Used by the \"home network only\" mode. Run ip a on the server: 192.168.1.50/24 means the network is 192.168.1.0/24.",
      lDns: "Client DNS (optional)", lKeep: "PersistentKeepalive (seconds)",
      aKeep: "25 keeps the tunnel open behind a router or mobile network; 0 or empty if the client never needs to be reached.",
      lIface: "Server network interface (for NAT)", lPsk: " Add a preshared key per client (PresharedKey, an extra security layer)",
      nouvelles: "New keys", enCours: "Creating keys…",
      sourceWeb: "Keys created by your browser's WebCrypto (X25519). Nothing is sent: the page even works offline.",
      sourceJs: "Your browser doesn't offer X25519 in WebCrypto: keys created by this page's own code (RFC 7748) with the browser's random generator. Nothing is sent.",
      eAlea: "Your browser has no secure random generator (crypto.getRandomValues): no key was created. Use wg genkey on the server.",
      hServeur: "Server file: /etc/wireguard/wg0.conf", hClient: function (n) { return "Client \"" + n + "\": " + n + ".conf"; },
      hCommandes: "Install commands on the server (Debian, Ubuntu)",
      telecharger: function (f) { return "Download " + f; },
      copier: "Copy", copie: " Copied.", copieKo: " Couldn't copy: select the text by hand.",
      copieAbs: " Clipboard not available: select the text by hand.",
      cServeur: "# WireGuard server. File: /etc/wireguard/wg0.conf (chmod 600)",
      cNat: "# NAT: clients go out through the server's network interface",
      cClientFichier: function (n) { return "# Client " + n + ". Import into the WireGuard app or copy to /etc/wireguard/" + n + ".conf"; },
      cMode: function (m) { return m === "tout" ? "# All traffic goes through the VPN" : "# Only the VPN and the home network go through the tunnel"; },
      cInstall: "# 1. Install WireGuard (iptables for NAT, qrencode for QR codes)",
      cForward: "# 2. Let the server forward the clients' packets",
      cFichier: "# 3. Paste the wg0.conf content above, then protect the file",
      cUfw: "# 4. UFW firewall: open the VPN port and let client traffic through",
      cDemarrer: "# 5. Start now and at every boot, then check",
      cQr: "# 6. Phone: show a QR code to scan in the WireGuard app",
      cLinux: "# Linux client: copy the file, then",
      cAjout: "# Add a client later without dropping the others: edit wg0.conf, then",
      hCgnat: "Before you test: port forwarding and CGNAT",
      cgnat: [
        "From outside, your router must let the chosen UDP port in: create a port forward (NAT/PAT) to the server's local address.",
        "CGNAT: compare the WAN address shown by your router with your public address as seen by a site like ifconfig.me. If they differ, or if the router shows 100.64.x.x to 100.127.x.x, you are behind CGNAT and no port forward will work. Fixes: ask your ISP for a public IPv4 (often free), use IPv6, or go through a relay (small rented server, Tailscale).",
        "Public address that changes: use a dynamic DNS name (DuckDNS, or your router's) in the field above."
      ],
      test: "Test: turn off the phone's Wi-Fi, enable the tunnel, then run sudo wg show on the server: a \"latest handshake\" line should appear."
    }
  };
  function tx(langue) { return TXT[langue === "en" ? "en" : "fr"]; }

  function defauts() {
    return {
      endpoint: "vpn.example.com", port: "51820", sousReseau: "10.8.0.0/24", nb: 2, noms: "", mode: "tout", lan: "192.168.1.0/24",
      dns: "1.1.1.1", keepalive: "25", iface: "eth0", psk: true
    };
  }

  // ---------- adresses ----------
  function ipv4(s) {
    var m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(String(s).trim());
    if (!m) { return null; }
    var n = 0, i, v;
    for (i = 1; i <= 4; i++) { v = parseInt(m[i], 10); if (v > 255) { return null; } n = n * 256 + v; }
    return n;
  }
  function ipTexte(n) { return [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join("."); }
  function cidr(s) {  // {reseau, longueur, hoteNonNul} ou null
    var m = /^([\d.]+)\/(\d{1,2})$/.exec(String(s).trim());
    if (!m) { return null; }
    var ip = ipv4(m[1]), l = parseInt(m[2], 10);
    if (ip === null || l > 32) { return null; }
    var masque = l === 0 ? 0 : (0xFFFFFFFF << (32 - l)) >>> 0;
    var reseau = (ip & masque) >>> 0;
    return { reseau: reseau, longueur: l, ip: ip, taille: Math.pow(2, 32 - l) };
  }
  function chevauche(a, b) {
    return a.reseau < b.reseau + b.taille && b.reseau < a.reseau + a.taille;
  }
  function ipv6(s) { return /^[0-9a-f:]+$/i.test(s) && s.indexOf(":") >= 0 && s.split(":").length <= 8; }
  function nomHote(s) { return /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/i.test(s); }
  function entier(s, min, max) {
    var t = String(s).trim();
    if (!/^\d{1,5}$/.test(t)) { return null; }
    var n = parseInt(t, 10);
    return n >= min && n <= max ? n : null;
  }
  function listeDns(s) { return String(s).split(",").map(function (x) { return x.trim(); }).filter(function (x) { return x; }); }
  function nomsClients(o) {
    var donnes = String(o.noms).split(",").map(function (x) { return x.trim(); });
    var r = [], i;
    for (i = 0; i < o.nb; i++) { r.push(donnes[i] || "client" + (i + 1)); }
    return r;
  }

  function valider(o, langue) {
    var T = tx(langue);
    var e = [];
    var ep = String(o.endpoint).trim();
    if (!ep || !(ipv4(ep) !== null || ipv6(ep) || (nomHote(ep) && !/^[\d.]+$/.test(ep)))) { e.push(T.eEndpoint); }
    if (entier(o.port, 1, 65535) === null) { e.push(T.ePort); }
    var nb = typeof o.nb === "number" ? o.nb : entier(o.nb, 1, 10);
    if (!(nb >= 1 && nb <= 10) || Math.floor(nb) !== nb) { e.push(T.eNb); nb = 0; }
    var s = cidr(o.sousReseau);
    if (!s || s.longueur < 16 || s.longueur > 30) {
      e.push(T.eSousReseau);
    } else if (s.ip !== s.reseau) {
      e.push(T.eHote(ipTexte(s.reseau) + "/" + s.longueur));
    } else if (nb && s.taille - 3 < nb) {
      e.push(T.ePlace(nb, s.taille - 3));  // moins l'adresse de réseau, de diffusion et celle du serveur
    }
    if (o.mode === "maison") {
      var l = cidr(o.lan);
      if (!l || l.longueur < 8) { e.push(T.eLan); } else if (s && s.longueur >= 16 && chevauche(s, l)) { e.push(T.eChevauche); }
    }
    if (listeDns(o.dns).some(function (d) { return ipv4(d) === null && !ipv6(d); })) { e.push(T.eDns); }
    if (String(o.keepalive).trim() !== "" && entier(o.keepalive, 0, 65535) === null) { e.push(T.eKeep); }
    if (!/^[a-zA-Z0-9_.-]{1,15}$/.test(String(o.iface).trim())) { e.push(T.eIface); }
    if (nb) {
      var vus = {};
      nomsClients(o).forEach(function (n) {
        if (!/^[a-zA-Z0-9_=+.-]{1,15}$/.test(n)) { e.push(T.eNom(n)); } else if (vus[n]) { e.push(T.eDouble(n)); }
        vus[n] = true;
      });
    }
    return e;
  }

  function avertissements(o, langue) {
    var T = tx(langue);
    var a = [];
    var ip = ipv4(String(o.endpoint).trim());
    if (ip !== null) {
      if ((ip >>> 24) === 10 || (ip >>> 16) === 0xC0A8 || (ip >>> 20) === 0xAC1 || (ip >>> 24) === 127) { a.push(T.aPrive); }
      if ((ip >>> 22) === 401) { a.push(T.aCgnat); }  // 100.64.0.0/10 : 100 * 4 + 64 / 64
    }
    if (o.mode === "tout" && !listeDns(o.dns).length) { a.push(T.aDnsVide); }
    if (o.mode === "tout") { a.push(T.aIpv6); }
    a.push(T.aRedir(entier(o.port, 1, 65535)));
    a.push(T.aCles);
    return a;
  }

  // ---------- fichiers ----------
  function allowedIps(o) {
    if (o.mode === "tout") { return "0.0.0.0/0, ::/0"; }
    var s = cidr(o.sousReseau), l = cidr(o.lan);
    return ipTexte(s.reseau) + "/" + s.longueur + ", " + ipTexte(l.reseau) + "/" + l.longueur;
  }

  // cles = {serveur: {prive, public}, clients: [{prive, public, psk}]} ; o déjà validé. Rend {serveur, clients: [{nom, fichier, texte}]}.
  function genererFichiers(o, cles, langue) {
    var T = tx(langue);
    var s = cidr(o.sousReseau);
    var port = entier(o.port, 1, 65535);
    var iface = String(o.iface).trim();
    var ep = String(o.endpoint).trim();
    var endpoint = (ipv6(ep) ? "[" + ep + "]" : ep) + ":" + port;
    var dns = listeDns(o.dns);
    var keep = String(o.keepalive).trim() === "" ? 0 : entier(o.keepalive, 0, 65535);
    var noms = nomsClients(o);
    var srv = [T.cServeur, "[Interface]", "Address = " + ipTexte(s.reseau + 1) + "/" + s.longueur, "ListenPort = " + port,
      "PrivateKey = " + cles.serveur.prive, T.cNat,
      "PostUp = iptables -A FORWARD -i %i -j ACCEPT; iptables -A FORWARD -o %i -j ACCEPT; iptables -t nat -A POSTROUTING -o " + iface + " -j MASQUERADE",
      "PostDown = iptables -D FORWARD -i %i -j ACCEPT; iptables -D FORWARD -o %i -j ACCEPT; iptables -t nat -D POSTROUTING -o " + iface + " -j MASQUERADE"];
    var clients = noms.map(function (nom, i) {
      var c = cles.clients[i];
      var adresse = ipTexte(s.reseau + 2 + i);
      srv.push("", "[Peer]", "# " + nom, "PublicKey = " + c.public);
      if (o.psk) { srv.push("PresharedKey = " + c.psk); }
      srv.push("AllowedIPs = " + adresse + "/32");
      var l = [T.cClientFichier(nom), "[Interface]", "PrivateKey = " + c.prive, "Address = " + adresse + "/32"];
      if (dns.length) { l.push("DNS = " + dns.join(", ")); }
      l.push("", "[Peer]", "PublicKey = " + cles.serveur.public);
      if (o.psk) { l.push("PresharedKey = " + c.psk); }
      l.push("Endpoint = " + endpoint, T.cMode(o.mode), "AllowedIPs = " + allowedIps(o));
      if (keep) { l.push("PersistentKeepalive = " + keep); }
      return { nom: nom, fichier: nom + ".conf", texte: l.join("\n") + "\n" };
    });
    return { serveur: srv.join("\n") + "\n", clients: clients };
  }

  function genererCommandes(o, langue) {
    var T = tx(langue);
    var port = entier(o.port, 1, 65535);
    var iface = String(o.iface).trim();
    var premier = nomsClients(o)[0];
    return [T.cInstall, "sudo apt update && sudo apt install wireguard iptables qrencode", "",
      T.cForward, "echo 'net.ipv4.ip_forward=1' | sudo tee /etc/sysctl.d/99-wireguard.conf", "sudo sysctl --system", "",
      T.cFichier, "sudo nano /etc/wireguard/wg0.conf", "sudo chmod 600 /etc/wireguard/wg0.conf", "",
      T.cUfw, "sudo ufw allow " + port + "/udp", "sudo ufw route allow in on wg0 out on " + iface, "",
      T.cDemarrer, "sudo systemctl enable --now wg-quick@wg0", "sudo wg show", "",
      T.cQr, "qrencode -t ansiutf8 < " + premier + ".conf", "",
      T.cLinux, "sudo cp " + premier + ".conf /etc/wireguard/ && sudo wg-quick up " + premier, "",
      T.cAjout, "sudo bash -c 'wg syncconf wg0 <(wg-quick strip wg0)'"].join("\n") + "\n";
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
    var b = el("button", null, T.copier);
    b.type = "button";
    var etat = el("span", "note", "");
    b.addEventListener("click", function () {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(getTexte()).then(function () { etat.textContent = T.copie; }, function () { etat.textContent = T.copieKo; });
      } else { etat.textContent = T.copieAbs; }
    });
    return [b, etat];
  }
  function boutonTelecharger(nomFichier, texte, T) {
    var b = el("button", null, T.telecharger(nomFichier));
    b.type = "button";
    b.addEventListener("click", function () {
      var url = URL.createObjectURL(new Blob([texte], { type: "text/plain" }));
      var a = document.createElement("a");
      a.href = url; a.download = nomFichier;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });
    return b;
  }
  function blocCode(titre, texte, nomFichier, T) {
    var d = el("div", null);
    d.appendChild(el("h3", null, titre));
    var pre = document.createElement("pre");
    pre.appendChild(el("code", null, texte));
    d.appendChild(pre);
    var ligne = el("div", "ligne");
    if (nomFichier) { ligne.appendChild(boutonTelecharger(nomFichier, texte, T)); ligne.appendChild(document.createTextNode(" ")); }
    boutonCopier(function () { return texte; }, T).forEach(function (x) { ligne.appendChild(x); });
    d.appendChild(ligne);
    return d;
  }
  function champ(bloc, id, etiquette, valeur, aide, ph) {
    var lab = el("label", null, etiquette);
    lab.setAttribute("for", id);
    var c = document.createElement("input");
    c.type = "text"; c.id = id; c.value = valeur; c.autocomplete = "off"; c.spellcheck = false;
    if (ph) { c.placeholder = ph; }
    bloc.appendChild(lab); bloc.appendChild(c);
    if (aide) { bloc.appendChild(el("p", "note", aide)); }
    return c;
  }
  function liste(bloc, id, etiquette, options, valeur) {
    var lab = el("label", null, etiquette);
    lab.setAttribute("for", id);
    var sel = document.createElement("select");
    sel.id = id;
    options.forEach(function (o) { var op = document.createElement("option"); op.value = o[0]; op.textContent = o[1]; sel.appendChild(op); });
    sel.value = valeur;
    bloc.appendChild(lab); bloc.appendChild(sel);
    return sel;
  }

  function construireInterface(racine) {
    var langue = languePage();
    var T = tx(langue);
    var d0 = defauts();
    racine.textContent = "";
    var bloc = el("div", "outil-bloc");
    bloc.appendChild(el("h2", null, T.titre));
    var cEp = champ(bloc, "wg-endpoint", T.lEndpoint, d0.endpoint, null, T.phEndpoint);
    var cPort = champ(bloc, "wg-port", T.lPort, d0.port);
    var cSous = champ(bloc, "wg-sous-reseau", T.lSous, d0.sousReseau);
    var nbs = [], i;
    for (i = 1; i <= 10; i++) { nbs.push([String(i), String(i)]); }
    var cNb = liste(bloc, "wg-nb", T.lNb, nbs, String(d0.nb));
    var cNoms = champ(bloc, "wg-noms", T.lNoms, d0.noms, null, T.phNoms);
    var cMode = liste(bloc, "wg-mode", T.lMode, T.modes, d0.mode);
    var cLan = champ(bloc, "wg-lan", T.lLan, d0.lan, T.aLan);
    var cDns = champ(bloc, "wg-dns", T.lDns, d0.dns);
    var cKeep = champ(bloc, "wg-keepalive", T.lKeep, d0.keepalive, T.aKeep);
    var cIface = champ(bloc, "wg-iface", T.lIface, d0.iface);
    var lignePsk = el("div", "ligne");
    var labPsk = document.createElement("label");
    var cPsk = document.createElement("input");
    cPsk.type = "checkbox"; cPsk.checked = d0.psk;
    labPsk.appendChild(cPsk); labPsk.appendChild(document.createTextNode(T.lPsk));
    lignePsk.appendChild(labPsk);
    bloc.appendChild(lignePsk);
    var ligneCles = el("div", "ligne");
    var bNouv = el("button", null, T.nouvelles);
    bNouv.type = "button";
    var source = el("span", "note", T.enCours);
    ligneCles.appendChild(bNouv); ligneCles.appendChild(document.createTextNode(" ")); ligneCles.appendChild(source);
    bloc.appendChild(ligneCles);
    var erreurs = el("div", "resultat erreur");
    erreurs.setAttribute("role", "status");
    var sortie = el("div", null);
    bloc.appendChild(erreurs); bloc.appendChild(sortie);
    racine.appendChild(bloc);

    var cles = null, attente = null;
    function lire() {
      return { endpoint: cEp.value, port: cPort.value, sousReseau: cSous.value, nb: parseInt(cNb.value, 10), noms: cNoms.value,
        mode: cMode.value, lan: cLan.value, dns: cDns.value, keepalive: cKeep.value, iface: cIface.value, psk: cPsk.checked };
    }
    function afficherErreurs(e) {
      erreurs.textContent = "";
      erreurs.style.display = e.length ? "" : "none";
      e.forEach(function (m) { erreurs.appendChild(el("div", null, m)); });
    }
    function rafraichir() {
      var o = lire();
      cLan.disabled = o.mode !== "maison";
      var e = valider(o, langue);
      sortie.textContent = "";
      afficherErreurs(e);
      if (e.length) { return; }
      if (!cles || cles.clients.length < o.nb || cles.clients.some(function (c) { return !c; })) {
        if (!attente) {
          source.textContent = T.enCours;
          attente = completerCles(cles, o.nb).then(function (k) {
            cles = k; attente = null;
            source.textContent = [k.serveur].concat(k.clients).some(function (x) { return x.source === "js"; }) ? T.sourceJs : T.sourceWeb;
            rafraichir();
          }, function () { attente = null; source.textContent = ""; afficherErreurs([T.eAlea]); });
        }
        return;
      }
      var f = genererFichiers(o, cles, langue);
      sortie.appendChild(blocCode(T.hServeur, f.serveur, "wg0.conf", T));
      f.clients.forEach(function (c) { sortie.appendChild(blocCode(T.hClient(c.nom), c.texte, c.fichier, T)); });
      sortie.appendChild(blocCode(T.hCommandes, genererCommandes(o, langue), null, T));
      var ul = el("ul", "note");
      avertissements(o, langue).forEach(function (m) { ul.appendChild(el("li", null, m)); });
      sortie.appendChild(ul);
      sortie.appendChild(el("h3", null, T.hCgnat));
      T.cgnat.forEach(function (m) { sortie.appendChild(el("p", "note", m)); });
      sortie.appendChild(el("p", "note", T.test));
    }
    bNouv.addEventListener("click", function () { if (!attente) { cles = null; rafraichir(); } });
    [cEp, cPort, cSous, cNoms, cLan, cDns, cKeep, cIface].forEach(function (x) { x.addEventListener("input", rafraichir); });
    [cNb, cMode, cPsk].forEach(function (x) { x.addEventListener("change", rafraichir); });
    rafraichir();
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      TXT: TXT, defauts: defauts, valider: valider, avertissements: avertissements, genererFichiers: genererFichiers,
      genererCommandes: genererCommandes, x25519: x25519, clePublique: clePublique, paireCles: paireCles, clePartagee: clePartagee,
      completerCles: completerCles, b64: b64, deB64: deB64, cidr: cidr, nomsClients: nomsClients, construireInterface: construireInterface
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
