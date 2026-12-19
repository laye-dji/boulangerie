import React, { useEffect, useRef, useState } from 'react';

let registered = false;

export default function PwaInstallButton() {
  const [mounted, setMounted] = useState(false);
  const [installed, setInstalled] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // 1. Enregistrer le web component (une seule fois)
    const register = async () => {
      if (!registered) {
        await  import('@danieljaniga/pwa-install');
        // import('@khmyznikov/pwa-install');
        registered = true;
      }
      setMounted(true);
    };
    register();

    // 2. Écouter les événements
    const checkInstalled = () => {
      if (window.matchMedia('(display-mode: standalone)').matches) {
        setInstalled(true);
      }
    };
    checkInstalled();
    window.addEventListener('appinstalled', () => setInstalled(true));

    return () => {
      window.removeEventListener('appinstalled', () => setInstalled(true));
    };
  }, []);

  // 3. Créer l'élément dans le DOM
  useEffect(() => {
    if (!mounted || !containerRef.current || installed) return;

    const el = document.createElement('pwa-install') as any;

    // ─── Configuration ───
    el.setAttribute('manifest-url', '/manifest.webmanifest');
    el.setAttribute('name', 'BoulangerieApp');
    el.setAttribute('description', 'Gestion complète pour boulangeries');
    el.setAttribute('icon', '/icons/icon-192.png');
    el.setAttribute('install-description', 'Installer BoulangerieApp');

    // Comportement
    el.setAttribute('manual-apple', 'true');    // Instructions manuelles iOS
    el.setAttribute('manual-chrome', 'false');  // Chrome gère automatiquement
    el.setAttribute('use-local-storage', 'true'); // Ne réaffiche pas après refus
    el.setAttribute('disable-close', 'false');

    // Personnalisation (Apple template)
    el.setAttribute('styles', JSON.stringify({
      '--tint-color': '#B8461E', // Terracotta BoulangerieApp
    }));

    // Position
    el.style.position = 'fixed';
    el.style.bottom = '20px';
    el.style.right = '20px';
    el.style.zIndex = '998';

    // ─── Événements ───
    el.addEventListener('pwa-install-success-event', (e: any) => {
      console.log('✅ App installée:', e.detail?.message);
    });
    el.addEventListener('pwa-install-fail-event', (e: any) => {
      console.log('❌ Échec:', e.detail?.errorName);
    });
    el.addEventListener('pwa-user-choice-result-event', (e: any) => {
      console.log('👤 Choix:', e.detail?.message);
    });

    containerRef.current.appendChild(el);

    return () => {
      if (containerRef.current && el.parentNode === containerRef.current) {
        containerRef.current.removeChild(el);
      }
    };
  }, [mounted, installed]);

  // Si l'app est déjà installée, on ne montre rien
  if (installed) return null;

  return <div ref={containerRef} />;
}