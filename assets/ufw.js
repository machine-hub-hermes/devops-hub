// ufw.js : outil « générateur de règles UFW » (choix de services, réseau local, suite de commandes ufw dans le bon ordre).
// Tourne entièrement dans le navigateur. Inséré par construire.py dans les pages outils/ufw/ (fr) et en/tools/ufw/ (en).
// Langue : celle de la page (<html lang="en"> = anglais, sinon français). Une seule logique ; seuls les textes changent (TXT.fr / TXT.en).
// Test avec Node : node /home/machine/projet/outils/site/tester_outils.js (fr) et node /home/machine/projet/outils/site/tester_en.js (en)
(function () {
  "use strict";

  // proto : "tcp", "udp" ou "both" (les deux). portee par défaut : "tout" (depuis partout) ou "lan" (réseau local seulement).
  var SERVICES = [
    { id: "ssh", nom: "SSH (connexion à distance)", en: "SSH (remote login)", ports: [{ p: "22", proto: "tcp" }], portee: "tout" },
    { id: "http", nom: "Web (HTTP)", en: "Web (HTTP)", ports: [{ p: "80", proto: "tcp" }], portee: "tout" },
    { id: "https", nom: "Web sécurisé (HTTPS)", en: "Secure web (HTTPS)", ports: [{ p: "443", proto: "tcp" }], portee: "tout" },
    { id: "dns", nom: "DNS (AdGuard Home, Pi-hole)", en: "DNS (AdGuard Home, Pi-hole)", ports: [{ p: "53", proto: "both" }], portee: "lan" },
    { id: "wireguard", nom: "VPN WireGuard", en: "WireGuard VPN", ports: [{ p: "51820", proto: "udp" }], portee: "tout" },
    { id: "samba", nom: "Partage de fichiers Windows (Samba)", en: "Windows file sharing (Samba)", ports: [{ p: "445", proto: "tcp" }], portee: "lan" },
    { id: "jellyfin", nom: "Jellyfin (médias)", en: "Jellyfin (media server)", ports: [{ p: "8096", proto: "tcp" }], portee: "lan" },
    { id: "homeassistant", nom: "Home Assistant", en: "Home Assistant", ports: [{ p: "8123", proto: "tcp" }], portee: "lan" },
    { id: "syncthing", nom: "Syncthing", en: "Syncthing", ports: [{ p: "22000", proto: "both" }, { p: "21027", proto: "udp" }], portee: "lan" },
    { id: "cockpit", nom: "Cockpit (administration web)", en: "Cockpit (web admin)", ports: [{ p: "9090", proto: "tcp" }], portee: "lan" }
  ];

  var TXT = {
    fr: {
      nomService: function (s) { return s.nom; },
      sshPort: "Le port SSH doit être un nombre entre 1 et 65535 (22 par défaut).",
      cidr: "Le réseau local doit être écrit comme 192.168.1.0/24 (adresse, barre oblique, longueur du masque).",
      persoPort: "Règle personnalisée : le port doit être un nombre entre 1 et 65535, ou une plage comme 6000:6007.",
      persoPlage: "Règle personnalisée : une plage de ports demande de choisir tcp ou udp.",
      avSansSsh: "Aucune règle SSH : si vous êtes connecté en SSH, activer le pare-feu coupera votre connexion. Ajoutez la règle SSH avant sudo ufw enable.",
      avSession: "Gardez une seconde session SSH ouverte pendant le test, au cas où une règle vous couperait l'accès.",
      avDocker: "Docker contourne UFW : un port publié avec 8080:80 reste joignable même sans règle. Publiez plutôt sur 127.0.0.1:8080:80 et passez par un reverse proxy.",
      cSsh: "# SSH : la règle doit exister AVANT sudo ufw enable",
      cLan: " (réseau local seulement)", cPerso: "# Règle personnalisée",
      copier: "Copier", copie: " Copié.", copieKo: " Copie impossible : sélectionnez le texte à la main.",
      copieAbs: " Copie automatique indisponible : sélectionnez le texte à la main.",
      portees: [["tout", "depuis partout"], ["lan", "réseau local seulement"]],
      titre: "Générer vos règles de pare-feu UFW", lSsh: "Port SSH",
      lLimiter: " Limiter SSH (ufw limit : bloque temporairement une adresse qui multiplie les tentatives)",
      lCidr: "Votre réseau local (pour les règles « réseau local seulement »)",
      aCidr: "Pour connaître votre réseau : lancez ip a sur le serveur. Une adresse 192.168.1.50/24 correspond au réseau 192.168.1.0/24.",
      hServices: "Services à autoriser", colonnes: ["", "Service", "Ports", "Accès"],
      tcpUdp: " (tcp et udp)", portSshCi: "(port SSH ci-dessus)",
      hPerso: "Une règle personnalisée (facultatif)", aPersoActif: "Activer la règle personnalisée",
      phPerso: "port ou plage (8080, 6000:6007)", aPersoPort: "Port de la règle personnalisée",
      protos: [["tcp", "tcp"], ["udp", "udp"], ["both", "tcp et udp"]],
      hCommandes: "Commandes à lancer, dans cet ordre",
      supprimer: "Pour supprimer une règle : sudo ufw status numbered, puis sudo ufw delete suivi du numéro lu dans la liste."
    },
    en: {
      nomService: function (s) { return s.en; },
      sshPort: "The SSH port must be a number between 1 and 65535 (22 by default).",
      cidr: "Write your local network like 192.168.1.0/24 (address, slash, prefix length).",
      persoPort: "Custom rule: the port must be a number between 1 and 65535, or a range such as 6000:6007.",
      persoPlage: "Custom rule: a port range needs either tcp or udp, not both.",
      avSansSsh: "No SSH rule: if you are connected over SSH, enabling the firewall will drop your session. Add the SSH rule before sudo ufw enable.",
      avSession: "Keep a second SSH session open while you test, in case a rule locks you out.",
      avDocker: "Docker bypasses UFW: a port published as 8080:80 stays reachable even without a rule. Publish on 127.0.0.1:8080:80 instead and put a reverse proxy in front.",
      cSsh: "# SSH: this rule must exist BEFORE sudo ufw enable",
      cLan: " (local network only)", cPerso: "# Custom rule",
      copier: "Copy", copie: " Copied.", copieKo: " Couldn't copy: select the text by hand.",
      copieAbs: " Clipboard not available: select the text by hand.",
      portees: [["tout", "from anywhere"], ["lan", "local network only"]],
      titre: "Generate your UFW firewall rules", lSsh: "SSH port",
      lLimiter: " Rate-limit SSH (ufw limit: temporarily blocks an address that keeps retrying)",
      lCidr: "Your local network (used by \"local network only\" rules)",
      aCidr: "To find it, run ip a on the server. An address of 192.168.1.50/24 means the network is 192.168.1.0/24.",
      hServices: "Services to allow", colonnes: ["", "Service", "Ports", "Access"],
      tcpUdp: " (tcp and udp)", portSshCi: "(SSH port above)",
      hPerso: "One custom rule (optional)", aPersoActif: "Enable the custom rule",
      phPerso: "port or range (8080, 6000:6007)", aPersoPort: "Custom rule port",
      protos: [["tcp", "tcp"], ["udp", "udp"], ["both", "tcp and udp"]],
      hCommandes: "Commands to run, in this order",
      supprimer: "To delete a rule: sudo ufw status numbered, then sudo ufw delete followed by the number shown in the list."
    }
  };
  function tx(langue) { return TXT[langue === "en" ? "en" : "fr"]; }

  function defauts() {
    var services = {};
    SERVICES.forEach(function (s) { services[s.id] = { actif: s.id === "ssh", portee: s.portee }; });
    return {
      sshPort: "22", sshLimiter: true, cidr: "192.168.1.0/24", services: services,
      perso: { actif: false, port: "", proto: "tcp", portee: "tout" }
    };
  }

  function portValide(p, autoriserPlage) {
    var t = String(p).trim();
    var m = /^(\d{1,5})(?::(\d{1,5}))?$/.exec(t);
    if (!m) { return false; }
    var a = parseInt(m[1], 10), b = m[2] !== undefined ? parseInt(m[2], 10) : a;
    if (a < 1 || a > 65535 || b < 1 || b > 65535) { return false; }
    if (m[2] !== undefined) { return autoriserPlage && a < b; }
    return true;
  }

  function cidrValide(c) {
    var m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/.exec(String(c).trim());
    if (!m) { return false; }
    var i;
    for (i = 1; i <= 4; i++) { if (parseInt(m[i], 10) > 255) { return false; } }
    return parseInt(m[5], 10) <= 32;
  }

  function regle(port, proto, portee, cidr, limiter) {
    var verbe = limiter ? "limit" : "allow";
    var p = String(port).trim().replace(/\d+/g, function (n) { return String(parseInt(n, 10)); });  // 0022 -> 22
    if (portee === "lan") {
      return "sudo ufw " + verbe + " from " + String(cidr).trim() + " to any port " + p + (proto === "both" ? "" : " proto " + proto);
    }
    return "sudo ufw " + verbe + " " + p + (proto === "both" ? "" : "/" + proto);
  }

  function valider(o, langue) {
    var T = tx(langue);
    var e = [];
    if (!portValide(o.sshPort, false)) { e.push(T.sshPort); }
    var utiliseLan = SERVICES.some(function (s) { return o.services[s.id] && o.services[s.id].actif && o.services[s.id].portee === "lan"; }) ||
      (o.perso.actif && o.perso.portee === "lan");
    if (utiliseLan && !cidrValide(o.cidr)) { e.push(T.cidr); }
    if (o.perso.actif) {
      var plage = String(o.perso.port).indexOf(":") >= 0;
      if (!portValide(o.perso.port, true)) {
        e.push(T.persoPort);
      } else if (plage && o.perso.proto === "both") {
        e.push(T.persoPlage);
      }
    }
    return e;
  }

  function avertissements(o, langue) {
    var T = tx(langue);
    var a = [];
    if (!o.services.ssh || !o.services.ssh.actif) { a.push(T.avSansSsh); } else { a.push(T.avSession); }
    a.push(T.avDocker);
    return a;
  }

  function genererUfw(o, langue) {
    var T = tx(langue);
    var l = ["sudo apt install ufw", "sudo ufw default deny incoming", "sudo ufw default allow outgoing", ""];
    if (o.services.ssh && o.services.ssh.actif) {
      l.push(T.cSsh);
      l.push(regle(o.sshPort, "tcp", o.services.ssh.portee, o.cidr, o.sshLimiter));
      l.push("");
    }
    var autres = [];
    SERVICES.forEach(function (s) {
      var c = o.services[s.id];
      if (s.id === "ssh" || !c || !c.actif) { return; }
      autres.push("# " + T.nomService(s) + (c.portee === "lan" ? T.cLan : ""));
      s.ports.forEach(function (pp) { autres.push(regle(pp.p, pp.proto, c.portee, o.cidr, false)); });
    });
    if (o.perso.actif) {
      autres.push(T.cPerso + (o.perso.portee === "lan" ? T.cLan : ""));
      autres.push(regle(o.perso.port, o.perso.proto, o.perso.portee, o.cidr, false));
    }
    if (autres.length) { l = l.concat(autres); l.push(""); }
    l.push("sudo ufw enable");
    l.push("sudo ufw status verbose");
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

  function listeOptions(options, valeur) {
    var sel = document.createElement("select");
    options.forEach(function (o) {
      var op = document.createElement("option");
      op.value = o[0]; op.textContent = o[1];
      sel.appendChild(op);
    });
    sel.value = valeur;
    return sel;
  }

  function construireInterface(racine) {
    var langue = languePage();
    var T = tx(langue);
    racine.textContent = "";
    var d0 = defauts();
    var bloc = el("div", "outil-bloc");
    bloc.appendChild(el("h2", null, T.titre));

    var labSsh = el("label", null, T.lSsh);
    labSsh.setAttribute("for", "ufw-ssh-port");
    var champSsh = document.createElement("input");
    champSsh.type = "text"; champSsh.id = "ufw-ssh-port"; champSsh.value = d0.sshPort; champSsh.autocomplete = "off";
    bloc.appendChild(labSsh);
    bloc.appendChild(champSsh);

    var ligneLim = el("div", "ligne");
    var labLim = document.createElement("label");
    var caseLim = document.createElement("input");
    caseLim.type = "checkbox"; caseLim.checked = d0.sshLimiter;
    labLim.appendChild(caseLim);
    labLim.appendChild(document.createTextNode(T.lLimiter));
    ligneLim.appendChild(labLim);
    bloc.appendChild(ligneLim);

    var labCidr = el("label", null, T.lCidr);
    labCidr.setAttribute("for", "ufw-cidr");
    var champCidr = document.createElement("input");
    champCidr.type = "text"; champCidr.id = "ufw-cidr"; champCidr.value = d0.cidr; champCidr.autocomplete = "off";
    bloc.appendChild(labCidr);
    bloc.appendChild(champCidr);
    bloc.appendChild(el("p", "note", T.aCidr));

    bloc.appendChild(el("h3", null, T.hServices));
    var tableau = el("div", "tableau");
    var t = document.createElement("table");
    var tete = document.createElement("tr");
    T.colonnes.forEach(function (x) { tete.appendChild(el("th", null, x)); });
    t.appendChild(tete);
    var lignes = {};
    SERVICES.forEach(function (s) {
      var tr = document.createElement("tr");
      var td1 = document.createElement("td");
      var c = document.createElement("input");
      c.type = "checkbox"; c.checked = d0.services[s.id].actif; c.setAttribute("aria-label", T.nomService(s));
      td1.appendChild(c);
      var ports = s.ports.map(function (pp) { return pp.p + (pp.proto === "both" ? T.tcpUdp : "/" + pp.proto); }).join(", ");
      var sel = listeOptions(T.portees, s.portee);
      var td4 = document.createElement("td");
      td4.appendChild(sel);
      tr.appendChild(td1);
      tr.appendChild(el("td", null, T.nomService(s)));
      tr.appendChild(el("td", null, s.id === "ssh" ? T.portSshCi : ports));
      tr.appendChild(td4);
      t.appendChild(tr);
      lignes[s.id] = { caseActif: c, portee: sel };
      c.addEventListener("change", rafraichir);
      sel.addEventListener("change", rafraichir);
    });
    tableau.appendChild(t);
    bloc.appendChild(tableau);

    bloc.appendChild(el("h3", null, T.hPerso));
    var lignePerso = el("div", "ligne");
    var casePerso = document.createElement("input");
    casePerso.type = "checkbox";
    casePerso.setAttribute("aria-label", T.aPersoActif);
    var portPerso = document.createElement("input");
    portPerso.type = "text"; portPerso.placeholder = T.phPerso; portPerso.size = 26;
    portPerso.setAttribute("aria-label", T.aPersoPort);
    var protoPerso = listeOptions(T.protos, "tcp");
    var porteePerso = listeOptions(T.portees, "tout");
    [casePerso, portPerso, protoPerso, porteePerso].forEach(function (x) { lignePerso.appendChild(x); lignePerso.appendChild(document.createTextNode(" ")); });
    bloc.appendChild(lignePerso);

    var erreurs = el("div", "resultat erreur");
    erreurs.setAttribute("role", "status");  // lu par les lecteurs d'écran quand une erreur apparaît
    var sortie = el("div", null);
    bloc.appendChild(erreurs);
    bloc.appendChild(sortie);
    racine.appendChild(bloc);

    function lire() {
      var o = defauts();
      o.sshPort = champSsh.value;
      o.sshLimiter = caseLim.checked;
      o.cidr = champCidr.value;
      SERVICES.forEach(function (s) {
        o.services[s.id] = { actif: lignes[s.id].caseActif.checked, portee: lignes[s.id].portee.value };
      });
      o.perso = { actif: casePerso.checked, port: portPerso.value, proto: protoPerso.value, portee: porteePerso.value };
      return o;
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
      var texte = genererUfw(o, langue);
      sortie.appendChild(el("h3", null, T.hCommandes));
      var pre = document.createElement("pre");
      var code = document.createElement("code");
      code.textContent = texte;
      pre.appendChild(code);
      sortie.appendChild(pre);
      sortie.appendChild(boutonCopier(function () { return texte; }, T));
      var ul = el("ul", "note");
      avertissements(o, langue).forEach(function (m) { ul.appendChild(el("li", null, m)); });
      sortie.appendChild(ul);
      sortie.appendChild(el("p", "note", T.supprimer));
    }

    [champSsh, champCidr, portPerso].forEach(function (x) { x.addEventListener("input", rafraichir); });
    [caseLim, casePerso, protoPerso, porteePerso].forEach(function (x) { x.addEventListener("change", rafraichir); });
    rafraichir();
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      TXT: TXT, SERVICES: SERVICES, defauts: defauts, valider: valider, avertissements: avertissements, genererUfw: genererUfw,
      regle: regle, cidrValide: cidrValide, portValide: portValide, construireInterface: construireInterface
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
