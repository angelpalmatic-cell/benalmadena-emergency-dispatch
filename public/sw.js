// SW v5.1 - Emergencias Benalmádena (iOS Fix - WakeLock)
// Compatible con iOS 16.4+ (iPhone) y Android

self.addEventListener('install', (e) => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(clients.claim()));

self.addEventListener('push', (event) => {
    let payload = {
        title: '🚨 AVISO DE EMERGENCIA',
        body: 'Nueva incidencia asignada por la Sala de Mando.'
    };

    if (event.data) {
        try {
            const data = event.data.json();
            payload.title = data.title || payload.title;
            payload.body = data.body || payload.body;
        } catch (e) {
            payload.body = event.data.text();
        }
    }

    const options = {
        body: payload.body,
        icon: '/icon-512.png',
        badge: '/icon-512.png',
        vibrate: [500, 200, 500, 200, 500],
        tag: 'emergency-' + Date.now(),
        renotify: true,
        // Eliminado requireInteraction en iOS WebPush puro porque puede causar que algunos payloads silenciosos se bloqueen
        data: { url: '/' }
    };

    event.waitUntil(
        self.registration.showNotification(payload.title, options)
    );
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
            if (clientList.length > 0) return clientList[0].focus();
            return clients.openWindow('/');
        })
    );
});
