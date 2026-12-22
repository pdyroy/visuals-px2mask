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
  untertitel: ['Segmentieren heißt ausschneiden', 'Segmenting means cutting out'],
  einleitung: ['Ein Mikroskop misst Grauwerte. Wo eine Zelle aufhört, misst es nicht, das muss jemand entscheiden: du mit einer Regel, ein kleines Netz oder ein Foundation Model. Hier probierst du in 20 Schritten alle drei Wege aus, und jedes Bild wird dabei wirklich gerechnet.', 'A microscope measures grey values. It does not measure where a cell ends, somebody has to decide that: you with a rule, a small network or a foundation model. Here you try all three ways in 20 steps, and every image is really computed.'],
  legende: ['So liest du die Matte', 'How to read the mat'],
  lGrau: ['**Grauer Druck** ist gemessen oder gerechnet', '**Grey print** was measured or computed'], lBunt: ['**Farbiges Papier** ist entschieden', '**Coloured paper** was decided'], lSchnitt: ['**Gestrichelt**: Hier wird geschnitten', '**Dashed**: this is where the cut goes'], lFrage: ['**Gelb** ist die Stelle, auf die du zeigst', '**Yellow** is the spot you point at'],
  beschreibung: ['Bildsegmentierung zum Ausschneiden, vom Kernel über U-Net bis zu Foundation Models.', 'Image segmentation to cut out yourself, from the kernel through U-Net to foundation models.'],
  vorbild: ['Der Aufbau aus Figur, Aufgabe und Vorhersagefrage ist angeregt durch „Every Joule“ von Techartist. Code, Texte, Zeichnungen und Gestaltung hier sind eigenständig.', 'The mix of figure, challenge and prediction question was inspired by “Every Joule” by Techartist. Code, text, drawings and design here are independent work.'],
  zurVorlage: ['Zu Every Joule', 'See Every Joule'],
  lizenz: ['Code: MIT. Texte und Zeichnungen: CC BY 4.0, Nennung „Vom Pixel zur Maske“ von pdyroy.', 'Code: MIT. Text and drawings: CC BY 4.0, credit “From Pixel to Mask” by pdyroy.'],
  figur: ['Versuch', 'Experiment'], kapitelwahl: ['Kapitel', 'Chapters'], inhalt: ['Inhalt', 'Contents'], inhaltZu: ['Inhalt schließen', 'Close contents'],
  zurueck: ['Voriges Kapitel', 'Previous chapter'], weiter: ['Nächstes Kapitel', 'Next chapter'], los: ['Los geht es', 'Start'], vorfuehren: ['Vorführen', 'Watch'], beenden: ['Beenden', 'Stop'], wenden: ['Matte wenden', 'Flip the mat'],
  register: ['Stichwörter von A bis Z', 'Key words from A to Z'], geloest: ['Aufgabe gelöst', 'Challenge solved'],
  kapitel: ['Kapitel', 'Chapter'], begriffe: ['Begriffe', 'Key words'], frage: ['Erst raten', 'Guess first'], stimmt: ['stimmt', 'correct'],
  grenze: ['Wo das Modell aufhört', 'Where the model ends'], aufgabe: ['Aufgabe', 'Challenge'], quellen: ['Quellen', 'Sources'], imBau: ['Dieses Kapitel wird gerade neu gezeichnet.', 'This chapter is being redrawn.'],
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
