// Accès aux données Kimmy's (Supabase). Toutes les fonctions renvoient des données ou lèvent une erreur en français.
import { createClient } from '@supabase/supabase-js'

const sb = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true }
})

const msg = e => {
  const m = e?.message || String(e)
  if (/row-level security|permission denied/i.test(m)) return "Vous n'avez pas le droit de faire cette opération."
  if (/Invalid login credentials/i.test(m)) return 'Identifiant ou mot de passe incorrect.'
  if (/Failed to fetch|NetworkError|network/i.test(m)) return 'Pas de connexion internet. Réessayez.'
  return m
}
const ok = ({ data, error }) => { if (error) throw new Error(msg(error)); return data }

export const DEMO = false

// --- Connexion ---------------------------------------------------------
export const versEmail = id => (id.includes('@') ? id.trim() : id.trim().toLowerCase() + '@kimmys.app')
export async function connexion(identifiant, mdp) {
  const r = await sb.auth.signInWithPassword({ email: versEmail(identifiant), password: mdp })
  if (r.error) throw new Error(msg(r.error))
  return r.data.session
}
export const deconnexion = () => sb.auth.signOut()
export async function session() { return (await sb.auth.getSession()).data.session }
export const surAuth = cb => sb.auth.onAuthStateChange((_e, s) => cb(s)).data.subscription
export async function profil(uid) { return ok(await sb.from('profiles').select('*').eq('id', uid).maybeSingle()) }
export async function profils() { return ok(await sb.from('profiles').select('*').order('nom')) }
export async function majProfil(id, patch) { return ok(await sb.from('profiles').update(patch).eq('id', id)) }

// --- Photos -------------------------------------------------------------
const urlCache = {}
export async function urls(paths) {
  const manquants = [...new Set(paths.filter(p => p && !urlCache[p]))]
  if (manquants.length) {
    const { data } = await sb.storage.from('photos').createSignedUrls(manquants, 60 * 60 * 24 * 7)
    ;(data || []).forEach(d => { if (d.signedUrl) urlCache[d.path] = d.signedUrl })
  }
  return urlCache
}
export async function uploadPhoto(blob, dossier) {
  const path = `${dossier}/${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.jpg`
  ok(await sb.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg' }))
  return path
}

// --- Listes de référence -----------------------------------------------
export async function referentiel(admin) {
  const q = t => sb.from(t).select('*')
  const [produits, categoriesProduit, categoriesDepense, emballages, ingredients, livreurs, fournisseurs, recettes, recetteLignes, produitEmballages, evenements] = await Promise.all([
    q('produits').order('ordre'), q('categories_produit').order('ordre'), q('categories_depense').order('id'),
    q('emballages').order('nom'), q('ingredients').order('nom'), q('livreurs').order('nom'), q('fournisseurs').order('nom'),
    q('recettes').order('nom'), q('recette_lignes').order('id'), q('produit_emballages'),
    admin ? q('evenements').order('date_evenement') : Promise.resolve({ data: [] })
  ]).then(rs => rs.map(ok))
  const ref = { produits, categoriesProduit, categoriesDepense, emballages, ingredients, livreurs, fournisseurs, produitEmballages, evenements,
    recettes: recettes.map(r => ({ ...r, lignes: recetteLignes.filter(l => l.recette_id === r.id) })) }
  ref.urls = await urls([...produits, ...emballages, ...ingredients, ...categoriesProduit].map(x => x.photo_path)).catch(() => ({}))
  return ref
}

// --- Ventes --------------------------------------------------------------
export async function ventes(depuis, jusqua) {
  let q = sb.from('ventes').select('*, vente_lignes(*), vente_paiements(*)').gte('created_at', depuis + 'T00:00:00Z').order('created_at', { ascending: false })
  if (jusqua) q = q.lt('created_at', jusqua + 'T00:00:00Z')
  return ok(await q)
}
export async function creerVente({ vente, lignes, paiements }) {
  ok(await sb.from('ventes').insert(vente))
  ok(await sb.from('vente_lignes').insert(lignes.map(l => ({ ...l, vente_id: vente.id }))))
  if (paiements.length) ok(await sb.from('vente_paiements').insert(paiements.map(p => ({ ...p, vente_id: vente.id }))))
}
export async function trouverClient(tel) {
  if (!tel || tel.replace(/\D/g, '').length < 8) return null
  return ok(await sb.from('clients').select('*').eq('telephone', tel.replace(/\D/g, '')).maybeSingle())
}
export async function sauverClient(c) {
  return ok(await sb.from('clients').upsert({ ...c, telephone: c.telephone.replace(/\D/g, '') }, { onConflict: 'telephone' }).select().single())
}
const annulation = (uid, motif) => ({ annule_le: new Date().toISOString(), annule_par: uid, motif_annulation: motif })
export async function annulerVente(id, motif, uid) { return ok(await sb.from('ventes').update(annulation(uid, motif)).eq('id', id)) }

// --- Caisse ----------------------------------------------------------------
export async function soldes() { return ok(await sb.from('v_solde_caisse').select('*')) }
export async function mouvements(depuis) {
  return ok(await sb.from('caisse_mouvements').select('*').gte('date_heure', depuis + 'T00:00:00Z').order('date_heure', { ascending: false }))
}
export async function ajouterMouvements(rows) { return ok(await sb.from('caisse_mouvements').insert(rows)) }
export async function annulerMouvement(id, motif, uid) { return ok(await sb.from('caisse_mouvements').update(annulation(uid, motif)).eq('id', id)) }
export async function aReverser() { return ok(await sb.from('v_a_reverser').select('*')) }

export async function avances(date) { return ok(await sb.from('v_avances').select('*').eq('date_jour', date).order('created_at')) }
export async function creerAvance(a) { return ok(await sb.from('avances').insert(a)) }
export async function cloturerAvance(id) { return ok(await sb.from('avances').update({ cloturee: true }).eq('id', id)) }

export async function depenses(depuis) {
  return ok(await sb.from('depenses').select('*').gte('date_jour', depuis).order('created_at', { ascending: false }))
}
export async function creerDepense(d) { return ok(await sb.from('depenses').insert(d)) }
export async function annulerDepense(id, motif, uid) { return ok(await sb.from('depenses').update(annulation(uid, motif)).eq('id', id)) }

export async function clotureDuJour(date) { return ok(await sb.from('clotures').select('*').eq('date_jour', date).maybeSingle()) }
export async function cloturer(row) { return ok(await sb.from('clotures').insert(row)) }

// --- Production & stock ----------------------------------------------------
export async function productions(depuis) {
  return ok(await sb.from('productions').select('*, production_lignes(*)').gte('date_jour', depuis).order('created_at', { ascending: false }))
}
export async function creerProduction(p, lignes) {
  ok(await sb.from('productions').insert(p))
  // une ligne à la fois : chaque achat devient une dépense (règle en base)
  for (const l of lignes) ok(await sb.from('production_lignes').insert({ ...l, production_id: p.id }))
}
export async function stock() { return ok(await sb.from('v_stock').select('*').order('nom')) }
export async function mouvementStock(m) { return ok(await sb.from('stock_mouvements').insert(m)) }
export async function pertes(depuis) {
  return ok(await sb.from('stock_mouvements').select('*').eq('motif', 'perte').gte('date_heure', depuis + 'T00:00:00Z').order('date_heure', { ascending: false }))
}
const tableArticle = genre => (genre === 'emballage' ? 'emballages' : 'ingredients')
export async function majArticle(genre, id, patch) { return ok(await sb.from(tableArticle(genre)).update(patch).eq('id', id)) }
export async function ajouterArticle(genre, row) { return ok(await sb.from(tableArticle(genre)).insert(row)) }

export async function sauverRecette(r, lignes) {
  let id = r.id
  if (id) ok(await sb.from('recettes').update({ nom: r.nom, pieces_obtenues: r.pieces_obtenues || null, note: r.note || null }).eq('id', id))
  else id = ok(await sb.from('recettes').insert({ nom: r.nom, pieces_obtenues: r.pieces_obtenues || null }).select().single()).id
  ok(await sb.from('recette_lignes').delete().eq('recette_id', id))
  if (lignes.length) ok(await sb.from('recette_lignes').insert(lignes.map(l => ({ recette_id: id, ingredient_id: l.ingredient_id, quantite: l.quantite }))))
}

// --- Catalogue, livreurs, événements ----------------------------------------
export async function sauverProduit(p, emb) {
  const row = { nom: p.nom, composition: p.composition || null, prix: p.prix, categorie_id: p.categorie_id || null, actif: p.actif, photo_path: p.photo_path || null, pieces_par_box: p.pieces_par_box || null }
  let id = p.id
  if (id) ok(await sb.from('produits').update(row).eq('id', id))
  else id = ok(await sb.from('produits').insert(row).select().single()).id
  ok(await sb.from('produit_emballages').delete().eq('produit_id', id))
  if (emb.length) ok(await sb.from('produit_emballages').insert(emb.map(e => ({ produit_id: id, emballage_id: e.emballage_id, quantite: e.quantite }))))
}
export async function majProduit(id, patch) { return ok(await sb.from('produits').update(patch).eq('id', id)) }
export async function ajouterLivreur(l) { return ok(await sb.from('livreurs').insert(l)) }
export async function majLivreur(id, patch) { return ok(await sb.from('livreurs').update(patch).eq('id', id)) }
export async function evenements() { return ok(await sb.from('v_evenements').select('*').order('date_evenement')) }
export async function depensesEvenement(id) { return ok(await sb.from('depenses').select('*').eq('evenement_id', id).is('annule_le', null).order('date_jour')) }
export async function caisseEvenement(id) { return (ok(await sb.from('caisse_mouvements').select('montant').eq('evenement_id', id).eq('moyen', 'wave').is('annule_le', null)) || []).reduce((s, x) => s + x.montant, 0) }
export async function paiementsEvenement(id) { return ok(await sb.from('caisse_mouvements').select('*').eq('evenement_id', id).gt('montant', 0).is('annule_le', null).order('date_heure')) }
export async function sauverEvenement(e) {
  const { id, ...row } = e
  return id ? ok(await sb.from('evenements').update(row).eq('id', id)) : ok(await sb.from('evenements').insert(row))
}

// --- Anciens livrets (juin 2025 → novembre 2026), consultation seulement
export async function historiqueMois() { return ok(await sb.from('historique_caisse').select('mois, solde').eq('ordre', 0).order('mois', { ascending: false })) }
export async function historique(mois) { return ok(await sb.from('historique_caisse').select('*').eq('mois', mois).order('ordre')) }

// --- Historique (exports) ---------------------------------------------------
export async function stockMouvements(debut, fin) {
  return ok(await sb.from('stock_mouvements').select('*').gte('date_heure', debut + 'T00:00:00Z').lt('date_heure', fin + 'T00:00:00Z').order('date_heure'))
}

// --- Réglages partagés (compositions, rendements) --------------------------
export async function reglage(cle) { return (ok(await sb.from('reglages').select('valeur').eq('cle', cle).maybeSingle()) || {}).valeur ?? null }
export async function sauverReglage(cle, valeur) { return ok(await sb.from('reglages').upsert({ cle, valeur, maj_le: new Date().toISOString() })) }
