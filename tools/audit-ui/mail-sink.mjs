// Récepteur SMTP minimal du banc d'audit (hors production) : reçoit les invitations envoyées par Keycloak et
// les écrit, une par fichier, dans le dossier donné. Aucun courrier ne sort de la machine.
// Usage : node mail-sink.mjs <dossier> <port>
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';

const [dossier, port] = process.argv.slice(2);
if (!dossier || !port) {
  console.error('usage : mail-sink.mjs <dossier> <port>');
  process.exit(2);
}
mkdirSync(dossier, { recursive: true });
let n = 0;

createServer((socket) => {
  let data = false;
  let from = '';
  let rcpt = [];
  let corps = '';
  let tampon = '';
  socket.write('220 banc-audit ESMTP\r\n');
  socket.on('error', () => {});
  socket.on('data', (morceau) => {
    tampon += morceau.toString('utf8');
    for (;;) {
      if (data) {
        const fin = tampon.indexOf('\r\n.\r\n');
        if (fin < 0) {
          return;
        }
        corps = tampon.slice(0, fin);
        tampon = tampon.slice(fin + 5);
        data = false;
        n += 1;
        const nom = `${String(Date.now())}-${String(n).padStart(4, '0')}.json`;
        writeFileSync(join(dossier, nom), JSON.stringify({ from, to: rcpt, raw: corps }));
        rcpt = [];
        socket.write('250 ok\r\n');
        continue;
      }
      const ligne = tampon.indexOf('\r\n');
      if (ligne < 0) return;
      const cmd = tampon.slice(0, ligne);
      tampon = tampon.slice(ligne + 2);
      const verbe = cmd.slice(0, 4).toUpperCase();
      if (verbe === 'EHLO' || verbe === 'HELO') socket.write('250 banc-audit\r\n');
      else if (verbe === 'MAIL') {
        from = cmd.replace(/^MAIL FROM:\s*/i, '');
        socket.write('250 ok\r\n');
      } else if (verbe === 'RCPT') {
        rcpt.push(cmd.replace(/^RCPT TO:\s*/i, '').replace(/[<>]/g, ''));
        socket.write('250 ok\r\n');
      } else if (verbe === 'DATA') {
        data = true;
        socket.write('354 go\r\n');
      } else if (verbe === 'QUIT') {
        socket.write('221 bye\r\n');
        socket.end();
        return;
      } else socket.write('250 ok\r\n');
    }
  });
}).listen(Number(port), '0.0.0.0', () => console.log(`courrier du banc sur ${port}`));
