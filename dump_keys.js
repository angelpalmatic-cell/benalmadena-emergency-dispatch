import webpush from 'web-push'; import fs from 'fs'; fs.writeFileSync('keys.txt', JSON.stringify(webpush.generateVAPIDKeys()));
