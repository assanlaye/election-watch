import { ScrollViewStyleReset } from "expo-router/html";
import type { PropsWithChildren } from "react";

/**
 * Web-only root HTML for static export.
 * Links the PWA manifest and registers the service worker so Chrome can
 * treat the site as installable.
 */
export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover, shrink-to-fit=no"
        />
        <meta name="theme-color" content="#162B5A" />
        <meta name="application-name" content="Election Watch" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        {/* black-translucent: header paints edge-to-edge under the status bar
            (WhatsApp/FB style). Chrome must pad with safe-area-inset-top —
            never hide the status bar without that padding. */}
        <meta
          name="apple-mobile-web-app-status-bar-style"
          content="black-translucent"
        />
        <meta name="apple-mobile-web-app-title" content="Election Watch" />
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" href="/logo192.png" />
        <script dangerouslySetInnerHTML={{ __html: SW_REGISTER }} />
        <ScrollViewStyleReset />
      </head>
      <body>{children}</body>
    </html>
  );
}

const SW_REGISTER = `
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    var host = window.location.hostname;
    // Expo/Metro dev has no /sw.js — only register on the deployed PWA host.
    if (host === 'localhost' || host === '127.0.0.1') return;
    navigator.serviceWorker.register('/sw.js').then(function (registration) {
      console.log('Service Worker registered:', registration.scope);
    }).catch(function (error) {
      console.error('Service Worker registration failed:', error);
    });
  });
}
`;
