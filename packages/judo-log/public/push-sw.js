// @ts-check
/**
 * 「도장 가는 날」 잠금 화면 알림(질문 알림 2단계). 서비스 워커(sw.js, vite-plugin-pwa generateSW)가 importScripts로 불러온다.
 *
 * 서버(packages/judo-push)는 내용 없는 푸시만 보낸다. 문구는 여기서 기기 안의 값으로 만든다.
 *   IndexedDB `judo-log-sw` / `kv`
 *     - `openQuestionCount` → { count, updatedAt }  (앱이 적는다: src/lib/question-mirror.ts)
 *     - `pushTiming`        → 'day' | 'eve'        (알림을 켤 때·바꿀 때 앱이 적는다)
 *
 * 알림을 누르면 이번 주 화면을 열고 「사범님께 물을 것」을 펼친다(`#/?open=questions`, 열린 창이 있으면 메시지로).
 * 문구는 홈 「도장 가는 날」 카드와 같다(src/lib/dojo-day.ts dojoDayCopy).
 */
(function (/** @type {any} */ sw) {
  var DB = 'judo-log-sw';
  var STORE = 'kv';
  var OPEN_MESSAGE = 'judo-log:open-questions';
  var OPEN_HASH = '#/?open=questions';

  /** @param {string} key @returns {Promise<any>} */
  function readKv(key) {
    return new Promise(function (resolve) {
      try {
        var open = sw.indexedDB.open(DB, 1);
        open.onupgradeneeded = function () {
          if (!open.result.objectStoreNames.contains(STORE)) open.result.createObjectStore(STORE);
        };
        open.onerror = function () {
          resolve(undefined);
        };
        open.onblocked = function () {
          resolve(undefined);
        };
        open.onsuccess = function () {
          var db = open.result;
          try {
            var req = db.transaction(STORE, 'readonly').objectStore(STORE).get(key);
            req.onsuccess = function () {
              db.close();
              resolve(req.result);
            };
            req.onerror = function () {
              db.close();
              resolve(undefined);
            };
          } catch (e) {
            db.close();
            resolve(undefined);
          }
        };
      } catch (e) {
        resolve(undefined);
      }
    });
  }

  /**
   * @param {'day' | 'eve'} timing
   * @param {number} count
   */
  function notificationCopy(timing, count) {
    var day = timing === 'eve' ? '내일' : '오늘';
    if (count > 0) {
      return {
        title: day + ' 도장 가는 날 · 사범님께 물을 것 ' + count + '개',
        body: timing === 'eve' ? '자기 전에 한 번 읽어 봐요' : '가는 길에 한 번 읽어 봐요',
      };
    }
    return { title: day + ' 도장 가는 날이에요', body: '물어볼 것이 생기면 적어 두세요' };
  }

  function showDojoDay() {
    return Promise.all([readKv('pushTiming'), readKv('openQuestionCount')]).then(function (values) {
      var timing = values[0] === 'eve' ? 'eve' : 'day';
      var record = values[1];
      var count = record && typeof record.count === 'number' && record.count > 0 ? Math.floor(record.count) : 0;
      var copy = notificationCopy(timing, count);
      return sw.registration.showNotification(copy.title, {
        body: copy.body,
        tag: 'judo-log-dojo-day',
        icon: new URL('icon-192.png', sw.registration.scope).href,
        badge: new URL('icon-192.png', sw.registration.scope).href,
        lang: 'ko',
        data: { url: new URL(OPEN_HASH, sw.registration.scope).href },
      });
    });
  }

  sw.addEventListener('push', function (/** @type {any} */ event) {
    event.waitUntil(showDojoDay());
  });

  sw.addEventListener('notificationclick', function (/** @type {any} */ event) {
    event.notification.close();
    var scope = sw.registration.scope;
    var target = new URL(OPEN_HASH, scope).href;
    event.waitUntil(
      sw.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (/** @type {any[]} */ list) {
        var client = list.find(function (c) {
          return typeof c.url === 'string' && c.url.indexOf(scope) === 0;
        });
        if (client) {
          client.postMessage({ type: OPEN_MESSAGE });
          return client.focus();
        }
        return sw.clients.openWindow(target);
      }),
    );
  });

  sw.__judoPush = { notificationCopy: notificationCopy };
})(self);
