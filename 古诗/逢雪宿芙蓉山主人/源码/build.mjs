import {build} from 'esbuild';
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const {outputFiles}=await build({entryPoints:['src/main.js'],bundle:true,format:'iife',minify:true,write:false,legalComments:'none',target:'es2021'});
const html=await readFile('src/index.html','utf8');
const license=await readFile('node_modules/three/LICENSE','utf8');
const script=outputFiles[0].text.replaceAll('</script','<\\/script');
await writeFile('../逢雪宿芙蓉山主人.html',html.replace('/*PAINT*/',()=> '/* Three.js\n'+license+'*/\n'+script));
