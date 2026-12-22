# Ein Kapitel schreiben

Jedes Kapitel ist ein Modul `src/kapitel/NN-id.js` mit `export default {...}`. Vorbilder: `03-faltung.js` (Bild, Kernel, Ergebnis) und `07-wasserscheide.js` (Relief aufgeschnitten, Karte davor).
Kapitel importieren nur aus `../rechnen.js`, `../bild.js`, `../netz.js`, `../gewichte.js`, `../sprache.js` und `../satz.js`, nie aus three.js: Node lädt sie im Test ohne Browser.
Alles aus der 3D-Welt kommt über das Argument `k` von `szene(k, p)`.

## Leitgedanke

- **Bilder und Dinge sind Tusche und Grau, nur eine Entscheidung hat Farbe.** Farbe heißt immer Marke: zu welchem Segment gehört das Pixel, richtig oder falsch. Orange (`'frage'`) zeigt, worauf du gerade zeigst. Sonst keine Farbe.
- **Alles rechnet wirklich.** Jedes Ergebnis folgt live aus `rechnen.js` oder den gelernten Netzen in `netz.js`. Nichts wird vorgetäuscht. Ist etwas vereinfacht oder viel kleiner als das Vorbild, steht das in `abb` oder `grenze`.
- **Man sieht den Mechanismus**, nicht eine Dekoration daneben. Ein Regler ändert sofort etwas Großes in der Zeichnung.
- **Tiefe muss etwas bedeuten.** Räumlich wird gezeichnet, wo die dritte Dimension eine Größe zeigt: Höhe ist Helligkeit oder Verlust, Dicke ist Kanalzahl, Reihenfolge ist Rechenweg. Alles andere steht als große, der Kamera zugewandte Tafel, ohne Schrägstellung und ohne räumliches Beiwerk. Prüffrage: Ginge etwas verloren, wenn die Zeichnung flach wäre? Wenn nein, mach sie flach und groß.
- Lieber wenige große Formen als viele kleine. Dieselben Zellbilder (`bild.js`) kehren in allen Kapiteln wieder.

## Felder

| Feld | Inhalt | Grenze |
|---|---|---|
| `id` | wie in `index.js` | |
| `titel` | Überschrift | 26 Zeichen |
| `text` | Grundidee, für Studienanfänger verständlich, für Fachleute richtig | 260 bis 400 Zeichen |
| `formel`, `formelText` | Kernformel; Bedeutung aller Zeichen | 60 / 150 |
| `begriffe` | genau drei Paare `[wort, erklärung]` | je 95 |
| `grenze` | wo das Modell aufhört, ehrlich und konkret | 130 bis 260 |
| `frage` | `{text, antworten: [3 x {t, richtig?}], warum}`; genau eine richtig, die falschen sind echte verbreitete Irrtümer, Stelle der richtigen wechselt | 125 / je 60 / 220 bis 360 |
| `abb` | Bildunterschrift: was man sieht, was man tun kann | 150 |
| `regler` | 1 bis 4, lieber 3 | Name 20 Zeichen |
| `werte(p, szene)` | 2 bis 3 Messwerte `{name, wert, einheit}` | Name 18 Zeichen |
| `rechnung(p, szene)` | 1 bis 2 Zeilen: die Formel mit eingesetzten Zahlen | je 60 |
| `aufgabe` | `{text, geschafft(p, szene), lob}`; mit den Startwerten nicht gelöst, mit den Reglern lösbar | 110 / – / 170 |
| `demo` | 3 bis 5 Schritte `{text, dauer, p: {regler: ziel}, kamera?}`, je 5 bis 7 s | Text 125 |
| `kamera` | Figurenansicht: `{hoehe, drehung, breite, oben, mitte, zoom}` | |
| `quellen` | 1 bis 3 `{titel, url}`, nur geprüfte Adressen | |
| `szene(k, p)` | baut die Zeichnung, gibt `{neu(p, id), bild(t, dt, p), laufend?}` zurück | |

Regler: `{id, name, min, max, schritt, wert, einheit, stellen?, log?, format?(v)}` oder `{id, name, art: 'wahl', wahl: [[wert, text], ...], wert}`.
Auswahl mit höchstens vier kurzen Texten.

Auszeichnung in allen Texten: `*kursiv*` für Formelzeichen, `**fett**`, `tief_gestellt_`, `hoch^gestellt^`, Brüche `[[a|b]]`. Zeichen wie `*` oder `_` sonst mit `\` schützen.

**Sprache:** Deutsch, du-Form, kurze Sätze, aktive Verben, Dezimalkomma (nutze `fest()` und `zahl()`), Leerzeichen vor Einheiten und %.
Keine Gedankenstriche (weder – noch —), Bereiche mit "bis". Minuszeichen ist `−` (U+2212), Malzeichen `·` und `×`.
Keine Ausrufezeichen, keine Werbesprache, keine rhetorischen Fragen im Fließtext.

## Zwei Sprachen

Deutsch ist die Urfassung. Jeder feste Text steht ein zweites Mal im Block `en: {...}` desselben Kapitels, direkt vor `szene`:
`{ titel, text, formel?, formelText, begriffe, grenze, frage: { text, antworten: [3 Texte], warum }, abb, regler: { id: { name, einheit?, wahl?: { wert: text } } }, aufgabe: { text, lob }, demo: [Text je Schritt], quellen?: [Titel] }`.
Alles, was berechnet oder in der Szene gezeichnet wird (`werte`, `rechnung`, `format`, `k.schild`, `fillText` auf Karten), ruft `sag('deutsch', 'english')` aus `../sprache.js` auf.
`sag` nie beim Laden des Moduls aufrufen, nur in Funktionen, sonst bleibt die Sprache stehen. Konstante Tabellen halten Paare: `['Luft', 'Air']`, gelesen mit `sag(...NAME[x])`.
Zahlen immer mit `fest()` und `zahl()`: sie schreiben 1,5 oder 1.5. In Zeichenketten mit fest eingetragener Dezimalzahl auch `sag`.
Für Englisch gelten dieselben Längen. Britische Schreibweise (colour, centre, fibre), Anrede "you", kurze Sätze, keine Gedankenstriche, Dezimalpunkt, "20×" statt "20-fach".
Fachwörter wie in der Literatur: threshold, kernel, convolution, padding, receptive field, feature map, skip connection, loss, ground truth, instance segmentation, embedding, prompt, fine-tuning. Im Deutschen die üblichen Wörter (Kernel, Pooling, Faltung, Verlust, Merkmalskarte), englische nur, wo Fachleute sie auch sagen.
`node tests/sprache.mjs [id ...]` sammelt im Browser alle Schilder und Kartentexte der englischen Fassung und meldet deutsche Reste.

## Bühne

1 Einheit = 1 cm im Buch. x nach rechts, y nach oben, z zum Betrachter. Papier ist y = 0.
Nutzbar: **x von −10 bis 10, z von −6 bis 3,5, y von 0 bis 8,5**. Vor z = 4 steht die Bildunterschrift, nichts darf darüber liegen.
Der Betrachter schaut in der Buchansicht **steil von oben (53°)**, in der Figurenansicht flacher (15 bis 35°). Beides muss funktionieren:
Reliefs deshalb flach auf den Boden legen, nichts Wichtiges hinter hohen Körpern verstecken, Diagrammkarten und Tafeln nach hinten (z < −1) stellen
und leicht nach hinten kippen (`rotation.x = -0.35`), damit man sie auch von oben lesen kann. Fülle die Breite, eine kleine Figur in der Mitte wirkt verloren.

## Werkzeuge

`k.zeige(obj)` stellt ein Objekt auf die Bühne und gibt es zurück. `k.R` rechnen.js, `k.B` bild.js, `k.N` netz.js, `k.t` Tusche, `k.f` Farbe, `k.m` Bildtafeln und Säulen, `k.zufall()` Zufallszahl 0..1, `k.handy`.
Lies `src/rechnen.js`, `src/bildtafel.js`, `src/farbe.js` und `src/tusche.js`; über jeder Methode steht, was sie tut.

- `k.m.saeulen(nx, ny, {b, t})`: Relief aus Pixelsäulen, `.setze((x, y, i) => ({h, grau, marke, deck, fuss, weg}))` (`fuss`: Höhe, auf der die Säule steht, `weg`: Säule fehlt), `.ort(x, y)`, `.fenster(x, y, n, h)`. Bis etwa 64 x 64.
- `k.m.tafel(b, h, {nx, ny, glatt})`: stehendes Bild, `.grau(bild, {min, max})`, `.marken(bild, nummern, {deck, sichtbar})`, `.farben(fn)`, `.ort(x, y)`. Liegend mit `rotation.x = -Math.PI / 2`.
- `k.f`: `faden(punkte, {marke, px, fluss, strich})`, `faeden(listen, o)`, `punkte(n, {px})` mit `.setze(i, x, y, z, {marke, gr, a})` und `.fertig()`, `gebirge(b, t, hoehe, {marke})` als glatte Fläche mit Gitterlinien, `karte(b, h, zeichne(g, B, H, stil))` für Diagramme, `blatt`, `glut`, `buendel`. `marke` ist 0 bis 8 oder `'objekt'`, `'treffer'`, `'falschpositiv'`, `'falschnegativ'`, `'frage'`.
- `k.t`: `quader, zylinder, kugel, ring, drehkoerper, platte, strich, striche, kreis, pfeil, gruppe, koerper`. Optionen `glas: true` (durchsichtig), `ton: 0..1` (dunkler), `px`.
- `k.schild(text, ort, {dx, dy, klein, linie, handy})`: Beschriftung mit Bezugslinie. `ort` ist `[x,y,z]`, ein Objekt oder eine Funktion. Höchstens 6, auf dem Handy höchstens 4 (`handy: false` für den Rest). Rückgabe hat `.text` und `.sichtbar`.
- `k.griff(reglerId, ort, {richtung, proEinheit})`: Ziehgriff in der Zeichnung für einen Regler; `richtung` in Bühnenkoordinaten.
- `karte` zeichnet mit Canvas 2D in Pixeln; `stil.tusche/papier/blass` und `stil.marke(m)` benutzen, Schrift mindestens `B / 20` Pixel, damit man sie in der Buchansicht und am Handy lesen kann. `neu()` nach Änderungen rufen, nicht jedes Bild.
- `import { NETZE } from '../gewichte.js'`: gelernte Netze, `entpacke(NETZE.skip)` und `unet(bild, w)` aus `../netz.js`; `skip` und `ohne` sind dasselbe U-Net mit und ohne Seitenverbindungen, `klick` mit `kodiere` und `dekodiere` macht aus einem Klick drei Masken, `maske` mit `autoencoder` ergänzt verdeckte Kacheln und gibt Merkmale und Aufmerksamkeit zurück. Teure Rechnungen erst beim ersten Bedarf und mit Zwischenspeicher, nie beim Laden des Moduls.

`neu(p, id)` läuft bei jeder Regleränderung (id = null beim Aufbau) und soll unter 10 ms bleiben. `bild(t, dt, p)` läuft jedes Bild und bewegt nur; es muss auch mit `dt = 0` ein sinnvolles Bild ergeben.
Bei reduzierter Bewegung ruft das Buch `bild` sechs Sekunden in Schritten von 0,1 s vor und hält dann an: Auch dieses Standbild muss die Aussage zeigen.
`laufend: true` lässt Messwerte jedes Bild neu lesen (für Zähler). `werte`, `rechnung` und `geschafft` müssen auch ohne `szene` funktionieren.
Höchstens etwa 160 Zeichenaufrufe (`draws` in der Ausgabe von `tests/bild.mjs`).

## Prüfen

```
node --test "tests/*.test.mjs"
node tests/bild.mjs <id> <zielordner> [--handy|--quer|--mittel] [--en] [--dunkel] [--modus=figur] [--setze=regler:wert,regler:wert] [--demo=sekunden] [--klappe] [--text]
```
Das Bild wirklich ansehen: Buchansicht, `--modus=figur`, `--dunkel`, `--handy`, dazu beide Enden der Regler.
