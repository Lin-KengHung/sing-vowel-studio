import test from 'node:test';
import assert from 'node:assert/strict';
import { reconcile, parseBackup, backup, isHan, type Song, type Vowel } from './model.ts';
const sample = () => { const lines = reconcile([], '身為一道彩虹'); const v: Vowel[] = ['ㄜ','ㄟ','ㄧ','ㄚ','ㄚ','ㄛ']; lines[0].forEach((c,i) => c.vowel=v[i]); return lines; };
test('example vowels stay paired with characters', () => { const lines=sample(); assert.equal(lines[0].map(c=>c.vowel).join(''), 'ㄜㄟㄧㄚㄚㄛ'); });
test('insertion and replacement retain unchanged annotations',()=>{const lines=reconcile(sample(),'我身為一道虹光'); assert.deepEqual(lines[0].map(c=>c.vowel),[null,'ㄜ','ㄟ','ㄧ','ㄚ','ㄛ',null]);});
test('newlines, whitespace, punctuation and supplementary Han survive',()=>{const lines=reconcile(sample(),'身為\n\n一道 彩虹！𠀀'); assert.equal(lines.length,3);assert.equal(lines[1].length,0);assert.equal(lines[2][0].vowel,'ㄧ');assert.equal(lines[2][2].char,' ');assert.equal(isHan('𠀀'),true);assert.equal(isHan('！'),false);});
test('backup round trips without losing annotations',()=>{const song:Song={id:'test',title:'練習',lines:sample(),updatedAt:new Date().toISOString()};assert.deepEqual(parseBackup(backup([song])),[song]);});
test('reject malformed and invalid vowel backups',()=>{assert.throws(()=>parseBackup('{}'));assert.throws(()=>parseBackup('{'));const song:Song={id:'test',title:'練習',lines:sample(),updatedAt:new Date().toISOString()}; const data=JSON.parse(backup([song]));data.songs[0].lines[0][0].vowel='ㄨ';assert.throws(()=>parseBackup(JSON.stringify(data)));data.songs[0].lines[0][0]={char:'！',vowel:'ㄚ'};assert.throws(()=>parseBackup(JSON.stringify(data)));});
