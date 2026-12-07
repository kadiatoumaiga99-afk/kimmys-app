import React from 'react'

export const F = n => (Math.round(+n || 0)).toLocaleString('fr-FR').replace(/[  ]/g, ' ') + ' F'
export const N = n => (+n || 0).toLocaleString('fr-FR', { maximumFractionDigits: 3 }).replace(/[  ]/g, ' ')
export const toInt = s => parseInt(String(s ?? '').replace(/\D/g, ''), 10) || 0
export const toNum = s => parseFloat(String(s ?? '').replace(',', '.').replace(/[^\d.]/g, '')) || 0

// Bamako = UTC+0 : la date du jour en UTC est la bonne
export const today = () => new Date().toISOString().slice(0, 10)
export const monthStart = () => today().slice(0, 8) + '01'
export const prevMonthStart = () => { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 10) }
export const heure = iso => { const d = new Date(iso); return d.getUTCHours() + ' h ' + String(d.getUTCMinutes()).padStart(2, '0') }
export const dateLongue = (d = new Date()) => d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).replace(/^./, c => c.toUpperCase())
export const dateCourte = s => new Date(s + (s.length === 10 ? 'T00:00:00Z' : '')).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' })
export const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16) }))

// Une seule caisse, en espèces (demande de KIM, 01/12/2026). Les anciens moyens restent lisibles via moyenNom.
export const MOYENS = [['especes', 'Caisse']]
const TOUS_MOYENS = [['especes', 'Caisse'], ['orange_money', 'Orange Money'], ['wave', 'Caisse événements'], ['banque', 'Sous-caisse']]
// La sous-caisse (argent mis de côté : salaires, grosses dépenses…) utilise le moyen « banque » en base
export const SOUS = 'banque'
// La caisse événements (argent des précommandes, à part de la caisse de tous les jours) utilise le moyen « wave » en base
export const EVT = 'wave'
export const moyenNom = m => (TOUS_MOYENS.find(x => x[0] === m) || [, m])[1]
export const TYPES = {
  solde_initial: 'Solde de départ', vente: 'Vente', acompte_evenement: 'Événement', depense: 'Dépense', avance: 'Avance courses',
  retour_avance: 'Monnaie rendue', transfert: 'Transfert', livraison_a_reverser: 'Livraison à reverser',
  reversement_livreur: 'Remis au livreur', remise_kim: 'Remis à KIM', epargne: 'Épargne', ajustement: 'Autre entrée'
}
export const ROLES = { gerante: 'Gérante', comptable: 'Comptable', stock: 'Stock', cuisinier: 'Cuisine', commercial: 'Commercial' }
export const initiales = s => (s || '?').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase()

const P = {
  back: 'M15 5l-7 7 7 7', plus: 'M12 5v14M5 12h14', home: 'M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  prod: 'M6 13a6 6 0 1 1 12 0v6H6zM6 17h12M9 9a3 3 0 0 1 3-2', caisse: 'M3 6h18v13H3zM3 10h18M16 15h2',
  stock: 'M3 8 12 3l9 5v9l-9 5-9-5zM3 8l9 5 9-5M12 13v9', menu: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4', down: 'M12 5v14M6 13l6 6 6-6', up: 'M12 19V5M6 11l6-6 6 6',
  swap: 'M4 8h14l-3-3M20 16H6l3 3', check: 'm5 12 4 4 10-10', alert: 'M12 3 2 20h20zM12 10v4M12 17v.5',
  wallet: 'M3 7h18v12H3zM16 13h2', cal: 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4', bike: 'M7 14a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM18 14a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM7 17h8l3-7h-5l-2-4H6',
  out: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10', list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01', cam: 'M4 7h3l2-3h6l2 3h3v12H4zM12 10a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  box: 'M4 7h16v13H4zM4 7l2-4h12l2 4M10 11h4', tag: 'M3 12V3h9l9 9-9 9zM7.5 7.5h.01', users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M17 11a3 3 0 1 0 0-6M22 21a6 6 0 0 0-5-6',
  inv: 'M9 4h6v3H9zM6 6h12v15H6zM9 14l2 2 4-4', trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3', piggy: 'M5 11a7 6 0 0 1 13-2h2v4h-2a7 6 0 0 1-3 4v3h-3v-2h-3v2H6v-3a6 6 0 0 1-1-6z'
}
export const Ico = ({ n, c, s = 2.2 }) => (
  <svg viewBox="0 0 24 24" style={c ? { stroke: c } : undefined} strokeWidth={s} fill="none" strokeLinecap="round" strokeLinejoin="round"><path d={P[n]} /></svg>
)
export const Back = ({ to }) => (
  <button className="back" aria-label="Retour" onClick={() => (history.length > 1 ? history.back() : (location.hash = to || 'accueil'))}><Ico n="back" s={2.6} /><span>Retour</span></button>
)
export const Top = ({ titre, sous, back = true, children }) => (
  <div className="top">{back && <Back />}<div className="hi"><small>{sous}</small><b>{titre}</b></div>{children}</div>
)
export const Sheet = ({ onClose, children }) => (
  <div className="sheet" onClick={e => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true">
    <div className="in"><div className="grab" /><button className="back sb" onClick={onClose}><Ico n="back" s={2.6} /><span>Retour</span></button>{children}</div>
  </div>
)
export const Chips = ({ options, value, onChange }) => (
  <div className="chips">{options.map(([v, l]) => <button type="button" key={v} className={'chip' + (v === value ? ' on' : '')} onClick={() => onChange(v)}>{l}</button>)}</div>
)
export const Photo = ({ url, nom, className = 'thumb' }) => url
  ? <img className={className} src={url} alt="" loading="lazy" />
  : <div className={className} style={{ display: 'grid', placeItems: 'center', fontFamily: 'Baloo 2', color: 'var(--or)', fontWeight: 800 }}>{initiales(nom)}</div>

// Réduit une photo avant envoi (connexion faible)
export async function compresser(file, max = 1280, q = 0.72) {
  const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = URL.createObjectURL(file) })
  const r = Math.min(1, max / Math.max(img.width, img.height))
  const c = document.createElement('canvas'); c.width = Math.round(img.width * r); c.height = Math.round(img.height * r)
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
  URL.revokeObjectURL(img.src)
  return await new Promise(ok => c.toBlob(ok, 'image/jpeg', q))
}
