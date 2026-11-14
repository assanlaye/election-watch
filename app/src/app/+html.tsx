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
        {/* Facebook-style: draw under the status bar; time/battery stay visible
            on the header background. App pads once with safe-area-inset-top. */}
        <meta
          name="apple-mobile-web-app-status-bar-style"
          content="black-translucent"
        />
        <meta name="apple-mobile-web-app-title" content="Election Watch" />
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" href="/logo192.png" />
        <script dangerouslySetInnerHTML={{ __html: SW_REGISTER }} />
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html: `
              html, body, #root {
                height: 100%;
                background-color: #ffffff;
              }
              /* Single source of top safe-area for RN-web when JS insets are 0 */
              :root {
                --safe-top: env(safe-area-inset-top, 0px);
              }
            `,
          }}
        />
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

    // Reload only when replacing an existing SW (not first install), so a
    // deploy can't leave the tab on a stale HTML shell → missing JS hash.
    if (navigator.serviceWorker.controller) {
      var refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (refreshing) return;
        refreshing = true;
        window.location.reload();
      });
    }

    navigator.serviceWorker.register('/sw.js').then(function (registration) {
      registration.update();
    }).catch(function (error) {
      console.error('Service Worker registration failed:', error);
    });
  });
}
`;
