-- Mission E (WP11), T055 : liaison jeton de session du personnel / terminal, répliquée du central
-- (`staff_session`, migration 0130 : `staff_sessions` de la page de référence). ADR-361, OP-N334.
-- Même régime que `edge_vendor_session` : aucun GRANT (propriétaire seul), pas de RLS.
-- Le jeton lui-même n'est jamais stocké : seulement son `jti`, la personne, le terminal et les
-- dates. Une révocation ne se défait pas : la réplication ne remet jamais `revoked_at` à NULL.
CREATE TABLE edge_staff_session (
  jti        text PRIMARY KEY CHECK (length(jti) BETWEEN 1 AND 200),
  user_id    uuid NOT NULL,
  device_id  uuid NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);
CREATE INDEX edge_staff_session_expiry ON edge_staff_session (expires_at);

-- E14 : la clé d'identité est rangée sous (émetteur, kid) : le kid d'un royaume ne peut ni écraser
-- ni remplacer celui d'un autre (jamais d'émetteur déduit du kid seul).
ALTER TABLE edge_identity_key DROP CONSTRAINT edge_identity_key_pkey;
ALTER TABLE edge_identity_key ADD PRIMARY KEY (issuer, kid);
