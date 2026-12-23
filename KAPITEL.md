# Ein Kapitel schreiben

Jedes Kapitel ist ein Modul `src/kapitel/NN-id.js` mit `export default {...}`. Vorbilder: `03-faltung.js` (Bild, Rechnung, Ergebnis), `07-wasserscheide.js` (Höhen als Papierschichten, Schnitt darunter) und `12-unet.js` (gelerntes Netz, Stapel von Karten).
Kapitel importieren nur aus `../rechnen.js`, `../bild.js`, `../netz.js`, `../gewichte.js`, `../sprache.js` und `../satz.js`: Node lädt sie im Test ohne Browser.

## Leitgedanke: Segmentieren heißt ausschneiden

Alles liegt flach auf einer Schneidematte und wird von oben gesehen. Vier Zeichen, überall gleich:

- **Grauer Druck ist gemessen oder gerechnet.** Bilder, Merkmalskarten, Wahrscheinlichkeiten, Diagrammflächen: immer grau.
- **Farbiges Papier ist entschieden.** Farbe heißt Marke: zu welchem Objekt gehört das Pixel, richtig oder falsch. Sonst keine Farbe, auch nicht zur Zierde.
- **Gestrichelt heißt: Hier wird geschnitten.** Schwellen, Grenzen, Umrisse, über die noch entschieden wird.
- **Gelb (`'frage'`) ist die Stelle, auf die man gerade zeigt**, samt dem Weg ihrer Zahlen. Nie für Objekte.

Dazu:

- **Alles rechnet wirklich.** Jedes Ergebnis folgt live aus `rechnen.js` oder den gelernten Netzen in `netz.js`. Ist etwas vereinfacht oder viel kleiner als das Vorbild, steht das in `abb` oder `grenze`.
- **Pixel bleiben Pixel.** Bilder nie schräg, nie weichgezeichnet, immer groß genug, um einzelne Pixel zu sehen. Was zum selben Ort gehört, steht genau untereinander oder nebeneinander in gleicher Größe.
- **Höhen sind Papierschichten** (`z.schichten`) oder ein Schnitt (`z.diagramm`), kein Pseudo-3D.
- **Man sieht den Weg** von links nach rechts oder oben nach unten: Eingang, Mechanismus, Entscheidung. Ein Regler ändert sofort etwas Großes.
- **Anfassen geht am Bild.** Wo ein Regler einen Ort meint, kann man auch direkt auf das Bild zeigen (`z.zeig`), wo er eine Grenze meint, an ihr ziehen (`k.griff`).
- Lieber drei große Tafeln als sechs kleine. Leere Matte ist erlaubt, Zierrat nicht.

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
| `demo` | 3 bis 5 Schritte `{text, dauer, p: {regler: ziel}}`, je 5 bis 7 s | Text 125 |
| `quellen` | 1 bis 3 `{titel, url}`, nur geprüfte Adressen | |
| `szene(k, p)` | baut die Zeichnung, gibt `{male(z, t, p), neu?, laufend?}` zurück, siehe unten | |

Regler: `{id, name, min, max, schritt, wert, einheit, stellen?, log?, format?(v)}` oder `{id, name, art: 'wahl', wahl: [[wert, text], ...], wert}`.
Auswahl mit höchstens vier kurzen Texten.

Auszeichnung in allen Texten: `*kursiv*` für Formelzeichen, `**fett**`, `tief_gestellt_`, `hoch^gestellt^`, Brüche `[[a|b]]`. Zeichen wie `*` oder `_` sonst mit `\` schützen.

**Sprache:** Deutsch, du-Form, kurze Sätze, aktive Verben, Dezimalkomma (nutze `fest()` und `zahl()`), Leerzeichen vor Einheiten und %.
Keine Gedankenstriche (weder – noch —), Bereiche mit "bis". Minuszeichen ist `−` (U+2212), Malzeichen `·` und `×`.
Keine Ausrufezeichen, keine Werbesprache, keine rhetorischen Fragen im Fließtext.

## Zwei Sprachen

Deutsch ist die Urfassung. Jeder feste Text steht ein zweites Mal im Block `en: {...}` desselben Kapitels, direkt vor `szene`:
`{ titel, text, formel?, formelText, begriffe, grenze, frage: { text, antworten: [3 Texte], warum }, abb, regler: { id: { name, einheit?, wahl?: { wert: text } } }, aufgabe: { text, lob }, demo: [Text je Schritt], quellen?: [Titel] }`.
Alles, was berechnet oder in der Szene gezeichnet wird (`werte`, `rechnung`, `format`, alles in `male`), ruft `sag('deutsch', 'english')` aus `../sprache.js` auf.
`sag` nie beim Laden des Moduls aufrufen, nur in Funktionen, sonst bleibt die Sprache stehen. Konstante Tabellen halten Paare: `['Luft', 'Air']`, gelesen mit `sag(...NAME[x])`.
Zahlen immer mit `fest()` und `zahl()`: sie schreiben 1,5 oder 1.5. In Zeichenketten mit fest eingetragener Dezimalzahl auch `sag`.
Für Englisch gelten dieselben Längen. Britische Schreibweise (colour, centre, fibre), Anrede "you", kurze Sätze, keine Gedankenstriche, Dezimalpunkt, "20×" statt "20-fach".
Fachwörter wie in der Literatur: threshold, kernel, convolution, padding, receptive field, feature map, skip connection, loss, ground truth, instance segmentation, embedding, prompt, fine-tuning. Im Deutschen die üblichen Wörter (Kernel, Pooling, Faltung, Verlust, Merkmalskarte), englische nur, wo Fachleute sie auch sagen.
`node tests/sprache.mjs [id ...]` sammelt im Browser alle gezeichneten Texte der englischen Fassung und meldet deutsche Reste.

## Matte

1 Einheit = 1 Kästchen der Matte. x nach rechts, y nach unten, Ursprung oben links. Quer ist die Matte **30 x 20** Kästchen groß, hochkant (Handy) **20 x 24**: `z.hoch` sagt, welche gilt, `z.B` und `z.H` die Maße.
Beide Aufteilungen selbst festlegen, zum Beispiel `const a = z.hoch ? { x: 0.6, y: 1.4, b: 9 } : { x: 1, y: 1.5, b: 11.5 }`. Ein Kästchen ist am großen Schirm etwa 27 bis 36 Punkte groß, am Handy 19, quer am Handy 15.
Schrift ist in Bildschirmpunkten angegeben und schrumpft nicht mit: Am Handy braucht derselbe Text also mehr Kästchen (15 Punkte hohe Schrift: rund 0,8 Kästchen Zeilenhöhe, am großen Schirm 0,5). Über jedem Bild mit `titel` 1 Kästchen Platz lassen, unter `unten` ebenso.
Nutze die Fläche: Außen etwa 0,6 Kästchen Rand, nichts darf über die Matte hinausragen oder sich ungewollt überdecken.

## Szene

`szene(k, p)` läuft beim Öffnen und gibt zurück:

- `male(z, t, p)`: zeichnet das ganze Bild neu, von hinten nach vorn. Läuft nach jeder Änderung und bei `laufend` in jedem Bild. Unter 8 ms bleiben: Schweres gehört in eine gemerkte Funktion wie `rechne(p)` in `12-unet.js`.
- `neu(p, id)`, wenn nötig: nach jeder Reglerbewegung (id = null beim Aufbau).
- `laufend: true`: es bewegt sich ständig etwas (`t` = Sekunden seit dem Öffnen). `laufend: 'rechnet'`: auch Messwerte laufen mit. Nur nehmen, wenn Bewegung etwas erklärt. Bei reduzierter Bewegung ist `t` immer 0: Dieses Standbild muss die Aussage schon zeigen.

`k.R` rechnen.js, `k.B` bild.js, `k.N` netz.js, `k.zufall()`, `k.setze(id, wert)` (Leser hat gezeigt oder gezogen, wird auf die Schrittweite gerundet), `k.stelle(id, wert)` (Szene führt einen Regler nach, stört die Vorführung nicht), `k.griff(id, x, y, {richtung: 'x'|'y', proEinheit})` (Ziehgriff, proEinheit = Änderung je Kästchen), `k.weich(name, ziel, dauer)` (Wert, der weich folgt).
Regler runden nach Schrittweite, auch in der Vorführung. `werte`, `rechnung` und `geschafft` müssen auch ohne Szene funktionieren.

## Werkzeuge

Lies `src/papier.js` ganz, über jeder Methode steht, was sie tut. Kurz:

- `f = z.druck(bild, {x, y, b, h?, min, max, titel, unten, ton, gitter})`: grauer Druck, gibt ein Feld zurück mit `f.x, f.y, f.b, f.h, f.s` (Pixelgröße) und `f.mitte(px, py)`, `f.ecke(px, py)`. Das Bild wird auf ganze Bildschirmpunkte je Pixel verkleinert und sitzt mittig im Platz: Für Anschlüsse immer mit dem Feld rechnen, nie mit dem Platz.
- `z.leer(nx, ny, {...})`: leeres Blatt als Unterlage. `z.marken(f, marken, {dx, dy, hebung, deck, farbe, nur, rand})`: farbiges Papier entlang der Pixelkanten. `z.schnitt(f, maske, {laufen, voll, farbe})`: Schnittlinie. `z.loch(f, maske)`: Loch, darunter die Matte. `z.toene(f, (i) => [marke, deckkraft])`: Farbe je Pixel mit Abstufung.
- `z.zahlen(f, bild, (v) => text)`, `z.rahmen(f, px, py, n)` gelber Rahmen, `z.stapel(bilder, {x, y, b, dx, dy})`, `z.schichten(bild, {stufen, von, bis, ...})` Höhen als Papierschichten.
- `d = z.diagramm({x, y, b, h, titel, wx, wy, nx, ny, mx, my, log})` mit `d.kurve, d.flaeche, d.balken, d.senkrecht, d.waagrecht, d.punkt, d.text, d.X, d.Y`.
- `z.linie, z.pfeil(a, b, {bogen}), z.text, z.absatz, z.schild(text, x, y, {zu}), z.legende, z.rechteck, z.kreis, z.stueck`.
- `z.zeig(f, (px, py) => {...})` macht ein Feld anklickbar und ziehbar, `z.zeigFrei(x, y, b, h, fn)` eine beliebige Fläche.
- Farben: Zahl 1 bis 8 für Objekte, `'treffer'`, `'falschpositiv'`, `'falschnegativ'`, `'objekt'`, `'frage'`, `'tinte'`, `'papier'`, `'karton'`, `'blass'`, `'linie'`. Auf der Matte ist Schrift weiß (`'papier'`), auf Papier `'tinte'`. Drucke und Papier bleiben auf der schwarzen Mattenseite weiß.
- Umrisse und Schichten werden je Datenfeld `d` gemerkt: Für ein neues Ergebnis ein neues Feld anlegen, nie ein altes überschreiben.
- `import { NETZE } from '../gewichte.js'`: gelernte Netze, `entpacke(NETZE.skip)` und `unet(bild, w)` aus `../netz.js`; `skip` und `ohne` sind dasselbe U-Net mit und ohne Seitenverbindungen, `klick` mit `kodiere` und `dekodiere` macht aus einem Klick drei Masken, `maske` mit `autoencoder` ergänzt verdeckte Kacheln und gibt Merkmale und Aufmerksamkeit zurück.

## Prüfen

```
KAPITEL=<id> node --test tests/kapitel.test.mjs
node tests/sprache.mjs <id>
node tests/schrift.mjs <id>          # alle Größen: Schrift ab 12 Punkten, nichts außerhalb, nichts übereinander
node tests/bild.mjs <id> <zielordner> [--gross|--breit|--handy|--quer|--mittel] [--schwarz] [--en] [--setze=regler:wert,regler:wert] [--demo=sekunden] [--antwort=0] [--zeit=sekunden] [--name=zusatz]
```
Das Bild wirklich ansehen: groß, `--handy`, `--quer`, `--schwarz`, `--en`, dazu beide Enden der Regler und das Ende jedes Vorführschritts.

Tempo: Weiche Schatten auf großen Flächen sind das Teuerste. Große farbige Flächen mit `hebung: 0` zeichnen und nur kleine Stücke anheben.
