// electricite.js : calculateur du coût électrique d'un serveur maison (mini-PC, Raspberry Pi, NAS, disques, switch, box).
// Tourne entièrement dans le navigateur. Inséré par construire.py dans outils/electricite/ (fr) et en/tools/electricite/ (en).
// Langue : celle de la page (<html lang="en"> = anglais, sinon français). Une seule logique ; seuls les textes changent (TXT.fr / TXT.en).
// Test avec Node : node /home/machine/projet/outils/site/tester_electricite.js
//
// Calcul : par appareil et par jour, kWh = nombre × (W en charge × heures en charge + W au repos × (24 − heures en charge)) / 1000.
// Mois = jour × 365 / 12, an = jour × 365. Heures pleines / creuses : la consommation est répartie au prorata des heures creuses,
// sauf si l'utilisateur place ses heures de charge dans les heures creuses (tâches lancées la nuit).
(function () {
  "use strict";

  // ---------- prix du kWh par défaut : pages officielles, à revérifier à la date « revoir » ----------
  // France : EDF, « Grille de prix de l'offre de fourniture d'électricité Tarif Bleu », applicable au 1er août 2026
  //   (option Base 3 et 6 kVA 20,01 c€ TTC ; option Heures Creuses HP 21,42, HC 15,89 c€ TTC), lue le 2027-01-02.
  //   https://particulier.edf.fr/content/dam/2-Actifs/Documents/Offres/Grille_prix_Tarif_Bleu.pdf
  //   Prochain mouvement prévu au 1er février 2027 (CRE, délibération n° 2026-147 du 15 juillet 2026).
  // Royaume-Uni : Ofgem, plafond du 1er janvier au 31 mars 2027, moyenne Grande-Bretagne, prélèvement automatique :
  //   32,69 p/kWh (pas de TVA sur l'électricité du 1er octobre 2026 au 30 juin 2027), lu le 2027-01-02.
  //   https://www.ofgem.gov.uk/information-consumers/energy-advice-households/get-energy-price-cap-standing-charges-and-unit-rates-region
  // États-Unis : EIA, Electric Power Monthly, table 5.6.A, moyenne résidentielle « U.S. Total » d'octobre 2026 : 18,64 ¢/kWh,
  //   publiée le 2026-12-22, lue le 2027-01-02. https://www.eia.gov/electricity/monthly/epm_table_grapher.php?t=epmt_5_6_a
  var TARIFS = {
    fr: { devise: "EUR", prix: 0.2001, hp: 0.2142, hc: 0.1589, heuresHC: 8, date: "2026-08-01", revoir: "2027-02-01",
          url: "https://particulier.edf.fr/content/dam/2-Actifs/Documents/Offres/Grille_prix_Tarif_Bleu.pdf" },
    uk: { devise: "GBP", prix: 0.3269, hp: null, hc: null, heuresHC: 7, date: "2027-01-01", revoir: "2027-04-01",
          url: "https://www.ofgem.gov.uk/information-consumers/energy-advice-households/get-energy-price-cap-standing-charges-and-unit-rates-region" },
    us: { devise: "USD", prix: 0.1864, hp: null, hc: null, heuresHC: 8, date: "2026-10-01", revoir: "2027-02-01",
          url: "https://www.eia.gov/electricity/monthly/epm_table_grapher.php?t=epmt_5_6_a" },
    autre: { devise: "", prix: null, hp: null, hc: null, heuresHC: 8, date: "", revoir: "", url: "" }
  };

  // ---------- appareils ----------
  // Valeurs proposées SEULEMENT quand une mesure publiée existe (sinon champs vides, l'utilisateur saisit la sienne).
  // Raspberry Pi 5 : Jeff Geerling, sbc-reviews issue #21, 28/09/2023 : « Idle power draw (at wall): 2.8 W »,
  //   « Maximum simulated power draw (stress-ng --matrix 0): 9.7 W ». https://github.com/geerlingguy/sbc-reviews/issues/21
  var TYPES = ["minipc", "rpi", "vieuxpc", "nas", "disque", "switch", "box", "autre"];
  var MESURES = {
    rpi: { repos: 2.8, charge: 9.7, url: "https://github.com/geerlingguy/sbc-reviews/issues/21", date: "2023-09-28" }
  };

  var MAX_W = 2000, MAX_N = 50, MAX_PRIX = 5, MAX_ABO = 100000;
  var JOURS_MOIS = 365 / 12;

  // « 2,8 » ou « 2.8 » -> 2.8 ; "" -> null ; texte, négatif ou infini -> NaN
  function nombre(v) {
    var s = String(v === undefined || v === null ? "" : v).trim().replace(/\s/g, "").replace(",", ".");
    if (s === "") { return null; }
    return /^\d+(\.\d+)?$|^\.\d+$/.test(s) ? parseFloat(s) : NaN;
  }

  // entree : {appareils: [{type, nombre, repos, charge, heures}], pays, option: base|hphc, prix, hp, hc, heuresHC,
  //           chargeEnHC (bool), abonnement, achat}. Champs texte tels que saisis. Rend {erreurs} ou le bilan complet.
  function calculer(entree, langue) {
    var T = tx(langue), e = [], lignes = [];
    var app = entree.appareils || [];
    if (!app.length) { e.push(T.eAucun); }
    app.forEach(function (a, i) {
      var nom = T.appareil(i + 1, T.types[a.type] || T.types.autre);
      var n = nombre(a.nombre), r = nombre(a.repos), c = nombre(a.charge), h = nombre(a.heures);
      if (n === null) { n = 1; }
      if (isNaN(n) || n < 1 || n > MAX_N || n !== Math.floor(n)) { e.push(nom + T.eNombre(MAX_N)); return; }
      if (r === null) { e.push(nom + T.eReposVide); return; }
      if (isNaN(r)) { e.push(nom + T.eW(T.lRepos)); return; }
      if (c === null) { c = r; }
      if (isNaN(c)) { e.push(nom + T.eW(T.lCharge)); return; }
      if (r > MAX_W || c > MAX_W) { e.push(nom + T.eTrop(MAX_W)); return; }
      if (c < r) { e.push(nom + T.eChargeRepos); return; }
      if (h === null) { h = 0; }
      if (isNaN(h) || h > 24) { e.push(nom + T.eHeures); return; }
      lignes.push({ type: a.type, nom: nom, nombre: n, repos: r, charge: c, heures: h,
                    kwhCharge: n * c * h / 1000, kwhRepos: n * r * (24 - h) / 1000 });
    });
    var option = entree.option === "hphc" ? "hphc" : "base";
    var prix = nombre(entree.prix), hp = nombre(entree.hp), hc = nombre(entree.hc), hHC = nombre(entree.heuresHC);
    function verifPrix(v, lib) {
      if (v === null) { e.push(T.ePrixVide(lib)); } else if (isNaN(v) || v <= 0) { e.push(T.ePrix(lib)); }
      else if (v > MAX_PRIX) { e.push(T.ePrixCentimes(lib, v)); }
    }
    if (option === "base") { verifPrix(prix, T.lPrix); } else {
      verifPrix(hp, T.lHP); verifPrix(hc, T.lHC);
      if (hHC === null || isNaN(hHC) || hHC > 24) { e.push(T.eHeuresHC); }
    }
    var abo = nombre(entree.abonnement), achat = nombre(entree.achat);
    if (abo !== null && (isNaN(abo) || abo > MAX_ABO)) { e.push(T.eMontant(T.lAbo)); }
    if (achat !== null && (isNaN(achat) || achat > MAX_ABO)) { e.push(T.eMontant(T.lAchat)); }
    if (e.length) { return { erreurs: e }; }

    var tot = { kwh: 0, cout: 0 };
    lignes.forEach(function (l) {
      if (option === "base") {
        l.cout = (l.kwhCharge + l.kwhRepos) * prix;
      } else {
        var fHC = hHC / 24, chargeHC, reposHC;
        if (entree.chargeEnHC) {  // heures de charge d'abord dans les heures creuses, le repos remplit le reste
          var hChargeHC = Math.min(l.heures, hHC);
          chargeHC = l.heures ? l.kwhCharge * hChargeHC / l.heures : 0;
          reposHC = l.heures < 24 ? l.kwhRepos * (hHC - hChargeHC) / (24 - l.heures) : 0;
        } else {
          chargeHC = l.kwhCharge * fHC;
          reposHC = l.kwhRepos * fHC;
        }
        var kwhHC = chargeHC + reposHC;
        l.cout = kwhHC * hc + (l.kwhCharge + l.kwhRepos - kwhHC) * hp;
      }
      l.kwh = l.kwhCharge + l.kwhRepos;
      tot.kwh += l.kwh; tot.cout += l.cout;
    });
    lignes.forEach(function (l) { l.part = tot.cout > 0 ? l.cout / tot.cout : (tot.kwh > 0 ? l.kwh / tot.kwh : 0); });
    var res = {
      erreurs: [], appareils: lignes, option: option,
      kwhJour: tot.kwh, kwhMois: tot.kwh * JOURS_MOIS, kwhAn: tot.kwh * 365,
      coutJour: tot.cout, coutMois: tot.cout * JOURS_MOIS, coutAn: tot.cout * 365,
      wattsMoyens: tot.kwh * 1000 / 24, comparaison: null
    };
    if (abo !== null) {
      var ecart = abo - res.coutMois;
      res.comparaison = { abonnement: abo, ecartMois: ecart, ecartAn: ecart * 12,
                          retour: achat !== null && achat > 0 && ecart > 0 ? achat / ecart : null, achat: achat };
    }
    return res;
  }

  // ---------- affichage des nombres ----------
  function fixe(v, d, langue) {
    var s = (Math.round(v * Math.pow(10, d)) / Math.pow(10, d)).toFixed(d);
    if (s === "-" + (0).toFixed(d)) { s = (0).toFixed(d); }
    var p = s.split("."), ent = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, langue === "en" ? "," : " ");
    return ent + (p[1] ? (langue === "en" ? "." : ",") + p[1] : "");
  }
  var SYMBOLES = { EUR: "€", GBP: "£", USD: "$" };
  function argent(v, devise, langue, d) {
    var neg = v < 0 && fixe(-v, d === undefined ? 2 : d, langue) !== fixe(0, d === undefined ? 2 : d, langue);
    var s = fixe(Math.abs(v), d === undefined ? 2 : d, langue), sym = SYMBOLES[devise] || "";
    if (!sym) { return (neg ? "-" : "") + s; }
    if (langue === "en") { return (neg ? "-" : "") + sym + s; }
    return (neg ? "-" : "") + s + " " + sym;
  }
  function kwh(v, langue) { return fixe(v, v < 10 ? 2 : 1, langue) + " kWh"; }
  function pourcent(v, langue) { return fixe(v * 100, 0, langue) + (langue === "en" ? "%" : " %"); }
  function dateLisible(d, langue) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || "");
    if (!m) { return d || ""; }
    var j = +m[3], mo = +m[2] - 1;
    return langue === "en" ? tx("en").mois[mo] + " " + j + ", " + m[1] : (j === 1 ? "1er" : j) + " " + tx("fr").mois[mo] + " " + m[1];
  }

  // ---------- textes ----------
  var TXT = {
    fr: {
      mois: ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
      titre1: "1. Vos appareils", titre2: "2. Votre prix de l'électricité", titre3: "3. Comparer avec un abonnement (facultatif)",
      types: { minipc: "Mini-PC", rpi: "Raspberry Pi", vieuxpc: "Vieux PC (tour)", nas: "NAS", disque: "Disque dur", switch: "Switch réseau",
               box: "Box internet", autre: "Autre appareil" },
      appareil: function (i, t) { return "Appareil " + i + " (" + t + ")"; },
      lType: "Appareil", lNombre: "Nombre", lRepos: "Puissance au repos (W)", lCharge: "Puissance en charge (W)",
      lHeures: "Heures en charge par jour",
      aAppareils: "Saisissez la puissance mesurée à la prise avec un wattmètre, ou celle de la fiche technique. « Au repos » : le serveur allumé qui ne fait presque rien, l'essentiel de la journée. « En charge » : sauvegarde, transcodage, compilation. Vide = identique au repos.",
      aBox: "Votre box tourne déjà pour la maison : ne la comptez que si vous en ajoutez une pour le serveur.",
      mesure: function (m) { return "Valeurs proposées : mesure de Jeff Geerling (Raspberry Pi 5 à la prise, " + m + "). Remplacez-les par les vôtres."; },
      bAjouter: "Ajouter un appareil", bRetirer: "Retirer",
      lPays: "Pays", pays: [["fr", "France (tarif réglementé EDF)"], ["uk", "Royaume-Uni (plafond Ofgem)"], ["us", "États-Unis (moyenne EIA)"], ["autre", "Autre (saisir le prix)"]],
      lOption: "Option", options: [["base", "Prix unique (Base)"], ["hphc", "Heures pleines / heures creuses"]],
      lPrix: "Prix du kWh", lHP: "Prix du kWh en heures pleines", lHC: "Prix du kWh en heures creuses", lHeuresHC: "Heures creuses par jour",
      unite: function (d) { return d ? " (" + (SYMBOLES[d] || d) + " par kWh, taxes comprises)" : " (par kWh, taxes comprises)"; },
      lChargeHC: "Mes tâches lourdes tournent pendant les heures creuses (sauvegardes programmées la nuit…)",
      source: {
        fr: function (d, r) { return "Prix par défaut : grille officielle EDF « Tarif Bleu », option Base 3 ou 6 kVA (19,85 c€ de 9 à 36 kVA, option fermée aux nouveaux contrats), heures creuses 15,89 c€ et heures pleines 21,42 c€, TTC, applicable au " + d + ". Prochain changement attendu le " + r + " : vérifiez sur votre facture. L'abonnement n'est pas compté : vous le payez déjà."; },
        uk: function (d) { return "Prix par défaut : plafond Ofgem du " + d + " au 31 mars 2027, moyenne de Grande-Bretagne, prélèvement automatique (pas de TVA sur l'électricité jusqu'au 30 juin 2027). Votre région et votre contrat peuvent différer. Pas de prix par défaut pour les heures creuses (Economy 7) : saisissez ceux de votre contrat."; },
        us: function (d) { return "Prix par défaut : moyenne résidentielle des États-Unis en octobre 2026 (EIA, Electric Power Monthly, table 5.6.A, publiée le 22 décembre 2026). Le prix varie beaucoup d'un État à l'autre : reprenez celui de votre facture."; },
        autre: function () { return "Saisissez le prix du kWh de votre facture (taxes comprises)."; }
      },
      lienSource: function (d) { return "Source : " + d + " (lien dans « D'où viennent les prix par défaut », plus bas)."; },
      lAbo: "Abonnement mensuel à comparer", aAbo: "Par exemple le prix mensuel d'un serveur loué ou d'un service en ligne que le serveur remplacerait. Même monnaie que le prix du kWh.",
      lAchat: "Prix d'achat du matériel (facultatif)", aAchat: "Pour savoir en combien de mois le serveur maison est remboursé.",
      eAucun: "Ajoutez au moins un appareil.",
      eNombre: function (m) { return " : le nombre doit être un entier de 1 à " + m + "."; },
      eReposVide: " : saisissez la puissance au repos, en watts (mesurée à la prise, ou lue sur la fiche technique).",
      eW: function (l) { return " : « " + l + " » doit être un nombre positif, par exemple 6 ou 2,8."; },
      eTrop: function (m) { return " : plus de " + m + " W, c'est la puissance d'un radiateur. Vérifiez la valeur (en watts, pas en milliwatts)."; },
      eChargeRepos: " : la puissance en charge ne peut pas être plus faible qu'au repos.",
      eHeures: " : les heures en charge vont de 0 à 24.",
      ePrixVide: function (l) { return l + " : saisissez le prix de votre facture."; },
      ePrix: function (l) { return l + " : saisissez un nombre positif, par exemple 0,2001."; },
      ePrixCentimes: function (l, v) { return l + " : " + String(v).replace(".", ",") + " par kWh, c'est sans doute des centimes. Écrivez le prix en euros, par exemple 0,2001 pour 20,01 c€."; },
      eHeuresHC: "Heures creuses par jour : un nombre de 0 à 24 (8 en France).",
      eMontant: function (l) { return l + " : saisissez un montant positif, ou laissez vide."; },
      hResultat: "Résultat", cPeriode: "", cKwh: "Énergie", cCout: "Coût",
      jour: "Par jour", moisL: "Par mois", an: "Par an",
      moyenne: function (w) { return "Puissance moyenne : " + w + " W, jour et nuit."; },
      hParts: "Part de chaque appareil", cAppareil: "Appareil", cKwhJour: "kWh par jour", cCoutAn: "Coût par an", cPart: "Part du coût",
      hComparaison: "Serveur maison ou abonnement ?",
      compMoins: function (e, a, d, y) { return "L'électricité du serveur coûte " + e + " par mois, l'abonnement " + a + " : le serveur maison revient " + d + " moins cher par mois (" + y + " par an), hors prix du matériel."; },
      compPlus: function (e, a, d, y) { return "L'électricité du serveur coûte " + e + " par mois, plus que l'abonnement (" + a + ") : " + d + " de plus par mois (" + y + " par an), avant même le prix du matériel."; },
      retour: function (m) { return "Au prix d'achat saisi, le matériel est remboursé en " + m + " mois environ."; },
      hConseils: "Pour baisser la note",
      conseils: [
        ["Mesurez avant de changer quoi que ce soit.", " Un wattmètre branché entre la prise et le serveur donne la vraie consommation, pertes de l'alimentation comprises. Notez-la au repos, puis pendant une sauvegarde : ce sont les deux chiffres de ce calculateur."],
        ["Mettez les disques en veille quand ils ne servent pas.", " Un disque dur qui tourne consomme même sans rien lire. « sudo hdparm -S 241 /dev/sdX » l'arrête après 30 minutes sans accès (120 = 10 minutes) ; « sudo hdparm -C /dev/sdX » dit s'il tourne (active/idle) ou dort (standby). Pour garder le réglage au redémarrage sur Debian ou Ubuntu : le fichier /etc/hdparm.conf. Dépend du matériel : certains boîtiers USB et certains disques ignorent la commande, et un disque réveillé toutes les cinq minutes s'use plus qu'il n'économise."],
        ["Laissez powertop régler ce qui peut l'être.", " « sudo apt install powertop », puis « sudo powertop --auto-tune » active les économies d'énergie des périphériques (USB, SATA, PCI Express, audio). Le réglage se perd au redémarrage : lancez-le depuis un service systemd si le résultat vous convient. Dépend du matériel : le gain va de rien à plusieurs watts, surtout sur les processeurs Intel, et la mise en veille USB peut couper un clavier ou un disque externe."],
        ["Regardez dans le BIOS.", " Activez les états de veille du processeur (C-states, « package C-state ») et l'ASPM pour le PCI Express, désactivez ce qui ne sert pas (carte son, port série, éclairage). Les noms changent d'une carte mère à l'autre, et certaines n'offrent pas ces réglages."]
      ],
      note: "Estimation : la consommation réelle varie avec la température, l'âge du matériel et l'alimentation. Les valeurs proposées ne remplacent pas une mesure chez vous.",
      revoir: function (d) { return "Prix officiels relevés le 2 janvier 2027 ; à revérifier après le " + d + "."; }
    },
    en: {
      mois: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
      titre1: "1. Your devices", titre2: "2. Your electricity price", titre3: "3. Compare with a subscription (optional)",
      types: { minipc: "Mini PC", rpi: "Raspberry Pi", vieuxpc: "Old desktop PC", nas: "NAS", disque: "Hard drive", switch: "Network switch",
               box: "Internet router", autre: "Other device" },
      appareil: function (i, t) { return "Device " + i + " (" + t + ")"; },
      lType: "Device", lNombre: "Quantity", lRepos: "Idle power (W)", lCharge: "Power under load (W)",
      lHeures: "Hours under load per day",
      aAppareils: "Enter the power measured at the wall (a plug-in power meter is cheap), or the datasheet figure. \"Idle\": the server switched on and doing almost nothing, which is most of the day. \"Under load\": backups, transcoding, compiling. Empty = same as idle.",
      aBox: "Your router already runs for the household: only count it if you add one for the server.",
      mesure: function (m) { return "Suggested values: measured by Jeff Geerling (Raspberry Pi 5 at the wall, " + m + "). Replace them with your own."; },
      bAjouter: "Add a device", bRetirer: "Remove",
      lPays: "Country", pays: [["us", "United States (EIA average)"], ["uk", "United Kingdom (Ofgem price cap)"], ["fr", "France (EDF regulated tariff)"], ["autre", "Other (enter your price)"]],
      lOption: "Tariff", options: [["base", "Single rate"], ["hphc", "Peak / off-peak"]],
      lPrix: "Price per kWh", lHP: "Peak price per kWh", lHC: "Off-peak price per kWh", lHeuresHC: "Off-peak hours per day",
      unite: function (d) { return d ? " (" + (SYMBOLES[d] || d) + " per kWh, taxes included)" : " (per kWh, taxes included)"; },
      lChargeHC: "My heavy jobs run during off-peak hours (backups scheduled at night…)",
      source: {
        fr: function (d, r) { return "Default price: official EDF \"Tarif Bleu\" grid, Base option 3 or 6 kVA (€0.1985 from 9 to 36 kVA, closed to new contracts), off-peak €0.1589 and peak €0.2142, taxes included, in force since " + d + ". Next change expected on " + r + ": check your bill. The standing charge is not counted, since you pay it anyway."; },
        uk: function (d) { return "Default price: Ofgem price cap from " + d + " to March 31, 2027, Great Britain average, Direct Debit (no VAT on electricity until June 30, 2027). Your region and tariff may differ. No default off-peak (Economy 7) rates: enter the ones on your bill. The standing charge is not counted, since you pay it anyway."; },
        us: function (d) { return "Default price: US residential average for October 2026 (EIA Electric Power Monthly, table 5.6.A, released December 22, 2026). Prices vary a lot between states: use the one on your bill."; },
        autre: function () { return "Enter the price per kWh from your bill (taxes included)."; }
      },
      lienSource: function (d) { return "Source: " + d + " (link under \"Where the default prices come from\", below)."; },
      lAbo: "Monthly subscription to compare", aAbo: "For example the monthly price of a rented server or an online service your home server would replace. Same currency as the kWh price.",
      lAchat: "Hardware price (optional)", aAchat: "To see after how many months the home server has paid for itself.",
      eAucun: "Add at least one device.",
      eNombre: function (m) { return ": the quantity must be a whole number from 1 to " + m + "."; },
      eReposVide: ": enter the idle power in watts (measured at the wall, or from the datasheet).",
      eW: function (l) { return ": \"" + l + "\" must be a positive number, for example 6 or 2.8."; },
      eTrop: function (m) { return ": more than " + m + " W is what a space heater draws. Check the value (watts, not milliwatts)."; },
      eChargeRepos: ": power under load cannot be lower than idle power.",
      eHeures: ": hours under load go from 0 to 24.",
      ePrixVide: function (l) { return l + ": enter the price from your bill."; },
      ePrix: function (l) { return l + ": enter a positive number, for example 0.1864."; },
      ePrixCentimes: function (l, v) { return l + ": " + v + " per kWh is probably cents or pence. Enter it in dollars, pounds or euros, for example 0.1864 for 18.64¢."; },
      eHeuresHC: "Off-peak hours per day: a number from 0 to 24.",
      eMontant: function (l) { return l + ": enter a positive amount, or leave it empty."; },
      hResultat: "Result", cPeriode: "", cKwh: "Energy", cCout: "Cost",
      jour: "Per day", moisL: "Per month", an: "Per year",
      moyenne: function (w) { return "Average power: " + w + " W, day and night."; },
      hParts: "Share of each device", cAppareil: "Device", cKwhJour: "kWh per day", cCoutAn: "Cost per year", cPart: "Share of cost",
      hComparaison: "Home server or subscription?",
      compMoins: function (e, a, d, y) { return "The server's electricity costs " + e + " a month and the subscription " + a + ": the home server is " + d + " cheaper per month (" + y + " a year), not counting the hardware."; },
      compPlus: function (e, a, d, y) { return "The server's electricity costs " + e + " a month, more than the subscription (" + a + "): " + d + " more per month (" + y + " a year), before the hardware price."; },
      retour: function (m) { return "At the hardware price you entered, it pays for itself in about " + m + " months."; },
      hConseils: "How to lower the bill",
      conseils: [
        ["Measure before changing anything.", " A plug-in power meter between the outlet and the server gives the real draw, power supply losses included. Write it down at idle, then during a backup: those are the two numbers this calculator needs."],
        ["Spin down idle hard drives.", " A spinning drive draws power even when nothing reads from it. \"sudo hdparm -S 241 /dev/sdX\" stops it after 30 minutes without access (120 = 10 minutes); \"sudo hdparm -C /dev/sdX\" tells you whether it is spinning (active/idle) or asleep (standby). To keep the setting after a reboot on Debian or Ubuntu: the /etc/hdparm.conf file. Hardware-dependent: some USB enclosures and some drives ignore the command, and a drive woken up every five minutes wears out more than it saves."],
        ["Let powertop tune what it can.", " \"sudo apt install powertop\", then \"sudo powertop --auto-tune\" turns on power saving for devices (USB, SATA, PCI Express, audio). The setting is lost at reboot: run it from a systemd service once you are happy with the result. Hardware-dependent: the gain ranges from nothing to several watts, mostly on Intel CPUs, and USB autosuspend can cut off a keyboard or an external drive."],
        ["Check the BIOS.", " Enable CPU idle states (C-states, \"package C-state\") and ASPM for PCI Express, and disable what you don't use (onboard audio, serial port, RGB lighting). Names change from one motherboard to another, and some boards don't offer these settings."]
      ],
      note: "Estimate: real consumption varies with temperature, hardware age and power supply. Suggested values are no substitute for measuring your own hardware.",
      revoir: function (d) { return "Official prices checked on January 2, 2027; check again after " + d + "."; }
    }
  };
  function tx(langue) { return TXT[langue === "en" ? "en" : "fr"]; }

  function prixTexte(v, langue) { return v === null || v === undefined ? "" : (langue === "en" ? String(v) : String(v).replace(".", ",")); }

  // Valeurs initiales du formulaire (une ligne Raspberry Pi 5 : la seule mesure publiée retenue)
  function defauts(langue) {
    var pays = langue === "en" ? "us" : "fr", t = TARIFS[pays];
    return { appareils: [{ type: "rpi", nombre: "1", repos: prixTexte(MESURES.rpi.repos, langue), charge: prixTexte(MESURES.rpi.charge, langue), heures: "1" }],
             pays: pays, option: "base", prix: prixTexte(t.prix, langue), hp: prixTexte(t.hp, langue), hc: prixTexte(t.hc, langue),
             heuresHC: String(t.heuresHC), chargeEnHC: false, abonnement: "", achat: "" };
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

  function construireInterface(racine) {
    var langue = languePage(), T = tx(langue), d0 = defauts(langue);
    var lignes = [], compteur = 0, champs = {};
    racine.textContent = "";
    var bloc = el("div", "outil-bloc");
    racine.appendChild(bloc);

    function ligne(id, libelle, aide, controle, parent) {
      var d = el("div", "ligne"), lab = el("label", null, libelle);
      lab.setAttribute("for", id);
      controle.id = id;
      d.appendChild(lab); d.appendChild(controle);
      if (aide) { d.appendChild(el("span", "note", aide)); }
      (parent || bloc).appendChild(d);
      d.lab = lab;
      return d;
    }
    function texte(valeur, mode) {
      var i = document.createElement("input");
      i.type = "text"; i.value = valeur; i.autocomplete = "off"; i.spellcheck = false;
      i.setAttribute("inputmode", mode || "decimal");
      i.addEventListener("input", rafraichir);
      return i;
    }
    function choix(options, valeur, quand) {
      var s = document.createElement("select");
      options.forEach(function (o) { var op = el("option", null, o[1]); op.value = String(o[0]); s.appendChild(op); });
      s.value = String(valeur);
      s.addEventListener("change", quand || rafraichir);
      return s;
    }

    bloc.appendChild(el("h2", null, T.titre1));
    bloc.appendChild(el("p", "note", T.aAppareils));
    var liste = el("div", "appareils");
    bloc.appendChild(liste);
    var bAjouter = el("button", null, T.bAjouter);
    bAjouter.type = "button";
    bloc.appendChild(bAjouter);

    function ajouterLigne(a) {
      var k = ++compteur, boite = el("fieldset", "appareil"), L = { boite: boite };
      var titre = el("legend", null, "");
      boite.appendChild(titre);
      L.titre = titre;
      L.type = choix(TYPES.map(function (t) { return [t, T.types[t]]; }), a.type, function () {
        var m = MESURES[L.type.value];  // mesure publiée : proposée seulement si l'utilisateur n'a rien saisi
        if (m && L.repos.value.trim() === "" && L.charge.value.trim() === "") {
          L.repos.value = prixTexte(m.repos, langue); L.charge.value = prixTexte(m.charge, langue);
        }
        rafraichir();
      });
      ligne("el-type-" + k, T.lType, null, L.type, boite);
      L.nombre = texte(a.nombre, "numeric");
      ligne("el-nombre-" + k, T.lNombre, null, L.nombre, boite);
      L.repos = texte(a.repos);
      ligne("el-repos-" + k, T.lRepos, null, L.repos, boite);
      L.charge = texte(a.charge);
      ligne("el-charge-" + k, T.lCharge, null, L.charge, boite);
      L.heures = texte(a.heures);
      ligne("el-heures-" + k, T.lHeures, null, L.heures, boite);
      L.aide = el("p", "note", "");
      boite.appendChild(L.aide);
      var bRetirer = el("button", null, T.bRetirer);
      bRetirer.type = "button";
      bRetirer.addEventListener("click", function () {
        liste.removeChild(boite);
        lignes.splice(lignes.indexOf(L), 1);
        rafraichir();
      });
      boite.appendChild(bRetirer);
      liste.appendChild(boite);
      lignes.push(L);
      return L;
    }
    d0.appareils.forEach(ajouterLigne);
    bAjouter.addEventListener("click", function () {
      var L = ajouterLigne({ type: "minipc", nombre: "1", repos: "", charge: "", heures: "1" });
      rafraichir();
      if (L.repos.focus) { L.repos.focus(); }
    });

    bloc.appendChild(el("h2", null, T.titre2));
    champs.pays = choix(T.pays, d0.pays, function () {  // nouveau pays : ses prix par défaut remplacent les champs
      var t = TARIFS[champs.pays.value];
      champs.prix.value = prixTexte(t.prix, langue); champs.hp.value = prixTexte(t.hp, langue);
      champs.hc.value = prixTexte(t.hc, langue); champs.heuresHC.value = String(t.heuresHC);
      rafraichir();
    });
    ligne("el-pays", T.lPays, null, champs.pays);
    champs.option = choix(T.options, d0.option);
    ligne("el-option", T.lOption, null, champs.option);
    champs.prix = texte(d0.prix);
    var lPrix = ligne("el-prix", T.lPrix, null, champs.prix);
    champs.hp = texte(d0.hp);
    var lHP = ligne("el-hp", T.lHP, null, champs.hp);
    champs.hc = texte(d0.hc);
    var lHC = ligne("el-hc", T.lHC, null, champs.hc);
    champs.heuresHC = texte(d0.heuresHC);
    var lHeuresHC = ligne("el-heures-hc", T.lHeuresHC, null, champs.heuresHC);
    var dHC = el("div", "ligne"), cHC = document.createElement("input"), labHC = el("label", null, " " + T.lChargeHC);
    cHC.type = "checkbox"; cHC.id = "el-charge-hc";
    labHC.setAttribute("for", "el-charge-hc");
    cHC.addEventListener("change", rafraichir);
    dHC.appendChild(cHC); dHC.appendChild(labHC);
    bloc.appendChild(dHC);
    var source = el("p", "note", "");
    bloc.appendChild(source);

    bloc.appendChild(el("h2", null, T.titre3));
    champs.abonnement = texte("");
    ligne("el-abo", T.lAbo, T.aAbo, champs.abonnement);
    champs.achat = texte("");
    ligne("el-achat", T.lAchat, T.aAchat, champs.achat);

    var erreurs = el("div", "resultat erreur");
    erreurs.setAttribute("role", "status");
    var sortie = el("div", null);
    racine.appendChild(erreurs);
    racine.appendChild(sortie);

    function lire() {
      var o = { appareils: lignes.map(function (L) {
        return { type: L.type.value, nombre: L.nombre.value, repos: L.repos.value, charge: L.charge.value, heures: L.heures.value };
      }) };
      Object.keys(champs).forEach(function (k) { o[k] = champs[k].value; });
      o.chargeEnHC = cHC.checked;
      return o;
    }

    function tableau(entetes, rangees) {
      var tab = el("table"), tr = el("tr");
      entetes.forEach(function (h) { tr.appendChild(el("th", null, h)); });
      tab.appendChild(tr);
      rangees.forEach(function (r) {
        var l = el("tr");
        r.forEach(function (c) { l.appendChild(el("td", null, c)); });
        tab.appendChild(l);
      });
      var d = el("div", "tableau"); d.appendChild(tab);
      return d;
    }

    function rafraichir() {
      var o = lire(), t = TARIFS[o.pays] || TARIFS.autre, devise = t.devise;
      lignes.forEach(function (L, i) {
        L.titre.textContent = T.appareil(i + 1, T.types[L.type.value]);
        var m = MESURES[L.type.value];
        L.aide.textContent = (m && L.repos.value.trim() === prixTexte(m.repos, langue) && L.charge.value.trim() === prixTexte(m.charge, langue)) ?
          T.mesure(dateLisible(m.date, langue)) : (L.type.value === "box" ? T.aBox : "");
        L.aide.style.display = L.aide.textContent ? "" : "none";
      });
      var hphc = o.option === "hphc";
      lPrix.style.display = hphc ? "none" : "";
      [lHP, lHC, lHeuresHC, dHC].forEach(function (x) { x.style.display = hphc ? "" : "none"; });
      lPrix.lab.textContent = T.lPrix + T.unite(devise);
      lHP.lab.textContent = T.lHP + T.unite(devise);
      lHC.lab.textContent = T.lHC + T.unite(devise);
      // Les outils ne posent aucune adresse externe (tester_reseau.js) : le lien cliquable est dans le texte de la page.
      source.textContent = T.source[o.pays](dateLisible(t.date, langue), dateLisible(t.revoir, langue)) +
        (t.url ? " " + T.lienSource(t.url.split("/")[2]) + " " + T.revoir(dateLisible(t.revoir, langue)) : "");

      var s = calculer(o, langue);
      erreurs.textContent = ""; sortie.textContent = "";
      if (s.erreurs.length) {
        erreurs.style.display = "";
        s.erreurs.forEach(function (m) { erreurs.appendChild(el("div", null, m)); });
        return;
      }
      erreurs.style.display = "none";
      var res = el("div", "resultat");
      res.setAttribute("role", "status");
      var sep = langue === "en" ? ": " : " : ";
      res.appendChild(el("div", "grand", T.moisL + sep + argent(s.coutMois, devise, langue) + " · " + T.an + sep + argent(s.coutAn, devise, langue)));
      res.appendChild(el("div", null, T.moyenne(fixe(s.wattsMoyens, 1, langue))));
      sortie.appendChild(res);
      sortie.appendChild(el("h3", null, T.hResultat));
      sortie.appendChild(tableau(["", T.cKwh, T.cCout], [
        [T.jour, kwh(s.kwhJour, langue), argent(s.coutJour, devise, langue, s.coutJour < 1 ? 3 : 2)],
        [T.moisL, kwh(s.kwhMois, langue), argent(s.coutMois, devise, langue)],
        [T.an, kwh(s.kwhAn, langue), argent(s.coutAn, devise, langue)]
      ]));
      if (s.appareils.length > 1) {
        sortie.appendChild(el("h3", null, T.hParts));
        sortie.appendChild(tableau([T.cAppareil, T.cKwhJour, T.cCoutAn, T.cPart], s.appareils.map(function (a) {
          return [a.nom + (a.nombre > 1 ? " × " + a.nombre : ""), fixe(a.kwh, 3, langue), argent(a.cout * 365, devise, langue), pourcent(a.part, langue)];
        })));
      }
      if (s.comparaison) {
        var c = s.comparaison;
        sortie.appendChild(el("h3", null, T.hComparaison));
        var f = c.ecartMois >= 0 ? T.compMoins : T.compPlus;
        sortie.appendChild(el("p", null, f(argent(s.coutMois, devise, langue), argent(c.abonnement, devise, langue),
                                           argent(Math.abs(c.ecartMois), devise, langue), argent(Math.abs(c.ecartAn), devise, langue))));
        if (c.retour !== null) { sortie.appendChild(el("p", null, T.retour(fixe(Math.ceil(c.retour), 0, langue)))); }
      }
      sortie.appendChild(el("h3", null, T.hConseils));
      var ul = el("ul", "conseils");
      T.conseils.forEach(function (x) {
        var li = el("li");
        li.appendChild(el("strong", null, x[0]));
        li.appendChild(document.createTextNode(x[1]));
        ul.appendChild(li);
      });
      sortie.appendChild(ul);
      sortie.appendChild(el("p", "note", T.note));
    }

    rafraichir();
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { TXT: TXT, TARIFS: TARIFS, MESURES: MESURES, TYPES: TYPES, nombre: nombre, calculer: calculer, argent: argent,
                       fixe: fixe, kwh: kwh, pourcent: pourcent, dateLisible: dateLisible, defauts: defauts, construireInterface: construireInterface };
  }
  if (typeof document !== "undefined") {
    var demarrer = function () {
      var racine = document.getElementById("outil");
      if (racine) { construireInterface(racine); }
    };
    if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", demarrer); } else { demarrer(); }
  }
}());
