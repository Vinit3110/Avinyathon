// Dedicated staging sender. Recipients and message text are never accepted from a browser.
function authorize() {
  MailApp.getRemainingDailyQuota();
}

function doPost(e) {
  const respond = status => ContentService.createTextOutput(JSON.stringify({status}))
    .setMimeType(ContentService.MimeType.JSON);
  const lock = LockService.getScriptLock();
  try {
    const props = PropertiesService.getScriptProperties();
    const secret = props.getProperty('MAIL_SECRET');
    const target = props.getProperty('TEST_EMAIL');
    if (!/^[a-f0-9]{64}$/.test(secret || '') || !/^[a-z0-9.]+@gmail\.com$/i.test(target || ''))
      return respond('configuration');
    if (!e.postData || e.postData.contents.length > 1600) return respond('invalid');
    const {payload, signature} = JSON.parse(e.postData.contents);
    if (typeof payload !== 'string' || typeof signature !== 'string') return respond('invalid');
    const expected = Utilities.base64Encode(Utilities.computeHmacSha256Signature(payload,secret));
    if (signature.length !== expected.length) return respond('invalid');
    let mismatch=0;
    for (let i=0;i<expected.length;i++) mismatch |= expected.charCodeAt(i)^signature.charCodeAt(i);
    if (mismatch) return respond('invalid');
    const {id, count, kind, timestamp} = JSON.parse(payload);
    if (!Number.isSafeInteger(timestamp) || Math.abs(Date.now()-timestamp)>180000 ||
        !/^[a-f0-9-]{36}$/.test(id) || ![1,2].includes(count) || !['industry','admin'].includes(kind))
      return respond('invalid');
    if (!lock.tryLock(5000)) return respond('busy');
    const key = 'sent.'+id+'.'+kind;
    if (props.getProperty(key)) return respond('sent');
    if (!MailApp.getRemainingDailyQuota()) return respond('quota');
    const industry=kind==='industry';
    const subject=industry?'Registration received':'New industry registration';
    const heading=industry?'Thank you for submitting your problem statement'+(count===1?'':'s')+'.':
      'A new registration is ready for review in the administrator dashboard.';
    const details = 'Reference: '+id+'\nProblem statements: '+count+'\nTotal fee: '+(count===1?'₹5,000':'₹10,000');
    const next=industry?'Payment verification is pending. Keep this reference and your UTR. Please do not pay again.':
      'Check the transfer against the bank statement before verifying payment.\nhttps://kbt-avinyathon-staging.pages.dev/admin';
    const body=['STAGING TEST · No real payment required','KBT Avinyathon 2027',heading,details,next,'Organizing Committee'].join('\n\n');
    MailApp.sendEmail({name:'KBT Avinyathon 2027',to:target,subject:'[STAGING] '+subject+' · '+id.slice(0,8),body});
    props.setProperty(key,String(Date.now()));
    return respond('sent');
  } catch (_) {
    return respond('failed');
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}
