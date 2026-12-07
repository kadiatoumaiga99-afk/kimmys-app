import React, { useEffect, useState } from 'react'
import api from '../api.js'
import { useApp } from '../App.jsx'
import { F, Sheet, Chips, MOYENS, toInt, toNum, today, dateCourte, compresser } from '../util.jsx'

// Fiche « Nouvelle dépense » : libellé libre, montant, catégorie, payé avec l'avance ou la caisse, photo du reçu.
// initial = dépense existante à modifier (on enregistre la version corrigée, l'ancienne est annulée)
export default function DepenseSheet({ onClose, onDone, jour: jour0, evenementId, initial }) {
  const { ref, admin, comptable, me, toast } = useApp()
  const [jour, setJour] = useState((initial ? initial.date_jour : jour0) || today())
  const passe = jour < today()
  // payé avec la caisse d'un événement : pour l'événement (compte dans son coût) ou pour tout le service (ne compte pas)
  const [pour, setPour] = useState(initial && initial.moyen === 'wave' && !initial.evenement_id ? 'service' : 'ev')
  const [avs, setAvs] = useState([])
  const [f, setF] = useState(initial ? {
    libelle: initial.libelle || '', montant: String(initial.montant), categorie_id: initial.categorie_id || '',
    paye: initial.avance_id || (initial.moyen === 'wave' && initial.evenement_id ? 'ev:' + initial.evenement_id : 'especes'),
    article: initial.ingredient_id ? 'i' + initial.ingredient_id : initial.emballage_id ? 'e' + initial.emballage_id : '', quantite: initial.quantite ? String(initial.quantite) : '',
    fournisseur_id: initial.fournisseur_id || '', evenement_id: initial.evenement_id || '', note: initial.note || ''
  } : { libelle: '', montant: '', categorie_id: '', paye: evenementId ? 'ev:' + evenementId : '', article: '', quantite: '', fournisseur_id: '', evenement_id: evenementId || '', note: '' })
  const [photo, setPhoto] = useState(null)
  const [busy, setBusy] = useState(false)
  const set = (k, v) => setF(x => ({ ...x, [k]: v }))

  useEffect(() => {
    (passe ? Promise.resolve([]) : api.avances(today())).then(a => {
      const mes = a.filter(x => !x.cloturee && (x.remise_a === me.id || comptable || admin))
      setAvs(mes); setF(x => (x.paye ? x : { ...x, paye: mes.find(m => m.remise_a === me.id)?.id || mes[0]?.id || (comptable ? 'especes' : '') }))
    }).catch(() => setF(x => (x.paye ? x : { ...x, paye: comptable ? 'especes' : '' })))
  }, [])

  const articles = [...ref.ingredients.filter(i => i.actif).map(i => ['i' + i.id, i.nom + ' (' + i.unite + ')']), ...ref.emballages.filter(e => e.actif).map(e => ['e' + e.id, e.nom])]
  const choisirArticle = v => {
    set('article', v)
    if (v.startsWith('i')) { const i = ref.ingredients.find(x => x.id === +v.slice(1)); if (i?.categorie_depense_id) set('categorie_id', i.categorie_depense_id); if (!f.libelle) set('libelle', i.nom) }
    if (v.startsWith('e')) { const c = ref.categoriesDepense.find(c => c.nom === 'Emballages'); if (c) set('categorie_id', c.id); if (!f.libelle) set('libelle', ref.emballages.find(x => x.id === +v.slice(1))?.nom || '') }
  }
  // Caisse événement : l'argent d'une précommande, gardé à part de la caisse de tous les jours
  const evs = (ref.evenements || []).filter(e => (e.statut !== 'termine' && e.statut !== 'annule') || e.id === f.evenement_id)
  useEffect(() => { if (passe && avs.some(a => a.id === f.paye)) set('paye', comptable ? 'especes' : '') }, [passe])
  const options = [...(passe ? [] : avs).map(a => [a.id, 'Avance ' + (a.remise_a_nom || '') + ' (reste ' + F(a.reste) + ')']), ...(comptable ? [['especes', 'Caisse de tous les jours'], ...evs.map(e => ['ev:' + e.id, 'Caisse événement : ' + (e.client_nom || e.nom)])] : [])]
  if (initial?.avance_id && !options.some(o => o[0] === initial.avance_id)) options.unshift([initial.avance_id, 'Avance (déjà choisie)'])

  const valider = async () => {
    if (!f.libelle.trim()) return toast('Écrivez le libellé de la dépense.', true)
    if (!toInt(f.montant)) return toast('Indiquez le montant.', true)
    if (!f.categorie_id) return toast('Choisissez une catégorie.', true)
    if (!f.paye) return toast('Choisissez avec quoi c\'est payé.', true)
    setBusy(true)
    try {
      const justificatif_path = photo ? await api.uploadPhoto(await compresser(photo), 'recus') : null
      const avance = avs.find(a => a.id === f.paye) || (initial?.avance_id === f.paye ? { id: f.paye, moyen: 'especes' } : null)
      const evPaye = String(f.paye).startsWith('ev:') ? f.paye.slice(3) : null
      const pourService = evPaye && pour === 'service'
      if (pourService) {
        // l'argent passe de la caisse de l'événement à la caisse de tous les jours, puis la dépense est payée normalement
        const m = toInt(f.montant), evx = evs.find(e => e.id === evPaye), lib = 'Pris de la caisse ' + (evx?.client_nom || evx?.nom || 'événement') + ' : ' + f.libelle.trim()
        const quand = passe ? { date_heure: jour + 'T17:59:00Z' } : {}
        await api.ajouterMouvements([{ ...quand, type: 'transfert', moyen: 'wave', montant: -m, libelle: lib, evenement_id: evPaye }, { ...quand, type: 'ajustement', moyen: 'especes', montant: m, libelle: lib }])
      }
      await api.creerDepense({
        ...(passe ? { date_jour: jour } : {}),
        libelle: f.libelle.trim(), montant: toInt(f.montant), categorie_id: +f.categorie_id,
        avance_id: avance ? avance.id : null, moyen: avance ? avance.moyen : evPaye && !pourService ? 'wave' : 'especes',
        ingredient_id: f.article.startsWith('i') ? +f.article.slice(1) : null, emballage_id: f.article.startsWith('e') ? +f.article.slice(1) : null,
        quantite: f.article && toNum(f.quantite) > 0 ? toNum(f.quantite) : null,
        fournisseur_id: f.fournisseur_id ? +f.fournisseur_id : null, ...(initial?.production_id ? { production_id: initial.production_id } : {}), evenement_id: pourService ? null : evPaye || f.evenement_id || null, note: f.note || null, justificatif_path: justificatif_path || initial?.justificatif_path || null
      })
      if (initial) await api.annulerDepense(initial.id, 'Modifiée', me.id)
      toast(initial ? 'Dépense modifiée' : 'Dépense enregistrée' + (avance ? ', déduite de l\'avance' : ''))
      onDone && onDone(); onClose()
    } catch (e) { toast(e.message, true) } finally { setBusy(false) }
  }

  return (
    <Sheet onClose={onClose}>
      <h2>{initial ? 'Modifier la dépense' : 'Nouvelle dépense'}</h2>
      <label className={'datev' + (passe ? ' passe' : '')} style={{ marginTop: 6 }}>
        <span><small>Date de la dépense</small><b>{passe ? dateCourte(jour) : "Aujourd'hui"}</b></span><em>Changer</em>
        <input type="date" value={jour} max={today()} onChange={e => e.target.value && setJour(e.target.value)} aria-label="Date de la dépense" />
      </label>
      <p className="muted" style={{ margin: 0 }}>Pour les achats de la production, utilisez plutôt la fiche production : ils arrivent ici tout seuls.</p>
      <label className="f">Payé avec</label>
      {options.length ? <Chips options={options} value={f.paye} onChange={v => set('paye', v)} />
        : <p className="muted">Pas d'avance aujourd'hui. Demandez à KIM ou Hadizatou de vous remettre une avance : seules elles peuvent sortir l'argent de la caisse.</p>}
      {String(f.paye).startsWith('ev:') && <>
        <label className="f">Cette dépense est pour</label>
        <Chips options={[['ev', "L'événement"], ['service', 'Tout le service']]} value={pour} onChange={setPour} />
        <p className="muted" style={{ margin: '4px 0 0' }}>{pour === 'ev' ? "Elle compte dans les dépenses de l'événement." : "Elle ne compte pas dans le bénéfice de l'événement, mais l'argent sort bien de sa caisse."}</p></>}
      <label className="f" htmlFor="dl">Libellé</label>
      <input className="inp" id="dl" value={f.libelle} onChange={e => set('libelle', e.target.value)} placeholder="Ce qu'on a payé (ex. Impression étiquettes)" />
      <label className="f" htmlFor="dm">Montant</label>
      <input className="inp" id="dm" inputMode="numeric" value={f.montant} onChange={e => set('montant', e.target.value)} placeholder="0" />
      <label className="f">Catégorie</label>
      <Chips options={ref.categoriesDepense.filter(c => c.actif).map(c => [c.id, c.nom])} value={+f.categorie_id} onChange={v => set('categorie_id', v)} />
      <details style={{ marginTop: 14 }}>
        <summary style={{ fontWeight: 700, cursor: 'pointer' }}>Article acheté (met le stock à jour)</summary>
        <select className="inp" style={{ marginTop: 8 }} value={f.article} onChange={e => choisirArticle(e.target.value)} aria-label="Article">
          <option value="">Aucun</option>{articles.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        {f.article && <input className="inp" style={{ marginTop: 8 }} inputMode="decimal" value={f.quantite} onChange={e => set('quantite', e.target.value)} placeholder="Quantité achetée" aria-label="Quantité" />}
        {ref.fournisseurs.length > 0 && <select className="inp" style={{ marginTop: 8 }} value={f.fournisseur_id} onChange={e => set('fournisseur_id', e.target.value)} aria-label="Fournisseur">
          <option value="">Fournisseur (facultatif)</option>{ref.fournisseurs.filter(x => x.actif).map(x => <option key={x.id} value={x.id}>{x.nom}</option>)}</select>}
        {admin && ref.evenements.length > 0 && <select className="inp" style={{ marginTop: 8 }} value={f.evenement_id} onChange={e => set('evenement_id', e.target.value)} aria-label="Événement">
          <option value="">Pas pour un événement</option>{ref.evenements.map(x => <option key={x.id} value={x.id}>{x.nom}</option>)}</select>}
      </details>
      <label className="f" htmlFor="ph">Photo du reçu</label>
      <input className="inp" id="ph" type="file" accept="image/*" capture="environment" style={{ paddingTop: 11 }} onChange={e => setPhoto(e.target.files[0] || null)} />
      <button className="btn" disabled={busy || !options.length} onClick={valider}>{busy ? 'Enregistrement…' : initial ? 'Enregistrer la correction' : 'Enregistrer la dépense'}</button>
      <button className="btn o" onClick={onClose}>Annuler</button>
    </Sheet>
  )
}
