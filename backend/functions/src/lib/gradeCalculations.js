// Calculs de moyennes, totaux, rangs et profil de classe (section 10.3).
//
// Règle de traitement des absences/notes manquantes : une séquence sans note enregistrée
// est EXCLUE de la moyenne de la matière (plutôt que comptée comme 0). Le cahier des charges
// indique explicitement (10.3) que la règle exacte (ex. exclusion en cas d'absence justifiée
// uniquement, traitement différent d'une note < 5, etc.) doit être reconfirmée avec l'équipe
// pédagogique de chaque établissement avant implémentation définitive - ce comportement par
// défaut est donc volontairement simple et centralisé ici pour être facile à ajuster.

// Absences (règle de l'établissement) : une absence NON justifiée compte 0 avec le coefficient de
// la matière ; une absence justifiée est exclue, comme une note manquante.
function addGradeToMap(map, g) {
  if (g.status !== 'validee') return;
  const key = `${g.studentId}::${g.subjectId}`;
  if (!map.has(key)) map.set(key, {});
  const entry = map.get(key);
  const absence = g.value == null && (g.absence === 'non_justifiee' || g.absence === 'justifiee') ? g.absence : null;
  entry[g.sequenceKey] = absence === 'non_justifiee' ? 0 : g.value;
  if (absence) {
    if (!entry._absences) Object.defineProperty(entry, '_absences', { value: {}, enumerable: false });
    entry._absences[g.sequenceKey] = absence;
  }
}

// Barème utilisé quand l'établissement n'a pas configuré ses seuils d'appréciation.
const DEFAULT_APPRECIATIONS = [
  { min: 18, label: 'Excellent' },
  { min: 16, label: 'Très bien' },
  { min: 14, label: 'Bien' },
  { min: 12, label: 'Assez bien' },
  { min: 10, label: 'Passable' },
  { min: 7, label: 'Insuffisant' },
  { min: 0, label: 'Faible' },
];

function average(values) {
  const valid = values.filter((v) => v != null);
  if (valid.length === 0) return null;
  return valid.reduce((a, b) => a + b, 0) / valid.length;
}

// Classement façon compétition : ex-æquo partagent le même rang, le rang suivant est sauté
// (1, 1, 3...) - conforme à la règle explicite de la section 10.3.
function competitionRank(sortedDescValues) {
  const ranks = [];
  let rank = 0;
  let seen = 0;
  let prev = null;
  for (const v of sortedDescValues) {
    seen += 1;
    if (v !== prev) {
      rank = seen;
      prev = v;
    }
    ranks.push(rank);
  }
  return ranks;
}

// Moyenne générale + rang + profil de classe, mais restreints à un sous-ensemble d'indices de
// séquences. Utilisé une fois avec TOUS les indices (résultat annuel/trimestriel principal) et,
// pour un bulletin annuel à 6 séquences (modèle secondaire - section 10.1 : "6 séquences
// réparties sur 3 trimestres"), une fois par groupe de 2 séquences pour le récapitulatif
// Trimestre 1/2/3 vu sur le modèle fourni.
function computeGeneralForIndices(perStudentSubjects, sequenceIndices, seuilReussite, effectif) {
  const perStudent = perStudentSubjects.map((p) => {
    let coefSum = 0;
    let totalSum = 0;
    p.subjectResults.forEach((sr) => {
      const subsetValues = sequenceIndices.map((i) => sr.sequenceValues[i]);
      const moyenne = average(subsetValues);
      if (moyenne != null) {
        coefSum += sr.coefficient;
        totalSum += moyenne * sr.coefficient;
      }
    });
    return { studentId: p.studentId, moyenneGenerale: coefSum > 0 ? totalSum / coefSum : null };
  });

  return rankAndProfile(perStudent, seuilReussite, effectif);
}

// Rang (façon compétition) et profil de classe à partir des moyennes générales de chaque élève.
function rankAndProfile(perStudent, seuilReussite, effectif) {
  const ranked = perStudent.filter((p) => p.moyenneGenerale != null).sort((a, b) => b.moyenneGenerale - a.moyenneGenerale);
  const ranks = competitionRank(ranked.map((p) => p.moyenneGenerale));
  const rangByStudentId = new Map(ranked.map((p, i) => [p.studentId, ranks[i]]));

  const validMoyennes = perStudent.map((p) => p.moyenneGenerale).filter((v) => v != null);
  const classProfileSnapshot = {
    moyenneClasse: average(validMoyennes),
    moyenneMax: validMoyennes.length ? Math.max(...validMoyennes) : null,
    moyenneMin: validMoyennes.length ? Math.min(...validMoyennes) : null,
    tauxReussite: validMoyennes.length
      ? (validMoyennes.filter((v) => v >= seuilReussite).length / validMoyennes.length) * 100
      : null,
    // « Nombre de moyennes » : élèves ayant atteint le seuil de réussite.
    nombreMoyennes: validMoyennes.filter((v) => v >= seuilReussite).length,
    effectif,
  };

  const byStudentId = new Map(perStudent.map((p) => [
    p.studentId,
    { moyenneGenerale: p.moyenneGenerale, rang: rangByStudentId.get(p.studentId) ?? null },
  ]));

  return { byStudentId, classProfileSnapshot };
}

function buildPerStudentSubjects(students, subjects, gradesMap, sequenceKeys) {
  return students.map((student) => {
    const subjectResults = subjects.map((subject) => {
      const key = `${student.studentId}::${subject.id}`;
      const seqValues = gradesMap.get(key) || {};
      const sequenceValues = sequenceKeys.map((s) => (seqValues[s] != null ? seqValues[s] : null));
      const sequenceAbsences = sequenceKeys.map((s) => seqValues._absences?.[s] ?? null);
      const moyenne = average(sequenceValues);
      const total = moyenne != null ? moyenne * subject.coefficient : null;
      return {
        subjectId: subject.id,
        name: subject.name,
        coefficient: subject.coefficient,
        teacherName: subject.teacherName || null,
        category: subject.category || 'autres',
        order: subject.order ?? 0,
        sequenceValues,
        sequenceAbsences,
        moyenne,
        total,
      };
    });
    return { studentId: student.studentId, fullName: student.fullName, subjectResults };
  });
}

// Bilan annuel (bulletin du dernier trimestre) : moyenne générale de chaque trimestre, puis
// moyenne annuelle = moyenne des moyennes trimestrielles disponibles, avec son rang.
function computeAnnual({ students, subjects, gradesMap, annual, seuilReussite }) {
  const allKeys = annual.flatMap((t) => t.sequenceKeys);
  const perAll = buildPerStudentSubjects(students, subjects, gradesMap, allKeys);
  let offset = 0;
  const trimesters = annual.map((t) => {
    const indices = t.sequenceKeys.map((_, i) => offset + i);
    offset += t.sequenceKeys.length;
    return { label: t.label, ...computeGeneralForIndices(perAll, indices, seuilReussite, students.length) };
  });
  const perStudent = students.map((st) => ({
    studentId: st.studentId,
    moyenneGenerale: average(trimesters.map((t) => t.byStudentId.get(st.studentId).moyenneGenerale)),
  }));
  return { trimesters, ...rankAndProfile(perStudent, seuilReussite, students.length) };
}

// `sequenceKeys` : séquences du bulletin (une seule pour un bulletin de séquence, celles du
// trimestre sinon) ; `annual` : groupes de séquences par trimestre pour le bilan annuel.
function computeClassResults({ students, subjects, gradesMap, config, sequenceKeys, annual }) {
  const seuilReussite = config.seuilReussite ?? 10;
  const sequences = sequenceKeys || config.sequencesParPeriode || [];

  const perStudentSubjects = buildPerStudentSubjects(students, subjects, gradesMap, sequences);

  // Rang par matière (affiché sur le modèle primaire - section 10.1)
  subjects.forEach((subject) => {
    const withValues = perStudentSubjects
      .map((p) => ({ studentId: p.studentId, sr: p.subjectResults.find((s) => s.subjectId === subject.id) }))
      .filter((x) => x.sr.moyenne != null)
      .sort((a, b) => b.sr.moyenne - a.sr.moyenne);
    const ranks = competitionRank(withValues.map((x) => x.sr.moyenne));
    // Plus forte et plus faible moyenne de la classe dans la matière (colonne [Min - Max]).
    const classMax = withValues.length ? withValues[0].sr.moyenne : null;
    const classMin = withValues.length ? withValues[withValues.length - 1].sr.moyenne : null;
    withValues.forEach((x, i) => {
      x.sr.rang = ranks[i];
      x.sr.classMin = classMin;
      x.sr.classMax = classMax;
    });
  });

  {
    const scale = config.seuilsAppreciation?.length ? config.seuilsAppreciation : DEFAULT_APPRECIATIONS;
    const thresholds = [...scale].sort((a, b) => b.min - a.min);
    perStudentSubjects.forEach((p) => {
      p.subjectResults.forEach((sr) => {
        if (sr.moyenne == null) {
          sr.appreciation = null;
          return;
        }
        const t = thresholds.find((th) => sr.moyenne >= th.min);
        sr.appreciation = t ? t.label : null;
      });
    });
  }

  const domaineConfigByKey = new Map((config.domaines || []).map((d) => [d.key, d]));
  function buildDomaines(subjectResults) {
    const groups = new Map();
    subjectResults.forEach((sr) => {
      const key = sr.category;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(sr);
    });
    return Array.from(groups.entries()).map(([key, subjectsInGroup]) => {
      const coefSum = subjectsInGroup.reduce((a, s) => a + (s.moyenne != null ? s.coefficient : 0), 0);
      const totalSum = subjectsInGroup.reduce((a, s) => a + (s.total ?? 0), 0);
      const moyenne = coefSum > 0 ? totalSum / coefSum : null;
      const label = domaineConfigByKey.get(key)?.label || key;
      return {
        key,
        label,
        subjects: subjectsInGroup.sort((a, b) => a.order - b.order),
        moyenne,
      };
    });
  }

  const allIndices = sequences.map((_, i) => i);
  const overall = computeGeneralForIndices(perStudentSubjects, allIndices, seuilReussite, students.length);

  // Récapitulatif par trimestre + bilan annuel, seulement pour le bulletin du dernier trimestre.
  const annualResult = Array.isArray(annual) && annual.length > 0
    ? computeAnnual({ students, subjects, gradesMap, annual, seuilReussite })
    : null;

  return perStudentSubjects.map((p) => {
    const own = overall.byStudentId.get(p.studentId);
    return {
      studentId: p.studentId,
      fullName: p.fullName,
      computedResults: {
        subjects: p.subjectResults,
        domaines: config.regroupementParDomaine ? buildDomaines(p.subjectResults) : null,
        moyenneGenerale: own.moyenneGenerale,
        rang: own.rang,
        effectifClasse: students.length,
        trimesterBreakdown: (annualResult?.trimesters || []).map((t) => ({
          label: t.label,
          moyenneGenerale: t.byStudentId.get(p.studentId).moyenneGenerale,
          rang: t.byStudentId.get(p.studentId).rang,
          classProfileSnapshot: t.classProfileSnapshot,
        })),
        annual: annualResult
          ? { ...annualResult.byStudentId.get(p.studentId), classProfileSnapshot: annualResult.classProfileSnapshot }
          : null,
      },
      classProfileSnapshot: overall.classProfileSnapshot,
    };
  });
}

module.exports = { computeClassResults, average, competitionRank, addGradeToMap, DEFAULT_APPRECIATIONS };
