import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, writeFileSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {classroomPage} from './page.mjs';
import {catalog} from './catalog.mjs';
import {renderProgress, writeGuide} from './progress.mjs';

test('从空目录到首次投稿和追加版本，任务书与诗名目录同步',()=>{
  const root=mkdtempSync(join(tmpdir(),'poetry-guide-'));
  const folder=join(root,'古诗','鹿柴');
  mkdirSync(join(folder,'草稿'),{recursive:true});
  mkdirSync(join(root,'目录'));
  writeFileSync(join(root,'AI.md'),'# 任务书');
  writeFileSync(join(folder,'README.md'),'# 鹿柴\n\n唐·王维\n\n## 原文\n\n空山不见人，但闻人语响。  \n返景入深林，复照青苔上。\n\n> 读时留意“闻”。');
  const html='<html><title>鹿柴</title><body>青苔</body></html>';
  writeFileSync(join(folder,'草稿','未发布.html'),html);
  const update=()=>{
    writeGuide(root,catalog(root).poems);
    return readFileSync(join(root,'_site','AI.md'),'utf8');
  };
  const before=update();
  assert.match(before,/已完成 0 首，待创作 1 首/);
  assert.ok(before.includes('### 待创作\n\n《鹿柴》') && before.includes('但闻人语响') && before.includes('留意“闻”'));
  writeFileSync(join(folder,'山响.html'),html);
  const first=update();
  assert.match(first,/已完成 1 首，待创作 0 首，互动作品 1 份/);
  assert.ok(first.includes('山响.html') && !first.includes('待创作原文'));
  writeFileSync(join(folder,'返景.html'),html);
  const second=update();
  assert.match(second,/已完成 1 首，待创作 0 首，互动作品 2 份/);
  assert.ok(second.includes('返景.html') && second.includes('山响.html') && !second.includes('未发布'));
  assert.equal(readFileSync(join(root,'AI.md'),'utf8'),'# 任务书');
});

test('在线任务书给每首诗分配唯一状态并附上全部待创作原文',()=>{
  const {poems}=catalog('.');
  const {text}=renderProgress(poems);
  const [completed, rest]=text.split('### 待创作\n\n');
  const [open, originals='']=rest.split('## 待创作原文');
  for (const poem of poems) {
    const title='《'+poem.name+'》';
    assert.equal(completed.includes(title),poem.works.length>0,poem.name);
    assert.equal(open.includes(title),!poem.works.length,poem.name);
    if (!poem.works.length) assert.ok(originals.includes(poem.verse.replaceAll('\n','  \n')),poem.name);
  }
});

test('回访时课堂清单加载本次发布的脚本和样式，离线预览保留本地路径',()=>{
  const data=catalog('.');
  const online=classroomPage(data,'next');
  const local=classroomPage(data);
  for (const file of ['library.js','style.css']) {
    assert.ok(online.includes('"'+file+'?v=next"'),file+' 需要随本次发布刷新');
    assert.ok(local.includes('"'+file+'"'));
  }
});
