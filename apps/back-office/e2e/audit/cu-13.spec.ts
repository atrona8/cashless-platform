import { expect, test } from '@playwright/test';
import {
  decideRequest,
  expectEventState,
  expectEventStateFresh,
  finding,
  login,
  otherSession,
  prepare,
  requestTransition,
  shot,
  state,
  who,
} from './support';

// CU-13 — Rapprochement vers Règlement (à deux) : demande EVENT_SETTLE, puis validation par la seconde personne.
// Le blocage par une anomalie ISSUANCE_COVERAGE_GAP ouverte n'est pas jouable au banc (aucune émission réelle).
test('CU-13 Rapprochement vers Règlement (à deux)', async ({ page, browser }) => {
  await prepare('event');
  const org1 = who('ORGANIZER_ADMIN', 1, 'A');
  const org2 = who('ORGANIZER_ADMIN', 2, 'A');
  await login(page, org1);
  await requestTransition(page, org1, state().eventName ?? '', 'Règlement');
  await expect(page.getByText(/en attente d'une seconde personne/i).first()).toBeVisible();
  await shot(page, 'CU-13', 'demande-creee');
  await expectEventState(page, 'Rapprochement');
  // Bloc « Terminaux à remonter » (critère du plan) : l'état des terminaux est affiché avant le règlement.
  await expect(
    page
      .getByText(
        /Tous les terminaux ont envoyé leurs opérations|Terminaux qui n'ont pas tout envoyé/,
      )
      .first(),
  ).toBeVisible();
  const p2 = await otherSession(browser, org2);
  await decideRequest(p2, org2, /Passage d'un événement au règlement/, 'Approuver');
  await shot(p2, 'CU-13', 'validee');
  await p2.context().close();
  await expectEventStateFresh(browser, org1, state().eventName ?? '', 'Règlement');
  finding(
    'CU-13',
    'partiel : le blocage par une anomalie ISSUANCE_COVERAGE_GAP ouverte n’est pas joué (aucune émission réelle au banc)',
  );
});
