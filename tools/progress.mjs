import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {catalog} from './catalog.mjs';

export function renderProgress(poems) {
  const done = poems.filter(p => p.works.length);
  const open = poems.filter(p => !p.works.length);
  const works = done.reduce((total,p) => total + p.works.length, 0);
  const summary = `共 ${poems.length} 首，已完成 ${done.length} 首，待创作 ${open.length} 首，互动作品 ${works} 份。`;
  const sections = [
    '## 创作进度', summary,
    '### 已完成',
    done.map(p => '- 《'+p.name+'》 · '+p.byline+' · '+p.works.map(f => '`'+f+'`').join('、')).join('\n') || '暂无作品。',
    '### 待创作',
    open.map(p => '《'+p.name+'》').join('、') || '全部已有作品。'
  ];
  if (open.length) sections.push('## 待创作原文');
  for (const poem of open) {
    sections.push('### '+poem.name+' · '+poem.byline, poem.verse.replaceAll('\n','  \n'));
    if (poem.note) sections.push('> '+poem.note);
  }
  return {summary, text: sections.join('\n\n')+'\n'};
}

export function writeGuide(root, poems) {
  const instructions = readFileSync(join(root,'AI.md'),'utf8').trimEnd();
  const {summary, text} = renderProgress(poems);
  const output = join(root,'_site');
  mkdirSync(output, {recursive:true});
  writeFileSync(join(output,'AI.md'),instructions+'\n\n'+text);
  return summary;
}

if (import.meta.main) {
  console.log(writeGuide('.', catalog('.').poems));
  console.log('已更新 _site/AI.md');
}
