// Réglages d'identité et de SMS de la plateforme, en lecture seule (`getPlatformIdentitySettings`, mission 14h
// WP04 ; FR-010). Seule lecture de base : le réglage des comptes SMS des prestataires. LISTE FERMÉE, construite champ par champ : jamais d'étalement d'objet de
// configuration, aucune clé, aucun mot de passe, aucun jeton.
//
// Sources de chaque champ (le signataire et les fournisseurs SMS ne vivent pas dans ce processus, d'où la
// configuration chargée plutôt qu'une importation forcée) :
// - `issuer` : `config.oidc.issuer` ;
// - `vendor_pin_max_attempts` : 5 essais, règle de la migration 0031 (`vendor_failed_attempts` CHECK 0..5 et
//   `vendor_locked` : verrou à 5) ; constante TS commentée, la règle n'existe qu'en SQL ;
// - `approval_token_max_seconds` : `APPROVAL_TOKEN_MAX_SECONDS` (oidc-verifier.ts), refus au-delà ;
// - `approval_token_single_use` : vrai, le `jti` est consommé une fois (`approval_token_use`, `ON CONFLICT (jti) DO
//   NOTHING`, onsite-approval.ts) ;
// - `device_token_signer` : fournisseur déduit du mode des clés de terminal de la configuration (`deviceKeysMode`),
//   identifiant de clé `config.deviceTokenActiveKid` (public) ; signataire absent de ce processus ;
// - `sms_providers` : chaîne OTP de `CustomerAuthModule` (WhatsApp, SMS principal, SMS de repli) : en production
//   aucun faux n'est admis et aucun adaptateur réel n'existe encore, la liste est vide ; sinon les trois faux.
// - `per_operator_sms_account` : vrai quand la plateforme autorise les comptes des prestataires (ADR-434).
import { Inject, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { APP_CONFIG, type AppConfig } from '../../config/config';
import {
  FakeSmsFallbackProvider,
  FakeSmsPrimaryProvider,
  FakeWhatsAppProvider,
} from '../../customer-auth/otp-providers';
import { deviceKeysMode } from '../../device-tokens/device-tokens.module';
import { APPROVAL_TOKEN_MAX_SECONDS } from '../../identity/oidc-verifier';
import { PlatformAccess } from './platform-access';

/** Essais de PIN d'un vendeur avant verrouillage (migration 0031 : `failed_attempts` 0..5, verrou à 5). */
export const VENDOR_PIN_MAX_ATTEMPTS = 5;

export interface PlatformIdentitySettings {
  issuer: string;
  vendor_pin_max_attempts: number;
  approval_token_max_seconds: number;
  approval_token_single_use: boolean;
  device_token_signer: { provider: 'KMS' | 'FAKE'; key_id: string };
  sms_providers: Array<{ name: string; fake: boolean }>;
  per_operator_sms_account: boolean;
}

@Injectable()
export class IdentitySettingsService {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly access: PlatformAccess,
  ) {}

  async read(req: Request): Promise<PlatformIdentitySettings> {
    const open = await this.access.platform(req)(async (client) => {
      const { rows } = await client.query<{ open: boolean }>(
        'SELECT operator_sms_choice_open() AS open',
      );
      return rows[0]!.open;
    });
    const { config } = this;
    const real = deviceKeysMode(config) === 'real';
    return {
      issuer: config.oidc.issuer,
      vendor_pin_max_attempts: VENDOR_PIN_MAX_ATTEMPTS,
      approval_token_max_seconds: APPROVAL_TOKEN_MAX_SECONDS,
      approval_token_single_use: true,
      device_token_signer: {
        provider: real ? 'KMS' : 'FAKE',
        key_id: config.deviceTokenActiveKid ?? '',
      },
      sms_providers: config.production
        ? []
        : [
            new FakeWhatsAppProvider(),
            new FakeSmsPrimaryProvider(),
            new FakeSmsFallbackProvider(),
          ].map((provider) => ({ name: provider.name, fake: provider.isFake === true })),
      per_operator_sms_account: open,
    };
  }
}
