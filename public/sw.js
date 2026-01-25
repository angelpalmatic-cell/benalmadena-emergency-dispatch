
// Service Worker for Emergencias Benalmádena v2.0
// This is the core engine for background alerts.

self.addEventListener('install', (event) => {
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(clients.claim());
});

// Handle Notification Clicks
self.addEventListener('notificationclick', (event) => {
    event.notification.close();

    // Bring the user back to the app immediately
    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
            // If a window is already open, focus it
            if (clientList.length > 0) {
                let client = clientList[0];
                for (let i = 0; i < clientList.length; i++) {
                    if (clientList[i].focused) {
                        client = clientList[i];
                    }
                }
                return client.focus();
            }
            // If no window is open, open the app
            return clients.openWindow('/');
        })
    );
});

// CRITICAL PUSH HANDLER
// This wakes up the device from the cloud
self.addEventListener('push', (event) => {
    let data = { title: '🚨 EMERGENCIA CRÍTICA', body: 'Nueva incidencia asignada. Pulsa para ver.' };

    try {
        if (event.data) {
            data = event.data.json();
        }
    } catch (e) {
        if (event.data) data.body = event.data.text();
    }

    // High Priority Notification Options
    const options = {
        body: data.body,
        icon: '/vite.svg',
        badge: '/vite.svg',
        // Extreme vibration pattern: 2s vibrate, 0.5s pause (Repeated for importance)
        vibrate: [2000, 500, 2000, 500, 2000, 200, 100, 200, 100, 200],
        tag: 'emergency-dispatch',
        renotify: true,
        requireInteraction: true, // IMPORTANT: Stays on screen till dismissed
        silent: false,
        timestamp: Date.now(),
        data: { siren: true }
    };

    event.waitUntil(
        self.registration.showNotification(data.title, options)
    );
});
