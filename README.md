# Vom Pixel zur Maske / From Pixel to Mask

*[English below](#english)*

Ein 3D-Buch über Bildsegmentierung, auf Deutsch und Englisch umschaltbar. 20 Kapitel führen vom Pixel über Schwellwert, Kernel, Gauß,
Kanten und Wasserscheide zu CNN und U-Net und weiter zu promptbaren Modellen und Foundation Models. Bilder sind grau, nur Entscheidungen haben Farbe.
Alles rechnet live im Browser: die Filter in `src/rechnen.js`, kleine selbst gelernte Netze in `src/netz.js`.

**Stand:** im Aufbau. Fertig sind Buch, Rechenkern und die ersten Kapitel, die übrigen sind Platzhalter.

## Starten

Kein Bauschritt, keine Installation. ES-Module brauchen aber einen Webserver:

```
python3 -m http.server 8080
```

Dann http://localhost:8080 öffnen. Der Ordner lässt sich unverändert auf jeden statischen Webspace legen, auch auf GitHub Pages.

## Aufbau

- `src/rechnen.js` Bildrechnung, `src/bild.js` gerechnete Zellbilder mit bekannter Wahrheit, `src/netz.js` kleine Netze; alles ohne Browser testbar
- `src/bildtafel.js`, `src/farbe.js`, `src/tusche.js` Zeichenwerkzeuge
- `src/buch.js`, `src/seite.js`, `src/satz.js`, `src/ui.js`, `src/main.js` Buch, Druckbild, Bedienung
- `src/sprache.js` Deutsch und Englisch, hier steht auch der Name des Buchs
- `src/kapitel/` ein Modul je Kapitel, Anleitung in `KAPITEL.md`
- `lernen/` erzeugt die Lernbilder und lernt die Netze (Python mit JAX); zum Lesen des Buchs nicht nötig
- `tests/` Tests mit `npm test`, Bildschirmfotos mit `node tests/bild.mjs`, deutsche Reste im Englischen mit `node tests/sprache.mjs`

## Vorbild

Idee und Format (3D-Buch mit Klappe, Vorhersagefrage und Vorführung) stammen von
[**Every Joule**](https://iamtechartist.com/every-joule/) von **Techartist**. Danke dafür.
Code, Texte und Zeichnungen hier sind neu geschrieben. Es besteht keine Verbindung zu Techartist, und das Projekt wurde dort weder geprüft noch empfohlen.
Every Joule selbst ist © 2026 Techartist, die Lizenzen unten geben keine Rechte daran.

## Lizenzen

| Was | Lizenz |
|---|---|
| Programmcode (`src/`, `css/`, `tests/`, `lernen/`, `index.html`) und gelernte Gewichte | [MIT](LICENSE) |
| Texte, Aufgaben und Zeichnungen des Buchs, auch wo sie in `src/kapitel/` im Code stehen, dazu `KAPITEL.md` | [CC BY 4.0](LICENSE-CONTENT.txt) |
| three.js in `vendor/` | MIT, © three.js authors, siehe `vendor/LICENSE-three.txt` |
| STIX Two und Old Standard TT in `fonts/` | SIL Open Font License 1.1, siehe `fonts/` |

Nennung bei Weiterverwendung der Inhalte, zum Beispiel: „Vom Pixel zur Maske“ von pdyroy, CC BY 4.0, mit Link auf dieses Repository.

## English

**From Pixel to Mask** is an interactive 3D book about image segmentation, in German and English. 20 chapters lead from the pixel through
threshold, kernel, Gaussian, edges and watershed to CNN and U-Net, and on to promptable and foundation models. Images are grey, only decisions have colour.
Everything is computed live in the browser, including small networks trained for this book. Work in progress: some chapters are still placeholders.

There is no build step: run `python3 -m http.server 8080` and open http://localhost:8080. Switch the language with EN/DE or add `?lang=en`.

Idea and format come from [Every Joule](https://iamtechartist.com/every-joule/) by Techartist. Code, text and drawings here were written from scratch;
the author is not affiliated with this project. Code is [MIT](LICENSE), text and drawings are [CC BY 4.0](LICENSE-CONTENT.txt).
