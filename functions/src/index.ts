import * as admin from 'firebase-admin';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import axios from 'axios';

admin.initializeApp();

const ONESIGNAL_APP_ID  = 'ca81eb0c-e1e0-427f-bb87-72e388d272c7';
const ONESIGNAL_API_KEY = 'os_v2_app_zka6wdhb4bbh7o4holryrutsy546etrdz5wux3fzavtxr57qae5rnowo3mkevawpntga4mehtzp6g37amcavmrbwn34yayjaovwybxq';

export const taskDueSoonNotification = onSchedule('every 5 minutes', async () => {
  const db  = admin.firestore();
  const now = Date.now();

  const from = new Date(now + 55 * 60 * 1000).toISOString();
  const to   = new Date(now + 65 * 60 * 1000).toISOString();

  const snapshot = await db.collection('tasks')
    .where('completed', '==', false)
    .where('dueDate',   '>=', from)
    .where('dueDate',   '<=', to)
    .get();

  if (snapshot.empty) {
    console.log('Немає завдань для нагадування');
    return;
  }

  const promises = snapshot.docs.map(async (docSnap) => {
    const task   = docSnap.data();
    const userId = task['userId'];

    const userDoc = await db.collection('users').doc(userId).get();
    if (!userDoc.exists) return;

    const userData = userDoc.data();
    const playerId = userData?.['oneSignalPlayerId'];
    if (!playerId) return;

    const dueTime = new Date(task['dueDate']).toLocaleTimeString('uk-UA', {
      hour: '2-digit', minute: '2-digit'
    });

    await axios.post(
      'https://onesignal.com/api/v1/notifications',
      {
        app_id:             ONESIGNAL_APP_ID,
        include_player_ids: [playerId],
        headings: { uk: '⏰ Нагадування', en: '⏰ Reminder' },
        contents: {
          uk: `Завдання "${task['title']}" закінчується о ${dueTime} (через ~1 год)`,
          en: `Task "${task['title']}" is due at ${dueTime} (~1 hour left)`,
        },
        data: { taskId: docSnap.id },
      },
      {
        headers: {
          'Authorization': `Basic ${ONESIGNAL_API_KEY}`,
          'Content-Type':  'application/json',
        },
      }
    );

    console.log(`Сповіщення надіслано: ${task['title']}`);
  });

  await Promise.all(promises);
});