// Mode démo : mêmes fonctions que db.js, données en mémoire (reproduit les règles de la base).
export const DEMO = true
const T = () => new Date().toISOString()
const D = () => T().slice(0, 10)
const id = () => crypto.randomUUID()
const wait = (x) => new Promise(r => setTimeout(() => r(structuredClone(x)), 60))

const USERS = {
  'kim@kimmys.app': { id: 'u-kim', email: 'kim@kimmys.app', nom: 'KIM', role: 'gerante', actif: true },
  'hadizatou@kimmys.app': { id: 'u-hadi', email: 'hadizatou@kimmys.app', nom: 'Hadizatou Touré', role: 'comptable', actif: true },
  'binta@kimmys.app': { id: 'u-binta', email: 'binta@kimmys.app', nom: 'Binta', role: 'stock', actif: true },
  'hawa@kimmys.app': { id: 'u-hawa', email: 'hawa@kimmys.app', nom: 'Hawa', role: 'stock', actif: true }
}
let me = null
const role = () => me?.role
const admin = () => ['gerante', 'comptable'].includes(role())
const deny = () => { throw new Error("Vous n'avez pas le droit de faire cette opération.") }

const cd = ['Matières premières', 'Emballages', 'Gaz / charbon', 'Salaires', 'Loyer', 'Électricité', 'Eau', 'Transport', 'Crédit téléphone / forfait', "Frais de livraison payés par Kimmy's", 'Dépenses diverses'].map((nom, i) => ({ id: i + 1, nom, actif: true }))
const cp = ['Nems panés', 'Nems simples', 'Box mixtes', 'Petits fours', 'Mini box', 'Précuits'].map((nom, i) => ({ id: i + 1, nom, ordre: i + 1 }))
const emb = [['Bol rond carton', 30], ['Carton box mixte', 25], ['Carton petit four blanc', 10], ['Cup carton individuel', 30], ['Cup sauce moyenne', 60], ['Cup sauce mini', 30], ['Plateau aluminium XXL', 5], ['Cup sauce XXL', 10], ['Bol plastique M', 20]]
  .map(([nom, s], i) => ({ id: i + 1, nom, unite: 'pièce', seuil_alerte: s, actif: true, dernier_prix_unitaire: [250, 300, 600, 30, 15, 30, 3500, 110, 130][i] }))
const ing = [['Feuilles', 'paquet'], ['Oignons', 'kg'], ['Viande', 'kg'], ['Poulet', 'kg'], ['Fromage', 'kg'], ['Frites', 'kg'], ['Vermicelles', 'paquet'], ['Épices', 'sachet'], ['Huile', 'litre'], ['Mayonnaise', 'pot'], ['Chapelure', 'paquet'], ['Gaz', 'bouteille'], ['Charbon', 'sac']]
  .map(([nom, unite], i) => ({ id: i + 1, nom, unite, type: i > 10 ? 'energie' : 'ingredient', categorie_depense_id: i > 10 ? 3 : 1, seuil_alerte: i > 10 ? 1 : 1, actif: true }))
const P = [['Box nems panés 8 p.', '8 nems panés + frites + sauce', 5000, 1, [[1, 1], [5, 1]]], ['Box nems panés 20 p.', '20 nems panés + frites + sauce', 10000, 1, [[2, 1], [5, 2]]],
  ['Plateau nems panés XXL 40 p.', '40 nems panés + frites + salade + 2 cups sauce XXL', 20000, 1, [[7, 1], [8, 2]]], ['Box nems simples 10 p.', '10 nems + salade + frites + 2 sauces', 5000, 2, [[1, 1], [5, 2]]],
  ['Box nems simples 20 p.', '20 nems + salade + frites + 2 sauces', 10000, 2, [[2, 1], [5, 2]]], ['Box mixte pané + simple', 'Nems panés + nems simples', 10000, 3, [[2, 1], [5, 2]]],
  ['Box mixte pané + tortilla', 'Nems panés + tortilla + frites + 2 sauces', 10000, 3, [[2, 1], [5, 2]]], ['Box mixte pané + tortilla + croque monsieur', '+ frites + sauce', 12500, 3, [[2, 1], [5, 2]]],
  ['Box tortilla', 'Tortilla + frites + sauces', 5000, 3, [[1, 1], [5, 1]]], ['Box petits fours 45 p.', '45 petits fours', 20000, 4, [[3, 1], [5, 2]]],
  ['Mini box individuelle 4 p.', '4 pièces', 3000, 5, [[4, 1], [6, 1]]], ['Mini box individuelle 6 p.', '6 pièces', 5000, 5, [[4, 1], [6, 1]]],
  ['Nems panés précuits 12 p.', '12 nems panés précuits', 5000, 6, [[9, 1]]], ['Nems simples précuits 15 p.', '15 nems simples précuits', 5000, 6, [[9, 1]]], ['Nems simples précuits 20 p.', '20 nems simples précuits', 7000, 6, [[9, 1]]]]
const db = {
  categories_depense: cd, categories_produit: cp, emballages: emb, ingredients: ing,
  produits: P.map(([nom, composition, prix, categorie_id], i) => ({ id: i + 1, nom, composition, prix, categorie_id, actif: true, ordre: i + 1 })),
  produit_emballages: P.flatMap((p, i) => p[4].map(([e, q]) => ({ produit_id: i + 1, emballage_id: e, quantite: q }))),
  livreurs: [{ id: 1, nom: 'Livreur 1', telephone: '', actif: true }], fournisseurs: [],
  recettes: ['Nems panés', 'Nems simples', 'Tortilla', 'Petits fours', 'Croque monsieur', 'Frites'].map((nom, i) => ({ id: i + 1, nom, pieces_obtenues: i === 0 ? 240 : null })),
  recette_lignes: [{ id: 1, recette_id: 1, ingredient_id: 1, quantite: 3 }, { id: 2, recette_id: 1, ingredient_id: 3, quantite: 2 }, { id: 3, recette_id: 1, ingredient_id: 2, quantite: 1 }, { id: 4, recette_id: 1, ingredient_id: 11, quantite: 1 }, { id: 5, recette_id: 1, ingredient_id: 9, quantite: 2 }],
  evenements: [{ id: 'ev1', nom: 'Fiançailles', date_evenement: new Date(Date.now() + 6 * 864e5).toISOString().slice(0, 10), lieu: 'Hamdallaye ACI', montant_total: 300000, statut: 'a_venir', client_nom: 'Awa Traoré', client_tel: '76 00 00 00', heure_livraison: '14 h', conditions: "50 % d'avance, solde à la livraison", created_at: T() }],
  clients: [], ventes: [], vente_lignes: [], vente_paiements: [], avances: [], depenses: [], productions: [], production_lignes: [], clotures: [],
  caisse: [['especes', 150000]].map(([moyen, montant]) => ({ id: id(), date_heure: T(), type: 'solde_initial', moyen, montant, libelle: 'Solde de départ (démo)', created_by: 'u-hadi' })),
  stock: emb.map(e => ({ id: id(), date_heure: T(), emballage_id: e.id, quantite: e.id === 1 ? 12 : 60, motif: 'inventaire' })).concat(ing.map(i => ({ id: id(), date_heure: T(), ingredient_id: i.id, quantite: i.id === 4 ? 0 : 3, motif: 'inventaire' })))
}
let seq = 100

// --- Connexion
export const versEmail = s => (s.includes('@') ? s.trim() : s.trim().toLowerCase() + '@kimmys.app')
let cbs = []
export async function connexion(identifiant) {
  const u = USERS[versEmail(identifiant)]
  if (!u) throw new Error('Démo : utilisez kim, hadizatou, binta ou hawa (mot de passe au choix).')
  me = u; const s = { user: { id: u.id, email: u.email } }; cbs.forEach(c => c(s)); return s
}
export async function deconnexion() { me = null; cbs.forEach(c => c(null)) }
export async function session() { return me ? { user: { id: me.id } } : null }
export const surAuth = cb => { cbs.push(cb); return { unsubscribe: () => (cbs = cbs.filter(x => x !== cb)) } }
export async function profil(uid) { return wait(Object.values(USERS).find(u => u.id === uid)) }
export async function profils() { return wait(Object.values(USERS)) }
export async function majProfil(uid, patch) { admin() || deny(); Object.assign(Object.values(USERS).find(u => u.id === uid), patch) }

// --- Photos
const blobs = {}
export async function urls() { return { ...blobs } }
export async function uploadPhoto(blob, dossier) { const p = dossier + '/' + id() + '.jpg'; blobs[p] = URL.createObjectURL(blob); return p }

export async function referentiel(isAdmin) {
  return wait({ produits: db.produits, categoriesProduit: db.categories_produit, categoriesDepense: db.categories_depense, emballages: db.emballages, ingredients: db.ingredients,
    livreurs: db.livreurs, fournisseurs: db.fournisseurs, produitEmballages: db.produit_emballages, evenements: isAdmin ? db.evenements : [],
    recettes: db.recettes.map(r => ({ ...r, lignes: db.recette_lignes.filter(l => l.recette_id === r.id) })), urls: { ...blobs } })
}

// --- Ventes
const actif = x => !x.annule_le
export async function ventes(depuis, jusqua) {
  return wait(db.ventes.filter(v => v.created_at >= depuis && (!jusqua || v.created_at < jusqua)).sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map(v => ({ ...v, vente_lignes: db.vente_lignes.filter(l => l.vente_id === v.id), vente_paiements: db.vente_paiements.filter(p => p.vente_id === v.id) })))
}
export async function creerVente({ vente, lignes, paiements }) {
  me || deny()
  db.ventes.push({ total: 0, remise: 0, created_at: T(), ...vente, created_by: me.id })
  for (const l of lignes) {
    const prix = l.prix_unitaire ?? db.produits.find(p => p.id === l.produit_id).prix
    db.vente_lignes.push({ id: ++seq, ...l, prix_unitaire: prix, vente_id: vente.id })
    db.produit_emballages.filter(pe => pe.produit_id === l.produit_id).forEach(pe => db.stock.push({ id: id(), date_heure: T(), emballage_id: pe.emballage_id, quantite: -pe.quantite * l.quantite, motif: 'vente', vente_id: vente.id }))
  }
  const v = db.ventes.find(x => x.id === vente.id)
  v.total = db.vente_lignes.filter(l => l.vente_id === v.id).reduce((s, l) => s + l.quantite * l.prix_unitaire, 0) - (v.remise || 0)
  for (const p of paiements) {
    db.vente_paiements.push({ id: ++seq, ...p, vente_id: vente.id })
    db.caisse.push({ id: id(), date_heure: v.created_at, type: v.evenement_id ? 'acompte_evenement' : 'vente', moyen: v.evenement_id ? 'wave' : p.moyen, montant: p.montant, libelle: 'Vente ' + (v.client_nom || ''), vente_id: v.id, evenement_id: v.evenement_id, created_by: me.id })
  }
}
export async function trouverClient(tel) { return wait(db.clients.find(c => c.telephone === (tel || '').replace(/\D/g, '')) || null) }
export async function sauverClient(c) {
  const tel = c.telephone.replace(/\D/g, ''); let x = db.clients.find(k => k.telephone === tel)
  if (x) Object.assign(x, c, { telephone: tel }); else db.clients.push(x = { id: id(), ...c, telephone: tel }); return wait(x)
}
const ann = (uid, motif) => ({ annule_le: T(), annule_par: uid, motif_annulation: motif })
export async function annulerVente(vid, motif, uid) {
  admin() || deny(); Object.assign(db.ventes.find(v => v.id === vid), ann(uid, motif))
  db.caisse.filter(c => c.vente_id === vid && actif(c)).forEach(c => Object.assign(c, ann(uid, motif)))
  db.stock.filter(s => s.vente_id === vid && s.motif === 'vente').forEach(s => db.stock.push({ ...s, id: id(), quantite: -s.quantite, motif: 'annulation' }))
}

// --- Caisse
export async function soldes() {
  admin() || deny(); const r = {}; db.caisse.filter(actif).forEach(c => (r[c.moyen] = (r[c.moyen] || 0) + c.montant))
  return wait(Object.entries(r).map(([moyen, solde]) => ({ moyen, solde })))
}
export async function mouvements(depuis) { if (!admin()) return []; return wait(db.caisse.filter(c => c.date_heure >= depuis).sort((a, b) => b.date_heure.localeCompare(a.date_heure))) }
export async function ajouterMouvements(rows) {
  for (const r of rows) if (!(admin() || (admin() && r.montant > 0))) deny()
  rows.forEach(r => db.caisse.push({ id: id(), date_heure: T(), created_by: me.id, ...r }))
}
export async function annulerMouvement(mid, motif, uid) { admin() || deny(); Object.assign(db.caisse.find(c => c.id === mid), ann(uid, motif)) }
export async function aReverser() {
  const r = {}; db.caisse.filter(c => actif(c) && c.livreur_id && ['livraison_a_reverser', 'reversement_livreur'].includes(c.type)).forEach(c => (r[c.livreur_id] = (r[c.livreur_id] || 0) + c.montant))
  return wait(Object.entries(r).filter(([, v]) => v).map(([k, v]) => ({ livreur_id: +k, nom: db.livreurs.find(l => l.id === +k)?.nom, a_reverser: v })))
}
const vAvance = a => {
  const dep = db.depenses.filter(d => d.avance_id === a.id && actif(d)).reduce((s, d) => s + d.montant, 0)
  const rendu = db.caisse.filter(c => c.avance_id === a.id && c.type === 'retour_avance' && actif(c)).reduce((s, c) => s + c.montant, 0)
  return { ...a, depense: dep, rendu, reste: a.montant - dep - rendu }
}
export async function avances(date) { return wait(db.avances.filter(a => a.date_jour === date && (admin() || a.remise_a === me.id)).map(vAvance)) }
export async function creerAvance(a) {
  admin() || deny(); const x = { id: id(), date_jour: D(), moyen: 'especes', cloturee: false, created_at: T(), ...a }
  db.avances.push(x); db.caisse.push({ id: id(), date_heure: T(), type: 'avance', moyen: x.moyen, montant: -x.montant, libelle: 'Avance courses ' + (x.remise_a_nom || ''), avance_id: x.id, created_by: me.id })
}
export async function cloturerAvance(aid) { admin() || deny(); db.avances.find(a => a.id === aid).cloturee = true }
export async function depenses(depuis) { return wait(db.depenses.filter(d => d.date_jour >= depuis && (admin() || d.created_by === me.id)).sort((a, b) => b.created_at.localeCompare(a.created_at))) }
function insererDepense(d) {
  const x = { id: id(), date_jour: D(), moyen: 'especes', created_at: T(), created_by: me.id, ...d }
  db.depenses.push(x)
  if (!x.avance_id) db.caisse.push({ id: id(), date_heure: x.date_jour < D() ? x.date_jour + 'T18:00:00.000Z' : T(), type: 'depense', moyen: x.moyen, montant: -x.montant, libelle: x.libelle, categorie_id: x.categorie_id, evenement_id: x.evenement_id, depense_id: x.id, created_by: me.id })
  if (x.quantite > 0 && (x.ingredient_id || x.emballage_id)) db.stock.push({ id: id(), date_heure: T(), ingredient_id: x.ingredient_id, emballage_id: x.emballage_id, quantite: x.quantite, motif: 'achat', depense_id: x.id })
  return x
}
export async function creerDepense(d) { if (!d.avance_id && !admin()) deny(); insererDepense(d) }
export async function annulerDepense(did, motif, uid) {
  admin() || deny(); Object.assign(db.depenses.find(d => d.id === did), ann(uid, motif))
  db.caisse.filter(c => c.depense_id === did && actif(c)).forEach(c => Object.assign(c, ann(uid, motif)))
  db.stock.filter(s => s.depense_id === did && s.motif === 'achat').forEach(s => db.stock.push({ ...s, id: id(), quantite: -s.quantite, motif: 'annulation' }))
}
export async function clotureDuJour(date) { return wait(db.clotures.find(c => c.date_jour === date) || null) }
export async function cloturer(row) { admin() || deny(); db.clotures.push({ ...row, cloture_par: me.id, created_at: T() }) }

// --- Production & stock
export async function productions(depuis) { return wait(db.productions.filter(p => p.date_jour >= depuis).map(p => ({ ...p, production_lignes: db.production_lignes.filter(l => l.production_id === p.id) })).sort((a, b) => b.created_at.localeCompare(a.created_at))) }
export async function creerProduction(p, lignes) {
  const pr = { date_jour: D(), type: 'journaliere', created_at: T(), created_by: me.id, ...p }; db.productions.push(pr)
  for (const l0 of lignes) {
    const l = { id: ++seq, ...l0, production_id: pr.id }
    if (l.ingredient_id && !l.libelle) l.libelle = db.ingredients.find(i => i.id === l.ingredient_id).nom
    if (l.achete && l.prix > 0) {
      if (!l.avance_id && !admin()) throw new Error("Achat payé directement depuis la caisse : seule la comptable peut l'enregistrer. Choisir « Avance du matin ».")
      l.categorie_id = l.categorie_id || db.ingredients.find(i => i.id === l.ingredient_id)?.categorie_depense_id || 11
      l.depense_id = insererDepense({ date_jour: pr.date_jour, libelle: l.libelle, categorie_id: l.categorie_id, montant: l.prix, moyen: l.moyen || 'especes', avance_id: l.avance_id, evenement_id: pr.evenement_id, production_id: pr.id, ingredient_id: l.ingredient_id, quantite: l.quantite }).id
    }
    if (l.ingredient_id && l.quantite > 0) db.stock.push({ id: id(), date_heure: T(), ingredient_id: l.ingredient_id, quantite: -l.quantite, motif: 'production', production_id: pr.id })
    db.production_lignes.push(l)
  }
}
export async function stock() {
  const q = (k, v) => db.stock.filter(s => s[k] === v).reduce((a, s) => a + s.quantite, 0)
  return wait([...db.emballages.filter(e => e.actif).map(e => ({ genre: 'emballage', ...e, quantite: q('emballage_id', e.id) })),
    ...db.ingredients.filter(i => i.actif).map(i => ({ genre: i.type, ...i, quantite: q('ingredient_id', i.id) }))].map(x => ({ ...x, alerte: x.quantite < x.seuil_alerte })).sort((a, b) => a.nom.localeCompare(b.nom)))
}
export async function mouvementStock(m) { if (!['perte', 'inventaire', 'ajustement'].includes(m.motif)) deny(); db.stock.push({ id: id(), date_heure: T(), created_by: me.id, ...m }) }
export async function pertes(depuis) { return wait(db.stock.filter(s => s.motif === 'perte' && s.date_heure >= depuis).reverse()) }
const tab = g => (g === 'emballage' ? db.emballages : db.ingredients)
export async function majArticle(genre, aid, patch) { Object.assign(tab(genre).find(x => x.id === aid), patch) }
export async function ajouterArticle(genre, row) { tab(genre).push({ id: ++seq, actif: true, seuil_alerte: 0, ...row }) }
export async function sauverRecette(r, lignes) {
  let rid = r.id
  if (rid) Object.assign(db.recettes.find(x => x.id === rid), { nom: r.nom, pieces_obtenues: r.pieces_obtenues })
  else db.recettes.push({ id: rid = ++seq, nom: r.nom, pieces_obtenues: r.pieces_obtenues })
  db.recette_lignes = db.recette_lignes.filter(l => l.recette_id !== rid).concat(lignes.map(l => ({ id: ++seq, recette_id: rid, ingredient_id: l.ingredient_id, quantite: l.quantite })))
}

// --- Catalogue, livreurs, événements
export async function sauverProduit(p, e) {
  admin() || deny(); let pid = p.id
  if (pid) Object.assign(db.produits.find(x => x.id === pid), p); else db.produits.push({ ...p, id: pid = ++seq, ordre: 99 })
  db.produit_emballages = db.produit_emballages.filter(x => x.produit_id !== pid).concat(e.map(x => ({ produit_id: pid, emballage_id: x.emballage_id, quantite: x.quantite })))
}
export async function majProduit(pid, patch) { admin() || deny(); Object.assign(db.produits.find(x => x.id === pid), patch) }
// anciens livrets : exemple fictif en démo
const HIST = ['2026-11', '2026-10'].flatMap(m => { let s = 25000; return [{ mois: m, ordre: 0, libelle: 'Report', solde: s }, ...[1, 2, 3].flatMap(j => [
  { mois: m, ordre: j * 2 - 1, date_jour: `${m}-0${j}`, libelle: 'Dépenses du jour', sortie: 20000, solde: (s -= 20000) },
  { mois: m, ordre: j * 2, date_jour: `${m}-0${j}`, libelle: 'TOTAL VENTE', entree: 35000, solde: (s += 35000) }])] })
export async function historiqueMois() { admin() || deny(); return wait(HIST.filter(h => h.ordre === 0)) }
export async function historique(m) { admin() || deny(); return wait(HIST.filter(h => h.mois === m)) }
export async function ajouterLivreur(l) { admin() || deny(); db.livreurs.push({ id: ++seq, actif: true, ...l }) }
export async function majLivreur(lid, patch) { admin() || deny(); Object.assign(db.livreurs.find(l => l.id === lid), patch) }
export async function evenements() {
  admin() || deny()
  return wait(db.evenements.map(e => {
    const enc = db.caisse.filter(c => c.evenement_id === e.id && c.montant > 0 && actif(c)).reduce((s, c) => s + c.montant, 0)
    const dep = db.depenses.filter(d => d.evenement_id === e.id && actif(d)).reduce((s, d) => s + d.montant, 0)
    return { ...e, encaisse: enc, reste_a_encaisser: e.montant_total - enc, depenses: dep, marge_prevue: e.montant_total - dep }
  }))
}
export async function depensesEvenement(eid) { return wait(db.depenses.filter(d => d.evenement_id === eid && actif(d))) }
export async function paiementsEvenement(eid) { return wait(db.caisse.filter(c => c.evenement_id === eid && c.montant > 0 && actif(c))) }
export async function caisseEvenement(eid) { return wait(db.caisse.filter(c => c.evenement_id === eid && c.moyen === 'wave' && actif(c)).reduce((s, c) => s + c.montant, 0)) }
export async function sauverEvenement(e) { admin() || deny(); if (e.id) Object.assign(db.evenements.find(x => x.id === e.id), e); else db.evenements.push({ ...e, id: id(), created_at: T() }) }

export async function stockMouvements(debut, fin) { return wait(db.stock.filter(s => s.date_heure >= debut && s.date_heure < fin)) }

const reglages = {}
export async function reglage(cle) { return wait(reglages[cle] ?? null) }
export async function sauverReglage(cle, valeur) { admin() || deny(); reglages[cle] = structuredClone(valeur) }
