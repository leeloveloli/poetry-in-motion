import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, writeFileSync, readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {runInNewContext} from 'node:vm';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {catalog,parsePoem,parseBook} from './catalog.mjs';

test('诗文中保留分阕，原文和其他说明分开显示',()=>{
  const poem=parsePoem('# 一剪梅\n\n宋·李清照\n\n## 原文\n\n红藕香残玉簟秋。\n\n花自飘零水自流。\n\n> 选句\n\n## 互动作品\n\n课堂练习','一剪梅');
  assert.equal(poem.verse,'红藕香残玉簟秋。\n\n花自飘零水自流。');
  assert.equal(poem.note,'选句');
});
test('跨册共用一首诗，同册不重复，投稿只需放入独立网页',()=>{
  const root=mkdtempSync(join(tmpdir(),'poetry-check-'));
  const path=join(root,'古诗','相思');
  mkdirSync(path,{recursive:true});
  mkdirSync(join(root,'目录'));
  writeFileSync(join(path,'README.md'),'# 相思\n\n唐·王维\n\n## 原文\n\n红豆生南国，春来发几枝？  \n愿君多采撷，此物最相思。');
  for (const f of ['南国.html','红豆.html']) writeFileSync(join(path,f),'<html><title>相思</title></html>');
  const link='1. [相思](../古诗/相思/) · 唐·王维';
  const book='# 诗词选读\n\n## 上册\n\n'+link+'\n\n## 下册\n\n'+link;
  writeFileSync(join(root,'目录','选读.md'),book);
  const {poems,books}=catalog(root);
  assert.equal(poems.length,1);
  assert.equal(poems[0].works.length,2);
  assert.deepEqual(books[0].terms.map(t=>t.titles),[['相思'],['相思']]);
  const ids=new Map([['相思',poems[0]]]);
  assert.throws(()=>parseBook(book+'\n'+link,ids,'选读'),/重复/);
  assert.throws(()=>parseBook(book.replace('古诗/相思','古诗/春晓'),ids,'选读'),/文件夹链接/);
});
test('课标目录保留全部 75 篇，教材版次和诗名均可独立检索',()=>{
  const {poems,books}=catalog('.');
  const byTitle=name=>books.find(x=>x.title===name).terms;
  const standard=byTitle('课标推荐').flatMap(t=>t.titles);
  assert.equal(new Set(standard).size,75);
  const old=byTitle('统编版');
  assert.equal(old.length,12);
  const titles=new Set(old.flatMap(t=>t.titles));
  assert.ok(titles.size>=112 && standard.every(t=>titles.has(t)));
  assert.ok(old.find(t=>t.label==='六年级下册').titles.includes('江上渔者'));
  assert.ok(byTitle('统编修订版').find(t=>t.label==='二年级下册').titles.includes('江上渔者'));
  assert.ok(poems.find(p=>p.name==='逢雪宿芙蓉山主人').works.includes('逢雪宿芙蓉山主人.html'));
  const sample=readFileSync('古诗/逢雪宿芙蓉山主人/逢雪宿芙蓉山主人.html','utf8');
  assert.ok(sample.includes(readFileSync('LICENSE','utf8').trim()) && sample.includes('three.js authors'), '请在示例源码目录重新打包，保留项目和 Three.js 许可');
});

test('分享保留选定分册，旧链接按诗名定位',()=>{
  const source=stripTypeScriptTypes(readFileSync('web/links.ts','utf8'));
  const {shareLink, bookPosition}=runInNewContext(source+'\n;({shareLink, bookPosition})');
  const {books}=catalog('.');
  const open=hash=>{
    const [,name,edition,volume]=hash.split('/');
    const {bookIndex,termIndex}=bookPosition(books,name,edition,volume);
    return [books[bookIndex].title,books[bookIndex].terms[termIndex].label,decodeURIComponent(name)];
  };
  const before='统编版', revised='统编修订版';
  const poem='江上渔者';
  assert.deepEqual(open(shareLink('books',poem,revised,'二年级下册')),[revised,'二年级下册',poem]);
  assert.deepEqual(open(shareLink('books','',before,'五年级上册')),[before,'五年级上册','']);
  assert.deepEqual(open('#books/'+encodeURIComponent(poem)),[before,'六年级下册',poem]);
});
