self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clients => {
    const admin = clients.find(client => new URL(client.url).pathname.startsWith('/admin'));
    return admin ? admin.focus() : self.clients.openWindow('/admin/');
  }));
});
