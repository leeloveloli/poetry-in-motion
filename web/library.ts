type Poem = {name: string; byline: string; verse: string; note: string; works: string[]}
const get = (id: string) => document.getElementById(id)!
const {poems, books}: {poems: Poem[]; books: Book[]} = JSON.parse(get('data').textContent!)
const poemsByName = new Map(poems.map(p => [p.name, p]))
const resultList = get('results')
const query = get('query') as HTMLInputElement
const version = get('version') as HTMLSelectElement
const term = get('term') as HTMLSelectElement
const cover = get('cover') as HTMLAnchorElement
const sample = '逢雪宿芙蓉山主人'
const repo = 'https://github.com/leeloveloli/poetry-in-motion'
let selected = sample
let mode = ''
let matches: Poem[] = []

function archiveLink(text: string, href: string) {
  const link = document.createElement('a')
  link.textContent = text
  link.href = href
  return link
}

function readPoem(poem: Poem) {
  selected = poem.name
  for (const row of resultList.querySelectorAll('a')) {
    if (row.dataset.name === selected) row.setAttribute('aria-current','true')
    else row.removeAttribute('aria-current')
  }
  const folder = '古诗/'+encodeURIComponent(selected)+'/'
  get('title').textContent = selected
  get('author').textContent = poem.byline
  get('verse').textContent = poem.verse
  get('note').textContent = poem.note
  const links = get('actions')
  links.replaceChildren()
  cover.hidden = selected !== sample
  cover.href = folder+encodeURIComponent(sample)+'.html'
  for (const file of poem.works) {
    const url = folder+encodeURIComponent(file)
    const play = archiveLink('▶  '+(poem.works.length === 1 ? '打开互动作品' : file.replace(/\.html$/i,'')),url)
    play.className='play'
    const save = archiveLink('下载离线网页',url)
    save.download = file
    links.append(play,save)
  }
  if (!poem.works.length) links.append(archiveLink('为这首诗投稿 ↗',repo+'/blob/main/CONTRIBUTING.md'))
  get('shelf').textContent = books.flatMap(book=>book.terms.filter(t=>t.titles.includes(selected))
    .map(t=>book.title+' · '+t.label)).join('\n') || '拓展阅读'
  get('folder').setAttribute('href',repo+'/tree/main/'+folder)
  document.title = selected+' · 走进古诗里'
}

function linkTo(name = '') {
  return shareLink(mode, name, version.value, term.value)
}

function refresh() {
  const book = books[version.selectedIndex]
  const order = book.terms[term.selectedIndex]
  const list = mode === 'books' ? order.titles.map(n=>poemsByName.get(n)!) : poems
  const clean = (s: string) => s.replace(/[\p{P}\s]/gu,'')
  const needle = clean(query.value)
  matches = list.filter(p => {
    if (mode === 'open' && p.works.length) return false
    if (mode === 'done' && !p.works.length) return false
    return clean(p.name+p.byline+p.verse).includes(needle)
  })
  get('count').textContent = matches.length ? matches.length+' 首 · '+(mode==='books'?'按目录顺序':'按拼音顺序') : '没有找到，试试诗人或诗句。'
  resultList.replaceChildren()
  resultList.scrollTop = 0
  for (const entry of matches) {
    const row = archiveLink('', linkTo(entry.name))
    row.dataset.name = entry.name
    const title = document.createElement('strong')
    title.textContent = entry.name
    const preview = document.createElement('small')
    preview.textContent = entry.byline+'　'+entry.verse.split(/[，。！？]/)[0]
    if (entry.works.length) {
      const label = document.createElement('em')
      label.textContent='可演示'
      row.append(label)
    }
    row.append(title,preview)
    row.onclick = () => {
      if (location.hash===row.hash) showEntry(entry)
    }
    resultList.append(row)
  }
  get('reader').hidden = !matches.length
  if (matches.length) readPoem(matches.find(p=>p.name===selected) ?? matches[0])
}

function showEntry(entry: Poem) {
  readPoem(entry)
  if (matchMedia('(max-width:780px)').matches) get('reader').scrollIntoView({block:'start'})
  else window.scrollTo(0,0)
}

function loadTerms() {
  term.replaceChildren(...books[version.selectedIndex].terms.map(t=>new Option(t.label)))
}

function route() {
  const [key,name,edition,volume] = location.hash.slice(1).split('/')
  const next = ['books','open','done'].includes(key) ? key : 'titles'
  let changed = false
  const position = next==='books' && (name || volume) && bookPosition(books, name, edition, volume)
  if (position && (position.bookIndex!==version.selectedIndex || position.termIndex!==term.selectedIndex)) {
    version.selectedIndex=position.bookIndex
    loadTerms()
    term.selectedIndex=position.termIndex
    changed=true
  }
  if (mode!==next || !name || changed) {
    mode=next
    query.value=''
    get('filters').hidden = mode!=='books'
    for (const tab of document.querySelectorAll<HTMLAnchorElement>('.tabs a')) {
      if (tab.hash==='#'+mode) tab.setAttribute('aria-current','page')
      else tab.removeAttribute('aria-current')
    }
    selected=mode==='titles'?sample:''
    refresh()
  }
  if (name) {
    const poem=poems.find(p=>encodeURIComponent(p.name)===name)
    if (poem && !matches.includes(poem)) {
      query.value=''
      refresh()
    }
    if (poem && matches.includes(poem)) showEntry(poem)
  }
}

for (const book of books) version.add(new Option(book.title))
version.value=defaultEdition
loadTerms()
function changeBook(){
  selected=''
  query.value=''
  history.replaceState(null,'',linkTo())
  refresh()
}
version.onchange=()=>{loadTerms();changeBook()}
term.onchange=changeBook
query.oninput=()=>{
  refresh()
  history.replaceState(null,'',linkTo(matches.length ? selected : ''))
}
window.onhashchange=route
route()
