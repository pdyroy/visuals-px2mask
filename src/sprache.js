// Sprache des Buchs. Deutsch ist die Urfassung, Englisch liegt daneben. Hier steht auch der Name des Buchs.
// Kapitel: feste Texte stehen ein zweites Mal im Block en: {...}, alles Berechnete ruft sag('deutsch', 'english') auf.
// sag immer erst beim Zeichnen oder Rechnen aufrufen, nie beim Laden eines Moduls, sonst bleibt die Sprache stehen.
let jetzt = 'de';
export const SPRACHEN = ['de', 'en'];
export const sprache = () => jetzt;
export function setzeSprache(s) { jetzt = s === 'en' ? 'en' : 'de'; }
/** Schreibweise der Zahlen: Dezimalkomma oder Dezimalpunkt */
export const ort = () => (jetzt === 'en' ? 'en-GB' : 'de-DE');
export const sag = (de, en) => (jetzt === 'en' ? en : de);

const WORTE = {
  // Der Name steht außerdem in index.html (Ladebild, <title>) und im README
  titel: ['Vom Pixel zur Maske', 'From Pixel to Mask'],
  untertitel: ['Bildsegmentierung in 3D. Bilder sind grau, nur Entscheidungen haben Farbe.', 'Image segmentation in 3D. Images are grey, only decisions have colour.'],
  einband: ['Bildsegmentierung zum Blättern und Anfassen', 'Image segmentation to leaf through and play with'],
  beschreibung: ['Ein 3D-Buch über Bildsegmentierung, vom Kernel über U-Net bis zu Foundation Models.', 'A 3D book about image segmentation, from the kernel through U-Net to foundation models.'],
  vorbild: ['Idee und Format stammen von „Every Joule“ von Techartist. Code, Texte und Zeichnungen dieses Buchs sind neu geschrieben.', 'Idea and format come from “Every Joule” by Techartist. The code, text and drawings of this book were written from scratch.'],
  zurVorlage: ['Zur Vorlage', 'See the original'],
  lizenz: ['Code: MIT. Texte und Zeichnungen: CC BY 4.0, Nennung „Vom Pixel zur Maske“ von pdyroy.', 'Code: MIT. Text and drawings: CC BY 4.0, credit “From Pixel to Mask” by pdyroy.'],
  ohne3d: ['Dein Browser konnte keine 3D-Grafik (WebGL) starten. Der ganze Text des Buchs steht trotzdem hier.', 'Your browser could not start 3D graphics (WebGL). The full text of the book is still here.'],
  leinwand: ['Aufgeschlagenes Buch mit räumlicher Zeichnung. Der vollständige Text steht unter Text, blättern mit den Pfeiltasten.', 'An open book with a drawing standing on the page. The full text is under Text, turn pages with the arrow keys.'],
  bedienung: ['Bedienung', 'Controls'], buch: ['Buch', 'Book'], inhalt: ['Inhalt', 'Contents'], inhaltZu: ['Inhalt schließen', 'Close contents'],
  zurueck: ['Zurückblättern', 'Previous page'], weiter: ['Weiterblättern', 'Next page'], vorfuehren: ['Vorführen', 'Watch'], beenden: ['Beenden', 'Stop'],
  text: ['Text', 'Text'], textTitel: ['Text zum Kapitel', 'Chapter text'], textZu: ['Text schließen', 'Close text'], ansicht: ['Ansicht wechseln', 'Change view'],
  lichtAus: ['Raumlicht aus', 'Room light off'], lichtAn: ['Raumlicht an', 'Room light on'], halt: ['Bewegung anhalten', 'Pause motion'],
  register: ['Stichwörter von A bis Z', 'Key words from A to Z'], geloest: ['Aufgabe gelöst', 'Challenge solved'],
  kapitel: ['Kapitel', 'Chapter'], werte: ['Mit deinen Werten', 'With your values'], begriffe: ['Begriffe', 'Key words'], warum: ['Warum?', 'Why?'],
  vermuten: ['Erst vermuten, dann die Klappe öffnen.', 'Make a guess, then open the flap.'], grenze: ['Wo das Modell aufhört', 'Where the model ends'],
  aufgabe: ['Aufgabe', 'Challenge'], quellen: ['Quellen', 'Sources'], abb: ['Abb.', 'Fig.'], abbildung: ['Zur Abbildung', 'About the figure'],
};
/** Wort der Bedienoberfläche in der jetzigen Sprache */
export const wort = (name) => WORTE[name][jetzt === 'en' ? 1 : 0];

const fertig = new WeakMap();
/** Kapitel in der jetzigen Sprache. Alles, was nicht übersetzt ist (Szene, Kamera, Rechenwege), kommt aus der Urfassung */
export function fassung(k) {
  if (jetzt === 'de') return k;
  if (!fertig.has(k)) {
    const { regler = {}, frage, aufgabe, demo, quellen, ...rest } = k.en || {}, n = Object.assign(Object.create(k), rest);
    if (k.teilEn) n.teil = k.teilEn;
    if (k.regler) n.regler = k.regler.map((r) => { const { wahl, ...e } = regler[r.id] || {}; return { ...r, ...e, ...(r.wahl && { wahl: r.wahl.map(([v, t]) => [v, wahl?.[v] ?? t]) }) }; });
    if (frage) n.frage = { ...k.frage, ...frage, antworten: k.frage.antworten.map((a, i) => ({ ...a, t: frage.antworten[i] })) };
    if (aufgabe) n.aufgabe = { ...k.aufgabe, ...aufgabe };
    if (demo) n.demo = k.demo.map((d, i) => ({ ...d, text: demo[i] }));
    if (quellen) n.quellen = k.quellen.map((q, i) => ({ ...q, titel: quellen[i] ?? q.titel }));
    fertig.set(k, n);
  }
  return fertig.get(k);
}
