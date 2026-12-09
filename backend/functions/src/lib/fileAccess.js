// Droits sur les fichiers pour le serveur autonome (server.js) : mêmes règles que
// `backend/storage.rules`, qui ne s'appliquent plus quand les fichiers passent par le serveur
// au lieu d'aller directement dans Cloud Storage. Toute modification de l'un doit être reportée
// dans l'autre.

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

// Un segment de chemin sûr : pas de « . » ou « .. », pas de séparateur.
const SEGMENT = '[A-Za-z0-9_][A-Za-z0-9_.\\-]*';

const RULES = [
  {
    // Logo de l'établissement : public en lecture, écrit par le super-admin.
    pattern: new RegExp(`^schools/(${SEGMENT})/logo/(${SEGMENT})$`),
    read: () => true,
    write: (t) => t.isSuperadmin,
  },
  {
    pattern: new RegExp(`^schools/(${SEGMENT})/students/(${SEGMENT})/documents/(${SEGMENT})$`),
    read: (t, m) => t.isSuperadmin || t.isPedagogicalStaff(m[1]),
    write: (t, m) => t.isPedagogicalStaff(m[1]),
    imageOnly: true,
  },
  {
    pattern: new RegExp(`^schools/(${SEGMENT})/gradeSheetScans/(${SEGMENT})/(${SEGMENT})$`),
    // Chacun dépose ses scans dans son propre dossier : enseignant, direction, secrétariat.
    read: (t, m) => t.isSuperadmin || t.is('admin_ecole', m[1]) || (t.canEnterGrades(m[1]) && t.uid === m[2]),
    write: (t, m) => t.canEnterGrades(m[1]) && t.uid === m[2],
    imageOnly: true,
  },
  {
    pattern: new RegExp(`^schools/(${SEGMENT})/attendanceScans/(${SEGMENT})/(${SEGMENT})$`),
    read: (t, m) =>
      t.isSuperadmin ||
      t.isPedagogicalStaff(m[1]) ||
      ((t.is('surveillant_general', m[1]) || t.is('enseignant', m[1])) && t.uid === m[2]),
    write: (t, m) =>
      (t.isPedagogicalStaff(m[1]) || t.is('surveillant_general', m[1]) || t.is('enseignant', m[1])) && t.uid === m[2],
    imageOnly: true,
  },
  {
    // PDF générés par le serveur : lecture par la direction, jamais d'écriture par un client.
    pattern: new RegExp(`^schools/(${SEGMENT})/(?:bulletins|classBulletins)(?:/${SEGMENT})+$`),
    read: (t, m) => t.isSuperadmin || t.isPedagogicalStaff(m[1]) || t.is('secretaire', m[1]),
    write: () => false,
  },
];

function subject(auth) {
  const role = auth?.token?.role;
  const schoolId = auth?.token?.schoolId;
  const is = (r, sid) => Boolean(auth) && role === r && schoolId === sid;
  return {
    uid: auth?.uid ?? null,
    isSuperadmin: Boolean(auth) && role === 'superadmin',
    is,
    isPedagogicalStaff: (sid) => is('admin_ecole', sid) || is('censeur', sid),
    canEnterGrades: (sid) => ['admin_ecole', 'censeur', 'secretaire', 'enseignant'].some((r) => is(r, sid)),
  };
}

function match(path) {
  if (typeof path !== 'string') return null;
  for (const rule of RULES) {
    const m = rule.pattern.exec(path);
    if (m) return { rule, m };
  }
  return null;
}

/** `auth` = { uid, token } (jeton Firebase décodé) ou null. */
function canRead(auth, path) {
  const found = match(path);
  return Boolean(found && found.rule.read(subject(auth), found.m));
}

function canWrite(auth, path, { contentType, size }) {
  const found = match(path);
  if (!found || !auth) return false;
  if (found.rule.imageOnly && !(typeof contentType === 'string' && contentType.startsWith('image/') && size < MAX_IMAGE_BYTES)) {
    return false;
  }
  return found.rule.write(subject(auth), found.m);
}

module.exports = { canRead, canWrite, MAX_IMAGE_BYTES };
