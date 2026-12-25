/**
 * Zhamilia Beauty Studio -> Google Sheets.
 * 1. Создайте таблицу, откройте «Расширения → Apps Script» и вставьте этот файл.
 * 2. «Настройки проекта → Свойства скрипта»: добавьте SECRET (длинная случайная строка).
 * 3. «Начать развёртывание → Веб-приложение»: выполнять от вашего имени, доступ «Все».
 * 4. URL и SECRET запишите в .env.local: GOOGLE_SHEETS_WEBHOOK_URL, GOOGLE_SHEETS_SECRET.
 */
const SHEET = 'Заявки';
const HEAD = ['ID заявки', 'Дата создания', 'Имя клиента', 'Телефон', 'Услуга', 'Мастер', 'Дата записи', 'Время', 'Статус', 'Комментарий'];
const KEYS = ['id', 'createdAt', 'name', 'phone', 'service', 'master', 'date', 'time', 'status', 'comment'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const body = JSON.parse(e.postData.contents);
    const secret = PropertiesService.getScriptProperties().getProperty('SECRET');
    if (!secret || body.secret !== secret) return reply({ ok: false, error: 'forbidden' });
    const row = body.row || {};
    if (!/^ZH-\d+$/.test(row.id || '')) return reply({ ok: false, error: 'bad id' });

    lock.waitLock(10000);
    const sheet = getSheet();
    // text format stops a value like "=IMPORTXML(...)" from being run as a formula
    const values = [KEYS.map(function (k) { return String(row[k] == null ? '' : row[k]).slice(0, 1000); })];
    const hit = sheet.getRange('A:A').createTextFinder(row.id).matchEntireCell(true).findNext();
    const at = hit ? hit.getRow() : sheet.getLastRow() + 1;
    sheet.getRange(at, 1, 1, KEYS.length).setNumberFormat('@').setValues(values);
    SpreadsheetApp.flush();
    return reply({ ok: true, updated: Boolean(hit) });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function getSheet() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = book.getSheetByName(SHEET) || book.insertSheet(SHEET);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight('bold').setBackground('#101010').setFontColor('#C5A46D');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function reply(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
