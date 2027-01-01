const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const source = require('../docs/HANS_V0400_SOURCE.json');
const news = require('../docs/HANS_V0390_SOURCE.json');

// Verify both same-version official news and the distinct audited skill payload.
module.exports = function verifySnapshots(audit, skills, balance) {
  const current = audit.mechanicsLatest;
  assert.deepEqual([source.version, source.date, source.newsStatus], ['0.40.0', '2027-01-01', 'snapshot-verified']);
  for (const key of ['version','date','newsStatus','directory','main','soul','manifest','news'])
    assert.deepEqual(current[key], source[key], 'V0.40.0 source mismatch: ' + key);
  assert.deepEqual([news.version, news.date], ['0.39.0','2026-12-30']);
  for (const key of ['version','date','main','soul','manifest'])
    assert.deepEqual(current.previous[key], news[key]);
  assert.equal(balance.checkedAt, source.date);
  assert.equal(balance.releases[0].version, source.version);
  assert.equal(balance.releases[0].notes.length, source.notes);
  assert.equal(balance.releases[1].version, news.version);
  assert.equal(balance.releases[1].notes.length, source.previousNotes);
  assert.equal(skills.reviewedAt, current.date);
  assert.deepEqual(skills.source, {...current.soul, relativeFile:current.soul.file, version:current.version});
  assert.deepEqual(audit.skillHistory.at(-1), audit.skillsSoul);
  assert.equal(audit.skillsSoul.directory, current.directory);

  let legacy = current.previous;
  while (legacy.version !== '0.28.31') legacy = legacy.previous;
  const delta = current.increments.skills;
  assert.deepEqual([delta.id, delta.payload], ['feint_bomb','[jobs,skills]']);
  assert.equal(delta.before, 'a7637c79c736aa733179726a8b9ddd1a8173af811bdf8fcddea8aac324d207c6');
  assert.equal(delta.after, '7a410d471f14e7ec494314c5489081a20ef2d7f3781561bbfabbd160746803fa');
  for (const [snap, meta, hash] of [[legacy,audit.skillHistory.at(-2),delta.before],[current,audit.skillsSoul,delta.after]]) {
    for (const key of ['version','date']) assert.equal(meta[key], snap[key]);
    for (const key of ['file','sha256']) assert.equal(meta[key], snap.soul[key]);
    assert.ok(meta.note.includes(hash));
  }
  const digest = rows => createHash('sha256').update(JSON.stringify([skills.jobs,rows])).digest('hex');
  assert.equal(digest(skills.skills), delta.after);
  assert.equal(skills.skills.find(row=>row.id===delta.id).description, delta.description);
  const original = '在原地留下魅影分身、自己隱身 1.2 秒；之後分身爆炸，炸到周圍所有敵人。';
  assert.equal(digest(skills.skills.map(row=>row.id===delta.id ? {...row,description:original} : row)), delta.before);
  return legacy;
};
