const REGION = 'europe-west1';

// admin_ecole est en réalité le "proviseur" ; censeur et surveillant_general sont des rôles
// additifs (mêmes droits pédagogiques que admin_ecole sauf la finance pour censeur, contrôle
// des présences pour surveillant_general) - cf. plan "Rôles pédagogie/discipline".
const ROLES = {
  SUPERADMIN: 'superadmin',
  ADMIN_ECOLE: 'admin_ecole',
  CENSEUR: 'censeur',
  SURVEILLANT_GENERAL: 'surveillant_general',
  ENSEIGNANT: 'enseignant',
  // Secrétaire pédagogique : saisit notes et heures d'absence, prépare les bulletins (sans les
  // confirmer) ; ni finances ni personnel.
  SECRETAIRE: 'secretaire',
};

const DEFAULT_ATTENDANCE_ALERT_THRESHOLD = 4;

const SCHOOL_TYPES = ['primaire', 'secondaire', 'superieur'];

// delegationRegionale_fr/en et delegationDepartementale_fr/en sont volontairement vides par
// défaut : elles dépendent de la localisation de chaque établissement (ex. "Délégation
// Régionale de l'Adamaoua" / "Délégation Départementale de la Vina") et doivent être fournies
// par le superadmin dans `ministryHeader` à la création de l'école (section 3.1 : "Lignes
// d'en-tête officiel (ministère de tutelle, délégation régionale/départementale, bilingue
// FR/EN)").
const MINISTRY_HEADERS = {
  primaire: {
    ministere_fr: "Ministère de l'Éducation de Base",
    ministere_en: 'Ministry of Basic Education',
    sigle: 'MINEDUB',
    delegationRegionale_fr: '',
    delegationRegionale_en: '',
    delegationDepartementale_fr: '',
    delegationDepartementale_en: '',
  },
  secondaire: {
    ministere_fr: 'Ministère des Enseignements Secondaires',
    ministere_en: 'Ministry of Secondary Education',
    sigle: 'MINESEC',
    delegationRegionale_fr: '',
    delegationRegionale_en: '',
    delegationDepartementale_fr: '',
    delegationDepartementale_en: '',
  },
  superieur: {
    ministere_fr: "Ministère de l'Enseignement Supérieur",
    ministere_en: 'Ministry of Higher Education',
    sigle: 'MINESUP',
    delegationRegionale_fr: '',
    delegationRegionale_en: '',
    delegationDepartementale_fr: '',
    delegationDepartementale_en: '',
  },
};

const REPUBLIC_HEADER = {
  republique_fr: 'République du Cameroun',
  republique_en: 'Republic of Cameroon',
  devise_fr: 'Paix - Travail - Patrie',
  devise_en: 'Peace - Work - Fatherland',
};

// Valeurs par défaut proposées dans le cahier des charges (section 10.2) - à valider et
// personnaliser par établissement via bulletinTemplateConfig.
function defaultBulletinTemplateConfig(schoolType) {
  if (schoolType === 'primaire') {
    return {
      bulletinScope: 'trimestriel',
      sequencesParPeriode: ['seq1', 'seq2', 'comp'],
      regroupementParDomaine: true,
      domaines: [],
      seuilsAppreciation: [
        { min: 16, label: 'Expert' },
        { min: 10, label: 'Acquis' },
        { min: 0, label: "En cours d'acquisition" },
      ],
      seuilReussite: 10,
      champsDiscipline: ['absencesTotales', 'absencesNJ', 'exclusions', 'avertissementConduite', 'blameConduite'],
      mentionsTravail: ['tableauHonneur', 'encouragement', 'felicitation', 'avertissementTravail', 'blameTravail'],
      decisionsConseilClasse: ['admis', 'redouble'],
    };
  }
  return {
    bulletinScope: 'annuel',
    sequencesParPeriode: ['seq1', 'seq2', 'seq3', 'seq4', 'seq5', 'seq6'],
    regroupementParDomaine: false,
    domaines: [],
    seuilsAppreciation: [],
    seuilReussite: 10,
    champsDiscipline: ['absencesJustifiees', 'absencesNonJustifiees', 'consignes', 'avertissementTravail', 'blameTravail', 'avertissementConduite', 'blameConduite'],
    mentionsTravail: [],
    decisionsConseilClasse: ['admis', 'redouble'],
  };
}

module.exports = {
  REGION,
  ROLES,
  SCHOOL_TYPES,
  MINISTRY_HEADERS,
  REPUBLIC_HEADER,
  defaultBulletinTemplateConfig,
  DEFAULT_ATTENDANCE_ALERT_THRESHOLD,
};
