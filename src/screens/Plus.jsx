import React, { useEffect, useState } from 'react'
import api from '../api.js'
import { useApp } from '../App.jsx'
import { exporterMois, partagerFichier, LIVRETS } from '../export.js'
import DepenseSheet from './Depense.jsx'
import FicheProduction, { platsFiche } from './FicheProduction.jsx'
import { recuImage } from '../recu.js'
import { F, N, Ico, Top, Sheet, Chips, Photo, ROLES, moyenNom, toInt, toNum, today, heure, dateCourte, compresser } from '../util.jsx'

export default function Plus() {
  const { sous, admin, me } = useApp()
  const pages = { anciens: Anciens, exports: Exports, ventes: Ventes, depenses: Depenses, evenements: Evenements, catalogue: Catalogue, livreurs: Livreurs, equipe: Equipe }
  if (pages[sous]) { const P = pages[sous]; return <P /> }
  const T = [['ventes', 'list', 'Ventes', 'Historique, annulation'], ['depenses', 'down', 'Dépenses', admin ? 'Toutes les dépenses' : 'Mes dépenses'],
    ...(admin ? [['anciens', 'inv', 'Anciens livrets', 'Juin 2025 à novembre 2026'], ['exports', 'inv', 'Exports Excel', 'Livrets du mois'], ['evenements', 'cal', 'Événements & précommandes', 'Avances, reste à payer, reçus'], ['catalogue', 'tag', 'Catalogue', 'Produits, prix, photos'], ['livreurs', 'bike', 'Livreurs', 'Liste des livreurs'], ['equipe', 'users', 'Équipe', 'Rôles et accès']] : [])]
  return (
    <section>
      <Top titre="Menu" sous={`${me.nom} · ${ROLES[me.role]}`} />
      <button className="big-btn" style={{ marginBottom: 12 }} onClick={() => (location.hash = 'calcul')}><span className="dot"><Ico n="prod" s={2.4} /></span><span><b>Calcul de production</b><small>« 250 box à 3 500 » → combien de pièces, quoi acheter</small></span></button>
      <div className="tiles">
        {T.map(([k, ic, t, s]) => <button key={k} className="tile" onClick={() => (location.hash = 'plus-' + k)}><span className="dot" style={{ width: 40, height: 40 }}><Ico n={ic} c="var(--or)" /></span><b>{t}</b><small>{s}</small></button>)}
        <button className="tile" onClick={() => (location.hash = 'stock')}><span className="dot" style={{ width: 40, height: 40 }}><Ico n="stock" c="var(--or)" /></span><b>Stock</b><small>Emballages, ingrédients</small></button>
        <button className="tile" onClick={() => (location.hash = 'production')}><span className="dot" style={{ width: 40, height: 40 }}><Ico n="prod" c="var(--or)" /></span><b>Production</b><small>Fiches, recettes, pertes</small></button>
      </div>
      <button className="btn r" onClick={() => api.deconnexion()}>Se déconnecter</button>
      <p className="muted" style={{ textAlign: 'center' }}>Kimmy's · version du {__VERSION__}</p>
    </section>
  )
}

const nomMois = m => new Date(m + '-01T00:00:00Z').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
function Anciens() {
  const { toast } = useApp()
  const [mois, setMois] = useState(null); const [m, setM] = useState(''); const [l, setL] = useState(null); const [q, setQ] = useState('')
  useEffect(() => { api.historiqueMois().then(x => { setMois(x); if (x[0]) setM(x[0].mois) }).catch(e => toast(e.message, true)) }, [])
  useEffect(() => { if (m) { setL(null); api.historique(m).then(setL).catch(e => toast(e.message, true)) } }, [m])
  const lignes = l ? l.filter(x => x.ordre > 0 && (!q || (x.libelle || '').toLowerCase().includes(q.toLowerCase()))) : []
  const tot = k => lignes.reduce((s, x) => s + (x[k] || 0), 0)
  const fin = l && l.length ? [...l].reverse().find(x => x.solde != null)?.solde : null
  return (
    <section>
      <Top titre="Anciens livrets" sous="Vos livrets de caisse, pour consultation" />
      {mois && !mois.length && <div className="empty">Les anciens livrets ne sont pas encore chargés.</div>}
      {mois && mois.length > 0 && <select className="inp" value={m} onChange={e => setM(e.target.value)} aria-label="Mois" style={{ marginBottom: 10, textTransform: 'capitalize' }}>
        {mois.map(x => <option key={x.mois} value={x.mois}>{nomMois(x.mois)}</option>)}</select>}
      {l && <div className="card">
        <div className="line"><span>Report</span><b>{F(l.find(x => x.ordre === 0)?.solde || 0)}</b></div>
        <div className="line"><span>Entrées</span><b className="up">+{F(tot('entree'))}</b></div>
        <div className="line"><span>Sorties</span><b className="dn">−{F(tot('sortie'))}</b></div>
        <div className="line" style={{ fontSize: 18 }}><span>À reporter</span><b>{F(fin || 0)}</b></div></div>}
      {l && <label className="search" style={{ marginTop: 10 }}><Ico n="search" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Chercher (ex. viande, EDM)…" aria-label="Chercher" /></label>}
      <div className="list">
        {lignes.map(x => (
          <div key={x.ordre} className="row">
            <div className="t"><b>{x.libelle}</b><small>{x.date_jour ? dateCourte(x.date_jour) : ''}{x.solde != null ? ' · solde ' + F(x.solde) : ''}</small></div>
            <span className={'amt ' + (x.entree ? 'up' : 'dn')}>{x.entree ? '+' + F(x.entree) : x.sortie ? '−' + F(x.sortie) : ''}</span></div>))}
      </div>
    </section>
  )
}

function useJour() {
  const [jour, setJour] = useState(today())
  const lendemain = j => new Date(new Date(j + 'T00:00:00Z').getTime() + 864e5).toISOString().slice(0, 10)
  const sel = <input className="inp" type="date" value={jour} max={today()} onChange={e => e.target.value && setJour(e.target.value)} aria-label="Jour" style={{ marginBottom: 10 }} />
  return [jour, lendemain(jour), sel]
}

function Ventes() {
  const { ref, admin, me, toast } = useApp()
  const [jour, fin, sel] = useJour()
  const [v, setV] = useState(null); const [det, setDet] = useState(null); const [n, setN] = useState(0)
  useEffect(() => { setV(null); api.ventes(jour, fin).then(setV).catch(e => toast(e.message, true)) }, [jour, n])
  const ok = v ? v.filter(x => !x.annule_le) : []
  const pn = id => ref.produits.find(p => p.id === id)?.nom || '?'
  return (
    <section>
      <Top titre="Ventes" sous={v ? `${ok.length} vente${ok.length > 1 ? 's' : ''} · ${F(ok.reduce((s, x) => s + x.total, 0))}` : ''} />
      {sel}
      <div className="list">
        {v && !ok.length && <div className="empty">Aucune vente ce jour-là.</div>}
        {v && v.filter(x => !x.annule_le).map(x => (
          <button key={x.id} className="row" onClick={() => setDet(x)} style={x.annule_le ? { opacity: .5 } : undefined}>
            <div className="t"><b>{x.client_nom || 'Client'}{x.annule_le ? ' · SUPPRIMÉE' : ''}</b>
              <small>{heure(x.created_at)} · {x.vente_lignes.map(l => `${l.quantite} × ${pn(l.produit_id)}`).join(', ')}</small>
              {x.mode === 'livraison' && <small>Livraison</small>}</div>
            <span className="amt">{F(x.total)}</span></button>))}
      </div>
      {det && <Sheet onClose={() => setDet(null)}>
        <h2>{det.client_nom || 'Vente'}</h2>
        {det.vente_lignes.map(l => <div key={l.id} className="line"><span>{l.quantite} × {pn(l.produit_id)}</span><b>{F(l.quantite * l.prix_unitaire)}</b></div>)}
        {det.remise > 0 && <div className="line"><span>Remise ({det.motif_remise})</span><b>−{F(det.remise)}</b></div>}
        <div className="line" style={{ fontSize: 18 }}><span>Total</span><b>{F(det.total)}</b></div>
        {det.vente_paiements.map(p => <div key={p.id} className="line"><span>Encaissé</span><b>{F(p.montant)}</b></div>)}
        {det.mode === 'livraison' && <div className="line"><span>Livraison</span><b>{det.quartier || ''} {ref.livreurs.find(l => l.id === det.livreur_id)?.nom || ''}</b></div>}
        {det.annule_le ? <p className="pill p-bad">Supprimée : {det.motif_annulation}</p> : admin && <Annuler label="Supprimer cette vente" onGo={async m => { await api.annulerVente(det.id, m, me.id); toast('Vente supprimée : argent et emballages remis'); setDet(null); setN(x => x + 1) }} />}
        <button className="btn o" onClick={() => setDet(null)}>Fermer</button>
      </Sheet>}
    </section>
  )
}

function Annuler({ onGo, label = 'Annuler' }) {
  const { toast } = useApp(); const [m, setM] = useState(''); const [busy, setBusy] = useState(false)
  return <>
    <label className="f" htmlFor="mo">{label} : pourquoi ? (obligatoire)</label><input className="inp" id="mo" value={m} onChange={e => setM(e.target.value)} />
    <button className="btn r" disabled={busy || !m.trim()} onClick={async () => { setBusy(true); try { await onGo(m.trim()) } catch (e) { toast(e.message, true) } finally { setBusy(false) } }}>{label}</button>
  </>
}

function Depenses() {
  const { ref, admin, me, toast, comptable } = useApp()
  const [modif, setModif] = useState(null)
  const [jour, fin, sel] = useJour()
  const [d, setD] = useState(null); const [det, setDet] = useState(null); const [url, setUrl] = useState(null); const [n, setN] = useState(0)
  useEffect(() => { setD(null); api.depenses(jour).then(x => setD(x.filter(y => y.date_jour === jour))).catch(e => toast(e.message, true)) }, [jour, n])
  useEffect(() => { setUrl(null); if (det?.justificatif_path) api.urls([det.justificatif_path]).then(u => setUrl(u[det.justificatif_path])).catch(() => {}) }, [det])
  const cat = id => ref.categoriesDepense.find(c => c.id === id)?.nom
  const ok = d ? d.filter(x => !x.annule_le) : []
  return (
    <section>
      <Top titre="Dépenses" sous={d ? `${ok.length} dépense${ok.length > 1 ? 's' : ''} · ${F(ok.reduce((s, x) => s + x.montant, 0))}` : ''} />
      {sel}
      <div className="list">
        {d && !ok.length && <div className="empty">Aucune dépense ce jour-là.</div>}
        {d && d.filter(x => !x.annule_le).map(x => (
          <button key={x.id} className="row" onClick={() => setDet(x)}>
            <div className="t"><b>{x.libelle}{x.annule_le ? ' · ANNULÉE' : ''}</b><small>{cat(x.categorie_id)}{x.avance_id ? ' · avance' : ' · ' + moyenNom(x.moyen)}{x.justificatif_path ? ' · reçu' : ''}{x.production_id ? ' · production' : ''}</small></div>
            <span className="amt dn">−{F(x.montant)}</span></button>))}
      </div>
      {det && <Sheet onClose={() => setDet(null)}>
        <h2>{det.libelle}</h2>
        <div className="line"><span>Montant</span><b>{F(det.montant)}</b></div>
        <div className="line"><span>Catégorie</span><b>{cat(det.categorie_id)}</b></div>
        <div className="line"><span>Payé</span><b>{det.avance_id ? "Sur l'avance" : moyenNom(det.moyen)}</b></div>
        {det.quantite && <div className="line"><span>Quantité</span><b>{N(det.quantite)}</b></div>}
        {det.note && <p className="muted">{det.note}</p>}
        {url && <img src={url} alt="Reçu" style={{ width: '100%', borderRadius: 14, marginTop: 10 }} />}
        {comptable && !det.annule_le && <button className="btn" onClick={() => { setModif(det); setDet(null) }}>Modifier cette dépense</button>}
        {det.annule_le ? <p className="pill p-bad">Annulée : {det.motif_annulation}</p> : admin && <Annuler label="Supprimer la dépense" onGo={async m => { await api.annulerDepense(det.id, m, me.id); toast('Dépense supprimée'); setDet(null); setN(x => x + 1) }} />}
        <button className="btn o" onClick={() => setDet(null)}>Fermer</button>
      </Sheet>}
      {modif && <DepenseSheet initial={modif} onClose={() => setModif(null)} onDone={() => setN(x => x + 1)} />}
    </section>
  )
}

const STATUT_EV = { a_venir: ['À venir', 'p-or'], en_cours: ['En cours', 'p-warn'], termine: ['Livré', 'p-ok'], annule: ['Annulé', 'p-mute'] }
const VIDE_EV = { nom: '', client_nom: '', client_tel: '', date_evenement: '', heure_livraison: '', lieu: '', description: '', montant_total: '', conditions: '', statut: 'a_venir' }

function Evenements() {
  const { toast } = useApp()
  const [ev, setEv] = useState(null); const [ed, setEd] = useState(null); const [vue, setVue] = useState(null); const [n, setN] = useState(0)
  const [tout, setTout] = useState(false); const [caisseEv, setCaisseEv] = useState(null)
  useEffect(() => { api.soldes().then(x => setCaisseEv(x.find(y => y.moyen === 'wave')?.solde || 0)).catch(() => {}) }, [n])
  useEffect(() => { api.evenements().then(x => { setEv(x); setVue(v => v && x.find(e => e.id === v.id)) }).catch(e => toast(e.message, true)) }, [n])
  const passe = e => e.statut === 'termine' || e.statut === 'annule' || (e.date_evenement && e.date_evenement < today())
  const liste = ev ? ev.filter(e => (tout ? passe(e) : !passe(e))).sort((a, b) => (a.date_evenement || '9').localeCompare(b.date_evenement || '9')) : []
  return (
    <section>
      <Top titre="Événements & précommandes" sous="Commandes prévues, avances, reçus" />
      {caisseEv !== null && <div className="total" style={{ marginBottom: 12 }}><small>Caisse événements (à part de la caisse de tous les jours)</small><div className="big">{F(caisseEv)}</div></div>}
      <button className="big-btn" onClick={() => setEd({ ...VIDE_EV })}><span className="dot"><Ico n="plus" s={2.6} /></span><span><b>Nouvelle précommande</b><small>Mariage, baptême, commande pour la semaine prochaine…</small></span></button>
      <div className="tabs" style={{ marginTop: 12 }}><button className={'tab' + (!tout ? ' on' : '')} onClick={() => setTout(false)}>À venir</button><button className={'tab' + (tout ? ' on' : '')} onClick={() => setTout(true)}>Historique</button></div>
      <div className="list">
        {ev && !liste.length && <div className="empty">{tout ? 'Aucun événement passé.' : 'Aucune précommande à venir.'}</div>}
        {liste.map(e => (
          <button key={e.id} className="row" onClick={() => setVue(e)}>
            <div className="dot"><Ico n="cal" c="var(--or)" /></div>
            <div className="t"><b>{e.client_nom ? e.client_nom + ' · ' + e.nom : e.nom}</b>
              <small>{e.date_evenement ? dateCourte(e.date_evenement) : 'Date à fixer'}{e.heure_livraison ? ' · ' + e.heure_livraison : ''}{e.lieu ? ' · ' + e.lieu : ''}</small>
              <small>Payé {F(e.encaisse)} sur {F(e.montant_total)}</small></div>
            {e.reste_a_encaisser > 0 ? <span className="amt" style={{ color: 'var(--or)' }}>Reste {F(e.reste_a_encaisser)}</span> : <span className="pill p-ok">Soldé</span>}
          </button>))}
      </div>
      {vue && !ed && <FicheEvenement e={vue} autres={ev} onClose={() => setVue(null)} onEdit={() => setEd(vue)} onChange={() => setN(x => x + 1)} />}
      {ed && <EvenementForm ed={ed} setEd={setEd} onDone={() => { setEd(null); setN(x => x + 1) }} />}
    </section>
  )
}

// Détail de la commande : produit × quantité, imprimé ligne par ligne sur le reçu
function Articles({ ed, setEd }) {
  const { ref } = useApp()
  const arts = ed.articles || (ed.fiche?.commande || []).map(a => ({ nom: a.nom, qte: String(a.qte), prix: String(a.prix || '') }))
  const total = arts.reduce((s, a) => s + (toNum(a.qte) || 0) * (toInt(a.prix) || 0), 0)
  const maj = n => {
    const t = n.reduce((s, a) => s + (toNum(a.qte) || 0) * (toInt(a.prix) || 0), 0)
    // le prix total suit toujours le détail, sauf s'il a été changé à la main (remise…)
    const ancien = arts.reduce((s, a) => s + (toNum(a.qte) || 0) * (toInt(a.prix) || 0), 0)
    const manuel = ed.prixManuel ?? (!!ed.id && toInt(ed.montant_total) > 0 && toInt(ed.montant_total) !== ancien)  // précommande déjà enregistrée avec un autre prix
    setEd({ ...ed, articles: n, prixManuel: manuel, ...(manuel ? {} : { montant_total: t ? String(t) : '' }) })
  }
  const set = (i, k, v) => maj(arts.map((a, j) => (j === i ? { ...a, [k]: v } : a)))
  return <>
    <label className="f">Détail de la commande (imprimé sur le reçu)</label>
    {arts.map((a, i) => <div key={i} className="card" style={{ marginTop: 6 }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <input className="inp" style={{ width: 80 }} inputMode="decimal" value={a.qte} onChange={x => set(i, 'qte', x.target.value)} placeholder="Qté" aria-label="Quantité" />
        <span>×</span>
        <input className="inp" value={a.nom} onChange={x => set(i, 'nom', x.target.value)} placeholder="Produit" aria-label="Produit" />
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 6 }}>
        <input className="inp" inputMode="numeric" value={a.prix} onChange={x => set(i, 'prix', x.target.value)} placeholder="Prix pour 1" aria-label="Prix pour 1" />
        <b style={{ whiteSpace: 'nowrap' }}>{F((toNum(a.qte) || 0) * (toInt(a.prix) || 0))}</b>
        <button className="lnk" style={{ color: 'var(--bad)' }} onClick={() => maj(arts.filter((_, j) => j !== i))} aria-label="Enlever">✕</button>
      </div>
    </div>)}
    <select className="inp" style={{ marginTop: 6 }} value="" aria-label="Ajouter un produit" onChange={x => {
      const v = x.target.value; if (!v) return
      const p = ref.produits.find(p => String(p.id) === v)
      maj([...arts, p ? { nom: p.nom, qte: '1', prix: String(p.prix || '') } : { nom: '', qte: '1', prix: '' }])
    }}>
      <option value="">+ Ajouter un produit…</option>
      {ref.produits.filter(p => p.actif).map(p => <option key={p.id} value={p.id}>{p.nom} · {F(p.prix)}</option>)}
      <option value="autre">Autre (écrire moi-même)</option>
    </select>
    {total > 0 && <div className="line" style={{ fontSize: 17 }}><span>Total du détail</span><b>{F(total)}</b></div>}
  </>
}

function EvenementForm({ ed, setEd, onDone }) {
  const { toast, reloadRef } = useApp(); const [busy, setBusy] = useState(false)
  const champ = (k, l, props = {}) => <><label className="f" htmlFor={'ev-' + k}>{l}</label><input className="inp" id={'ev-' + k} value={ed[k] || ''} onChange={e => setEd({ ...ed, [k]: e.target.value })} {...props} /></>
  return (
    <Sheet onClose={() => setEd(null)}>
      <h2>{ed.id ? 'Modifier la précommande' : 'Nouvelle précommande'}</h2>
      {champ('client_nom', 'Nom du client')}
      {champ('client_tel', 'Numéro du client', { inputMode: 'tel' })}
      {champ('nom', 'Objet', { placeholder: 'ex. Fiançailles, Baptême, Cérémonie…' })}
      <div className="chips" style={{ marginTop: 6 }}>{['Fiançailles', 'Mariage', 'Baptême', 'Anniversaire', 'Cérémonie'].map(o => <button key={o} className={'chip' + (ed.nom === o ? ' on' : '')} onClick={() => setEd({ ...ed, nom: o })}>{o}</button>)}</div>
      <div style={{ display: 'flex', gap: 8 }}>
        <div style={{ flex: 1 }}><label className="f" htmlFor="ev-d">Date de livraison</label><input className="inp" id="ev-d" type="date" value={ed.date_evenement || ''} onChange={e => setEd({ ...ed, date_evenement: e.target.value })} /></div>
        <div style={{ flex: 1 }}>{champ('heure_livraison', 'Heure', { placeholder: 'ex. 14 h' })}</div>
      </div>
      {champ('lieu', 'Quartier de livraison')}
      <Articles ed={ed} setEd={setEd} />
      <label className="f" htmlFor="ev-desc">Autres détails (facultatif)</label>
      <textarea className="inp" id="ev-desc" rows={3} style={{ height: 'auto', paddingTop: 10 }} value={ed.description || ''} onChange={e => setEd({ ...ed, description: e.target.value })} placeholder="Produits, quantités…" />
      {champ('montant_total', 'Prix total (FCFA)', { inputMode: 'numeric', onChange: e => setEd({ ...ed, montant_total: e.target.value, prixManuel: true }) })}
      {(() => { const t = (ed.articles || []).reduce((s, a) => s + (toNum(a.qte) || 0) * (toInt(a.prix) || 0), 0); return t > 0 && t !== toInt(ed.montant_total)
        ? <p className="muted" style={{ margin: '4px 0 0' }}>Le détail fait {F(t)}. <button className="lnk" style={{ fontWeight: 800, color: 'var(--or)' }} onClick={() => setEd({ ...ed, montant_total: String(t), prixManuel: false })}>Mettre {F(t)}</button></p> : null })()}
      <label className="f" htmlFor="ev-cond">Conditions, modalités, petits détails</label>
      <textarea className="inp" id="ev-cond" rows={3} style={{ height: 'auto', paddingTop: 10 }} value={ed.conditions || ''} onChange={e => setEd({ ...ed, conditions: e.target.value })} placeholder="ex. 50 % d'avance, solde à la livraison…" />
      {ed.id && <><label className="f">Statut</label><Chips options={Object.entries(STATUT_EV).map(([k, [l]]) => [k, l])} value={ed.statut} onChange={v => setEd({ ...ed, statut: v })} /></>}
      <button className="btn" disabled={busy || !(ed.nom?.trim() || ed.client_nom?.trim())} onClick={async () => {
        setBusy(true)
        try {
          await api.sauverEvenement({ id: ed.id, nom: (ed.nom || '').trim() || 'Précommande ' + ed.client_nom.trim(), client_nom: ed.client_nom?.trim() || null, client_tel: ed.client_tel?.trim() || null,
            heure_livraison: ed.heure_livraison || null, conditions: ed.conditions || null, lieu: ed.lieu || null, description: ed.description || null,
            date_evenement: ed.date_evenement || null, montant_total: toInt(ed.montant_total), statut: ed.statut,
            ...(ed.articles ? { fiche: { ...(ed.fiche || {}), commande: ed.articles.filter(a => a.nom.trim() && toNum(a.qte) > 0).map(a => ({ nom: a.nom.trim(), qte: toNum(a.qte), prix: toInt(a.prix) })) } } : {}) })
          toast('Précommande enregistrée'); reloadRef(); onDone()
        } catch (e) { toast(/column|fiche/i.test(e.message) ? 'Lancez d\'abord les scripts 07 à 10 dans Supabase.' : e.message, true) } finally { setBusy(false) }
      }}>Enregistrer</button>
      <button className="btn o" onClick={() => setEd(null)}>Annuler</button>
    </Sheet>
  )
}

function FicheEvenement({ e, autres, onClose, onEdit, onChange }) {
  const { toast, comptable, ref } = useApp()
  const [paies, setPaies] = useState([]); const [deps, setDeps] = useState([]); const [caisseEv, setCaisseEv] = useState(null); const [k, setK] = useState(0); const [modif, setModif] = useState(null); const [prendre, setPrendre] = useState(false); const [pm2, setPm2] = useState(''); const [motif2, setMotif2] = useState('')
  const [fp, setFp] = useState(false)
  const [mt, setMt] = useState(''); const [ajout, setAjout] = useState(false); const [dep, setDep] = useState(false); const [busy, setBusy] = useState(false)
  useEffect(() => {
    api.paiementsEvenement(e.id).then(setPaies).catch(() => {})
    api.depensesEvenement(e.id).then(setDeps).catch(() => {})
    api.caisseEvenement(e.id).then(setCaisseEv).catch(() => {})
  }, [k, e.id])
  const totalDeps = deps.reduce((s, x) => s + x.montant, 0)
  const cat = id => ref.categoriesDepense.find(c => c.id === id)?.nom || ''
  const recu = async p => {
    try {
      const avant = paies.filter(x => x.date_heure < p.date_heure || (x.date_heure === p.date_heure && x.id < p.id)).reduce((s, x) => s + x.montant, 0)
      await partagerFichier(await recuImage({ ev: e, paiement: p, payeAvant: avant }))
    } catch (err) { toast(err.message, true) }
  }
  const encaisser = async () => {
    setBusy(true)
    try {
      const m = toInt(mt)
      await api.ajouterMouvements([{ type: 'acompte_evenement', moyen: 'wave', montant: m, libelle: (m >= e.reste_a_encaisser ? 'Solde ' : 'Avance ') + (e.client_nom || e.nom), evenement_id: e.id }])
      toast('Paiement enregistré'); setMt(''); setAjout(false); setK(x => x + 1); onChange()
    } catch (err) { toast(err.message, true) } finally { setBusy(false) }
  }
  return (
    <Sheet onClose={onClose}>
      <h2>{e.client_nom || e.nom}{e.client_nom ? <small className="muted" style={{ display: 'block', fontSize: 16 }}>{e.nom}</small> : null}</h2>
      <span className={'pill ' + STATUT_EV[e.statut][1]}>{STATUT_EV[e.statut][0]}</span>
      {e.client_tel && <div className="line"><span>Téléphone</span><b><a href={'tel:' + e.client_tel}>{e.client_tel}</a></b></div>}
      <div className="line"><span>Objet</span><b>{e.nom}</b></div>
      <div className="line"><span>Livraison</span><b>{e.date_evenement ? dateCourte(e.date_evenement) : 'Date à fixer'}{e.heure_livraison ? ' · ' + e.heure_livraison : ''}</b></div>
      {e.lieu && <div className="line"><span>Quartier</span><b>{e.lieu}</b></div>}
      {(e.fiche?.commande || []).length > 0 && <div className="card" style={{ marginTop: 8 }}>{e.fiche.commande.map((a, i) => <div key={i} className="line"><span>{String(a.qte).replace('.', ',')} × {a.nom}</span><b>{a.prix ? F(a.qte * a.prix) : ''}</b></div>)}</div>}
      {e.description && <p style={{ whiteSpace: 'pre-wrap', margin: '8px 0' }}>{e.description}</p>}
      <button className="big-btn" style={{ marginTop: 8 }} onClick={() => setFp(true)}><span className="dot"><Ico n="cal" s={2.4} /></span><span><b>Fiche de production</b>
        <small>{platsFiche(e.fiche).length ? platsFiche(e.fiche).map(p => (p.nb ? p.nb + ' ' : '') + p.quoi).join(' · ').slice(0, 90) : 'Pour chaque produit : pièces, ingrédients achetés, obtenu'}</small></span></button>
      {e.conditions && <p className="muted" style={{ whiteSpace: 'pre-wrap', margin: '8px 0' }}>Conditions : {e.conditions}</p>}
      <div className="card" style={{ marginTop: 10 }}>
        <div className="line"><span>Prix total</span><b>{F(e.montant_total)}</b></div>
        <div className="line"><span>Avances payées</span><b className="up">{F(e.encaisse)}</b></div>
        <div className="line" style={{ fontSize: 18 }}><span>Reste à payer</span><b style={{ color: e.reste_a_encaisser > 0 ? 'var(--or)' : 'var(--ok)' }}>{e.reste_a_encaisser > 0 ? F(e.reste_a_encaisser) : 'Soldé ✓'}</b></div>
        <div className="line"><span>Dépenses de l'événement</span><b className="dn">{F(totalDeps)}</b></div>
        <div className="line" style={{ fontSize: 17 }}><span>Bénéfice (prix − dépenses)</span><b className={e.montant_total - totalDeps >= 0 ? 'up' : 'dn'}>{F(e.montant_total - totalDeps)}</b></div>
        {caisseEv !== null && <div className="line"><span>Reste dans la caisse de l'événement</span><b>{F(caisseEv)}</b></div>}
      </div>
      {paies.length > 0 && <><label className="f">Paiements reçus</label>
        {paies.map(p => <div key={p.id} className="row" style={{ marginTop: 6 }}>
          <div className="t"><b>{F(p.montant)}</b><small>{dateCourte(p.date_heure.slice(0, 10))} · {p.libelle}</small></div>
          <button className="btn sm o" style={{ width: 'auto', marginTop: 0, padding: '0 14px' }} onClick={() => recu(p)}>Reçu</button></div>)}</>}
      <label className="f">Dépenses de l'événement</label>
      {!deps.length && <p className="muted" style={{ margin: 0 }}>Aucune dépense pour le moment.</p>}
      {deps.map(x => <button key={x.id} className="row" style={{ marginTop: 6 }} onClick={() => comptable && setModif(x)}>
        <div className="t"><b>{x.libelle}</b><small>{dateCourte(x.date_jour)} · {cat(x.categorie_id)} · {x.moyen === 'wave' ? 'caisse événement' : x.avance_id ? 'avance' : 'caisse de tous les jours'}</small></div>
        <span className="amt dn">−{F(x.montant)}</span></button>)}
      {ajout ? <div className="card" style={{ marginTop: 10 }}>
        <label className="f" htmlFor="pm">Montant reçu</label><input className="inp" id="pm" inputMode="numeric" value={mt} onChange={x => setMt(x.target.value)} placeholder={String(Math.max(0, e.reste_a_encaisser))} />
        <button className="btn g" disabled={busy || !toInt(mt)} onClick={encaisser}>Encaisser {F(toInt(mt))}</button>
        <p className="muted" style={{ margin: '6px 0 0' }}>Ensuite, touchez « Reçu » pour l'envoyer au client.</p>
      </div> : e.reste_a_encaisser > 0 && <button className="btn g" onClick={() => setAjout(true)}>+ Avance / paiement du client</button>}
      {comptable && <button className="btn o" onClick={() => setDep(true)}>+ Dépense pour cet événement</button>}
      {comptable && caisseEv > 0 && (prendre ? <div className="card" style={{ marginTop: 10 }}>
        <b>Prendre de l'argent de cette caisse pour le service</b>
        <p className="muted" style={{ margin: '4px 0 0' }}>L'argent passe dans la caisse de tous les jours. Il ne compte pas dans les dépenses de l'événement. Disponible : {F(caisseEv)}.</p>
        <label className="f" htmlFor="pr-m">Montant</label><input className="inp" id="pr-m" inputMode="numeric" value={pm2} onChange={x => setPm2(x.target.value)} />
        <label className="f" htmlFor="pr-o">Pour quoi ?</label><input className="inp" id="pr-o" value={motif2} onChange={x => setMotif2(x.target.value)} placeholder="ex. achat gaz, salaires" />
        <button className="btn" disabled={busy || !toInt(pm2) || toInt(pm2) > caisseEv} onClick={async () => {
          setBusy(true)
          try {
            const m = toInt(pm2), lib = 'Pris de la caisse ' + (e.client_nom || e.nom) + (motif2.trim() ? ' : ' + motif2.trim() : '')
            await api.ajouterMouvements([{ type: 'transfert', moyen: 'wave', montant: -m, libelle: lib, evenement_id: e.id }, { type: 'ajustement', moyen: 'especes', montant: m, libelle: lib }])
            toast('Argent passé dans la caisse de tous les jours'); setPrendre(false); setPm2(''); setMotif2(''); setK(x => x + 1); onChange()
          } catch (err) { toast(err.message, true) } finally { setBusy(false) }
        }}>Passer {F(toInt(pm2))} dans la caisse</button>
        <button className="btn o" onClick={() => setPrendre(false)}>Annuler</button>
      </div> : <button className="btn o" onClick={() => setPrendre(true)}>Prendre de cette caisse pour le service</button>)}
      <button className="btn o" onClick={onEdit}>Modifier</button>
      {fp && <FicheProduction e={e} autres={autres} caisseEv={caisseEv || 0} onClose={() => setFp(false)} onDone={() => { setK(x => x + 1); onChange() }} />}
      {dep && <DepenseSheet evenementId={e.id} onClose={() => setDep(false)} onDone={() => { setK(x => x + 1); onChange() }} />}
      {modif && <DepenseSheet initial={modif} onClose={() => setModif(null)} onDone={() => { setK(x => x + 1); onChange() }} />}
    </Sheet>
  )
}

function Catalogue() {
  const { ref, reloadRef, toast } = useApp()
  const [ed, setEd] = useState(null); const [photo, setPhoto] = useState(null); const [busy, setBusy] = useState(false)
  const ouvrir = p => { setPhoto(null); setEd({ ...p, prix: String(p.prix ?? ''), emb: ref.produitEmballages.filter(x => x.produit_id === p.id).map(x => ({ emballage_id: String(x.emballage_id), quantite: String(x.quantite) })) }) }
  const go = async () => {
    setBusy(true)
    try {
      const photo_path = photo ? await api.uploadPhoto(await compresser(photo, 800), 'produits') : ed.photo_path
      await api.sauverProduit({ ...ed, nom: ed.nom.trim(), prix: toInt(ed.prix), categorie_id: ed.categorie_id ? +ed.categorie_id : null, photo_path },
        ed.emb.filter(e => e.emballage_id && toNum(e.quantite) > 0).map(e => ({ emballage_id: +e.emballage_id, quantite: toNum(e.quantite) })))
      await reloadRef(); toast('Produit enregistré'); setEd(null)
    } catch (e) { toast(e.message, true) } finally { setBusy(false) }
  }
  return (
    <section>
      <Top titre="Catalogue" sous={`${ref.produits.filter(p => p.actif).length} produits en vente`} />
      <button className="btn o" style={{ marginTop: 0 }} onClick={() => ouvrir({ nom: '', composition: '', prix: '', categorie_id: '', actif: true })}>+ Nouveau produit</button>
      <div className="list" style={{ marginTop: 12 }}>
        {ref.produits.map(p => (
          <button key={p.id} className="row" onClick={() => ouvrir(p)} style={p.actif ? undefined : { opacity: .5 }}>
            <Photo url={ref.urls[p.photo_path]} nom={p.nom} /><div className="t"><b>{p.nom}</b><small>{p.composition}{p.actif ? '' : ' · retiré de la vente'}</small></div><span className="amt">{F(p.prix)}</span></button>))}
      </div>
      {ed && <Sheet onClose={() => setEd(null)}>
        <h2>{ed.id ? 'Modifier le produit' : 'Nouveau produit'}</h2>
        <label className="f">Nom</label><input className="inp" value={ed.nom} onChange={e => setEd({ ...ed, nom: e.target.value })} />
        <label className="f">Composition</label><input className="inp" value={ed.composition || ''} onChange={e => setEd({ ...ed, composition: e.target.value })} />
        <label className="f">Prix (FCFA)</label><input className="inp" inputMode="numeric" value={ed.prix} onChange={e => setEd({ ...ed, prix: e.target.value })} />
        <label className="f">Catégorie</label><Chips options={ref.categoriesProduit.map(c => [c.id, c.nom])} value={+ed.categorie_id} onChange={v => setEd({ ...ed, categorie_id: v })} />
        <label className="f">Emballages utilisés (sortent du stock à chaque vente)</label>
        {ed.emb.map((e, i) => (
          <div key={i} className="pl"><div className="r1">
            <select className="inp" style={{ flex: 2 }} value={e.emballage_id} onChange={x => setEd({ ...ed, emb: ed.emb.map((y, j) => j === i ? { ...y, emballage_id: x.target.value } : y) })} aria-label="Emballage">
              <option value="">Choisir</option>{ref.emballages.map(m => <option key={m.id} value={m.id}>{m.nom}</option>)}</select>
            <input className="inp" style={{ flex: 1 }} inputMode="decimal" value={e.quantite} onChange={x => setEd({ ...ed, emb: ed.emb.map((y, j) => j === i ? { ...y, quantite: x.target.value } : y) })} aria-label="Quantité" />
            <button className="x" onClick={() => setEd({ ...ed, emb: ed.emb.filter((_, j) => j !== i) })} aria-label="Supprimer">×</button></div></div>))}
        <button className="btn sm o" onClick={() => setEd({ ...ed, emb: [...ed.emb, { emballage_id: '', quantite: '1' }] })}>+ Emballage</button>
        {(() => { const c = ed.emb.reduce((t, e) => t + toNum(e.quantite) * (+ref.emballages.find(m => m.id === +e.emballage_id)?.dernier_prix_unitaire || 0), 0)
          return c > 0 && <div className="line"><span className="muted">Coût des emballages par box</span><b>{F(c)}</b></div> })()}
        <label className="f">Photo de la box</label>
        {(photo || ref.urls[ed.photo_path]) && <img src={photo ? URL.createObjectURL(photo) : ref.urls[ed.photo_path]} alt="" style={{ width: '100%', maxWidth: 260, aspectRatio: '4/3', objectFit: 'cover', borderRadius: 14, display: 'block', marginBottom: 8 }} />}
        <label className="btn o" style={{ marginTop: 0, cursor: 'pointer' }}><Ico n="cam" c="var(--choc)" />{photo || ed.photo_path ? 'Changer la photo' : 'Ajouter une photo'}
          <input type="file" accept="image/*" hidden onChange={e => setPhoto(e.target.files[0] || null)} /></label>
        <label className="line" style={{ justifyContent: 'flex-start', gap: 10, marginTop: 10 }}><input type="checkbox" checked={ed.actif} onChange={e => setEd({ ...ed, actif: e.target.checked })} style={{ width: 22, height: 22 }} /> En vente</label>
        <button className="btn" disabled={busy || !ed.nom.trim() || !toInt(ed.prix)} onClick={go}>Enregistrer</button>
        <button className="btn o" onClick={() => setEd(null)}>Annuler</button>
      </Sheet>}
    </section>
  )
}

function Livreurs() {
  const { ref, reloadRef, toast } = useApp()
  const [nom, setNom] = useState(''); const [tel, setTel] = useState('')
  const run = async fn => { try { await fn(); await reloadRef() } catch (e) { toast(e.message, true) } }
  return (
    <section>
      <Top titre="Livreurs" sous="Livreurs internes de Kimmy's" />
      <div className="list">{ref.livreurs.map(l => (
        <div key={l.id} className="row" style={l.actif ? undefined : { opacity: .5 }}><div className="t"><b>{l.nom}</b><small>{l.telephone || ''}</small></div>
          <button className="lnk" onClick={() => run(() => api.majLivreur(l.id, { actif: !l.actif }))}>{l.actif ? 'Retirer' : 'Remettre'}</button></div>))}</div>
      <label className="f">Nouveau livreur</label>
      <input className="inp" value={nom} onChange={e => setNom(e.target.value)} placeholder="Nom" aria-label="Nom" />
      <input className="inp" style={{ marginTop: 8 }} inputMode="tel" value={tel} onChange={e => setTel(e.target.value)} placeholder="Téléphone (facultatif)" aria-label="Téléphone" />
      <button className="btn" disabled={!nom.trim()} onClick={() => run(async () => { await api.ajouterLivreur({ nom: nom.trim(), telephone: tel || null }); setNom(''); setTel(''); toast('Livreur ajouté') })}>Ajouter</button>
    </section>
  )
}

function Equipe() {
  const { me, toast } = useApp()
  const [pr, setPr] = useState(null); const [n, setN] = useState(0)
  useEffect(() => { api.profils().then(setPr).catch(e => toast(e.message, true)) }, [n])
  const maj = async (id, patch) => { try { await api.majProfil(id, patch); setN(x => x + 1); toast('Modifié') } catch (e) { toast(e.message, true) } }
  return (
    <section>
      <Top titre="Équipe" sous="Qui peut faire quoi" />
      <div className="list">{pr && pr.map(p => (
        <div key={p.id} className="card" style={p.actif ? undefined : { opacity: .6 }}>
          <div className="h"><b>{p.nom}</b><span className="muted">{p.email?.replace('@kimmys.app', '')}</span></div>
          <div style={{ marginTop: 8 }}><Chips options={Object.entries(ROLES)} value={p.role} onChange={v => p.id !== me.id && maj(p.id, { role: v })} /></div>
          {p.id !== me.id && <button className="lnk" style={{ marginTop: 8 }} onClick={() => maj(p.id, { actif: !p.actif })}>{p.actif ? 'Bloquer l\'accès' : 'Rendre l\'accès'}</button>}
        </div>))}</div>
      <p className="muted">Gérante et comptable voient tout et peuvent sortir l'argent de la caisse. Stock : ventes, stock, production et ses propres dépenses, sans la caisse ni les marges. Pour créer un nouveau compte : Supabase &gt; Authentication &gt; Users (identifiant prénom@kimmys.app).</p>
    </section>
  )
}

function Exports() {
  const { ref, toast } = useApp()
  const [mois, setMois] = useState(today().slice(0, 7))
  const [choix, setChoix] = useState(LIVRETS.map(l => l[0]))
  const [busy, setBusy] = useState(false)
  const bascule = k => setChoix(c => c.includes(k) ? c.filter(x => x !== k) : [...c, k])
  const go = async () => {
    setBusy(true)
    try { const f = await exporterMois(mois, choix, ref); await partagerFichier(f); toast('Fichier Excel prêt : ' + f.nom) }
    catch (e) { toast(e.message, true) } finally { setBusy(false) }
  }
  return (
    <section>
      <Top titre="Exports Excel" sous="Tout l'historique est gardé : choisissez un mois" />
      <label className="f" htmlFor="mo">Mois</label>
      <input className="inp" id="mo" type="month" value={mois} max={today().slice(0, 7)} onChange={e => e.target.value && setMois(e.target.value)} />
      <label className="f">Livrets à mettre dans le fichier</label>
      <div className="chips">{LIVRETS.map(([k, l]) => <button key={k} className={'chip' + (choix.includes(k) ? ' on' : '')} onClick={() => bascule(k)}>{choix.includes(k) ? '✓ ' : ''}{l}</button>)}</div>
      <button className="btn" disabled={busy || !choix.length} onClick={go}>{busy ? 'Préparation…' : 'Télécharger le fichier Excel'}</button>
      <div className="card" style={{ marginTop: 16 }}>
        <b>Dans le fichier</b>
        <p className="muted" style={{ margin: '6px 0 0' }}>Un onglet par livret. Caisse : comme vos livrets (Report, entrées, sorties, solde, À reporter). Marges : comme votre onglet MARGES. Ventes : chaque vente et le total par produit. Dépenses : chaque dépense et le total par catégorie. Production : chaque fiche avec ses ingrédients et achats. Stock : l'état actuel et les mouvements du mois. Les opérations annulées restent visibles avec leur motif.</p>
        <p className="muted" style={{ margin: '6px 0 0' }}>Sur iPhone, choisissez « Enregistrer dans Fichiers » ou envoyez-le directement sur WhatsApp.</p>
      </div>
    </section>
  )
}
