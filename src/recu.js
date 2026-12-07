// Reçu de paiement Kimmy's : image PNG dessinée dans le téléphone, à partager sur WhatsApp ou imprimer.
import { F } from './util.jsx'

const charger = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src })
const dateFr = iso => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

export async function recuImage({ ev, paiement, payeAvant }) {
  const W = 900, H = 1240, c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d')
  g.fillStyle = '#FFF8F2'; g.fillRect(0, 0, W, H)
  g.fillStyle = '#541008'; g.fillRect(0, 0, W, 250)
  const logo = await charger('./icon-512.png')
  if (logo) g.drawImage(logo, 40, 25, 200, 200)
  g.fillStyle = '#fff'; g.font = 'bold 62px sans-serif'; g.fillText('Reçu de paiement', 270, 120)
  g.font = '32px sans-serif'; g.fillStyle = '#F4C9B2'
  g.fillText('N° ' + paiement.id.slice(0, 8).toUpperCase() + ' · ' + dateFr(paiement.date_heure), 270, 175)

  let y = 330
  const ligne = (l, v, gras, couleur) => {
    g.font = (gras ? 'bold ' : '') + '34px sans-serif'; g.fillStyle = '#6b5a55'; g.fillText(l, 60, y)
    g.fillStyle = couleur || '#1d1210'; g.textAlign = 'right'; g.fillText(v, W - 60, y); g.textAlign = 'left'; y += 66
  }
  const sep = () => { g.strokeStyle = '#E8D6CC'; g.lineWidth = 2; g.beginPath(); g.moveTo(60, y - 30); g.lineTo(W - 60, y - 30); g.stroke(); y += 16 }
  ligne('Client', ev.client_nom || '—', true)
  if (ev.client_tel) ligne('Téléphone', ev.client_tel)
  ligne('Commande', (ev.nom || '').slice(0, 32))
  if (ev.date_evenement) ligne('Livraison', dateFr(ev.date_evenement + 'T12:00:00Z') + (ev.heure_livraison ? ' · ' + ev.heure_livraison : ''))
  sep()
  ligne('Prix total', F(ev.montant_total))
  g.fillStyle = '#FDE7DB'; g.fillRect(40, y - 52, W - 80, 84)
  g.font = 'bold 44px sans-serif'; g.fillStyle = '#541008'; g.fillText('Montant reçu', 60, y + 4)
  g.fillStyle = '#EA6A2C'; g.textAlign = 'right'; g.fillText(F(paiement.montant), W - 60, y + 4); g.textAlign = 'left'; y += 100
  const reste = ev.montant_total - payeAvant - paiement.montant
  ligne('Total payé à ce jour', F(payeAvant + paiement.montant))
  ligne('Reste à payer', reste > 0 ? F(reste) : 'Soldé ✓', true, reste > 0 ? '#c0392b' : '#1e9e5a')
  if (ev.conditions) {
    sep(); g.font = '28px sans-serif'; g.fillStyle = '#6b5a55'
    const mots = ('Conditions : ' + ev.conditions).split(/\s+/); let l = ''
    for (const m of mots) { if (g.measureText(l + m).width > W - 120) { g.fillText(l, 60, y); y += 40; l = '' } l += m + ' '; if (y > H - 160) break }
    if (y <= H - 160) g.fillText(l, 60, y)
  }
  g.fillStyle = '#541008'; g.fillRect(0, H - 110, W, 110)
  g.fillStyle = '#fff'; g.font = 'bold 36px sans-serif'; g.textAlign = 'center'
  g.fillText("Merci pour votre confiance · Kimmy's", W / 2, H - 45)
  const blob = await new Promise(ok => c.toBlob(ok, 'image/png'))
  return { blob, nom: `Recu_Kimmys_${(ev.client_nom || ev.nom || '').replace(/\W+/g, '_')}_${paiement.id.slice(0, 6)}.png` }
}
