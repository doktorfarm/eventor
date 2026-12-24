import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { loadSavedLang } from './lib/i18n';

void loadSavedLang().then(() => createRoot(document.getElementById('root')!).render(<App />));
