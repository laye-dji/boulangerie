/// <reference types="vite/client" />

// ═══════════════════════════════════════════════════════════
// PWA — Événements d'installation
// ═══════════════════════════════════════════════════════════

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

interface WindowEventMap {
  beforeinstallprompt: BeforeInstallPromptEvent;
  appinstalled: Event;
}

// ═══════════════════════════════════════════════════════════
// Web Component <pwa-install> (pour TypeScript)
// ═══════════════════════════════════════════════════════════

declare namespace JSX {
  interface IntrinsicElements {
    'pwa-install': React.DetailedHTMLProps<
      React.HTMLAttributes<HTMLElement> & {
        'manifest-url'?: string;
        'manifest-id'?: string;
        'name'?: string;
        'description'?: string;
        'icon'?: string;
        'install-description'?: string;
        'manual-apple'?: string;
        'manual-chrome'?: string;
        'disable-chrome'?: string;
        'disable-close'?: string;
        'use-local-storage'?: string;
        'manual-how-to'?: string;
        'disable-android-fallback'?: string;
        'disable-screenshots'?: string;
        'disable-screenshots-apple'?: string;
        'disable-screenshots-chrome'?: string;
        'styles'?: string;
      },
      HTMLElement
    >;
  }
}