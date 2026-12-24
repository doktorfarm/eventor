import React, { useLayoutEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { auth } from '../lib/firebase';
import { t, useLang } from '../lib/i18n';
import type { ModuleId, PublicationDraft } from '../types';

/** What the page in public/workspace may use from this app (see its assets/host.js). */
interface EventorHost {
  user: { uid: string; name: string; email: string };
  getToken: () => Promise<string>;
  openModule: (module: ModuleId) => void;
  addPublication: (draft: PublicationDraft) => void;
}

declare global {
  interface Window {
    eventorHost?: EventorHost;
  }
}

interface WorkspaceModuleProps {
  active: boolean;
  onNavigate: (module: ModuleId) => void;
  onAddPublication: (draft: PublicationDraft) => void;
}

/** Publication Workspace: a separate page in a frame, signed in with this app's account. */
export const WorkspaceModule: React.FC<WorkspaceModuleProps> = ({ active, onNavigate, onAddPublication }) => {
  const lang = useLang();
  const { user, profile } = useAuth();
  const [loaded, setLoaded] = useState(false);

  // Runs before the framed page can load its scripts, so the host is there when they ask.
  useLayoutEffect(() => {
    if (!user) return;
    window.eventorHost = {
      user: {
        uid: user.uid,
        name: profile?.displayName || user.displayName || 'Badacz',
        email: user.email ?? '',
      },
      getToken: async () => (await auth.currentUser?.getIdToken()) ?? '',
      openModule: onNavigate,
      addPublication: onAddPublication,
    };
  });
  useLayoutEffect(() => () => {
    delete window.eventorHost;
  }, []);

  return (
    <section hidden={!active} aria-label="Publication Workspace">
      {lang === 'en' && (
        <p className="px-6 pb-2 text-xs text-slate-500 dark:text-slate-300">
          {t('Publication Workspace jest na razie dostępny tylko po polsku.')}
        </p>
      )}
      <div className="relative h-[calc(100dvh-var(--bar)-var(--tabs))]">
        {!loaded && (
          <p role="status" className="absolute inset-0 grid place-items-center text-sm text-slate-500 dark:text-slate-300">
            <span className="inline-flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              {t('Wczytywanie modułu...')}
            </span>
          </p>
        )}
        <iframe
          src="/workspace/app.html"
          title="Publication Workspace"
          onLoad={() => setLoaded(true)}
          className={`block w-full h-full border-0 transition-opacity duration-200 ${loaded ? 'opacity-100' : 'opacity-0'}`}
        />
      </div>
    </section>
  );
};
