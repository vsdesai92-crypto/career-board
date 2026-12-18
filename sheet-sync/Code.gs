/**
 * Career board -> Google Sheet sync. Paste into Extensions > Apps Script of a new Google Sheet.
 * The site POSTs {token, type, payload} a moment after each change; this script rewrites one tab per type.
 * Setup steps: sheet-sync/README.md.
 */
var TABS = {
  kanban: {name: 'Kanban', cols: ['id', 'col', 'title', 'label', 'due', 'star', 'notes'], list: 'cards'},
  jobs:   {name: 'Jobs',   cols: ['id', 'status', 'company', 'title', 'category', 'location', 'url'], list: 'jobs'},
  people: {name: 'People', cols: ['id', 'name', 'firm', 'title', 'rel', 'stage', 'last', 'next', 'link', 'role', 'notes'], list: 'people'}
};

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Career sync')
    .addItem('Show token', 'showToken')
    .addItem('Make a new token', 'newToken')
    .addToUi();
}

function token_() {
  var p = PropertiesService.getScriptProperties(), t = p.getProperty('TOKEN');
  if (!t) { t = Utilities.getUuid(); p.setProperty('TOKEN', t); }
  return t;
}
function showToken() { SpreadsheetApp.getUi().alert('Paste this into the site\'s Sheet sync box:\n\n' + token_()); }
function newToken() {
  PropertiesService.getScriptProperties().setProperty('TOKEN', Utilities.getUuid());
  SpreadsheetApp.getUi().alert('New token made. The old one no longer works. Paste this into the site on each device:\n\n' + token_());
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function doGet(e) {
  var ok = e && e.parameter && e.parameter.token === token_();
  return json_(e && e.parameter && e.parameter.action === 'ping' ? {ok: ok} : {ok: false, error: 'unknown action'});
}

function doPost(e) {
  var body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({ok: false, error: 'bad json'}); }
  if (!body || body.token !== token_()) return json_({ok: false, error: 'bad token'});
  var tab = TABS[body.type];
  if (!tab) return json_({ok: false, error: 'unknown type'});
  var rows = ((body.payload || {})[tab.list] || []).map(function (r) {
    return tab.cols.map(function (c) { var v = r[c]; return v == null ? '' : (typeof v === 'object' ? JSON.stringify(v) : v); });
  });
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName(tab.name) || ss.insertSheet(tab.name);
    sh.clearContents();
    sh.getRange(1, 1, 1, tab.cols.length).setValues([tab.cols]).setFontWeight('bold');
    if (rows.length) sh.getRange(2, 1, rows.length, tab.cols.length).setValues(rows);
    sh.setFrozenRows(1);
    sh.getRange(1, tab.cols.length + 2).setValue('Synced ' + new Date().toISOString());
  } finally { lock.releaseLock(); }
  return json_({ok: true, rows: rows.length});
}
