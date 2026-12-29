# Note au DevOps (mission AL, lot WP12) : à relire avant envoi, non envoyée

À appliquer **avant** de déployer la version qui contient WP12, sinon les processus ne démarrent pas.

## Variables d'environnement

1. `AWS_REGION` devient **obligatoire sur tous les processus de l'API** en `NODE_ENV=production` (y compris ceux qui
   n'appellent aucun service AWS). Il n'y a plus de région par défaut : posez la région réellement utilisée.
2. `CUSTOMER_OTP_IP_HOURLY_MAX` : **10 au plus** en production. Une valeur supérieure fait refuser le démarrage.
   Retirer la variable revient à 10.

Hors production, `AWS_REGION` n'est exigée que si un service AWS réel est demandé (`KMS_BACKEND`, `PSP_SECRET_STORE`,
`SEAL_COPY`, `DEVICE_KEYS` ou `PHOTO_STORE` à `real`, et la commande d'essai).

## Droits IAM du rôle de la commande d'administration des clés (`key-admin`)

En plus de `kms:CreateKey`, `kms:DisableKey` et `kms:GetPublicKey` :

- `kms:ScheduleKeyDeletion` (délai de 30 jours ; la condition IAM `kms:ScheduleKeyDeletionPendingWindowInDays` = 30
  peut l'imposer aussi) ;
- `kms:DescribeKey` (lecture seule : confirme qu'une clé est déjà en attente de destruction après une reprise).

Ces deux droits ne concernent que ce rôle (ADR-440) : aucun autre rôle IAM ne les reçoit, pas même celui de la commande
des clés des terminaux (`device-keys`, qui garde `CreateKey`, `DisableKey`, `GetPublicKey` et `Sign`) ni celui des essais.
Le code réserve la destruction au processus `key-admin` ; la politique IAM doit le faire aussi, en donnant à ce processus
un rôle qu'il est seul à porter.

## Destruction d'une clé : ce qui est nouveau et irréversible

Une clé de bracelets retirée est désactivée, puis sa destruction est programmée à 30 jours. Passé ce délai, AWS la
détruit **définitivement**. Pendant ces 30 jours, une programmation s'annule à la main dans AWS (`CancelKeyDeletion`,
puis la clé reste désactivée). L'application n'annule rien elle-même. La date est inscrite au journal d'audit
(`TAG_KEY_KMS_DELETION_SCHEDULED`) et dans l'avancement du travail. Une alarme sur `ScheduleKeyDeletion` (CloudTrail)
est conseillée.

Une clé désactivée **avant** cette version n'est pas reprise automatiquement : sa destruction n'est pas programmée.
