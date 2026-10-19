// Stockage de fichiers sur Supabase Storage, pour le serveur autonome (server.js) quand le
// projet Firebase n'a pas Cloud Storage (offre Spark sans facturation). Imite la petite partie
// de l'API `getStorage().bucket().file(path)` de l'Admin SDK dont le code se sert
// (`download`, `save`, `exists`, `getSignedUrl`), pour que les modules n'aient rien à changer.
// Passe par l'API HTTP de Supabase avec la clé « service_role » : aucune dépendance en plus.
//
// Variables : SUPABASE_URL (https://xxxx.supabase.co), SUPABASE_SERVICE_KEY, SUPABASE_BUCKET
// (compartiment privé, par défaut « novaskul »).

function config() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_KEY || '';
  const bucket = process.env.SUPABASE_BUCKET || 'novaskul';
  if (!url || !key) throw new Error('SUPABASE_URL et SUPABASE_SERVICE_KEY sont requis pour le stockage Supabase.');
  return { url, key, bucket };
}

// Chaque segment est encodé séparément : les « / » du chemin restent des séparateurs.
function objectPath(path) {
  return path.split('/').map(encodeURIComponent).join('/');
}

async function request(method, route, { body, headers = {} } = {}) {
  const { url, key } = config();
  const response = await fetch(`${url}/storage/v1/${route}`, {
    method,
    headers: { Authorization: `Bearer ${key}`, apikey: key, ...headers },
    body,
  });
  return response;
}

async function fail(response, what) {
  const detail = await response.text().catch(() => '');
  const err = new Error(`Supabase Storage : ${what} a échoué (${response.status}) ${detail.slice(0, 200)}`);
  err.code = response.status;
  throw err;
}

// Durée de validité par défaut d'un lien signé « permanent » (logo) : 10 ans.
const LONG_EXPIRY_SECONDS = 10 * 365 * 24 * 3600;

function file(path) {
  const { bucket } = config();
  const target = `${bucket}/${objectPath(path)}`;
  return {
    name: path,
    async download() {
      const response = await request('GET', `object/${target}`);
      if (!response.ok) await fail(response, `lecture de ${path}`);
      return [Buffer.from(await response.arrayBuffer())];
    },
    async save(buffer, options = {}) {
      const response = await request('POST', `object/${target}`, {
        body: buffer,
        headers: {
          'Content-Type': options.contentType || 'application/octet-stream',
          'x-upsert': 'true',
        },
      });
      if (!response.ok) await fail(response, `écriture de ${path}`);
    },
    async exists() {
      const response = await request('HEAD', `object/${target}`);
      return [response.ok];
    },
    async getSignedUrl(options = {}) {
      const expires = options.expires ? new Date(options.expires).getTime() : NaN;
      const expiresIn = Number.isFinite(expires)
        ? Math.max(60, Math.min(LONG_EXPIRY_SECONDS, Math.round((expires - Date.now()) / 1000)))
        : 3600;
      const response = await request('POST', `object/sign/${target}`, {
        body: JSON.stringify({ expiresIn }),
        headers: { 'Content-Type': 'application/json' },
      });
      if (!response.ok) await fail(response, `lien signé de ${path}`);
      const { signedURL } = await response.json();
      return [`${config().url}/storage/v1${signedURL}`];
    },
  };
}

const supabaseStorage = {
  bucket() {
    return { file };
  },
};

module.exports = { supabaseStorage, objectPath };
