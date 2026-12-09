import { diffArrays } from 'diff';
export const vowels = ['ㄚ', 'ㄛ', 'ㄜ', 'ㄟ', 'ㄧ'] as const;
export type Vowel = typeof vowels[number];
export type Cell = { char: string; vowel: Vowel | null };
export type Song = { id: string; title: string; lines: Cell[][]; updatedAt: string };
export const isHan = (s: string) => /^\p{Script=Han}$/u.test(s);
export const textOf = (song: Song) => song.lines.map(line => line.map(c => c.char).join('')).join('\n');
export function reconcile(old: Cell[][], text: string): Cell[][] {
  const previous = old.flatMap((line, i) => i ? [{ char: '\n', vowel: null }, ...line] : line);
  const next = Array.from(text.replace(/\r\n?/g, '\n'));
  let index = 0;
  const result: Cell[] = [];
  for (const part of diffArrays(previous.map(c => c.char), next)) {
    if (part.removed) index += part.value.length;
    else if (part.added) result.push(...part.value.map(char => ({ char, vowel: null })));
    else for (const char of part.value) result.push({ char, vowel: previous[index++].vowel });
  }
  const lines: Cell[][] = [[]];
  for (const cell of result) cell.char === '\n' ? lines.push([]) : lines.at(-1)!.push(cell);
  return lines;
}
export function parseBackup(raw: string): Song[] {
  const data = JSON.parse(raw);
  if (data?.version !== 1 || !Array.isArray(data.songs) || data.songs.length > 1000) throw new Error('備份格式不正確，請選擇由本工具匯出的 JSON。');
  for (const song of data.songs) {
    if (!song || typeof song.id !== 'string' || typeof song.title !== 'string' || !song.title.trim() || song.title.length > 200 || typeof song.updatedAt !== 'string' || !Number.isFinite(Date.parse(song.updatedAt)) || !Array.isArray(song.lines) || song.lines.length > 10000) throw new Error('備份中的歌曲資料不完整。');
    let count = 0;
    for (const line of song.lines) {
      if (!Array.isArray(line)) throw new Error('歌詞格式不正確。');
      for (const cell of line) {
        if (!cell || typeof cell.char !== 'string' || Array.from(cell.char).length !== 1 || /[\r\n]/.test(cell.char) || !(cell.vowel === null || vowels.includes(cell.vowel)) || (!isHan(cell.char) && cell.vowel !== null)) throw new Error('歌詞或母音格式不正確。');
        count++;
      }
    }
    if (count > 20000) throw new Error('單首歌詞不可超過 20,000 字。');
  }
  return data.songs;
}
export const backup = (songs: Song[]) => JSON.stringify({ version: 1, songs }, null, 2);
