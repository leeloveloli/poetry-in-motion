import {readFileSync} from 'node:fs';

export function classroomPage(data, revision) {
  const template = readFileSync('web/index.html','utf8');
  const suffix = revision ? '?v='+encodeURIComponent(revision) : '';
  const json = JSON.stringify(data).replaceAll('<','\\u003c');
  return template.replaceAll('{{revision}}',suffix).replace('<!--POEMS-->', () => json);
}
