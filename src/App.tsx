import { useEffect, useRef, useState } from 'react';
import { backup, isHan, parseBackup, reconcile, textOf, vowels, type Song, type Vowel } from './model';
const KEY = 'vowel-studio-v1';
function initial(): { songs: Song[]; error: string } {
  try { const raw = localStorage.getItem(KEY); return { songs: raw ? parseBackup(raw) : [], error: '' }; }
  catch { return { songs: [], error: '無法讀取已存資料。為避免覆蓋，請先匯出或檢查瀏覽器儲存設定，再重新整理。' }; }
}
export default function App() {
  const [loaded] = useState(initial);
  const [songs, setSongs] = useState<Song[]>(loaded.songs);
  const [active, setActive] = useState<string | null>(loaded.songs[0]?.id ?? null);
  const [position, setPosition] = useState<[number, number] | null>(null);
  const [practice, setPractice] = useState(false);
  const [onlyVowels, setOnlyVowels] = useState(false);
  const [size, setSize] = useState(32);
  const [error, setError] = useState(loaded.error);
  const [notice, setNotice] = useState('');
  const [editor, setEditor] = useState<{ id: string | null; title: string; text: string } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const song = songs.find(s => s.id === active);
  const positions: [number, number][] = song?.lines.flatMap((line, l) => line.flatMap((c, i) => isHan(c.char) ? [[l, i] as [number, number]] : [])) ?? [];
  const selectedIndex = positions.findIndex(([l, i]) => l === position?.[0] && i === position?.[1]);
  const filled = song?.lines.flat().filter(c => isHan(c.char) && c.vowel).length ?? 0;
  useEffect(() => {
    if (loaded.error) return;
    try { localStorage.setItem(KEY, backup(songs)); setError(''); }
    catch { setError('儲存失敗：內容仍保留在畫面中。請先匯出備份，避免關閉後遺失。'); }
  }, [songs, loaded.error]);
  function move(delta: number) {
    if (!positions.length) return;
    const next = positions[Math.max(0, Math.min(positions.length - 1, selectedIndex < 0 ? 0 : selectedIndex + delta))];
    setPosition(next);
  }
  function assign(vowel: Vowel | null) {
    if (!song || !position || practice || selectedIndex < 0) return;
    const [l, i] = position;
    setSongs(old => old.map(s => s.id !== song.id ? s : { ...s, updatedAt: new Date().toISOString(), lines: s.lines.map((line, li) => li !== l ? line : line.map((c, ci) => ci === i ? { ...c, vowel } : c)) }));
    if (vowel) move(1);
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (editor || practice || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      if (/^[1-5]$/.test(e.key)) { e.preventDefault(); assign(vowels[Number(e.key) - 1]); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); move(1); }
      else if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); assign(null); }
    };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  });
  useEffect(() => { document.querySelector('.cell.selected')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [position]);
  function open(s: Song) { setActive(s.id); setPosition(null); setNotice(''); }
  function saveEditor() {
    if (!editor?.title.trim() || !editor.text.trim()) return;
    const old = songs.find(s => s.id === editor.id);
    const next: Song = { id: old?.id ?? crypto.randomUUID(), title: editor.title.trim(), lines: reconcile(old?.lines ?? [], editor.text), updatedAt: new Date().toISOString() };
    setSongs(all => old ? all.map(s => s.id === old.id ? next : s) : [...all, next]);
    setActive(next.id); setPosition(null); setEditor(null); setPractice(false);
  }
  function exportAll() {
    const url = URL.createObjectURL(new Blob([backup(songs)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = `vowel-studio-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function importFile(f: File | undefined) {
    if (!f) return;
    try {
      if (f.size > 10 * 1024 * 1024) throw new Error('備份不可超過 10 MB。');
      const imported = parseBackup(await f.text()).map(s => ({ ...s, id: crypto.randomUUID(), title: `${s.title}（匯入）`, updatedAt: new Date().toISOString() }));
      setSongs(all => [...all, ...imported]); if (imported.length) open(imported[0]); setNotice(`已匯入 ${imported.length} 首歌曲，原有歌曲未被覆蓋。`);
    } catch (e) { setNotice(e instanceof Error ? e.message : '匯入失敗。'); }
    if (file.current) file.current.value = '';
  }
  return <div className="app">
    <aside className="sidebar">
      <a className="brand" href="#"><span className="brand-icon">♪</span><span>母音練習室<small>VOWEL STUDIO</small></span></a>
      <button className="primary new" onClick={() => setEditor({ id: null, title: '', text: '' })}>＋ 新增歌曲</button>
      <div className="library-label">我的歌詞 <span>{songs.length.toString().padStart(2, '0')}</span></div>
      <nav aria-label="歌曲收藏">{songs.map(s => <button className={`song-item ${s.id === active ? 'active' : ''}`} key={s.id} onClick={() => open(s)}><span className="song-icon">♫</span><span>{s.title}<small>{s.lines.flat().filter(c => c.vowel).length} 個母音已標註</small></span></button>)}</nav>
      {!songs.length && <p className="library-empty">你的第一首練習曲，<br/>從這裡開始。</p>}
      <div className="backup"><div><button onClick={exportAll}>↗ 匯出備份</button><button onClick={() => file.current?.click()}>↙ 匯入</button></div><p>資料只儲存在此瀏覽器。<br/>清除網站資料前，記得匯出備份。</p><input ref={file} type="file" accept=".json,application/json" hidden onChange={e => importFile(e.target.files?.[0])}/></div>
    </aside>
    <main>
      <header><span>讓聲音，回到最簡單的樣子。</span><span className="save-status">{error ? '⚠ 尚未儲存' : '● 自動儲存'}</span></header>
      {error && <div className="alert" role="alert">{error} <button onClick={exportAll}>匯出目前內容</button></div>}
      {notice && <div className="notice" role="status">{notice}<button aria-label="關閉提示" onClick={() => setNotice('')}>×</button></div>}
      {!song ? <section className="empty"><div className="empty-note">ㄚ</div><p className="eyebrow">ONE VOWEL AT A TIME</p><h1>把歌詞，變成聲音的練習。</h1><p>貼上喜歡的歌詞，為每個字選一個母音。<br/>慢慢唱，找到聲音最舒服的位置。</p><button className="primary" onClick={() => setEditor({ id: null, title: '', text: '' })}>＋ 加入第一首歌</button><div className="five-vowels">ㄚ · ㄛ · ㄜ · ㄟ · ㄧ</div></section> : <>
        <section className="song-heading"><div><p className="eyebrow">MY PRACTICE / {practice ? '練唱模式' : '母音編輯'}</p><h1>{song.title}</h1><p className="progress-text">已標註 {filled} / {positions.length} 字 <span>· {filled === positions.length && filled > 0 ? '準備好，開始唱吧' : '每個字，都有自己的聲音'}</span></p></div><div className="song-actions"><button onClick={() => setEditor({ id: song.id, title: song.title, text: textOf(song) })}>編輯歌詞</button><button className="delete" onClick={() => { if (window.confirm(`確定刪除「${song.title}」？此操作無法復原。`)) { const rest = songs.filter(s => s.id !== song.id); setSongs(rest); setActive(rest[0]?.id ?? null); setPosition(null); } }}>刪除</button></div></section>
        <div className="toolbar"><div className="segmented"><button className={!practice ? 'chosen' : ''} onClick={() => setPractice(false)}>標註母音</button><button className={practice ? 'chosen' : ''} onClick={() => setPractice(true)}>♫ 開始練唱</button></div><div className="view-options">{practice && <label><input type="checkbox" checked={onlyVowels} onChange={e => setOnlyVowels(e.target.checked)}/> 只看母音</label>}<label className="size-control">字級 <input aria-label="字體大小" type="range" min="24" max="56" value={size} onChange={e => setSize(Number(e.target.value))}/></label></div></div>
        <section className={`lyrics ${practice ? 'practicing' : ''}`} style={{ '--lyric-size': `${size}px` } as React.CSSProperties} aria-label="歌詞與母音">{song.lines.map((line, l) => <div className="lyric-line" key={l}><span className="line-number">{String(l + 1).padStart(2, '0')}</span><div className="line-cells">{line.map((c, i) => isHan(c.char) ? <button key={i} disabled={practice} className={`cell ${position?.[0] === l && position?.[1] === i && !practice ? 'selected' : ''}`} aria-label={`${c.char}，${c.vowel ?? '尚未標註'}`} onClick={() => setPosition([l, i])}>{!(practice && onlyVowels) && <span className="character">{c.char}</span>}<span className={`vowel ${!c.vowel ? 'unfilled' : ''}`}>{c.vowel ?? '·'}</span></button> : <span className="punctuation" key={i}>{c.char}</span>)}</div></div>)}</section>
        <p className="canvas-hint">{practice ? '放鬆，讓每一個母音自然延伸。' : '點選中文字，再用下方按鍵標註母音。'}</p>
        {!practice && <footer className="keyboard"><div className="keyboard-meta"><span>{position ? <>正在標註 <strong>{song.lines[position[0]]?.[position[1]]?.char}</strong></> : '先點選一個中文字'}</span><span className="keyboard-hint">鍵盤 1–5 快速輸入 · ← → 切換</span></div><div className="keys">{vowels.map((v, i) => <button key={v} disabled={selectedIndex < 0} onClick={() => assign(v)}><span>{v}</span><small>{i + 1}</small></button>)}<div className="navigation"><button disabled={selectedIndex < 0} onClick={() => assign(null)}>清空</button><div><button aria-label="上一字" disabled={!positions.length || selectedIndex === 0} onClick={() => move(-1)}>←</button><button aria-label="下一字" disabled={!positions.length || selectedIndex === positions.length - 1} onClick={() => move(1)}>→</button></div></div></div></footer>}
      </>}
    </main>
    {editor && <div className="modal-backdrop" onClick={e => { if (e.target === e.currentTarget && window.confirm('放棄本次歌詞編輯？')) setEditor(null); }}><form className="modal" role="dialog" aria-modal="true" aria-labelledby="editor-title" onKeyDown={e => { if (e.key === 'Escape' && window.confirm('放棄本次歌詞編輯？')) setEditor(null); }} onSubmit={e => { e.preventDefault(); saveEditor(); }}><div className="modal-heading"><h2 id="editor-title">{editor.id ? '編輯歌詞' : '新增練習曲'}</h2><button type="button" aria-label="關閉編輯" onClick={() => { if (window.confirm('放棄本次歌詞編輯？')) setEditor(null); }}>×</button></div><label>歌名<input autoFocus required maxLength={200} value={editor.title} onChange={e => setEditor({ ...editor, title: e.target.value })} placeholder="為這首練習曲取個名字"/></label><label>歌詞<textarea required maxLength={20000} rows={10} value={editor.text} onChange={e => setEditor({ ...editor, text: e.target.value })} placeholder={'在這裡貼上中文歌詞\n保留分行，讓練習更有節奏。'}/></label><p>每個中文字可填一個母音；標點與空白會保留。{editor.id && '修改後，未變動字元的母音會保留。'}</p><button className="primary" disabled={!editor.title.trim() || !editor.text.trim()} type="submit">儲存歌詞</button></form></div>}
  </div>;
}
