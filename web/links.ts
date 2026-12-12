type Book = {title: string; terms: {label: string; titles: string[]}[]}

const defaultEdition = '统编版'

function shareLink(mode: string, name: string, edition: string, volume: string) {
  const parts = [mode, name]
  if (mode === 'books') parts.push(edition, volume)
  return '#'+parts.map(encodeURIComponent).join('/')
}

function bookPosition(books: Book[], name: string, edition?: string, volume?: string) {
  let firstMatch
  for (const [bookIndex, book] of books.entries()) {
    if (edition && encodeURIComponent(book.title) !== edition) continue
    // 首版链接只含诗名，优先定位到默认教材。
    const termIndex = book.terms.findIndex(t => volume
      ? encodeURIComponent(t.label) === volume
      : name && t.titles.some(title => encodeURIComponent(title) === name))
    if (termIndex < 0) continue
    if (edition || book.title === defaultEdition) return {bookIndex, termIndex}
    firstMatch ??= {bookIndex, termIndex}
  }
  return firstMatch
}
