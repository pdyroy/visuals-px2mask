// Reihenfolge des Buchs. Jedes Kapitel ist ein eigenes Modul, siehe KAPITEL.md
import titel from './00-titel.js';
import pixel from './01-pixel.js';
import schwelle from './02-schwelle.js';
import faltung from './03-faltung.js';
import gauss from './04-gauss.js';
import kanten from './05-kanten.js';
import morphologie from './06-morphologie.js';
import wasserscheide from './07-wasserscheide.js';
import merkmale from './08-merkmale.js';
import neuron from './09-neuron.js';
import cnn from './10-cnn.js';
import pooling from './11-pooling.js';
import unet from './12-unet.js';
import verlust from './13-verlust.js';
import training from './14-training.js';
import instanzen from './15-instanzen.js';
import attention from './16-attention.js';
import selbstlernen from './17-selbstlernen.js';
import prompt from './18-prompt.js';
import mikroskopie from './19-mikroskopie.js';
import wahl from './20-wahl.js';

export const TEILE = [['Regeln von Hand', 'Rules by hand'], ['Netze, die lernen', 'Networks that learn'], ['Foundation Models', 'Foundation models']];
/** Vorlage für Idee und Format. Der Text dazu steht in sprache.js, keine Verbindung zum Autor behaupten */
export const VORBILD_URL = 'https://iamtechartist.com/every-joule/';
const hand = [pixel, schwelle, faltung, gauss, kanten, morphologie, wasserscheide, merkmale];
const netze = [neuron, cnn, pooling, unet, verlust, training, instanzen];
const gross = [attention, selbstlernen, prompt, mikroskopie, wahl];
export const KAPITEL = [titel, ...hand, ...netze, ...gross];
KAPITEL.forEach((k, i) => { k.nr = i; k.seite = 2 + i * 2; if (i) [k.teil, k.teilEn] = TEILE[i <= hand.length ? 0 : i <= hand.length + netze.length ? 1 : 2]; });
