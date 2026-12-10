// Point d'entrée du processus `notifier` (mission 14m, WP07 ; COM-08). `--once` : un passage, code de sortie d'alerte
// (2 : une issue de livraison n'a pas pu être enregistrée) ; `--list` : décrit le travailleur, sans rien écrire.
import 'reflect-metadata';
import { runWorkers } from './processes/bootstrap';
import { NotifierProcessModule } from './processes/notifier.module';

runWorkers(NotifierProcessModule, process.argv.slice(2)).then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  },
);
