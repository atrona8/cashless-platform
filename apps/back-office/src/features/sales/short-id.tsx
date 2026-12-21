/** Identifiant court (8 caractères), identifiant complet en `title`. */
export function ShortId({ id }: { id: string | null | undefined }) {
  if (!id) return <span aria-label="—">—</span>;
  return (
    <span title={id} className="font-mono text-xs text-ink2">
      {id.slice(0, 8)}
    </span>
  );
}

/** Objet d'une vente : son nom, rendu par l'API avec la vente (ADR-410) ; sans nom, l'identifiant court. */
export function NamedId({
  id,
  name,
}: {
  id: string | null | undefined;
  name: string | null | undefined;
}) {
  return id && name ? <span title={id}>{name}</span> : <ShortId id={id} />;
}
