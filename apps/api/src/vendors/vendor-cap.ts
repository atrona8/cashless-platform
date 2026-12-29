// Au plus 100 vendeurs actifs habilités par point de vente (mission AL, WP10) : la base compte sous
// verrou et refuse (CL170) ; l'API dit pourquoi, avec le code existant du contrat.
import { ProblemException } from '../errors/problem';

export async function refuseAboveVendorCap<T>(write: Promise<T>): Promise<T> {
  try {
    return await write;
  } catch (error) {
    if ((error as { code?: unknown }).code !== 'CL170') throw error;
    throw new ProblemException('CONFLICT_STATE', {
      status: 409,
      detail:
        'Un point de vente dépasserait 100 vendeurs actifs habilités : désactivez un vendeur ' +
        'ou retirez-en un de ce point de vente.',
    });
  }
}
