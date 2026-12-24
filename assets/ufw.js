// ufw.js : outil « générateur de règles UFW » (choix de services, réseau local, suite de commandes ufw dans le bon ordre).
// Tourne entièrement dans le navigateur. Inséré par construire.py dans la page outils/ufw/ (élément #outil).
// Test avec Node (si installé) : node /home/machine/projet/outils/site/tester_outils.js
(function () {
  "use strict";

  // proto : "tcp", "udp" ou "both" (les deux). portee par défaut : "tout" (depuis partout) ou "lan" (réseau local seulement).
  var SERVICES = [
    { id: "ssh", nom: "SSH (connexion à distance)", ports: [{ p: "22", proto: "tcp" }], portee: "tout" },
    { id: "http", nom: "Web (HTTP)", ports: [{ p: "80", proto: "tcp" }], portee: "tout" },
    { id: "https", nom: "Web sécurisé (HTTPS)", ports: [{ p: "443", proto: "tcp" }], portee: "tout" },
    { id: "dns", nom: "DNS (AdGuard Home, Pi-hole)", ports: [{ p: "53", proto: "both" }], portee: "lan" },
    { id: "wireguard", nom: "VPN WireGuard", ports: [{ p: "51820", proto: "udp" }], portee: "tout" },
    { id: "samba", nom: "Partage de fichiers Windows (Samba)", ports: [{ p: "445", proto: "tcp" }], portee: "lan" },
    { id: "jellyfin", nom: "Jellyfin (médias)", ports: [{ p: "8096", proto: "tcp" }], portee: "lan" },
    { id: "homeassistant", nom: "Home Assistant", ports: [{ p: "8123", proto: "tcp" }], portee: "lan" },
    { id: "syncthing", nom: "Syncthing", ports: [{ p: "22000", proto: "both" }, { p: "21027", proto: "udp" }], portee: "lan" },
    { id: "cockpit", nom: "Cockpit (administration web)", ports: [{ p: "9090", proto: "tcp" }], portee: "lan" }
  ];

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
    var p = String(port).trim();
    if (portee === "lan") {
      return "sudo ufw " + verbe + " from " + String(cidr).trim() + " to any port " + p + (proto === "both" ? "" : " proto " + proto);
    }
    return "sudo ufw " + verbe + " " + p + (proto === "both" ? "" : "/" + proto);
  }

  function valider(o) {
    var e = [];
    if (!portValide(o.sshPort, false)) { e.push("Le port SSH doit être un nombre entre 1 et 65535 (22 par défaut)."); }
    var utiliseLan = SERVICES.some(function (s) { return o.services[s.id] && o.services[s.id].actif && o.services[s.id].portee === "lan"; }) ||
      (o.perso.actif && o.perso.portee === "lan");
    if (utiliseLan && !cidrValide(o.cidr)) {
      e.push("Le réseau local doit être écrit comme 192.168.1.0/24 (adresse, barre oblique, longueur du masque).");
    }
    if (o.perso.actif) {
      var plage = String(o.perso.port).indexOf(":") >= 0;
      if (!portValide(o.perso.port, true)) {
        e.push("Règle personnalisée : le port doit être un nombre entre 1 et 65535, ou une plage comme 6000:6007.");
      } else if (plage && o.perso.proto === "both") {
        e.push("Règle personnalisée : une plage de ports demande de choisir tcp ou udp.");
      }
    }
    return e;
  }

  function avertissements(o) {
    var a = [];
    if (!o.services.ssh || !o.services.ssh.actif) {
      a.push("Aucune règle SSH : si vous êtes connecté en SSH, activer le pare-feu coupera votre connexion. Ajoutez la règle SSH avant sudo ufw enable.");
    } else {
      a.push("Gardez une seconde session SSH ouverte pendant le test, au cas où une règle vous couperait l'accès.");
    }
    a.push("Docker contourne UFW : un port publié avec 8080:80 reste joignable même sans règle. Publiez plutôt sur 127.0.0.1:8080:80 et passez par un reverse proxy.");
    return a;
  }

  function genererUfw(o) {
    var l = ["sudo apt install ufw", "sudo ufw default deny incoming", "sudo ufw default allow outgoing", ""];
    if (o.services.ssh && o.services.ssh.actif) {
      l.push("# SSH : la règle doit exister AVANT sudo ufw enable");
      l.push(regle(o.sshPort, "tcp", o.services.ssh.portee, o.cidr, o.sshLimiter));
      l.push("");
    }
    var autres = [];
    SERVICES.forEach(function (s) {
      var c = o.services[s.id];
      if (s.id === "ssh" || !c || !c.actif) { return; }
      autres.push("# " + s.nom + (c.portee === "lan" ? " (réseau local seulement)" : ""));
      s.ports.forEach(function (pp) { autres.push(regle(pp.p, pp.proto, c.portee, o.cidr, false)); });
    });
    if (o.perso.actif) {
      autres.push("# Règle personnalisée" + (o.perso.portee === "lan" ? " (réseau local seulement)" : ""));
      autres.push(regle(o.perso.port, o.perso.proto, o.perso.portee, o.cidr, false));
    }
    if (autres.length) { l = l.concat(autres); l.push(""); }
    l.push("sudo ufw enable");
    l.push("sudo ufw status verbose");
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

  function listePortee(valeur) {
    var sel = document.createElement("select");
    [["tout", "depuis partout"], ["lan", "réseau local seulement"]].forEach(function (o) {
      var op = document.createElement("option");
      op.value = o[0]; op.textContent = o[1];
      sel.appendChild(op);
    });
    sel.value = valeur;
    return sel;
  }

  function construireInterface(racine) {
    racine.textContent = "";
    var d0 = defauts();
    var bloc = el("div", "outil-bloc");
    bloc.appendChild(el("h2", null, "Générer vos règles de pare-feu UFW"));

    var labSsh = el("label", null, "Port SSH");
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
    labLim.appendChild(document.createTextNode(" Limiter SSH (ufw limit : bloque temporairement une adresse qui multiplie les tentatives)"));
    ligneLim.appendChild(labLim);
    bloc.appendChild(ligneLim);

    var labCidr = el("label", null, "Votre réseau local (pour les règles « réseau local seulement »)");
    labCidr.setAttribute("for", "ufw-cidr");
    var champCidr = document.createElement("input");
    champCidr.type = "text"; champCidr.id = "ufw-cidr"; champCidr.value = d0.cidr; champCidr.autocomplete = "off";
    bloc.appendChild(labCidr);
    bloc.appendChild(champCidr);
    bloc.appendChild(el("p", "note", "Pour connaître votre réseau : lancez ip a sur le serveur. Une adresse 192.168.1.50/24 correspond au réseau 192.168.1.0/24."));

    bloc.appendChild(el("h3", null, "Services à autoriser"));
    var tableau = el("div", "tableau");
    var t = document.createElement("table");
    var tete = document.createElement("tr");
    ["", "Service", "Ports", "Accès"].forEach(function (x) { tete.appendChild(el("th", null, x)); });
    t.appendChild(tete);
    var lignes = {};
    SERVICES.forEach(function (s) {
      var tr = document.createElement("tr");
      var td1 = document.createElement("td");
      var c = document.createElement("input");
      c.type = "checkbox"; c.checked = d0.services[s.id].actif; c.setAttribute("aria-label", s.nom);
      td1.appendChild(c);
      var ports = s.ports.map(function (pp) { return pp.p + (pp.proto === "both" ? " (tcp et udp)" : "/" + pp.proto); }).join(", ");
      var sel = listePortee(s.portee);
      var td4 = document.createElement("td");
      td4.appendChild(sel);
      tr.appendChild(td1);
      tr.appendChild(el("td", null, s.nom));
      tr.appendChild(el("td", null, s.id === "ssh" ? "(port SSH ci-dessus)" : ports));
      tr.appendChild(td4);
      t.appendChild(tr);
      lignes[s.id] = { caseActif: c, portee: sel };
      c.addEventListener("change", rafraichir);
      sel.addEventListener("change", rafraichir);
    });
    tableau.appendChild(t);
    bloc.appendChild(tableau);

    bloc.appendChild(el("h3", null, "Une règle personnalisée (facultatif)"));
    var lignePerso = el("div", "ligne");
    var casePerso = document.createElement("input");
    casePerso.type = "checkbox";
    casePerso.setAttribute("aria-label", "Activer la règle personnalisée");
    var portPerso = document.createElement("input");
    portPerso.type = "text"; portPerso.placeholder = "port ou plage (8080, 6000:6007)"; portPerso.size = 26;
    portPerso.setAttribute("aria-label", "Port de la règle personnalisée");
    var protoPerso = document.createElement("select");
    [["tcp", "tcp"], ["udp", "udp"], ["both", "tcp et udp"]].forEach(function (o) {
      var op = document.createElement("option");
      op.value = o[0]; op.textContent = o[1];
      protoPerso.appendChild(op);
    });
    var porteePerso = listePortee("tout");
    [casePerso, portPerso, protoPerso, porteePerso].forEach(function (x) { lignePerso.appendChild(x); lignePerso.appendChild(document.createTextNode(" ")); });
    bloc.appendChild(lignePerso);

    var erreurs = el("div", "resultat erreur");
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
      var e = valider(o);
      erreurs.textContent = "";
      sortie.textContent = "";
      if (e.length) {
        erreurs.style.display = "";
        e.forEach(function (m) { erreurs.appendChild(el("div", null, m)); });
        return;
      }
      erreurs.style.display = "none";
      var texte = genererUfw(o);
      sortie.appendChild(el("h3", null, "Commandes à lancer, dans cet ordre"));
      var pre = document.createElement("pre");
      var code = document.createElement("code");
      code.textContent = texte;
      pre.appendChild(code);
      sortie.appendChild(pre);
      sortie.appendChild(boutonCopier(function () { return texte; }));
      var ul = el("ul", "note");
      avertissements(o).forEach(function (m) { ul.appendChild(el("li", null, m)); });
      sortie.appendChild(ul);
      sortie.appendChild(el("p", "note", "Pour supprimer une règle : sudo ufw status numbered, puis sudo ufw delete suivi du numéro lu dans la liste."));
    }

    [champSsh, champCidr, portPerso].forEach(function (x) { x.addEventListener("input", rafraichir); });
    [caseLim, casePerso, protoPerso, porteePerso].forEach(function (x) { x.addEventListener("change", rafraichir); });
    rafraichir();
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      SERVICES: SERVICES, defauts: defauts, valider: valider, avertissements: avertissements, genererUfw: genererUfw,
      regle: regle, cidrValide: cidrValide, portValide: portValide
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
