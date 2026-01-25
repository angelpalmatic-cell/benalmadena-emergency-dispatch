
// Service Worker for Emergencias Benalmádena
// This file handles background notifications and keeps the app ready for alerts.

self.addEventListener('install', (event) => {
    console.log('SW: Installed');
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    console.log('SW: Activated');
});

// Handle Notification Clicks
self.addEventListener('notificationclick', (event) => {
    event.notification.close();

    // Bring the user back to the app
    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
            if (clientList.length > 0) {
                let client = clientList[0];
                for (let i = 0; i < clientList.length; i++) {
                    if (clientList[i].focused) {
                        client = clientList[i];
                    }
                }
                return client.focus();
            }
            return clients.openWindow('/');
        })
    );
});

// We could listen for 'push' events here if we had a push server
self.addEventListener('push', (event) => {
    const data = event.data ? event.data.json() : { title: 'ALERTA DE EMERGENCIA', body: 'Nueva incidencia asignada' };

    const options = {
        body: data.body,
        icon: '/vite.svg',
        badge: '/vite.svg',
        vibrate: [1000, 500, 1000, 500, 1000, 500, 1000, 500, 1000], // 7-sec pattern roughly
        tag: 'emergency-alert',
        renotify: true,
        requireInteraction: true,
        data: { url: '/' }
    };

    event.waitUntil(
        self.registration.showNotification(data.title, options)
    );
});
