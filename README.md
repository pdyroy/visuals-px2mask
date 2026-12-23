# Vom Pixel zur Maske / From Pixel to Mask

*[English below](#english)*

Interaktive Einführung in Bildsegmentierung, auf Deutsch und Englisch umschaltbar. 20 Kapitel führen vom Pixel über Schwellwert, Kernel, Gauß,
Kanten und Wasserscheide zu CNN und U-Net und weiter zu promptbaren Modellen und Foundation Models.

Der Leitgedanke ist auch der Stil: Segmentieren heißt ausschneiden. Alles liegt flach auf einer Schneidematte. Grauer Druck ist gemessen oder gerechnet,
farbiges Papier ist entschieden, gestrichelt heißt „hier wird geschnitten“, Gelb ist die Stelle, auf die man zeigt.
Alles rechnet live im Browser: die Filter in `src/rechnen.js`, kleine selbst gelernte Netze in `src/netz.js`.

## Starten

Kein Bauschritt, keine Installation. ES-Module brauchen aber einen Webserver:

```
python3 -m http.server 8080
```

Dann http://localhost:8080 öffnen. Der Ordner lässt sich unverändert auf jeden statischen Webspace legen, auch auf GitHub Pages.

## Aufbau

- `src/rechnen.js` Bildrechnung, `src/bild.js` gerechnete Zellbilder mit bekannter Wahrheit, `src/netz.js` kleine Netze; alles ohne Browser testbar
- `src/papier.js` Zeichenwerkzeug für die Matte (Canvas 2D, keine Fremdbibliothek)
- `src/main.js`, `src/ui.js`, `src/satz.js`, `css/matte.css` Ablauf, Bedienung, Schriftsatz, Gestaltung
- `src/sprache.js` Deutsch und Englisch, hier steht auch der Name
- `src/kapitel/` ein Modul je Kapitel, Anleitung in `KAPITEL.md`
- `lernen/` erzeugt die Lernbilder und lernt die Netze (Python mit JAX); zum Benutzen nicht nötig
- `tests/` Tests mit `npm test`, Bildschirmfotos mit `node tests/bild.mjs`, deutsche Reste im Englischen mit `node tests/sprache.mjs`, Bedienung mit `node tests/bewegung.mjs`, Schriftgröße und Überdeckung mit `node tests/schrift.mjs`

## Anregung

Der Aufbau eines Kapitels aus Figur, Aufgabe, Vorhersagefrage und Vorführung ist angeregt durch
[**Every Joule**](https://iamtechartist.com/every-joule/) von **Techartist**. Danke dafür.
Gestaltung, Code, Texte und Zeichnungen hier sind eigenständig. Es besteht keine Verbindung zu Techartist, und das Projekt wurde dort weder geprüft noch empfohlen.

## Lizenzen

| Was | Lizenz |
|---|---|
| Programmcode (`src/`, `css/`, `tests/`, `lernen/`, `index.html`) und gelernte Gewichte | [MIT](LICENSE) |
| Texte, Aufgaben und Zeichnungen, auch wo sie in `src/kapitel/` im Code stehen, dazu `KAPITEL.md` | [CC BY 4.0](LICENSE-CONTENT.txt) |
| STIX Two, Atkinson Hyperlegible Next und Londrina Solid in `fonts/` | SIL Open Font License 1.1, siehe `fonts/` |

Nennung bei Weiterverwendung der Inhalte, zum Beispiel: „Vom Pixel zur Maske“ von pdyroy, CC BY 4.0, mit Link auf dieses Repository.

## English

**From Pixel to Mask** is an interactive introduction to image segmentation, in German and English. 20 chapters lead from the pixel through
threshold, kernel, Gaussian, edges and watershed to CNN and U-Net, and on to promptable and foundation models.

The idea is also the look: segmenting means cutting out. Everything lies flat on a cutting mat. Grey print was measured or computed, coloured paper was decided,
dashed lines are where the cut goes, yellow is the spot you point at. Everything is computed live in the browser, including small networks trained for this project.

There is no build step and no dependency: run `python3 -m http.server 8080` and open http://localhost:8080. Switch the language with EN/DE or add `?lang=en`.

The mix of figure, challenge and prediction question was inspired by [Every Joule](https://iamtechartist.com/every-joule/) by Techartist.
Design, code, text and drawings here are independent work; the author is not affiliated with this project. Code is [MIT](LICENSE), text and drawings are [CC BY 4.0](LICENSE-CONTENT.txt).
