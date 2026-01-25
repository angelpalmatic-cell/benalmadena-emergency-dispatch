
// Service Worker for Emergencias Benalmádena
// This file handles background notifications and keeps the app ready for alerts.

self.addEventListener('install', (event) => {
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(clients.claim());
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

// PUSH EVENT HANDLER
// This wakes up the service worker when the app is closed!
self.addEventListener('push', (event) => {
    let data = { title: '🚨 EMERGENCIA', body: 'Nueva incidencia detectada.' };

    try {
        if (event.data) {
            data = event.data.json();
        }
    } catch (e) {
        console.error('Push data is not JSON:', e);
        if (event.data) data.body = event.data.text();
    }

    const options = {
        body: data.body,
        icon: '/vite.svg',
        badge: '/vite.svg',
        // 7-second vibration pattern: 1.5s vibrate, 0.5s pause, repeated 3.5 times approx
        vibrate: [1500, 500, 1500, 500, 1500, 500, 1000],
        tag: 'emergency-alert',
        renotify: true,
        requireInteraction: true,
        data: { url: '/', siren: true }
    };

    event.waitUntil(
        self.registration.showNotification(data.title, options)
    );
});
