// Pont entre le webhook des statuts (route publique) et la chaîne d'envoi du code (mission W ; ADR-229). État EN
// MÉMOIRE du processus : un accusé `delivered` ou `read` reçu par un AUTRE processus de l'API n'arrive pas ici ; la
// chaîne bascule alors sur le SMS principal à son délai (10 s), comme sans accusé (limite consignée, OP-N316).
import { Injectable } from '@nestjs/common';

@Injectable()
export class WhatsAppDeliveryBus {
  private readonly listeners: Array<(messageId: string) => void> = [];

  onDelivered(listener: (messageId: string) => void): void {
    this.listeners.push(listener);
  }

  /** Accusé d'un message (identifiant rendu par Meta). Un écouteur en échec n'arrête pas les autres. */
  publish(messageId: string): void {
    for (const listener of this.listeners) {
      try {
        listener(messageId);
      } catch {
        // La chaîne n'attrape rien d'utile ici : l'accusé perdu se traduit par la bascule SMS à son délai.
      }
    }
  }
}

/**
 * Pont unique du processus (le webhook et la chaîne du code le partagent). Valeur de module et non fournisseur Nest :
 * la fabrique du fournisseur de codes ne dépend ainsi d'aucun autre module et refuse le démarrage à sa place habituelle.
 */
export const whatsappDeliveryBus = new WhatsAppDeliveryBus();
