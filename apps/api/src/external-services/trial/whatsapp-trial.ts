// Parcours d'essai de WhatsApp (mission W ; docs/SERVICES-EXTERNES.md §2.13) contre le VRAI service. Par défaut AUCUN
// message n'est envoyé : état du numéro d'envoi, validité du jeton (`debug_token`), existence et approbation des modèles
// configurés (si `WHATSAPP_WABA_ID` est posé). Un seul code d'essai part, et seulement avec `--send-to +221…` (message
// FACTURÉ par Meta ; le destinataire doit être déclaré chez Meta tant que le numéro est un numéro de test).
// Le compte rendu ne porte ni jeton, ni numéro, ni identifiant de message : motifs courts et repères tronqués.
import { randomInt } from 'node:crypto';
import {
  authenticationTemplate,
  WhatsAppCloudClient,
  type RawResponse,
} from '../../whatsapp/whatsapp-client';
import type { TrialContext } from './context';
import { Recorder, StepFailure } from './report';

/** Avertissement écrit sur la sortie d'erreur par la commande avant l'envoi. */
export const WHATSAPP_BILLING_WARNING =
  'essai whatsapp : un message d’authentification va être envoyé ; il est facturé par Meta\n';

function ensureOk(raw: RawResponse, step: string): Record<string, unknown> {
  const json = (raw.json ?? {}) as { error?: { code?: unknown } } & Record<string, unknown>;
  if (raw.status < 200 || raw.status >= 300) {
    const code = typeof json.error?.code === 'number' ? `.${json.error.code}` : '';
    throw new StepFailure(`${step}.http${raw.status}${code}`);
  }
  return json;
}

export async function runWhatsAppTrial(
  ctx: TrialContext,
  warn: (text: string) => void = (text) => void process.stderr.write(text),
): Promise<Recorder> {
  const rec = new Recorder(null, ctx.clock);
  const settings = ctx.config.whatsapp;
  const token = settings.accessToken;
  if (token !== null) ctx.seen.push(token.reveal());
  if (settings.appSecret !== null) ctx.seen.push(settings.appSecret.reveal());
  if (settings.verifyToken !== null) ctx.seen.push(settings.verifyToken.reveal());
  for (const id of [settings.phoneNumberId, settings.wabaId, settings.appId])
    if (id !== null) ctx.seen.push(id);
  if (ctx.options.sendTo !== undefined) ctx.seen.push(ctx.options.sendTo);
  const client = new WhatsAppCloudClient(settings);

  await rec.run('configuration', () => {
    if (token === null || settings.phoneNumberId === null)
      throw new StepFailure('reglage-manquant');
    return Promise.resolve();
  });

  const number = await rec.run(
    'numero',
    async () => {
      const raw = await client.get(
        `${settings.phoneNumberId}?fields=verified_name,quality_rating,code_verification_status`,
      );
      return ensureOk(raw, 'numero');
    },
    ['configuration'],
  );
  if (number !== undefined && typeof number.quality_rating === 'string')
    rec.note('qualite', number.quality_rating);

  await rec.run(
    'jeton',
    async () => {
      // Jeton d'app (`app_id|secret`) si l'identifiant de l'app est posé ; sinon le jeton s'inspecte lui-même.
      const inspector =
        settings.appId !== null && settings.appSecret !== null
          ? `${settings.appId}|${settings.appSecret.reveal()}`
          : undefined;
      const raw = await client.get(
        `debug_token?input_token=${encodeURIComponent(token!.reveal())}`,
        inspector,
      );
      const data = (ensureOk(raw, 'jeton').data ?? {}) as { is_valid?: unknown };
      if (data.is_valid !== true) throw new StepFailure('jeton-invalide');
    },
    ['configuration'],
  );

  if (settings.wabaId !== null) {
    const templates: Array<[string, string, string]> = [];
    if (settings.otpTemplate.name !== null)
      templates.push(['modele-code', settings.otpTemplate.name, settings.otpTemplate.lang]);
    if (settings.notifyTemplate.name !== null)
      templates.push([
        'modele-notification',
        settings.notifyTemplate.name,
        settings.notifyTemplate.lang,
      ]);
    for (const [step, name, lang] of templates) {
      await rec.run(step, async () => {
        const raw = await client.get(
          `${settings.wabaId}/message_templates?name=${encodeURIComponent(name)}&fields=name,status,language`,
        );
        const list = (ensureOk(raw, step).data ?? []) as Array<{
          status?: unknown;
          language?: unknown;
        }>;
        const found = list.find((item) => item.language === lang);
        if (found === undefined) throw new StepFailure('modele-absent');
        if (found.status !== 'APPROVED') throw new StepFailure('modele-non-approuve');
      }, ['configuration']);
    }
  } else rec.note('modeles', 'non-verifies');

  if (ctx.options.sendTo !== undefined) {
    warn(WHATSAPP_BILLING_WARNING);
    await rec.run(
      'envoi',
      async () => {
        if (settings.otpTemplate.name === null) throw new StepFailure('modele-code-absent');
        // Code d'essai à six chiffres, tiré ici, jamais journalisé ni écrit dans le compte rendu (court : il ne rejoindrait pas `seen` sans faux positifs).
        const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
        const result = await client.sendTemplate(
          ctx.options.sendTo!,
          authenticationTemplate(code, settings.otpTemplate.name, settings.otpTemplate.lang),
        );
        if (!result.ok)
          throw new StepFailure(`envoi.${result.kind.toLowerCase()}.${result.metaCode ?? 'x'}`);
      },
      ['configuration'],
    );
  }
  return rec;
}
