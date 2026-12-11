// Relais HTTPS du poste de développement : https://localhost:3443 → back-office http://127.0.0.1:3100.
// Raison : les cookies `__Host-bo_*` exigent `Secure` ; Safari les refuse sur http://localhost (Chrome et Firefox
// les acceptent). Servi en HTTPS, le back-office se connecte dans tous les navigateurs, sans affaiblir les cookies.
// Développement seulement : en production, le proxy de tête (ALB) termine TLS.
//
// Usage : node tools/dev-https/relais-https.mjs
// Variables : RELAIS_PORT (3443), RELAIS_CIBLE (http://127.0.0.1:3100),
//             RELAIS_CERT / RELAIS_CLE (~/.cashless-certs/localhost.pem et localhost-key.pem, faits par mkcert).
import { readFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { URL } from 'node:url';

const port = Number(process.env.RELAIS_PORT ?? 3443);
const cible = new URL(process.env.RELAIS_CIBLE ?? 'http://127.0.0.1:3100');
const dossier = join(homedir(), '.cashless-certs');
const cert = readFileSync(process.env.RELAIS_CERT ?? join(dossier, 'localhost.pem'));
const key = readFileSync(process.env.RELAIS_CLE ?? join(dossier, 'localhost-key.pem'));

if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(cible.hostname)) {
  console.error(`RELAIS_CIBLE doit viser la machine locale, reçu ${cible.hostname}`);
  process.exit(1);
}

function relayer(req, res) {
  const headers = { ...req.headers };
  // Adresse vue par le back-office (plafond des connexions en cours) : celle du socket, jamais un en-tête du client.
  headers['x-real-ip'] = req.socket.remoteAddress ?? '';
  delete headers['x-forwarded-for'];
  headers['x-forwarded-proto'] = 'https';
  const amont = http.request(
    {
      hostname: cible.hostname,
      port: cible.port,
      method: req.method,
      path: req.url,
      headers,
    },
    (reponse) => {
      res.writeHead(reponse.statusCode ?? 502, reponse.headers);
      reponse.pipe(res);
    },
  );
  amont.on('error', (err) => {
    if (!res.headersSent) res.writeHead(502, { 'content-type': 'text/plain; charset=utf-8' });
    res.end(`Back-office injoignable sur ${cible.origin} : ${err.message}\n`);
  });
  req.pipe(amont);
}

// Écoute locale seulement (IPv4 et IPv6, `localhost` pouvant donner l'une ou l'autre) : jamais exposé au réseau.
for (const adresse of ['127.0.0.1', '::1']) {
  https.createServer({ cert, key }, relayer).listen(port, adresse, () => {
    console.info(`Relais HTTPS : https://localhost:${port} (${adresse}) → ${cible.origin}`);
  });
}
