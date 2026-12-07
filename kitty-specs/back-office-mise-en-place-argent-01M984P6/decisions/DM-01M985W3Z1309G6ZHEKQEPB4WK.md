# Decision Moment `01M985W3Z1309G6ZHEKQEPB4WK`

- **Mission:** `back-office-mise-en-place-argent-01M984P6`
- **Origin flow:** `plan`
- **Slot key:** `plan.dashboard.online_and_alerts`
- **Input key:** `dashboard_online_alerts`
- **Status:** `resolved`
- **Created:** `2026-12-07T11:57:51.457358+00:00`
- **Resolved:** `2026-12-07T12:00:32.450403+00:00`
- **Opened by:** `cli`
- **Other answer:** `false`

## Question

OPE-01 : seuil « en ligne » des terminaux et alertes, absents de l'API ?

## Options

_(none)_

## Final answer

En ligne = terminal ACTIVE vu depuis 3 × heartbeat_seconds de son événement ; alertes : achats de l'app à rembourser à la main (anomalies ouvertes) et événements terminés encore LIVE ; retard de règlement reporté à G

## Rationale

_(none)_

## Change log

- `2026-12-07T11:57:51.457358+00:00` — opened
- `2026-12-07T12:00:32.450403+00:00` — resolved (final_answer="En ligne = terminal ACTIVE vu depuis 3 × heartbeat_seconds de son événement ; alertes : achats de l'app à rembourser à la main (anomalies ouvertes) et événements terminés encore LIVE ; retard de règlement reporté à G")
