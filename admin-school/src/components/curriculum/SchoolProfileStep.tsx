import { useState } from "react";
import { Button, Card, classifyCallableError, useToast } from "@nova-school/ui";
import { useAuth } from "../../lib/auth";
import { setSchoolProfile } from "../../lib/callables";
import type { Enseignement, Section } from "../../lib/curriculum";
import type { School } from "../../lib/types";
import { SchoolProfileFields } from "./SchoolProfileFields";

/**
 * Étape « Votre établissement » : pour les écoles inscrites avant le profil pédagogique, ou pour
 * le modifier. La fiche de l'école est écoutée en direct : les listes se mettent à jour seules.
 */
export function SchoolProfileStep({ school, onDone }: { school: School; onDone?: () => void }) {
  const { schoolId, role } = useAuth();
  const { showToast } = useToast();
  const [sections, setSections] = useState<Section[]>(school.sections?.length ? school.sections : ["francophone"]);
  const [enseignements, setEnseignements] = useState<Enseignement[]>(
    school.enseignements?.length ? school.enseignements : ["general"]
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (school.type === "superieur") return null;
  const type = school.type;

  if (role !== "admin_ecole") {
    return (
      <Card>
        <p className="text-title text-neutral-900">Votre établissement</p>
        <p className="mt-2 text-body text-neutral-600">
          Pour proposer les classes et matières adaptées, le chef d'établissement doit d'abord indiquer les
          sections de l'école (francophone, anglophone) dans cet écran.
        </p>
      </Card>
    );
  }

  const errors = {
    sections: sections.length === 0 ? "Cochez au moins une section." : undefined,
    enseignements: type === "secondaire" && enseignements.length === 0 ? "Cochez au moins un enseignement." : undefined,
  };
  const valid = !errors.sections && !errors.enseignements;

  async function save() {
    if (!schoolId || !valid) return;
    setSaving(true);
    setError(null);
    try {
      await setSchoolProfile({
        schoolId,
        data: { sections, ...(type === "secondaire" ? { enseignements } : {}) },
      });
      showToast({ message: "Profil de l'établissement enregistré.", tone: "success" });
      onDone?.();
    } catch (err) {
      setError(classifyCallableError(err).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <p className="text-title text-neutral-900">Votre établissement</p>
      <p className="mt-1 text-body text-neutral-500">
        Ces réponses permettent de proposer les niveaux et matières du système camerounais qui vous concernent.
      </p>
      <div className="mt-4">
        <SchoolProfileFields
          type={type}
          sections={sections}
          enseignements={enseignements}
          onSections={setSections}
          onEnseignements={setEnseignements}
          errors={errors}
        />
      </div>
      {error && <p className="mt-3 text-body text-danger-600">{error}</p>}
      <div className="mt-4 flex gap-2">
        <Button onClick={save} loading={saving} disabled={!valid}>
          Enregistrer
        </Button>
        {onDone && (
          <Button variant="secondary" onClick={onDone}>
            Annuler
          </Button>
        )}
      </div>
    </Card>
  );
}
