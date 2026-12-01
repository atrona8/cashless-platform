// Processus « API publique » (SPECIFICATION §3.2) : AUCUN droit sur le service de clés des bracelets. Il ne charge
// aucun port de clé des bracelets (pas de KmsModule) et son rôle de base, cashless_app, ne lit ni les mots de passe
// chiffrés ni les clés de données chiffrées (post-roles.sql). Il porte les ports PSP (PspModule, via AppModule) mais
// AUCUN droit sur le service de clés des bracelets. Seul droit ajouté (mission 12b-2, écart C-006) : signer les jetons
// d'appareil par `device-keys/` (signataire lié à deux clés configurées), via `DeviceTokenSigningModule`, importé ici
// et nulle part ailleurs. Vérifié par test/unit/architecture.spec.ts.
import { Module } from '@nestjs/common';
import { AppModule } from '../app.module';
import { DeviceTokenSigningModule } from '../device-tokens/device-token-signing.module';

@Module({ imports: [AppModule, DeviceTokenSigningModule] })
export class PublicProcessModule {}
