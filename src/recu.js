// Reçu de paiement Kimmy's : image PNG sobre (fond blanc), dessinée dans le téléphone, à partager ou imprimer.
import { F } from './util.jsx'

const charger = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src })
const dateFr = iso => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const CHOC = '#541008', OR = '#EA6A2C', TXT = '#2b1d1a', GRIS = '#8a7b76', LIGNE = '#EDE3DE'
const POL = '"Helvetica Neue", Helvetica, Arial, sans-serif'

export async function recuImage({ ev, paiement, payeAvant }) {
  const S = 2, W = 794, H = 900  // format léger pour WhatsApp, dessiné en haute définition
  const c = document.createElement('canvas'); c.width = W * S; c.height = H * S
  const g = c.getContext('2d'); g.scale(S, S)
  const t = (txt, x, y, { taille = 15, gras = false, couleur = TXT, align = 'left', espace = 0 } = {}) => {
    g.font = `${gras ? 600 : 400} ${taille}px ${POL}`; g.fillStyle = couleur; g.textAlign = align
    if ('letterSpacing' in g) g.letterSpacing = espace + 'px'
    g.fillText(txt, x, y); if ('letterSpacing' in g) g.letterSpacing = '0px'
  }
  const trait = (y, x0 = 64, x1 = W - 64, coul = LIGNE, ep = 1) => { g.strokeStyle = coul; g.lineWidth = ep; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke() }

  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H)
  g.fillStyle = OR; g.fillRect(0, 0, W, 5)

  // En-tête
  const logo = await charger('./logo-recu.png')
  if (logo) { const h = 70, w = logo.width * h / logo.height; g.drawImage(logo, 64, 52, w, h) }
  t('REÇU DE PAIEMENT', W - 64, 78, { taille: 13, gras: true, couleur: CHOC, align: 'right', espace: 2.5 })
  t('N° ' + paiement.id.slice(0, 8).toUpperCase(), W - 64, 102, { taille: 13, couleur: GRIS, align: 'right' })
  t(dateFr(paiement.date_heure), W - 64, 122, { taille: 13, couleur: GRIS, align: 'right' })
  trait(162)

  // Client et commande
  let y = 205
  t('REÇU DE', 64, y, { taille: 11, gras: true, couleur: GRIS, espace: 1.5 })
  t('COMMANDE', W / 2 + 10, y, { taille: 11, gras: true, couleur: GRIS, espace: 1.5 })
  y += 26
  t(ev.client_nom || '—', 64, y, { taille: 18, gras: true })
  t(ev.nom || '—', W / 2 + 10, y, { taille: 18, gras: true })
  y += 24
  if (ev.client_tel) t(ev.client_tel, 64, y, { taille: 14, couleur: GRIS })
  const liv = [ev.date_evenement ? 'Livraison le ' + dateFr(ev.date_evenement + 'T12:00:00Z') : null, ev.heure_livraison ? 'à ' + ev.heure_livraison : null].filter(Boolean).join(' ')
  if (liv) t(liv, W / 2 + 10, y, { taille: 14, couleur: GRIS })
  if (ev.lieu) t('Quartier : ' + ev.lieu, W / 2 + 10, y + 21, { taille: 14, couleur: GRIS })

  // Tableau
  y = 330
  g.fillStyle = '#FBF6F3'; g.fillRect(64, y - 26, W - 128, 40)
  t('DÉSIGNATION', 80, y, { taille: 11, gras: true, couleur: GRIS, espace: 1.5 })
  t('MONTANT', W - 80, y, { taille: 11, gras: true, couleur: GRIS, align: 'right', espace: 1.5 })
  y += 50
  const reste = ev.montant_total - payeAvant - paiement.montant
  const quoi = (reste <= 0 ? 'Solde' : payeAvant ? 'Avance complémentaire' : 'Avance') + ' — ' + (ev.nom || 'commande')
  t(quoi.length > 60 ? quoi.slice(0, 58) + '…' : quoi, 80, y, { taille: 15 })
  t(F(paiement.montant), W - 80, y, { taille: 15, gras: true, align: 'right' })
  trait(y + 24)

  // Récapitulatif
  y += 70
  const x0 = W / 2 + 10
  const rec = (l, v, o = {}) => { t(l, x0, y, { taille: 14, couleur: GRIS, ...o.l }); t(v, W - 80, y, { taille: 14, align: 'right', ...o.v }); y += 30 }
  rec('Prix total de la commande', F(ev.montant_total))
  rec('Total payé à ce jour', F(payeAvant + paiement.montant))
  trait(y - 12, x0, W - 64)
  y += 12
  t('Reste à payer', x0, y, { taille: 16, gras: true, couleur: CHOC })
  t(reste > 0 ? F(reste) : 'Soldé', W - 80, y, { taille: 16, gras: true, couleur: reste > 0 ? OR : '#2e8b57', align: 'right' })

  // Montant reçu mis en avant, à gauche
  t('MONTANT REÇU', 64, 450, { taille: 11, gras: true, couleur: GRIS, espace: 1.5 })
  t(F(paiement.montant), 64, 492, { taille: 34, gras: true, couleur: CHOC })
  g.fillStyle = OR; g.fillRect(64, 506, 48, 3)

  // Conditions
  if (ev.conditions) {
    y = 600
    t('CONDITIONS', 64, y, { taille: 11, gras: true, couleur: GRIS, espace: 1.5 }); y += 26
    g.font = `400 14px ${POL}`
    const mots = ev.conditions.split(/\s+/); let l = ''
    for (const m of mots) {
      if (g.measureText(l + m).width > W - 128) { t(l.trim(), 64, y, { taille: 14 }); y += 22; l = '' }
      l += m + ' '; if (y > H - 170) break
    }
    if (y <= H - 170 && l.trim()) t(l.trim(), 64, y, { taille: 14 })
  }

  // Pied de page
  trait(H - 92)
  t("Merci pour votre confiance.", W / 2, H - 60, { taille: 14, couleur: CHOC, align: 'center' })
  t("Kimmy's · Reçu établi le " + dateFr(new Date().toISOString()), W / 2, H - 38, { taille: 12, couleur: GRIS, align: 'center' })

  const blob = await new Promise(ok => c.toBlob(ok, 'image/png'))
  return { blob, nom: `Recu_Kimmys_${(ev.client_nom || ev.nom || '').replace(/\W+/g, '_')}_${paiement.id.slice(0, 6)}.png` }
}
