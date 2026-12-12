import React, { useEffect, useState } from 'react'
import api from '../api.js'
import { useApp } from '../App.jsx'
import { F, N, Ico, Photo, today, monthStart, prevMonthStart, dateLongue, dateCourte, heure } from '../util.jsx'
import DepenseSheet from './Depense.jsx'

const decaler = (j, n) => new Date(new Date(j + 'T00:00:00Z').getTime() + n * 864e5).toISOString().slice(0, 10)

export default function Accueil() {
  const { me, ref, admin, toast } = useApp()
  const [d, setD] = useState(null)
  const [jour, setJour] = useState(today())
  const [jd, setJd] = useState(null)  // ventes et dépenses du jour choisi
  const [dep, setDep] = useState(false)
  const [n, setN] = useState(0)
  const auj = jour === today()

  useEffect(() => {
    (async () => {
      try {
        const [vMois, vPrec, deps, st, prods, av, rev, evs, sol] = await Promise.all([
          api.ventes(monthStart()), admin ? api.ventes(prevMonthStart(), monthStart()) : [], api.depenses(monthStart()), api.stock(), api.productions(today()),
          api.avances(today()), admin ? api.aReverser() : [], admin ? api.evenements() : [], admin ? api.soldes() : []
        ])
        setD({ vMois: vMois.filter(v => !v.annule_le), vPrec: vPrec.filter(v => !v.annule_le), deps: deps.filter(x => !x.annule_le), st, prods, av, rev, evs, sol })
      } catch (e) { toast(e.message, true) }
    })()
  }, [n])

  useEffect(() => {
    setJd(null)
    Promise.all([api.ventes(jour, decaler(jour, 1)), api.depenses(jour)])
      .then(([v, dp]) => setJd({ v: v.filter(x => !x.annule_le), dp: dp.filter(x => !x.annule_le && x.date_jour === jour && x.moyen !== 'wave') }))
      .catch(e => toast(e.message, true))
  }, [jour, n])

  const prenom = (me.nom || '').split(' ')[0]
  const j = today()
  const vJour = jd ? jd.v : []
  const sum = (a, k = 'total') => a.reduce((s, x) => s + (x[k] || 0), 0)
  const depJour = jd ? sum(jd.dp, 'montant') : 0  // hors caisse événements
  const ventesMois = d ? sum(d.vMois) : 0, depMois = d ? sum(d.deps, 'montant') : 0
  // comparaison à la même période du mois dernier (du 1er au même jour), seulement s'il y a déjà des ventes ce mois-ci
  const jourN = new Date().getDate()
  const prec = d ? sum(d.vPrec.filter(v => new Date(v.created_at).getDate() <= jourN)) : 0
  const evol = prec && ventesMois ? Math.round((ventesMois / prec - 1) * 100) : null
  const alertes = d ? d.st.filter(s => s.alerte) : []
  const totalCaisse = d ? sum(d.sol.filter(x => x.moyen !== 'wave'), 'solde') : 0  // la caisse événements est à part
  const caisseEv = d ? (d.sol.find(x => x.moyen === 'wave')?.solde || 0) : 0
  const top = (() => {
    if (!d) return null
    const q = {}; d.vMois.forEach(v => v.vente_lignes.forEach(l => (q[l.produit_id] = (q[l.produit_id] || 0) + l.quantite)))
    const best = Object.entries(q).sort((a, b) => b[1] - a[1])[0]
    return best && { p: ref.produits.find(p => p.id === +best[0]), n: best[1] }
  })()
  // Sous-caisse événements : l'argent encaissé pour les événements pas encore terminés, moins leurs dépenses
  const sousCaisse = d ? (d.sol.find(s => s.moyen === 'banque')?.solde || 0) : 0
  const evAVenir = d ? d.evs.filter(e => e.statut !== 'annule' && e.statut !== 'termine').sort((a, b) => (a.date_evenement || '9').localeCompare(b.date_evenement || '9')) : []

  return (
    <section>
      <div className="top">
        <div className="hi"><small>{dateLongue()}</small><b>Bonjour {prenom}</b></div>
        <button className="ib menu" onClick={() => (location.hash = 'plus')}><Ico n="menu" />Menu</button>
      </div>
      <div className="hero" role="img" aria-label="Kimmy's" />
      <div className="daynav big">
        <button aria-label="Jour précédent" onClick={() => setJour(decaler(jour, -1))}><Ico n="back" s={3} /></button>
        <label><b>{auj ? "Aujourd'hui" : dateLongue(new Date(jour + 'T12:00:00Z'))}</b><small>{'Touchez pour choisir une date'}</small>
          <input type="date" value={jour} max={today()} onChange={e => e.target.value && setJour(e.target.value)} aria-label="Choisir le jour" /></label>
        <button aria-label="Jour suivant" disabled={auj} onClick={() => setJour(decaler(jour, 1))} style={{ transform: 'scaleX(-1)' }}><Ico n="back" s={3} /></button>
      </div>
      {!auj && <button className="lnk" style={{ display: 'block', margin: '6px auto 0', fontWeight: 800, color: 'var(--or)' }} onClick={() => setJour(today())}>Revenir à aujourd'hui</button>}
      <div className="two">
        <div>
          <div className="day">
            <small>{auj ? "Ventes d'aujourd'hui" : 'Ventes du ' + dateCourte(jour)}</small>
            <div className="big">{jd ? F(sum(vJour)) : '…'}</div>
            <div className="sub">{vJour.length} vente{vJour.length > 1 ? 's' : ''}</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="cta vert" onClick={() => (location.hash = 'vente')}>+ Vente</button>
              <button className="cta rouge" onClick={() => setDep(true)}>− Dépense</button>
            </div>
          </div>
          <div className="kpis">
            <div className="kpi"><small>{admin ? 'Dépenses du jour' : 'Mes dépenses du jour'}</small><b>{F(depJour)}</b></div>
            {admin && <button className="kpi" style={{ textAlign: 'left' }} onClick={() => (location.hash = 'caisse')}><small>Caisse totale</small><b>{F(totalCaisse)}</b></button>}
            <div className="kpi"><small>Ventes du jour</small><b>{F(sum(vJour))}</b></div>
            {admin && <button className="kpi" style={{ textAlign: 'left' }} onClick={() => (location.hash = 'caisse')}><small>Sous-caisse</small><b>{F(sousCaisse)}</b><small className="muted">Caisse événements à part : {F(caisseEv)}</small></button>}
          </div>
        </div>
        <div>
          {admin && d && <>
            <div className="sec"><h2>Événements & précommandes</h2><button onClick={() => (location.hash = 'plus-evenements')}>Tout voir</button></div>
            <div className="list">
              {evAVenir.slice(0, 5).map(e => (
                <button key={e.id} className="row" onClick={() => (location.hash = 'plus-evenements')}><div className="dot"><Ico n="cal" c="var(--or)" /></div>
                  <div className="t"><b>{e.client_nom || e.nom}{e.date_evenement ? ' · ' + dateCourte(e.date_evenement) : ''}</b><small>{e.reste_a_encaisser > 0 ? 'Reste à payer ' + F(e.reste_a_encaisser) : 'Tout est payé'}</small></div><span className="amt">{F(e.montant_total)}</span></button>))}
              {!evAVenir.length && <div className="empty">Aucun événement prévu.</div>}
              <button className="btn o" style={{ marginTop: 4 }} onClick={() => (location.hash = 'plus-evenements')}>+ Nouvelle précommande / événement</button>
              <button className="btn o" style={{ marginTop: 4 }} onClick={() => (location.hash = 'calcul')}>Calcul de production</button>
            </div>
          </>}
          {d && (d.av.length > 0 || d.rev.length > 0) && <>
            <div className="sec"><h2>À suivre</h2></div>
            <div className="list">
              {d.av.filter(a => !a.cloturee).map(a => (
                <button key={a.id} className="row" onClick={() => (location.hash = admin ? 'caisse' : 'production')}>
                  <div className="dot"><Ico n="wallet" c="var(--or)" /></div>
                  <div className="t"><b>Avance courses {a.remise_a_nom || ''}</b><small>Dépensé {F(a.depense)} sur {F(a.montant)}</small></div><span className="amt">Reste {F(a.reste)}</span>
                </button>))}
              {d.rev.map(r => (
                <div key={r.livreur_id} className="row"><div className="dot" style={{ background: 'var(--warn-soft)' }}><Ico n="bike" c="var(--warn)" /></div>
                  <div className="t"><b>Livraison à reverser</b><small>{r.nom}</small></div><span className="amt">{F(r.a_reverser)}</span></div>))}
            </div>
          </>}

          <div className="sec"><h2>Stock</h2><button onClick={() => (location.hash = 'stock')}>Tout voir</button></div>
          <div className="list">
            {d && !alertes.length && <div className="empty">Rien à racheter pour l'instant.</div>}
            {alertes.slice(0, 5).map(s => (
              <button key={s.genre + s.id} className="row" onClick={() => (location.hash = 'stock')}>
                <Photo url={ref.urls[s.photo_path]} nom={s.nom} />
                <div className="t"><b>{s.nom}</b><small>Alerte sous {N(s.seuil_alerte)} {s.unite}</small></div>
                <span className="amt">{N(s.quantite)} <small className="muted">{s.unite}</small></span><span className="pill p-bad">Bas</span>
              </button>))}
          </div>

          {top && <>
            <div className="sec"><h2>Ce mois-ci</h2></div>
            <div className="row"><Photo url={ref.urls[top.p?.photo_path]} nom={top.p?.nom} /><div className="t"><small>Le plus vendu</small><b>{top.p?.nom}</b></div><span className="amt">{top.n} vendu{top.n > 1 ? 's' : ''}</span></div>
          </>}
        </div>
      </div>
      {dep && <DepenseSheet jour={jour} onClose={() => setDep(false)} onDone={() => setN(x => x + 1)} />}
    </section>
  )
}
