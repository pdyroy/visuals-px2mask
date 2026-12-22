// Fasst die gelernten Netze zu src/gewichte.js zusammen: node lernen/packe.mjs <ordner mit skip.json ohne.json klick.json maske.json v.bin>
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const ordner = process.argv[2], netze = {}, proben = {};
for (const n of ['skip', 'ohne', 'klick', 'maske']) {
  const p = `${ordner}/${n}.json`; if (!existsSync(p)) { console.log('fehlt:', p); continue; }
  const { felder, daten, kurve, schritte, pruefverlust, probe } = JSON.parse(readFileSync(p)); netze[n] = { felder, daten, kurve, schritte, pruefverlust }; proben[n] = probe;
}
writeFileSync('src/gewichte.js', `// Von lernen/packe.mjs geschrieben, nicht von Hand ändern. Gelernt mit lernen/lerne.py auf gerechneten Zellbildern.\n// felder: [Name, Anzahl, Maßstab], daten: Bytes in base64, kurve: [Schritt, Lernverlust, Prüfverlust]\nexport const NETZE = ${JSON.stringify(netze).replace(/,"(ohne|klick|maske)":/g, ',\n"$1":')};\n`);
// Erstes Prüfbild und die Ausgaben von JAX dazu, damit der Test beide Rechnungen vergleichen kann
writeFileSync('tests/netzproben.json', JSON.stringify({ bild: readFileSync(`${ordner}/v.bin`).subarray(0, 4096).toString('base64'), proben }));
console.log(Object.keys(netze).join(' '), Math.round(JSON.stringify(netze).length / 1024), 'kB');
