import React, { useEffect, useState } from 'react'
import api from '../api.js'
import { useApp } from '../App.jsx'
import { F, N, Ico, Photo, today, monthStart, prevMonthStart, dateLongue, dateCourte, heure } from '../util.jsx'

export default function Accueil() {
  const { me, ref, admin, toast } = useApp()
  const [d, setD] = useState(null)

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
  }, [])

  const prenom = (me.nom || '').split(' ')[0]
  const j = today()
  const vJour = d ? d.vMois.filter(v => v.created_at.slice(0, 10) === j) : []
  const sum = (a, k = 'total') => a.reduce((s, x) => s + (x[k] || 0), 0)
  const depJour = d ? sum(d.deps.filter(x => x.date_jour === j), 'montant') : 0
  const ventesMois = d ? sum(d.vMois) : 0, depMois = d ? sum(d.deps, 'montant') : 0
  // comparaison à la même période du mois dernier (du 1er au même jour), seulement s'il y a déjà des ventes ce mois-ci
  const jourN = new Date().getDate()
  const prec = d ? sum(d.vPrec.filter(v => new Date(v.created_at).getDate() <= jourN)) : 0
  const evol = prec && ventesMois ? Math.round((ventesMois / prec - 1) * 100) : null
  const alertes = d ? d.st.filter(s => s.alerte) : []
  const totalCaisse = d ? sum(d.sol, 'solde') : 0
  const top = (() => {
    if (!d) return null
    const q = {}; d.vMois.forEach(v => v.vente_lignes.forEach(l => (q[l.produit_id] = (q[l.produit_id] || 0) + l.quantite)))
    const best = Object.entries(q).sort((a, b) => b[1] - a[1])[0]
    return best && { p: ref.produits.find(p => p.id === +best[0]), n: best[1] }
  })()
  const evAVenir = d ? d.evs.filter(e => e.reste_a_encaisser > 0 && e.statut !== 'annule' && e.statut !== 'termine') : []

  return (
    <section>
      <div className="top">
        <div className="hi"><small>{dateLongue()}</small><b>Bonjour {prenom}</b></div>
        <button className="ib" aria-label="Menu" onClick={() => (location.hash = 'plus')}><Ico n="menu" /></button>
      </div>
      <div className="hero" role="img" aria-label="Kimmy's" />
      <div className="two">
        <div>
          <div className="day">
            <small>Ventes d'aujourd'hui</small>
            <div className="big">{d ? F(sum(vJour)) : '…'}</div>
            <div className="sub">{vJour.length} vente{vJour.length > 1 ? 's' : ''}</div>
            <button className="cta" onClick={() => (location.hash = 'vente')}>+ Nouvelle vente</button>
          </div>
          <div className="kpis">
            <div className="kpi"><small>{admin ? 'Dépenses du jour' : 'Mes dépenses du jour'}</small><b>{F(depJour)}</b></div>
            <div className="kpi"><small>Ventes du mois</small><b>{F(ventesMois)}</b>{evol !== null && <small className={evol >= 0 ? 'up' : 'dn'} style={{ fontWeight: 700 }}>{evol >= 0 ? '+' : ''}{evol} % vs même période du mois dernier</small>}</div>
            {admin && <div className="kpi"><small>Ventes − dépenses du mois</small><b className={ventesMois - depMois >= 0 ? '' : 'dn'}>{F(ventesMois - depMois)}</b></div>}
            {admin && <button className="kpi" style={{ textAlign: 'left' }} onClick={() => (location.hash = 'caisse')}><small>Caisse (total)</small><b>{F(totalCaisse)}</b></button>}
          </div>
        </div>
        <div>
          {d && (d.av.length > 0 || d.rev.length > 0 || evAVenir.length > 0) && <>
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
              {evAVenir.slice(0, 3).map(e => (
                <button key={e.id} className="row" onClick={() => (location.hash = 'plus-evenements')}><div className="dot"><Ico n="cal" c="var(--or)" /></div>
                  <div className="t"><b>{e.nom}{e.date_evenement ? ' · ' + dateCourte(e.date_evenement) : ''}</b><small>Solde à encaisser</small></div><span className="amt">{F(e.reste_a_encaisser)}</span></button>))}
            </div>
          </>}

          <div className="sec"><h2>Production du jour</h2><button onClick={() => (location.hash = 'production')}>Voir</button></div>
          <div className="list">
            {d && !d.prods.length && <div className="empty">Aucune production notée aujourd'hui.</div>}
            {d && d.prods.map(p => (
              <div key={p.id} className="row"><div className="dot"><Ico n="prod" c="var(--or)" /></div>
                <div className="t"><b>{p.libelle}{p.pieces ? ` · ${p.pieces} pièces` : ''}</b><small>{heure(p.created_at)}{p.type === 'evenement' ? ' · événement' : ''}</small></div></div>))}
          </div>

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
    </section>
  )
}
