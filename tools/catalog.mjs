import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';

const read = file => readFileSync(file, 'utf8').replaceAll('\r\n', '\n').trim();
const entries = dir => readdirSync(dir, {withFileTypes: true}).sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'));
const fail = (file, why) => { throw new Error(file + ' — ' + why); };

export function parsePoem(raw, name) {
  const [heading, byline, section, ...rest] = raw.split(/\n\s*\n/);
  if (heading !== '# '+name || !byline || section !== '## 原文') {
    fail(name, '请依次写诗名、作者、## 原文，各段之间空一行');
  }
  const stop = rest.findIndex(p => p.startsWith('## '));
  const body = stop === -1 ? rest : rest.slice(0,stop);
  const note = body.filter(p => p.startsWith('> ')).map(p => p.slice(2)).join('\n');
  const verse = body.filter(p => !p.startsWith('> ')).join('\n\n').replace(/ +\n/g, '\n').trim();
  if (!verse || /待补|占位|TODO/.test(verse)) fail(name, '请补全原文并核对版本');
  return {name, byline, verse, note};
}

export function parseBook(raw, ids, file) {
  const [header, ...sections] = raw.split(/^## /m);
  const title = header.match(/^# (.+)/)?.[1];
  if (!title || !sections.length) fail(file, '需要教材名和分册标题');
  const terms = [];
  for (const section of sections) {
    const [label, ...lines] = section.trim().split('\n');
    if (terms.some(t => t.label === label)) fail(file, '分册名重复 '+label);
    const titles = [];
    for (const line of lines.filter(s => s.trim())) {
      const link = line.match(/^(\d+)\. \[([^\]]+)\]\(\.\.\/古诗\/([^/]+)\/\)(?: · (.*))?$/);
      if (!link || link[2] !== link[3] || !ids.has(link[3])) fail(file, '请核对题名和诗名文件夹链接 '+line);
      if (link[4] && link[4] !== ids.get(link[3]).byline) fail(file, '请核对作者 '+line);
      if (titles.includes(link[3])) fail(file, label+'重复收录了'+link[3]);
      titles.push(link[3]);
    }
    if (!titles.length) fail(file, label+'缺少篇目');
    terms.push({label, titles});
  }
  return {title, terms};
}

export function catalog(root) {
  const poems = [];
  const directory = join(root,'古诗');
  for (const item of entries(directory)) {
    if (!item.isDirectory()) continue;
    const name = item.name;
    const folder = join(directory, name);
    const data = parsePoem(read(join(folder,'README.md')), name);
    const works = entries(folder).filter(x => x.isFile() && /\.html$/i.test(x.name)).map(x => {
      const html = read(join(folder, x.name));
      if (!/<html[\s>]/i.test(html) || !/<title[\s>]/i.test(html)) fail(x.name,'请提交带标题的完整 HTML 网页');
      return x.name;
    });
    poems.push({...data,works});
  }
  const ids = new Map(poems.map(p => [p.name,p]));
  const books = entries(join(root,'目录')).filter(x => x.isFile() && x.name !== 'README.md' && x.name.endsWith('.md'))
    .map(x => parseBook(read(join(root,'目录',x.name)), ids, x.name));
  if (new Set(books.map(b => b.title)).size !== books.length) fail('目录', '请在标题中区分不同版本');
  return {poems,books};
}
