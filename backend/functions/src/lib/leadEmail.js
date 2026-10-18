// E-mail de notification envoyé au propriétaire à chaque nouvelle demande de démo (spec §7.2) :
// tous les champs de la demande + lien vers la fiche dans le super-admin.
//
// Module pur (seule dépendance : `escapeHtml`) : testable sans `npm install`. Toutes les valeurs
// saisies par le prospect sont échappées dans le HTML ; l'objet et la version texte restent
// bruts (ce ne sont pas du HTML). Les accents ne sont jamais modifiés.
const { escapeHtml } = require('./htmlEscape');

const EMPTY = '—';

function quoteSummary(quote) {
  if (!quote) return EMPTY;
  return `${quote.students} élèves · ${quote.espaces.join(', ')} · ${quote.period}`;
}

function orEmpty(value) {
  return value === null || value === undefined || value === '' ? EMPTY : String(value);
}

// Lignes { label, value } affichées dans l'e-mail, dans l'ordre. Valeurs brutes (non échappées).
function leadRows(lead, leadId) {
  return [
    { label: 'Nom complet', value: orEmpty(lead.fullName) },
    { label: 'Fonction', value: orEmpty(lead.role) },
    { label: 'Établissement', value: orEmpty(lead.schoolName) },
    { label: 'Ville', value: orEmpty(lead.city) },
    { label: "Type d'établissement", value: orEmpty(lead.schoolType) },
    { label: "Nombre d'élèves", value: orEmpty(lead.studentRange) },
    { label: 'Espaces souhaités', value: lead.interests?.length ? lead.interests.join(', ') : EMPTY },
    { label: 'Téléphone', value: orEmpty(lead.phone) },
    { label: 'E-mail', value: orEmpty(lead.email) },
    { label: 'Message', value: orEmpty(lead.message), multiline: true },
    { label: 'Devis indicatif', value: quoteSummary(lead.quote) },
    { label: 'Langue', value: orEmpty(lead.locale) },
    { label: 'Page source', value: orEmpty(lead.sourcePage) },
    { label: 'Référence', value: orEmpty(leadId) },
  ];
}

// → { subject, html, text }
function buildLeadEmail(lead, leadId, superadminUrl) {
  const subject = `Nouvelle demande de démo — ${lead.schoolName} (${lead.city})`;
  const link = `${String(superadminUrl).replace(/\/+$/, '')}/prospects?lead=${encodeURIComponent(leadId)}`;
  const rows = leadRows(lead, leadId);

  const text = [
    'Nouvelle demande de démo Novaskul',
    '',
    ...rows.map(({ label, value }) => `${label} : ${value}`),
    '',
    `Voir la fiche : ${link}`,
  ].join('\n');

  const htmlRows = rows
    .map(({ label, value, multiline }) => {
      const cell = multiline ? escapeHtml(value).replace(/\r?\n/g, '<br>') : escapeHtml(value);
      return `<tr><td style="padding:6px 12px 6px 0;color:#666;vertical-align:top;white-space:nowrap">${escapeHtml(label)}</td><td style="padding:6px 0">${cell}</td></tr>`;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"></head>
<body style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#222">
<h2 style="margin:0 0 12px">Nouvelle demande de démo Novaskul</h2>
<table style="border-collapse:collapse">${htmlRows}</table>
<p style="margin-top:20px"><a href="${escapeHtml(link)}">Voir la fiche dans le super-admin</a></p>
</body></html>`;

  return { subject, html, text };
}

module.exports = { buildLeadEmail };
