// Moduły obliczeniowe udostępnione skryptom klasycznym aplikacji
import * as S from './lib/samplesize.mjs';
import * as V from './lib/variables.mjs';
import * as P from './lib/sap.mjs';
import * as T from './lib/stats.mjs';
import * as D from './lib/dataset.mjs';
window.SampleSize = S; window.PWVars = V; window.PWSap = P; window.PWStats = T; window.PWData = D;
window.dispatchEvent(new Event('samplesize-ready'));
window.dispatchEvent(new Event('pwlib-ready'));
