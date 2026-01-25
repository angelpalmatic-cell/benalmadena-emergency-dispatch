
// SW v3.0 - Emergencias Benalmádena
// Proceso de Alerta de Nivel Operativo

self.addEventListener('install', (e) => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(clients.claim()));

self.addEventListener('push', (event) => {
    console.log('SW: Push recibido');

    let title = '🚨 EMERGENCIA';
    let body = 'Aviso de evacuación o intervención.';

    try {
        if (event.data) {
            const data = event.data.json();
            title = data.title || title;
            body = data.body || body;
        }
    } catch (e) {
        body = event.data ? event.data.text() : body;
    }

    const options = {
        body: body,
        icon: '/vite.svg',
        badge: '/vite.svg',
        vibrate: [500, 110, 500, 110, 450, 110, 200, 110, 170, 40, 450, 110, 200, 110, 170, 40, 500],
        tag: 'emergency-alert',
        renotify: true,
        data: { url: '/' },
        actions: [{ action: 'open', title: 'VER EMERGENCIA' }]
    };

    event.waitUntil(
        self.registration.showNotification(title, options)
    );
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    event.waitUntil(
        clients.matchAll({ type: 'window' }).then((clientList) => {
            if (clientList.length > 0) return clientList[0].focus();
            return clients.openWindow('/');
        })
    );
});
