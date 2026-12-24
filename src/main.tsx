import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { UpdateNotice } from './components/UpdateNotice';
import { watchForUpdates } from './lib/appUpdate';
import { loadSavedLang } from './lib/i18n';

watchForUpdates();

void loadSavedLang().then(() => createRoot(document.getElementById('root')!).render(<><App /><UpdateNotice /></>));
