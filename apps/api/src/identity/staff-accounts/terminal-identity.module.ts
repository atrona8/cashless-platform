// Fournit et exporte le port `TERMINAL_IDENTITY` (royaume `cashless-terminal`, mission E, WP06). Les lots WP05, WP07,
// WP08 et WP10 importent ce module : aucun ne modifie ce fichier.
import { Module } from '@nestjs/common';
import { APP_CONFIG } from '../../config/config';
import { createTerminalIdentity, TERMINAL_IDENTITY } from './terminal-identity';

@Module({
  providers: [
    { provide: TERMINAL_IDENTITY, inject: [APP_CONFIG], useFactory: createTerminalIdentity },
  ],
  exports: [TERMINAL_IDENTITY],
})
export class TerminalIdentityModule {}
