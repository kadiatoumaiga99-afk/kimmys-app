import React, { useEffect, useState } from 'react'
import api from '../api.js'
import { useApp } from '../App.jsx'
import { F, Ico, Top, Sheet, Chips, MOYENS, moyenNom, TYPES, toInt, today, heure, uuid, compresser, dateLongue, dateCourte, SOUS, EVT } from '../util.jsx'

const decaler = (j, n) => new Date(new Date(j + 'T00:00:00Z').getTime() + n * 864e5).toISOString().slice(0, 10)
// heure utilisée quand on ajoute une ligne sur un jour passé
const horodatage = j => (j < today() ? { date_heure: j + 'T18:00:00Z' } : {})
import DepenseSheet from './Depense.jsx'
import { SupprimerVente } from './Vente.jsx'

export default function Caisse() {
  const { admin, comptable, ref, me, toast } = useApp()
  const [d, setD] = useState(null)
  const [sheet, setSheet] = useState(null)
  const [filtre, setFiltre] = useState('')
  const [n, setN] = useState(0)
  const [jour, setJour] = useState(today())
  const auj = jour === today()
  const refresh = () => setN(x => x + 1)

  useEffect(() => {
    if (!admin) return
    Promise.all([api.soldes(), api.mouvements(jour), api.avances(jour), api.clotureDuJour(jour), api.mouvements(today().slice(0, 8) + '01'), api.profils(), api.ventes(today().slice(0, 8) + '01'), api.depenses(today().slice(0, 8) + '01'), api.evenements().catch(() => [])])
      .then(([sol0, depuis0, av, clo, mois, pr, vm, dm, evs]) => { const sol = sol0.filter(s => s.moyen !== EVT), depuis = depuis0.filter(m => m.moyen !== EVT); setD({ evs, caisseEv: sol0.find(s => s.moyen === EVT)?.solde || 0, ventesMois: vm.filter(x => !x.annule_le).reduce((s, x) => s + x.total, 0), depMois: dm.filter(x => !x.annule_le && x.moyen !== EVT).reduce((s, x) => s + x.montant, 0), sol, depuis, mv: depuis.filter(m => m.date_heure.slice(0, 10) === jour), av, clo, epargneMois: mois.some(m => m.type === 'epargne' && !m.annule_le), pr }) })
      .catch(e => toast(e.message, true))
  }, [n, jour])

  if (!admin) return <section><Top titre="Caisse" sous="" /><div className="empty">La caisse est réservée à KIM et à la comptable.</div></section>
  const solde = () => d ? d.sol.reduce((s, x) => s + x.solde, 0) : 0  // une seule caisse
  const total = d ? d.sol.reduce((s, x) => s + x.solde, 0) : 0
  const mv = d ? d.mv.filter(m => !m.annule_le) : []  // les lignes annulées disparaissent de la liste (trace gardée en base)
  const actifs = l => l.filter(m => !m.annule_le)
  const debutJour = d ? total - actifs(d.depuis).reduce((s, m) => s + m.montant, 0) : 0
  const misDeCote = d ? (d.sol.find(s => s.moyen === SOUS)?.solde || 0) : 0
  const sousCaisse = misDeCote
  const entJour = actifs(mv).filter(m => m.type !== 'transfert' && m.montant > 0).reduce((s, m) => s + m.montant, 0)
  const sorJour = -actifs(mv).filter(m => m.type !== 'transfert' && m.montant < 0).reduce((s, m) => s + m.montant, 0)
  const jourMois = new Date().getUTCDate()

  return (
    <section>
      <Top titre="Caisse" sous="Une seule caisse pour tout l'argent" />
      <div className="two">
        <div>
          <div className="total"><small>Argent en caisse</small><div className="big">{d ? F(total) : '…'}</div>
            {d && <div className="moy" style={{ gridTemplateColumns: "1fr 1fr" }}><div><small>Sous-caisse (mis de côté)</small><b>{F(sousCaisse)}</b></div><div><small>Disponible</small><b>{F(total - sousCaisse)}</b></div></div>}</div>
          {d && <button className="row" style={{ marginTop: 10 }} onClick={() => (location.hash = 'plus-evenements')}><div className="dot"><Ico n="cal" c="var(--or)" /></div>
            <div className="t"><b>Caisse événements (à part)</b><small>Argent des précommandes, pas mélangé</small></div><span className="amt">{F(d.caisseEv)}</span></button>}
          <div className="daynav">
            <button aria-label="Jour précédent" onClick={() => { setD(null); setJour(decaler(jour, -1)) }}><Ico n="back" s={2.6} /></button>
            <label><b>{auj ? "Aujourd'hui" : dateLongue(new Date(jour + 'T12:00:00Z'))}</b><small>{auj ? dateLongue() : 'Touchez pour choisir une date'}</small>
              <input type="date" value={jour} max={today()} onChange={e => e.target.value && (setD(null), setJour(e.target.value))} /></label>
            <button aria-label="Jour suivant" disabled={auj} onClick={() => { setD(null); setJour(decaler(jour, 1)) }} style={{ transform: 'scaleX(-1)' }}><Ico n="back" s={2.6} /></button>
          </div>
          {d && <div className="card" style={{ marginTop: 10 }}>
            <div className="line"><span>Début de journée</span><b>{F(debutJour)}</b></div>
            <div className="line"><span>Entrées</span><b className="up">+{F(entJour)}</b></div>
            <div className="line"><span>Sorties</span><b className="dn">{sorJour ? '−' : ''}{F(sorJour)}</b></div>
            <div className="line" style={{ fontSize: 18 }}><span>Fin de journée</span><b>{F(debutJour + entJour - sorJour)}</b></div></div>}
          {auj && jourMois >= 15 && d && !d.epargneMois && <div className="row" style={{ marginTop: 12, background: 'var(--warn-soft)' }}>
            <div className="dot" style={{ background: '#fff' }}><Ico n="piggy" c="var(--warn)" /></div><div className="t"><b>Épargne du mois</b><small>Le versement du 15 n'est pas encore noté.</small></div>
            {comptable && <button className="lnk" onClick={() => setSheet({ k: 'sortie', type: 'epargne' })}>Noter</button>}</div>}
          <div className="acts">
            <button className="act" onClick={() => setSheet({ k: 'depense' })}><div className="dot" style={{ background: 'var(--bad-soft)' }}><Ico n="down" c="var(--bad)" /></div>Dépense</button>
            {comptable && auj && <button className="act" onClick={() => setSheet({ k: 'avance' })}><div className="dot"><Ico n="wallet" c="var(--or)" /></div>Avance</button>}
            {comptable && auj && <button className="act" onClick={() => setSheet({ k: 'sous' })}><div className="dot" style={{ background: 'var(--warn-soft)' }}><Ico n="piggy" c="var(--warn)" /></div>Sous-caisse</button>}
            {comptable && <button className="act" onClick={() => setSheet({ k: 'sortie' })}><div className="dot" style={{ background: 'var(--bad-soft)' }}><Ico n="out" c="var(--bad)" /></div>Autre sortie</button>}
            <button className="act" onClick={() => setSheet({ k: 'entree' })}><div className="dot" style={{ background: 'var(--ok-soft)' }}><Ico n="up" c="var(--ok)" /></div>Entrée</button>
            {auj && <button className="act" onClick={() => setSheet({ k: 'cloture' })}><div className="dot" style={{ background: 'var(--ok-soft)' }}><Ico n="check" c="var(--ok)" /></div>Clôture</button>}
          </div>
          {d && d.clo && <div className="row" style={{ background: 'var(--ok-soft)' }}><div className="t"><b>Journée clôturée</b><small>{d.clo.commentaire || 'Sans commentaire'}</small></div></div>}
          {d && d.av.map(a => (
            <div key={a.id} className="card" style={{ marginTop: 10 }}>
              <div className="h"><b>Avance · {a.remise_a_nom || d.pr.find(p => p.id === a.remise_a)?.nom || ''}</b>{a.cloturee ? <span className="pill p-ok">Soldée</span> : <span className="pill p-or">En cours</span>}</div>
              <div className="bar"><i style={{ width: Math.min(100, a.depense / a.montant * 100) + '%' }} /></div>
              <div className="line" style={{ fontSize: 14, padding: 0 }}><span>Dépensé {F(a.depense)} sur {F(a.montant)}{a.rendu ? ` · rendu ${F(a.rendu)}` : ''}</span><b>Reste {F(a.reste)}</b></div>
              {comptable && !a.cloturee && <button className="btn sm o" onClick={() => setSheet({ k: 'retour', a })}>Monnaie rendue ce soir</button>}
            </div>))}
        </div>
        <div>
          {d && <div className="card" style={{ marginBottom: 14 }}>
            <div className="h"><b>Ce mois-ci</b></div>
            <div className="line"><span>Ventes du mois</span><b className="up">{F(d.ventesMois)}</b></div>
            <div className="line"><span>Dépenses du mois</span><b className="dn">{F(d.depMois)}</b></div>
            <div className="line" style={{ fontSize: 17 }}><span>Ventes − dépenses</span><b className={d.ventesMois - d.depMois >= 0 ? 'up' : 'dn'}>{F(d.ventesMois - d.depMois)}</b></div></div>}
          <div className="sec"><h2>{auj ? 'Mouvements du jour' : 'Mouvements du ' + dateCourte(jour)}</h2></div>
          <div className="list">
            {d && !mv.length && <div className="empty">Aucun mouvement ce jour-là.</div>}
            {mv.map(m => <Mvt key={m.id} m={m} onClick={() => setSheet({ k: 'detail', m })} onSuppr={() => setSheet({ k: 'suppr', m })} />)}
          </div>
        </div>
      </div>
      {sheet?.k === 'depense' && <DepenseSheet jour={jour} onClose={() => setSheet(null)} onDone={refresh} />}
      {sheet?.k === 'avance' && <AvanceSheet profils={d?.pr || []} onClose={() => setSheet(null)} onDone={refresh} />}
      {sheet?.k === 'sortie' && <SortieSheet jour={jour} type0={sheet.type} onClose={() => setSheet(null)} onDone={refresh} />}
      {sheet?.k === 'entree' && <EntreeSheet jour={jour} onClose={() => setSheet(null)} onDone={refresh} />}
      {sheet?.k === 'retour' && <RetourSheet a={sheet.a} onClose={() => setSheet(null)} onDone={refresh} />}
      {sheet?.k === 'cloture' && d && <ClotureSheet d={d} solde={solde} onClose={() => setSheet(null)} onDone={refresh} />}
      {sheet?.k === 'sous' && d && <SousCaisseSheet misDeCote={misDeCote} onClose={() => setSheet(null)} onDone={refresh} />}
      {sheet?.k === 'suppr' && <Sheet onClose={() => setSheet(null)}><h2>Supprimer cette vente ?</h2><p className="muted" style={{ margin: 0 }}>{sheet.m.libelle || 'Vente'} · {F(sheet.m.montant)}. L'argent sort de la caisse et les emballages reviennent dans le stock.</p>
        <SupprimerVente id={sheet.m.vente_id} onDone={() => { setSheet(null); refresh() }} onCancel={() => setSheet(null)} /></Sheet>}
      {sheet?.k === 'detail' && <DetailSheet m={sheet.m} tous={d?.mv || []} onClose={() => setSheet(null)} onDone={refresh} />}
    </section>
  )
}

const style = m => m.montant > 0 ? ['var(--ok-soft)', 'var(--ok)', 'up'] : m.type === 'transfert' ? ['var(--warn-soft)', 'var(--warn)', 'swap'] : m.type === 'avance' ? ['var(--or-soft)', 'var(--or)', 'wallet'] : ['var(--bad-soft)', 'var(--bad)', 'down']
function Mvt({ m, onClick, onSuppr }) {
  const [bg, c, ic] = style(m)
  return (
    <div className="row" role="button" tabIndex={0} onClick={onClick} style={m.annule_le ? { opacity: .5, cursor: 'pointer' } : { cursor: 'pointer' }}>
      <div className="dot" style={{ background: bg }}><Ico n={ic} c={c} /></div>
      <div className="t"><b>{m.libelle || TYPES[m.type]}</b><small>{TYPES[m.type]} · {heure(m.date_heure)}{m.justificatif_path ? ' · reçu' : ''}{m.annule_le ? ' · ANNULÉ' : ''}</small></div>
      <span className={'amt ' + (m.montant > 0 ? 'up' : 'dn')} style={m.annule_le ? { textDecoration: 'line-through' } : undefined}>{m.montant > 0 ? '+' : '−'}{F(Math.abs(m.montant))}</span>
      {onSuppr && m.vente_id && !m.annule_le && <button className="trash" aria-label="Supprimer la vente" onClick={e => { e.stopPropagation(); onSuppr() }}><Ico n="trash" c="var(--bad)" /></button>}
    </div>
  )
}

function useSave(onClose, onDone) {
  const { toast } = useApp(); const [busy, setBusy] = useState(false)
  const run = async (fn, ok) => { setBusy(true); try { await fn(); toast(ok); onDone(); onClose() } catch (e) { toast(e.message, true) } finally { setBusy(false) } }
  return [busy, run]
}

function AvanceSheet({ profils, onClose, onDone }) {
  const [qui, setQui] = useState(''); const [nom, setNom] = useState(''); const [montant, setMontant] = useState(''); const [moyen, setMoyen] = useState('especes')
  const [busy, run] = useSave(onClose, onDone)
  const p = profils.find(x => x.id === qui)
  return (
    <Sheet onClose={onClose}>
      <h2>Avance pour les courses</h2>
      <p className="muted" style={{ margin: 0 }}>L'argent sort de la caisse. Les achats de la personne seront déduits de cette avance.</p>
      <label className="f">Remise à</label>
      <Chips options={[...profils.filter(x => x.actif).map(x => [x.id, x.nom]), ['autre', 'Autre personne']]} value={qui} onChange={setQui} />
      {qui === 'autre' && <input className="inp" style={{ marginTop: 8 }} value={nom} onChange={e => setNom(e.target.value)} placeholder="Nom" />}
      <label className="f" htmlFor="am">Montant</label>
      <input className="inp" id="am" inputMode="numeric" value={montant} onChange={e => setMontant(e.target.value)} placeholder="ex. 30 000" />
      <button className="btn" disabled={busy || !qui || !toInt(montant)} onClick={() => run(() => api.creerAvance({ remise_a: p ? p.id : null, remise_a_nom: p ? p.nom : nom, montant: toInt(montant), moyen, date_jour: today() }), 'Avance enregistrée')}>Remettre {F(toInt(montant))}</button>
      <button className="btn o" onClick={onClose}>Annuler</button>
    </Sheet>
  )
}

function SousCaisseSheet({ misDeCote, onClose, onDone }) {
  const [sens, setSens] = useState('mettre'); const [montant, setMontant] = useState(''); const [motif, setMotif] = useState('Salaires')
  const [busy, run] = useSave(onClose, onDone)
  const m = toInt(montant)
  const go = () => {
    const g = uuid(), lib = (sens === 'mettre' ? 'Mis dans la sous-caisse' : 'Repris de la sous-caisse') + (motif ? ' : ' + motif : '')
    const [de, vers] = sens === 'mettre' ? ['especes', SOUS] : [SOUS, 'especes']
    return api.ajouterMouvements([{ type: 'transfert', moyen: de, montant: -m, libelle: lib, transfert_groupe: g }, { type: 'transfert', moyen: vers, montant: m, libelle: lib, transfert_groupe: g }])
  }
  return (
    <Sheet onClose={onClose}>
      <h2>Sous-caisse</h2>
      <p className="muted" style={{ margin: 0 }}>L'argent mis de côté reste dans la caisse totale. Mis de côté : {F(misDeCote)}.</p>
      <Chips options={[['mettre', 'Mettre de côté'], ['reprendre', 'Reprendre']]} value={sens} onChange={setSens} />
      <label className="f" htmlFor="scm">Montant</label><input className="inp" id="scm" inputMode="numeric" value={montant} onChange={e => setMontant(e.target.value)} />
      <label className="f">Pour quoi ?</label>
      <Chips options={[['Salaires', 'Salaires'], ['Grosses dépenses', 'Grosses dépenses'], ['', 'Autre']]} value={motif} onChange={setMotif} />
      <input className="inp" style={{ marginTop: 8 }} value={motif} onChange={e => setMotif(e.target.value)} placeholder="Précisez" aria-label="Motif" />
      {sens === 'reprendre' && m > misDeCote && <p style={{ color: 'var(--bad)', fontWeight: 700 }}>Il n'y a que {F(misDeCote)} mis de côté.</p>}
      <button className="btn" disabled={busy || !m || (sens === 'reprendre' && m > misDeCote)} onClick={() => run(go, sens === 'mettre' ? 'Argent mis de côté' : 'Argent repris')}>{sens === 'mettre' ? 'Mettre de côté' : 'Reprendre'} {F(m)}</button>
      <button className="btn o" onClick={onClose}>Annuler</button>
    </Sheet>
  )
}

function SortieSheet({ jour, type0, onClose, onDone }) {
  const { ref } = useApp()
  const [type, setType] = useState(type0 || 'remise_kim'); const [moyen, setMoyen] = useState('especes'); const [montant, setMontant] = useState(''); const [motif, setMotif] = useState(''); const [livreur, setLivreur] = useState('')
  const [busy, run] = useSave(onClose, onDone)
  const ok = toInt(montant) && (type !== 'remise_kim' || motif.trim()) && (type !== 'reversement_livreur' || livreur)
  return (
    <Sheet onClose={onClose}>
      <h2>Sortie d'argent</h2>
      {jour < today() && <p className="pill p-warn" style={{ display: 'inline-block' }}>Ajoutée à la caisse du {dateCourte(jour)}</p>}
      <Chips options={[['remise_kim', 'Remis à KIM'], ['epargne', 'Épargne'], ['reversement_livreur', 'Remis au livreur']]} value={type} onChange={setType} />
      {type === 'reversement_livreur' && <><label className="f">Livreur</label><Chips options={ref.livreurs.map(l => [l.id, l.nom])} value={+livreur} onChange={setLivreur} /></>}
      <label className="f" htmlFor="sm">Montant</label><input className="inp" id="sm" inputMode="numeric" value={montant} onChange={e => setMontant(e.target.value)} />
      <label className="f" htmlFor="so">Motif {type === 'remise_kim' ? '(obligatoire)' : ''}</label><input className="inp" id="so" value={motif} onChange={e => setMotif(e.target.value)} />
      <button className="btn" disabled={busy || !ok} onClick={() => run(() => api.ajouterMouvements([{ ...horodatage(jour), type, moyen, montant: -toInt(montant), libelle: motif || TYPES[type], livreur_id: livreur ? +livreur : null }]), 'Sortie enregistrée')}>Enregistrer</button>
      <button className="btn o" onClick={onClose}>Annuler</button>
    </Sheet>
  )
}

function EntreeSheet({ jour, onClose, onDone }) {
  const [type, setType] = useState('ajustement'); const [moyen, setMoyen] = useState('especes'); const [montant, setMontant] = useState(''); const [motif, setMotif] = useState('')
  const [busy, run] = useSave(onClose, onDone)
  return (
    <Sheet onClose={onClose}>
      <h2>Entrée d'argent</h2>
      {jour < today() && <p className="pill p-warn" style={{ display: 'inline-block' }}>Ajoutée à la caisse du {dateCourte(jour)}</p>}
      <p className="muted" style={{ margin: 0 }}>Les ventes entrent toutes seules. Ici : solde de départ, ou autre entrée à expliquer.</p>
      <Chips options={[['ajustement', 'Entrée'], ['solde_initial', 'Solde de départ']]} value={type} onChange={setType} />
      <label className="f" htmlFor="em">Montant</label><input className="inp" id="em" inputMode="numeric" value={montant} onChange={e => setMontant(e.target.value)} />
      <label className="f" htmlFor="eo">Motif</label><input className="inp" id="eo" value={motif} onChange={e => setMotif(e.target.value)} />
      <button className="btn" disabled={busy || !toInt(montant) || (type === 'ajustement' && !motif.trim())} onClick={() => run(() => api.ajouterMouvements([{ ...horodatage(jour), type, moyen, montant: toInt(montant), libelle: motif || TYPES[type] }]), 'Entrée enregistrée')}>Enregistrer</button>
      <button className="btn o" onClick={onClose}>Annuler</button>
    </Sheet>
  )
}

function RetourSheet({ a, onClose, onDone }) {
  const [montant, setMontant] = useState(String(Math.max(0, a.reste)))
  const [busy, run] = useSave(onClose, onDone)
  const go = async () => {
    if (toInt(montant) > 0) await api.ajouterMouvements([{ type: 'retour_avance', moyen: a.moyen, montant: toInt(montant), libelle: 'Monnaie rendue ' + (a.remise_a_nom || ''), avance_id: a.id }])
    await api.cloturerAvance(a.id)
  }
  const ecart = a.reste - toInt(montant)
  return (
    <Sheet onClose={onClose}>
      <h2>Monnaie rendue</h2>
      <div className="line"><span>Avance remise</span><b>{F(a.montant)}</b></div>
      <div className="line"><span>Dépensé (reçus)</span><b>{F(a.depense)}</b></div>
      <div className="line"><span>Doit rester</span><b>{F(a.reste)}</b></div>
      <label className="f" htmlFor="rm">Montant rendu</label><input className="inp" id="rm" inputMode="numeric" value={montant} onChange={e => setMontant(e.target.value)} />
      {ecart !== 0 && <p style={{ color: 'var(--bad)', fontWeight: 700 }}>Écart : {F(ecart)} (dépense non notée ?)</p>}
      <button className="btn" disabled={busy} onClick={() => run(go, 'Avance soldée')}>Solder l'avance</button>
      <button className="btn o" onClick={onClose}>Annuler</button>
    </Sheet>
  )
}

function ClotureSheet({ d, solde, onClose, onDone }) {
  const [compte, setCompte] = useState({}); const [com, setCom] = useState('')
  const [busy, run] = useSave(onClose, onDone)
  const moy = [['especes', 'Argent compté']]
  if (d.clo) return (
    <Sheet onClose={onClose}><h2>Journée déjà clôturée</h2>
      {moy.map(([m, l]) => <div key={m} className="line"><span>{l}</span><b>{F(d.clo.compte[m])} <small className="muted">attendu {F(d.clo.attendu[m])}</small></b></div>)}
      <p className="muted">{d.clo.commentaire}</p><button className="btn o" onClick={onClose}>Fermer</button></Sheet>)
  const ecarts = moy.map(([m]) => (compte[m] === undefined || compte[m] === '' ? 0 : toInt(compte[m]) - solde(m)))
  return (
    <Sheet onClose={onClose}>
      <h2>Clôture du soir</h2>
      <p className="muted" style={{ margin: 0 }}>L'appli calcule ce qui devrait être en caisse. Saisissez ce que vous avez compté.</p>
      {moy.map(([m, l], i) => (
        <div key={m} className="row" style={{ marginTop: 8 }}><div className="t"><b>{l}</b><small>Attendu {F(solde(m))}</small></div>
          <input className="inp" style={{ width: 130, textAlign: 'right' }} inputMode="numeric" value={compte[m] ?? ''} onChange={e => setCompte({ ...compte, [m]: e.target.value })} placeholder={String(solde(m))} aria-label={'Compté ' + l} />
          {ecarts[i] ? <span className="pill p-warn">{ecarts[i] > 0 ? '+' : ''}{F(ecarts[i])}</span> : <span className="pill p-ok">OK</span>}</div>))}
      <label className="f" htmlFor="cc">Commentaire {ecarts.some(Boolean) ? '(obligatoire : expliquer l\'écart)' : ''}</label>
      <input className="inp" id="cc" value={com} onChange={e => setCom(e.target.value)} />
      <button className="btn" disabled={busy || (ecarts.some(Boolean) && !com.trim())} onClick={() => run(() => api.cloturer({
        date_jour: today(), attendu: Object.fromEntries(moy.map(([m]) => [m, solde(m)])),
        compte: Object.fromEntries(moy.map(([m]) => [m, compte[m] === undefined || compte[m] === '' ? solde(m) : toInt(compte[m])])), commentaire: com || null
      }), 'Journée clôturée')}>Clôturer la journée</button>
      <button className="btn o" onClick={onClose}>Annuler</button>
    </Sheet>
  )
}

function DetailSheet({ m, tous, onClose, onDone }) {
  const { me, ref, comptable, toast } = useApp()
  const [modif, setModif] = useState(null)
  const ouvrirModif = async () => { try { const l = await api.depenses(m.date_heure.slice(0, 10)); const x = l.find(y => y.id === m.depense_id); x ? setModif(x) : toast('Dépense introuvable', true) } catch (e) { toast(e.message, true) } }
  const [motif, setMotif] = useState(''); const [url, setUrl] = useState(null)
  const [busy, run] = useSave(onClose, onDone)
  useEffect(() => { if (m.justificatif_path) api.urls([m.justificatif_path]).then(u => setUrl(u[m.justificatif_path])).catch(() => {}) }, [])
  const auto = m.vente_id || m.depense_id || m.avance_id && m.type === 'avance'
  if (modif) return <DepenseSheet initial={modif} onClose={onClose} onDone={onDone} />
  return (
    <Sheet onClose={onClose}>
      <h2>{m.libelle || TYPES[m.type]}</h2>
      <div className="line"><span>Montant</span><b className={m.montant > 0 ? 'up' : 'dn'}>{m.montant > 0 ? '+' : '−'}{F(Math.abs(m.montant))}</b></div>
      <div className="line"><span>Type</span><b>{TYPES[m.type]}</b></div>
      <div className="line"><span>Heure</span><b>{heure(m.date_heure)}</b></div>
      {m.categorie_id && <div className="line"><span>Catégorie</span><b>{ref.categoriesDepense.find(c => c.id === m.categorie_id)?.nom}</b></div>}
      {url && <img src={url} alt="Justificatif" style={{ width: '100%', borderRadius: 14, marginTop: 10 }} />}
      {m.annule_le ? <p className="pill p-bad" style={{ marginTop: 12 }}>Annulé : {m.motif_annulation}</p>
        : m.depense_id && comptable ? <button className="btn" onClick={ouvrirModif}>Modifier cette dépense</button>
        : m.vente_id ? <SupprimerVente id={m.vente_id} onDone={() => { onDone(); onClose() }} onCancel={onClose} />
        : auto ? <p className="muted">Pour annuler, passez par la vente ou la dépense d'origine (Menu &gt; Ventes / Dépenses).</p>
          : <><p className="muted">Pour modifier une ligne : annulez-la, puis ajoutez la bonne.</p><label className="f" htmlFor="am">Annuler ce mouvement (motif)</label><input className="inp" id="am" value={motif} onChange={e => setMotif(e.target.value)} />
            <button className="btn r" disabled={busy || !motif.trim()} onClick={() => run(async () => { for (const x of m.transfert_groupe ? tous.filter(t => t.transfert_groupe === m.transfert_groupe) : [m]) await api.annulerMouvement(x.id, motif, me.id) }, 'Mouvement annulé')}>Annuler le mouvement</button></>}
      <button className="btn o" onClick={onClose}>Fermer</button>
    </Sheet>
  )
}
