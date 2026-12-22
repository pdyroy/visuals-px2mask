// Erkennt deutsche Reste in der englischen Fassung
export const DEUTSCH = /[äöüßÄÖÜ]|(?<![\p{L}])(?:der|das|und|nicht|ist|ein|eine|mit|von|bei|zu|je|auf|Licht|Bild|Linse|Probe|Objektiv|Okular|Tubus|Strahl|Spiegel|Helligkeit|Dichte|Tiefe|Breite|Kontrast|Pixel in der|Schirm|Kanal|Weg|Zeit|Farbstoff|ohne|kein|keine|zwei|Zelle|Kern|Blatt|Welle|Ordnung|Puls|Blende|Ring|genau|hell|dunkel|oben|unten|Kamera|Detektor|Anregung|Gitter|Kristall|Teil|Anteil)(?![\p{L}])/u;
/** Dezimalkomma statt Dezimalpunkt; 12,000 als Tausender ist erlaubt */
export const KOMMA = /\d,\d(?!\d\d(?!\d))/;
