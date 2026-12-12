import {copyFileSync, mkdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {catalog} from './catalog.mjs';
import {classroomPage} from './page.mjs';
import {writeGuide} from './progress.mjs';

const data = catalog('.');
const output = '_site';
writeFileSync(join(output,'index.html'),classroomPage(data, process.env.GITHUB_SHA));
copyFileSync('web/style.css',join(output,'style.css'));
copyFileSync('LICENSE',join(output,'LICENSE'));
copyFileSync('古诗/逢雪宿芙蓉山主人/预览.png',join(output,'snow.png'));
for (const {name,works} of data.poems) {
  if (!works.length) continue;
  const dir = join('古诗', name);
  mkdirSync(join(output,dir),{recursive:true});
  for (const work of works) copyFileSync(join(dir,work),join(output,dir,work));
}
console.log(writeGuide('.', data.poems));
for (const book of data.books) console.log(book.title,book.terms.map(t=>t.label+' '+t.titles.length).join('，'));
