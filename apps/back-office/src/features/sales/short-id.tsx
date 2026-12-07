/** Identifiant court (8 caractères), identifiant complet en `title`. */
export function ShortId({ id }: { id: string | null | undefined }) {
  if (!id) return <span aria-label="—">—</span>;
  return (
    <span title={id} className="font-mono text-xs text-ink2">
      {id.slice(0, 8)}
    </span>
  );
}
