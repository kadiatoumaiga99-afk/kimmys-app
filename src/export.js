// Export Excel des « livrets » d'un mois : un onglet par livret.
import api from './api.js'
import { TYPES, moyenNom, MOYENS } from './util.jsx'

export const LIVRETS = [['caisse', 'Caisse'], ['marges', 'Marges'], ['ventes', 'Ventes'], ['depenses', 'Dépenses'], ['production', 'Production'], ['stock', 'Stock']]

const finMois = mois => { const [y, m] = mois.split('-').map(Number); return new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10) }
const jour = iso => { const d = new Date(iso.length === 10 ? iso + 'T00:00:00Z' : iso); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())) }
const hh = iso => iso.slice(11, 16).replace(':', ' h ')

export async function exporterMois(mois, choix, ref) {
  const XLSX = await import('xlsx')
  const debut = mois + '-01', fin = finMois(mois)
  const profils = await api.profils().catch(() => [])
  const qui = id => profils.find(p => p.id === id)?.nom || ''
  const cat = id => ref.categoriesDepense.find(c => c.id === id)?.nom || ''
  const ev = id => ref.evenements.find(e => e.id === id)?.nom || ''
  const prod = id => ref.produits.find(p => p.id === id)?.nom || ''
  const wb = XLSX.utils.book_new()
  const feuille = (nom, lignes, largeurs) => {
    const ws = XLSX.utils.aoa_to_sheet(lignes, { cellDates: true })
    ws['!cols'] = largeurs.map(w => ({ wch: w }))
    Object.keys(ws).forEach(k => { if (ws[k] && ws[k].t === 'd') ws[k].z = 'dd/mm/yyyy' })
    XLSX.utils.book_append_sheet(wb, ws, nom)
  }
  const titre = t => [[`Kimmy's · ${t} · ${new Date(debut + 'T00:00:00Z').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' })}`], []]

  const nomMois = new Date(debut + 'T00:00:00Z').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' })

  if (choix.includes('caisse')) {
    // Même présentation que les livrets de KIM : DATE | LIBELLE | ENTREE | SORTIE | SOLDE, une seule caisse
    const depuis = await api.mouvements(debut)                       // du début du mois à aujourd'hui
    const soldes = await api.soldes()
    const actifs = depuis.filter(m => !m.annule_le && m.moyen !== 'wave')  // caisse événements à part
    const total = soldes.filter(x => x.moyen !== 'wave').reduce((s, x) => s + (+x.solde || 0), 0)
    // le solde de départ saisi dans l'appli compte comme « Report »
    const report = total - actifs.filter(x => x.type !== 'solde_initial').reduce((s, x) => s + x.montant, 0)
    const duMois = actifs.filter(m => m.date_heure < fin + 'T00:00:00Z' && m.type !== 'transfert' && m.type !== 'solde_initial')
      .sort((a, b) => a.date_heure.localeCompare(b.date_heure))
    // les ventes d'un même jour sont regroupées en une ligne « TOTAL VENTE »
    const lignes = []
    duMois.forEach(m => {
      const j = m.date_heure.slice(0, 10)
      if (m.type === 'vente') {
        const l = lignes.find(x => x.vente && x.j === j)
        if (l) { l.montant += m.montant; return }
        lignes.push({ j, vente: true, libelle: 'TOTAL VENTE', montant: m.montant, recette: true })
      } else lignes.push({ j, libelle: m.libelle || cat(m.categorie_id) || TYPES[m.type] || m.type, montant: m.montant, recette: m.type === 'acompte_evenement' })
    })
    let solde = report
    const rows = lignes.map(l => { solde += l.montant; return [jour(l.j), l.libelle, l.montant > 0 ? l.montant : '', l.montant < 0 ? -l.montant : '', solde] })
    const recettes = lignes.filter(l => l.recette && l.montant > 0).reduce((s, l) => s + l.montant, 0)
    const sorties = -lignes.filter(l => l.montant < 0).reduce((s, l) => s + l.montant, 0)
    feuille('Caisse', [[`Livret de caisse ${nomMois}`], [], ['', '', 'CAISSE'],
      ['DATE', 'LIBELLE', 'ENTREE', 'SORTIE', 'SOLDE'], ['', 'Report', '', '', report], ...rows, [],
      ['', 'vente total ( Recettes )', recettes], ['', 'TOTAL DEPENSES', '', sorties], ['', '', 'Resultat', recettes - sorties],
      ['', 'A Reporter', '', '', solde]],
      [12, 34, 14, 14, 14])
    feuille('Caisse détail', [...titre('Tous les mouvements de caisse'),
      ['Date', 'Heure', 'Type', 'Libellé', 'Catégorie', 'Entrée', 'Sortie', 'Événement', 'Saisi par', 'Annulé'],
      ...depuis.filter(m => m.date_heure < fin + 'T00:00:00Z').sort((a, b) => a.date_heure.localeCompare(b.date_heure)).map(m => [jour(m.date_heure), hh(m.date_heure), TYPES[m.type] || m.type, m.libelle || '', cat(m.categorie_id),
        m.montant > 0 ? m.montant : '', m.montant < 0 ? -m.montant : '', ev(m.evenement_id), qui(m.created_by), m.annule_le ? 'Oui : ' + (m.motif_annulation || '') : ''])],
      [12, 8, 20, 32, 20, 12, 12, 18, 16, 20])
  }

  if (choix.includes('marges')) {
    // Comme l'onglet MARGES des livrets : produits frais + stock = coût de production ; le reste = dépenses générales
    const [v, d] = await Promise.all([api.ventes(debut, fin), api.depenses(debut)])
    const genre = id => { const n = (cat(id) || '').toLowerCase(); return /mati|gaz|charbon/.test(n) ? 'frais' : /emballage/.test(n) ? 'stock' : 'gen' }
    const jours = {}
    const J = j => (jours[j] ||= { frais: 0, stock: 0, gen: 0, vente: 0 })
    d.filter(x => !x.annule_le && x.date_jour < fin).forEach(x => { J(x.date_jour)[genre(x.categorie_id)] += x.montant })
    v.filter(x => !x.annule_le).forEach(x => { J(x.created_at.slice(0, 10)).vente += x.total })
    const rows = Object.keys(jours).sort().map(j => { const x = jours[j], cp = x.frais + x.stock; return [jour(j), x.frais || '', x.stock || '', cp || '', x.gen || '', x.vente || '', x.vente - cp] })
    const T = k => Object.values(jours).reduce((s, x) => s + x[k], 0)
    const cp = T('frais') + T('stock'), brut = T('vente') - cp
    feuille('MARGES', [['Calculs des Marges · ' + nomMois], [],
      ['DATE', 'DEPENSES EN PRODUITS FRAIS', 'DEPENSES EN STOCK', 'COUT DE PRODUCTION', 'DEPENSES GENERALES', 'TOTAL VENTE', 'BENEFICES'], ...rows,
      ['TOTAL', T('frais'), T('stock'), cp, T('gen'), T('vente'), brut], [],
      ['Benefice brut : Ventes - Cout de production', brut], ['Benefice net : Benefice brut - Depenses generales', brut - T('gen')], [],
      ['Produits frais = matières premières, gaz/charbon. Stock = emballages. Générales = tout le reste.']],
      [14, 24, 20, 20, 20, 14, 14])
  }

  if (choix.includes('ventes')) {
    const v = (await api.ventes(debut, fin)).sort((a, b) => a.created_at.localeCompare(b.created_at))
    const ok = v.filter(x => !x.annule_le)
    const parProduit = {}
    ok.forEach(x => x.vente_lignes.forEach(l => { const p = (parProduit[l.produit_id] ||= [0, 0]); p[0] += l.quantite; p[1] += l.quantite * l.prix_unitaire }))
    feuille('Ventes', [...titre('Livret des ventes'),
      ['Date', 'Heure', 'Client', 'Produits', 'Nb articles', 'Remise', 'Total', 'Encaissé', 'Mode', 'Livreur', 'Frais livraison (info)', 'Saisi par', 'Annulée'],
      ...v.map(x => [jour(x.created_at), hh(x.created_at), x.client_nom || '', x.vente_lignes.map(l => `${l.quantite} × ${prod(l.produit_id)}`).join(', '),
        x.vente_lignes.reduce((s, l) => s + l.quantite, 0), x.remise || '', x.total, x.vente_paiements.reduce((a, p) => a + p.montant, 0),
        x.mode === 'livraison' ? 'Livraison' : 'Retrait', ref.livreurs.find(l => l.id === x.livreur_id)?.nom || '', x.frais_livraison || '', qui(x.created_by), x.annule_le ? 'Oui : ' + (x.motif_annulation || '') : '']),
      ['', '', '', 'TOTAL DU MOIS', ok.reduce((s, x) => s + x.vente_lignes.reduce((a, l) => a + l.quantite, 0), 0), '', ok.reduce((s, x) => s + x.total, 0)], [],
      ['Produit', 'Quantité vendue', 'Montant'], ...Object.entries(parProduit).sort((a, b) => b[1][1] - a[1][1]).map(([id, [q, m]]) => [prod(+id), q, m])],
      [12, 8, 20, 44, 10, 10, 12, 26, 10, 14, 12, 16, 18])
  }

  if (choix.includes('depenses')) {
    const d = (await api.depenses(debut)).filter(x => x.date_jour < fin).sort((a, b) => a.created_at.localeCompare(b.created_at))
    const ok = d.filter(x => !x.annule_le)
    const parCat = {}; ok.forEach(x => (parCat[x.categorie_id] = (parCat[x.categorie_id] || 0) + x.montant))
    feuille('Dépenses', [...titre('Livret des dépenses'),
      ['Date', 'Libellé', 'Catégorie', 'Montant', 'Payé avec', 'Quantité', 'Fournisseur', 'Événement', 'Fiche production', 'Reçu photo', 'Saisi par', 'Annulée'],
      ...d.map(x => [jour(x.date_jour), x.libelle, cat(x.categorie_id), x.montant, x.avance_id ? 'Avance du matin' : 'Caisse', x.quantite ?? '',
        ref.fournisseurs.find(f => f.id === x.fournisseur_id)?.nom || '', ev(x.evenement_id), x.production_id ? 'Oui' : '', x.justificatif_path ? 'Oui' : '', qui(x.created_by), x.annule_le ? 'Oui : ' + (x.motif_annulation || '') : '']),
      ['', 'TOTAL DU MOIS', '', ok.reduce((s, x) => s + x.montant, 0)], [],
      ['Catégorie', 'Total'], ...Object.entries(parCat).sort((a, b) => b[1] - a[1]).map(([c, m]) => [cat(+c), m])],
      [12, 32, 24, 12, 16, 10, 16, 18, 14, 10, 16, 18])
  }

  if (choix.includes('production')) {
    const p = (await api.productions(debut)).filter(x => x.date_jour < fin).sort((a, b) => a.created_at.localeCompare(b.created_at))
    const ing = id => ref.ingredients.find(i => i.id === id)
    const lignes = p.flatMap(x => (x.production_lignes.length ? x.production_lignes : [{}]).map((l, i) => [
      i ? '' : jour(x.date_jour), i ? '' : x.libelle, i ? '' : (x.pieces ?? ''), i ? '' : (x.type === 'evenement' ? 'Événement' : 'Du jour'), i ? '' : ev(x.evenement_id), i ? '' : qui(x.created_by),
      l.libelle || '', l.quantite ?? '', l.ingredient_id ? ing(l.ingredient_id)?.unite || '' : '', l.achete ? 'Acheté' : (l.libelle ? 'Stock' : ''), l.prix || '']))
    feuille('Production', [...titre('Livret de production'),
      ['Date', 'Fabriqué', 'Pièces', 'Type', 'Événement', 'Saisi par', 'Ingrédient / achat', 'Quantité', 'Unité', 'Origine', 'Prix payé'], ...lignes,
      [], ['TOTAL', '', p.reduce((s, x) => s + (x.pieces || 0), 0), '', '', '', '', '', '', 'Achats', p.reduce((s, x) => s + x.production_lignes.reduce((a, l) => a + (l.achete ? l.prix || 0 : 0), 0), 0)]],
      [12, 22, 8, 12, 18, 14, 24, 10, 10, 10, 12])
  }

  if (choix.includes('stock')) {
    const [etat, mv] = await Promise.all([api.stock(), api.stockMouvements(debut, fin)])
    const nom = s => s.ingredient_id ? ref.ingredients.find(i => i.id === s.ingredient_id)?.nom : ref.emballages.find(e => e.id === s.emballage_id)?.nom
    const motifs = { achat: 'Achat', vente: 'Vente', production: 'Production', perte: 'Perte', inventaire: 'Inventaire', ajustement: 'Ajustement', annulation: 'Annulation' }
    feuille('Stock', [...titre('Livret de stock'),
      ['État actuel du stock'], ['Article', 'Genre', 'Quantité', 'Unité', "Seuil d'alerte", 'Alerte'],
      ...etat.map(s => [s.nom, s.genre === 'emballage' ? 'Emballage' : s.genre === 'energie' ? 'Énergie' : 'Ingrédient', +s.quantite, s.unite, +s.seuil_alerte, s.alerte ? 'STOCK BAS' : '']), [],
      ['Mouvements du mois'], ['Date', 'Heure', 'Article', 'Entrée', 'Sortie', 'Motif', 'Note', 'Saisi par'],
      ...mv.sort((a, b) => a.date_heure.localeCompare(b.date_heure)).map(s => [jour(s.date_heure), hh(s.date_heure), nom(s) || '', s.quantite > 0 ? +s.quantite : '', s.quantite < 0 ? -s.quantite : '', motifs[s.motif] || s.motif, s.note || '', qui(s.created_by)])],
      [26, 12, 10, 12, 12, 14, 26, 16])
  }

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array', cellDates: true })
  return { blob: new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), nom: `Kimmys_livrets_${mois}.xlsx` }
}

// Sur iPhone : feuille de partage (Enregistrer dans Fichiers, WhatsApp…) ; sinon téléchargement classique
export async function partagerFichier({ blob, nom }) {
  const file = new File([blob], nom, { type: blob.type })
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: nom }); return } catch (e) { if (e.name === 'AbortError') return }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000)
}

// Partage d'un texte (WhatsApp…) ; sinon copie dans le presse-papiers
export async function partagerTexte(texte) {
  if (navigator.share) { try { await navigator.share({ text: texte }); return } catch (e) { if (e.name === 'AbortError') return } }
  await navigator.clipboard.writeText(texte)
  alert('Texte copié : collez-le dans WhatsApp.')
}
