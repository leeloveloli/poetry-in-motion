import {copyFileSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {catalog} from './catalog.mjs';

const data = catalog('.');
const output = '_site';
const index = readFileSync('web/index.html','utf8');
const json = JSON.stringify(data).replaceAll('<','\\u003c');
writeFileSync(join(output,'index.html'),index.replace('<!--POEMS-->', () => json));
copyFileSync('web/style.css',join(output,'style.css'));
copyFileSync('LICENSE',join(output,'LICENSE'));
copyFileSync('古诗/逢雪宿芙蓉山主人/预览.png',join(output,'snow.png'));
for (const {name,works} of data.poems) {
  if (!works.length) continue;
  const dir = join('古诗', name);
  mkdirSync(join(output,dir),{recursive:true});
  for (const work of works) copyFileSync(join(dir,work),join(output,dir,work));
}
console.log(data.poems.length+' 篇原文，'+data.poems.flatMap(p=>p.works).length+' 份互动作品');
for (const book of data.books) console.log(book.title,book.terms.map(t=>t.label+' '+t.titles.length).join('，'));
