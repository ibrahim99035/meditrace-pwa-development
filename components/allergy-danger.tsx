import { AlertTriangle } from 'lucide-react'
import type { Allergy } from '@/lib/data/types'

export function isPenicillinAllergy(allergy: Pick<Allergy, 'substance' | 'drugClass'>): boolean {
  return /penicillin/i.test(allergy.substance) || /penicillin/i.test(allergy.drugClass)
}

export function hasPenicillinAllergy(allergies: ReadonlyArray<Pick<Allergy, 'substance' | 'drugClass'>> | null | undefined): boolean {
  return Boolean(allergies?.some(isPenicillinAllergy))
}

/** Highlights every occurrence of "Penicillin" in free text with the danger glow. */
export function DangerousText({ text }: { text: string }) {
  const parts = text.split(/(penicillin[a-z]*)/gi)
  return (
    <>
      {parts.map((part, index) =>
        /^penicillin/i.test(part) ? (
          <strong className="penicillin-danger-word" key={`${part}-${index}`}>{part}</strong>
        ) : (
          part
        ),
      )}
    </>
  )
}

export function AllergyBadge({ allergy }: { allergy: Allergy }) {
  if (!isPenicillinAllergy(allergy)) {
    return (
      <span className="allergy-chip">
        {allergy.substance}
        {allergy.drugClass && <span> · {allergy.drugClass}</span>}
      </span>
    )
  }

  return (
    <span className="allergy-chip penicillin-danger" title="Penicillin allergy — danger">
      <AlertTriangle size={13} aria-hidden="true" />
      <strong className="penicillin-danger-word">{allergy.substance}</strong>
      {allergy.drugClass && <span className="penicillin-class">· {allergy.drugClass}</span>}
      <span className="danger-flag">DANGER</span>
    </span>
  )
}

export function AllergyList({
  allergies,
  documented,
}: {
  allergies?: Allergy[] | null
  documented?: boolean
}) {
  if (allergies?.length) {
    return (
      <>
        {allergies.map((allergy, index) => (
          <AllergyBadge allergy={allergy} key={`${allergy.substance}-${index}`} />
        ))}
      </>
    )
  }
  return (
    <span className="muted-copy">
      {documented === false ? 'Allergy status not documented' : 'No known allergies'}
    </span>
  )
}

export function PenicillinDangerCallout({ label = 'Penicillin allergy — DANGER' }: { label?: string }) {
  return (
    <div className="penicillin-callout" role="alert">
      <AlertTriangle size={17} aria-hidden="true" />
      <strong className="penicillin-danger-word">{label}</strong>
      <span className="danger-flag">STOP &amp; CHECK</span>
    </div>
  )
}
