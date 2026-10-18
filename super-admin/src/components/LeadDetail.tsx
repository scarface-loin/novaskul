import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Badge, Button, Card, ChevronLeftIcon, classifyCallableError } from "@nova-school/ui";
import { updateLead } from "../lib/callables";
import {
  ESPACE_LABELS,
  LEAD_STATUSES,
  LEAD_STATUS_LABELS,
  LEAD_STATUS_TONES,
  ROLE_LABELS,
  SCHOOL_TYPE_LABELS,
  STUDENT_RANGE_LABELS,
  leadQuoteSummary,
  type Lead,
  type LeadStatus,
} from "../lib/leads";

const NOTE_MAX_LENGTH = 1000;

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-4">
      <dt className="shrink-0 text-caption uppercase text-neutral-500 sm:w-40">{label}</dt>
      <dd className="min-w-0 break-words text-body text-neutral-900">{children}</dd>
    </div>
  );
}

const linkButton =
  "inline-flex min-h-touch items-center justify-center rounded border border-neutral-300 bg-white px-4 text-body font-medium text-neutral-800 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500";

export interface LeadDetailProps {
  lead: Lead;
  /** Mobile : retour à la liste. */
  onBack: () => void;
  /** Appelé avant l'enregistrement d'un nouveau statut (la liste peut ainsi garder la demande visible). */
  onStatusPicked: (next: LeadStatus) => void;
  /** Appelé après l'enregistrement réussi d'un nouveau statut. */
  onStatusSaved: () => void;
}

/** Fiche détaillée d'une demande de démo : coordonnées, statut, notes et conversion en établissement. */
export function LeadDetail({ lead, onBack, onStatusPicked, onStatusSaved }: LeadDetailProps) {
  const navigate = useNavigate();
  const [pendingStatus, setPendingStatus] = useState<LeadStatus | null>(null);
  const [statusBusy, setStatusBusy] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [noteBusy, setNoteBusy] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);

  // Le statut affiché suit le snapshot dès qu'il change ; `pendingStatus` ne sert qu'à éviter un
  // retour à l'ancienne valeur entre la sélection et l'arrivée du snapshot.
  useEffect(() => {
    setPendingStatus(null);
  }, [lead.status]);

  async function changeStatus(next: LeadStatus) {
    if (next === lead.status) return;
    setStatusError(null);
    setStatusBusy(true);
    setPendingStatus(next);
    onStatusPicked(next);
    try {
      await updateLead({ leadId: lead.id, status: next });
      onStatusSaved();
    } catch (err) {
      setPendingStatus(null);
      setStatusError(classifyCallableError(err).message);
    } finally {
      setStatusBusy(false);
    }
  }

  async function addNote() {
    const text = note.trim();
    if (!text) return;
    setNoteError(null);
    setNoteBusy(true);
    try {
      await updateLead({ leadId: lead.id, note: text });
      setNote("");
    } catch (err) {
      setNoteError(classifyCallableError(err).message);
    } finally {
      setNoteBusy(false);
    }
  }

  function createSchool() {
    navigate("/etablissements/nouveau", {
      state: { prefill: { name: lead.schoolName, type: lead.schoolType }, leadId: lead.id },
    });
  }

  const quoteSummary = leadQuoteSummary(lead);
  const whatsappNumber = lead.phone.replace(/\D/g, "");

  return (
    <Card className="flex flex-col gap-5">
      <Button variant="ghost" className="-ml-2 self-start lg:hidden" onClick={onBack}>
        <ChevronLeftIcon className="h-4 w-4" />
        Retour
      </Button>

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="break-words text-title text-neutral-900">{lead.schoolName}</h2>
          <p className="text-caption text-neutral-500">
            {lead.city} · {SCHOOL_TYPE_LABELS[lead.schoolType] ?? lead.schoolType}
          </p>
        </div>
        <Badge tone={LEAD_STATUS_TONES[lead.status]}>{LEAD_STATUS_LABELS[lead.status]}</Badge>
      </div>

      <section className="flex flex-col gap-3">
        <p className="text-body text-neutral-900">
          <strong>{lead.fullName}</strong> · {ROLE_LABELS[lead.role] ?? lead.role}
        </p>
        <div className="flex flex-wrap gap-2">
          <a href={`tel:${lead.phone}`} className={linkButton}>
            Appeler {lead.phone}
          </a>
          <a
            href={`https://wa.me/${whatsappNumber}`}
            target="_blank"
            rel="noopener noreferrer"
            className={linkButton}
          >
            WhatsApp
          </a>
          {lead.email && (
            <a href={`mailto:${lead.email}`} className={linkButton}>
              {lead.email}
            </a>
          )}
        </div>
      </section>

      <dl className="flex flex-col gap-3 border-t border-neutral-200 pt-4">
        <Row label="Effectif">{STUDENT_RANGE_LABELS[lead.studentRange] ?? lead.studentRange}</Row>
        <Row label="Espaces souhaités">
          {lead.interests.length > 0 ? lead.interests.map((e) => ESPACE_LABELS[e] ?? e).join(", ") : "Aucun"}
        </Row>
        <Row label="Estimation">{quoteSummary ?? "Aucune estimation"}</Row>
        {lead.message && <Row label="Message"><span className="whitespace-pre-wrap">{lead.message}</span></Row>}
        <Row label="Reçue le">{lead.createdAt.toLocaleString("fr-FR")}</Row>
        <Row label="Langue">{lead.locale === "en" ? "Anglais" : "Français"}</Row>
        <Row label="Page d'origine">{lead.sourcePage}</Row>
        <Row label="Notification e-mail">
          {lead.notifiedAt ? (
            `Envoyée le ${lead.notifiedAt.toLocaleString("fr-FR")}`
          ) : lead.notifyError ? (
            <span className="text-danger-600">Échec : {lead.notifyError}</span>
          ) : (
            "En attente"
          )}
        </Row>
      </dl>

      <section className="flex flex-col gap-1 border-t border-neutral-200 pt-4">
        <label htmlFor="lead-status" className="text-body font-medium text-neutral-800">
          Statut
        </label>
        <select
          id="lead-status"
          value={pendingStatus ?? lead.status}
          disabled={statusBusy}
          onChange={(e) => changeStatus(e.target.value as LeadStatus)}
          className="min-h-touch rounded border border-neutral-300 bg-white px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:text-neutral-400"
        >
          {LEAD_STATUSES.map((s) => (
            <option key={s} value={s}>
              {LEAD_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        {statusBusy && <p className="text-caption text-neutral-500">Enregistrement…</p>}
        {statusError && <p className="text-caption text-danger-600">{statusError}</p>}
      </section>

      <section className="flex flex-col gap-3 border-t border-neutral-200 pt-4">
        <h3 className="text-body font-medium text-neutral-800">Notes internes</h3>
        {lead.notes.length === 0 ? (
          <p className="text-caption text-neutral-500">Aucune note pour l'instant.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {[...lead.notes].reverse().map((n, i) => (
              <li key={`${n.at.getTime()}-${i}`} className="rounded bg-neutral-50 px-3 py-2">
                <p className="whitespace-pre-wrap break-words text-body text-neutral-900">{n.text}</p>
                <p className="text-caption text-neutral-500">{n.at.toLocaleString("fr-FR")}</p>
              </li>
            ))}
          </ul>
        )}
        <label htmlFor="lead-note" className="sr-only">
          Nouvelle note
        </label>
        <textarea
          id="lead-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={NOTE_MAX_LENGTH}
          rows={3}
          placeholder="Ajouter une note (appel, rendez-vous, remarque…)"
          className="rounded border border-neutral-300 px-3 py-2 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        />
        {noteError && <p className="text-caption text-danger-600">{noteError}</p>}
        <Button
          variant="secondary"
          className="self-start"
          loading={noteBusy}
          disabled={note.trim() === ""}
          onClick={addNote}
        >
          Ajouter la note
        </Button>
      </section>

      <div className="border-t border-neutral-200 pt-4">
        {lead.convertedSchoolId ? (
          <Link to={`/etablissements/${lead.convertedSchoolId}`} className={linkButton}>
            Voir l'établissement
          </Link>
        ) : (
          <Button fullWidth className="sm:w-auto" onClick={createSchool}>
            Créer l'établissement
          </Button>
        )}
      </div>
    </Card>
  );
}
