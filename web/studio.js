const $ = (s) => document.querySelector(s)
const iconPaths = {
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0 M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
  moon: 'M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z',
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  pen: 'M4 20l5-1 12-12-4-4L5 15z M14 6l4 4 M3 21h17',
  script: 'M5 3h10l4 4v14H5z M14 3v6h5 M9 13h6 M9 17h4',
  focus: 'M9 4H4v5 M15 4h5v5 M4 15v5h5 M20 15v5h-5',
  book: 'M12 6q-5-3-10-1v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  film: 'M2 4h20v16H2z M6 4v16 M18 4v16 M2 9h4m-4 6h4m12 0h4m-4-6h4',
  ai: 'M10 3Q10 12 2 13Q10 14 10 22Q11 14 18 13Q11 12 10 3Z M19 2v6 M16 5h6',
  pin: 'M19 10q0 5-7 12Q5 15 5 10a7 7 0 1 1 14 0 M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  branch: 'M6 3a3 3 0 1 0 .1 0 M6 9v8m0 0a3 3 0 1 0 .1 0 M6 17q0-5 6-5t6-4 M18 2a3 3 0 1 0 .1 0',
  down: 'M6 9l6 6 6-6',
  right: 'M9 6l6 6-6 6',
  left: 'M15 6l-6 6 6 6',
  arrow: 'M3 12h17m-6-6 6 6-6 6',
  close: 'M5 5l14 14 M19 5L5 19',
  plus: 'M12 4v16 M4 12h16',
  note: 'M4 3h16v12l-6 6H4z M14 21v-6h6 M8 8h8 M8 12h3',
  time: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 6v6l4 2',
  play: 'M6 3l14 9-14 9z',
  back: 'M21 12H3m6-6-6 6 6 6',
  list: 'M8 6h13M8 12h13M8 18h13 M3 6h1 M3 12h1 M3 18h1',
}
function ico(key) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" class="i"><path d="${iconPaths[key]}"/></svg>`
}
const mark = `<svg class="mark" aria-hidden="true" viewBox="0 0 40 44" fill="currentColor">
<path d="M19 42V24C8 23 3 19 2 11Q12 11 19 21V13C15 9 18 3 20 1Q26 10 21 14V27Q25 16 38 14Q37 25 21 30V42ZM15 32Q3 32 2 23Q12 23 15 32ZM25 37Q27 29 36 29Q34 36 25 37ZM24 15Q24 6 33 4Q33 12 24 15ZM14 13Q6 10 7 4Q14 5 14 13Z"/></svg>`
const brand = `<button onclick="library()" class="brand" title="Projects" aria-label="Projects">${mark}Plotthicket ${ico('down')}</button>`
const routes = ['write', 'storyboard', 'timeline']
const nav = (n, ic, label) =>
  `<a href="#${routes[n]}" class="nav ${view === n ? 'active' : ''}">${ico(ic)}${label}</a>`
const footer = () =>
  `<footer>${btn('library()', 'grid', 'Projects')}${btn('versions()', 'script', 'Drafts')}<span class="mobileTools">${btn('drawer(0)', 'list', 'Scenes')}${btn('drawer(1)', 'book', 'Bible')}</span><span class="storage" role="status"></span><span class="words"></span></footer>`
const btn = (act, ic, txt = '', cl = '', label = txt) =>
  `<button class="${cl}" onclick="${act}" aria-label="${esc(label)}" title="${esc(label)}">${ic ? ico(ic) : ''}${esc(txt)}</button>`
const ai = () => btn('ask()', 'ai', 'Ask AI', 'ask')
const focusBtn = () => btn('toggleFocus()', 'focus', focused ? 'Exit focus' : 'Focus', 'focus')
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
// Older studies stored six scenes as tuples with names repeated in the UI.
// References below are stable array indices. Editing a name never edits free prose.
function migrate(old) {
  const [square, woman, traveller, reunion] = old.facts
  const people = [woman, traveller, ['Employee', 'Character', ''], ['Father', 'Character', '']].map(
    ([name, type, body]) => ({ name, type, body }),
  )
  const places = [{ name: square[0], type: square[1], body: square[2] }]
  const scenes = old.scenes.map(([name, place, time, shots], i) => {
    let location = places.findIndex((p) => p.name === place)
    if (location < 0) location = places.push({ name: place, type: 'Location', body: '' }) - 1
    const cast = i === 0 || i === 5 ? [0, 1] : i === 2 ? [1, 2] : i === 3 ? [1, 3] : [1]
    const beats = shots.map(([name, _, lines]) => ({
      name,
      lines: lines.map(([who, text]) => ({
        speaker: ['Woman', 'Traveller', 'Employee', 'Father'].indexOf(who),
        text,
      })),
    }))
    return {
      name,
      location,
      time,
      cast,
      beats,
      chapter: Math.floor(i / 2),
      notes: old.notes[i],
      type: i === 5 ? reunion[1] : 'Scene',
      body: i === 5 ? reunion[2] : '',
    }
  })
  return {
    version: 2,
    title: 'Mittpunkten',
    chapters: ['Departure', 'A place to stay', 'Fellow passengers'],
    places,
    people,
    scenes,
    timeline: {
      caption: 'Time since the train',
      start: 0,
      end: 5,
      tracks: [
        { person: 1, time: 'One night' },
        { person: 0, time: 'Six years' },
      ],
    },
  }
}
let data,
  view,
  scene,
  frame = 0,
  selected = '',
  focused = false,
  darkFolio = true
const current = () => data.scenes[scene],
  beats = () => current().beats,
  place = () => data.places[current().location]
const seq = (n) => String(n + 1).padStart(2, '0')
const ordered = () =>
  data.chapters.flatMap((_, i) => data.scenes.flatMap((s, id) => (s.chapter === i ? [id] : [])))
const number = (id) => seq(ordered().indexOf(id))
function speaker(id) {
  if (id < 0) return 'Direction'
  const name = data.people[id].name
  return name === 'The woman' ? 'Woman' : name === 'The traveller' ? 'Traveller' : name
}
const dialog = $('dialog')
const at = (path) => path.split('.').reduce((obj, k) => obj[k], data)
const scenePath = () => `scenes.${scene}`
// Bind editable text and its read-only mirrors without moving the caret.
function field(path, label, multi = false) {
  const hint = path.endsWith('.text') ? 'Start writing…' : label
  return `<span role="textbox" aria-label="${esc(label)}" title="Edit ${esc(label)}${path.includes('.lines.') ? ' · Ctrl/⌘ + Enter inserts a line' : ''}" contenteditable="plaintext-only" data-key="${path}" class="${multi ? 'copy' : 'field'}" data-hint="${esc(hint)}">${esc(at(path))}</span>`
}
function mirror(path) {
  return `<span data-ref="${path}">${esc(at(path))}</span>`
}
function write(path, value) {
  const keys = path.split('.'),
    last = keys.pop()
  keys.reduce((obj, k) => obj[k], data)[last] = value
  if (keys[0] === 'people' && last === 'name') {
    document
      .querySelectorAll('[data-person]')
      .forEach((el) => (el.textContent = initials(Number(el.dataset.person))))
  }
  document.querySelectorAll(`[data-ref="${path}"],[data-key="${path}"]`).forEach((el) => {
    if (el !== document.activeElement) el.textContent = value
  })
  save()
}
document.addEventListener('input', (e) => {
  const el = e.target
  if (el.dataset.key)
    write(
      el.dataset.key,
      el.classList.contains('field') ? el.innerText.replace(/\s*\n\s*/g, ' ') : el.innerText,
    )
})
document.addEventListener('focusin', (e) => {
  if (e.target.matches('.field')) e.target.dataset.previous = e.target.innerText
})
document.addEventListener('focusout', (e) => {
  const el = e.target
  if (!el.matches('.field')) return
  const value = at(el.dataset.key).trim() || el.dataset.previous || el.dataset.hint
  if (value !== el.innerText) {
    el.textContent = value
    write(el.dataset.key, value)
  }
})
document.addEventListener('keydown', (e) => {
  if (e.isComposing) return
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target.matches('.line .copy')) {
    e.preventDefault()
    const [, k, l] = e.target.dataset.key.match(/beats\.(\d+)\.lines\.(\d+)/)
    const lines = beats()[k].lines,
      index = Number(l) + 1
    lines.splice(index, 0, { speaker: lines[index - 1].speaker, text: '' })
    save()
    render()
    document.querySelectorAll('.beat')[k].querySelectorAll('.copy')[index].focus()
    return
  }
  if (!e.target.matches('.field')) return
  if (e.key === 'Escape' || e.key === 'Enter') {
    e.preventDefault()
    if (e.key === 'Escape') {
      e.target.textContent = e.target.dataset.previous
      write(e.target.dataset.key, e.target.dataset.previous)
    }
    e.target.blur()
  }
})
function pop(title, body) {
  dialog.innerHTML = `<div class="dialoghead"><h2>${esc(title)}</h2>${btn('dialog.close()', 'close', '', '', 'Close')}</div>${body}`
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
}
function form(title, html, apply, submit = 'Save') {
  pop(
    title,
    `<form>${html}<div class="answers">${btn('dialog.close()', '', 'Cancel', 'cancel')}<button class="ask" type="submit">${submit}</button></div></form>`,
  )
  const f = $('dialog form')
  f.querySelector('.cancel').type = 'button'
  f.onsubmit = (e) => {
    e.preventDefault()
    const values = Object.fromEntries(new FormData(f))
    for (const k in values) if (!['text', 'body'].includes(k)) values[k] = values[k].trim()
    apply(values, f)
    save()
    render()
  }
}
const input = (label, name, val = '', required = true) =>
  `<label>${label}<input name="${name}" value="${esc(val)}" ${required ? 'required pattern=".*\\S.*"' : ''}></label>`
function select(label, name, items, chosen) {
  return `<label>${label}<select name="${name}">${items.map(([id, text]) => `<option value="${id}" ${String(id) === String(chosen) ? 'selected' : ''}>${esc(text)}</option>`).join('')}</select></label>`
}
const choices = (list) => list.map((item, id) => [id, item.name ?? item])
function linkPicker(label, name, list, id, extra = []) {
  return (
    select(label, name, [...extra, ...choices(list), ['new', '＋ New ' + label.toLowerCase()]], id) +
    `<label class="newField">New ${label.toLowerCase()} name<input name="new${name}" pattern=".*\\S.*"></label>`
  )
}
function initPickers() {
  for (const label of dialog.querySelectorAll('.newField')) {
    const control = label.previousElementSibling.querySelector('select'),
      newInput = label.querySelector('input')
    const update = () => {
      label.hidden = newInput.disabled = control.value !== 'new'
      newInput.required = !label.hidden
    }
    control.addEventListener('change', update)
    update()
  }
}
function resolveLink(values, key, list, type) {
  if (values[key] !== 'new') return Number(values[key])
  return list.push({ name: values['new' + key], type, body: '' }) - 1
}
function editScene(id = scene, create = false) {
  const s = data.scenes[id]
  form(
    create ? 'New scene' : 'Scene details',
    input('Scene title', 'name', create ? '' : s.name) +
      select('Chapter', 'chapter', choices(data.chapters), s.chapter) +
      linkPicker('Location', 'location', data.places, s.location) +
      input('Time', 'time', s.time) +
      input('Scene type', 'type', create ? 'Scene' : s.type) +
      `<label>Scene context<textarea name="body">${create ? '' : esc(s.body)}</textarea></label>`,
    (v) => {
      const settings = {
        name: v.name,
        time: v.time,
        type: v.type,
        body: v.body,
        chapter: Number(v.chapter),
        location: resolveLink(v, 'location', data.places, 'Location'),
      }
      if (create) {
        if (view === 2) location.hash = 'write'
        scene =
          data.scenes.push({
            ...settings,
            notes: '',
            cast: [],
            beats: [{ name: 'Opening', lines: [{ speaker: -1, text: '' }] }],
          }) - 1
        frame = 0
      } else Object.assign(s, settings)
      selected = ''
    },
    create ? 'Create scene' : 'Save',
  )
  initPickers()
}
function editChapter(id) {
  const create = id === undefined
  form(
    create ? 'New chapter' : 'Edit chapter',
    input('Chapter title', 'name', create ? '' : data.chapters[id]),
    (v) => {
      if (create) data.chapters.push(v.name)
      else data.chapters[id] = v.name
    },
  )
}
const project = () => `<div class="project">${field('title', 'Project title')}</div>`
function outline() {
  return `<div class="outline"><div class="compactTitle">${field('title', 'Project title')}</div>
 <div class="row"><h2>${ico('list')} Outline</h2>${btn('editScene(scene,true)', 'plus', '', 'tool', 'New scene')}</div>
 ${data.chapters
   .map(
     (name, c) => `<section class="chapterBlock">
   <div class="row"><button class="chapter" onclick="collapse(this)" aria-expanded="true">${ico('down')}<b>${c + 1}. ${esc(name)}</b></button>
   ${btn('editChapter(' + c + ')', 'pen', '', 'tool', 'Rename chapter ' + (c + 1))}</div>
   <div>${ordered()
     .filter((id) => data.scenes[id].chapter === c)
     .map(
       (id) => `
   <button onclick="changeScene(${id})" class="scene ${scene === id ? 'current' : ''}"><span>${number(id)}</span>${mirror('scenes.' + id + '.name')}</button>`,
     )
     .join('')}</div></section>`,
   )
   .join('')}
 <div class="addRow">${btn('editChapter()', 'plus', 'Chapter')}${btn('editScene(scene,true)', 'plus', 'Scene')}</div></div>`
}
function collapse(el) {
  const open = el.getAttribute('aria-expanded') === 'true'
  el.setAttribute('aria-expanded', !open)
  el.parentElement.nextElementSibling.hidden = open
}
function changeScene(id) {
  scene = id
  frame = 0
  selected = ''
  if (view === 2) location.hash = 'write'
  else render()
}
function note() {
  return `<div class="note"><h3>${ico('note')} Writer’s note</h3>${field(scenePath() + '.notes', 'Writer’s note', true)}</div>`
}
function initials(id) {
  return speaker(id)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => Array.from(s)[0])
    .join('')
    .toUpperCase()
}
function token(id) {
  const letters = initials(id)
  return `<span class="token tone${id % 5}" data-person="${id}" aria-hidden="true">${esc(letters)}</span>`
}
function cast() {
  return [
    ...new Set([
      ...current().cast,
      ...beats().flatMap((b) => b.lines.map((l) => l.speaker).filter((id) => id >= 0)),
    ]),
  ]
}
function entry(kind, id) {
  const group = data[kind],
    person = kind === 'people',
    item = group[id]
  const links = data.scenes.filter((s) =>
    person
      ? s.cast.includes(id) || s.beats.some((b) => b.lines.some((l) => l.speaker === id))
      : s.location === id,
  )
  form(
    person ? 'Character' : 'Location',
    input(person ? 'Character name' : 'Location name', 'name', item.name) +
      input('Entry type', 'type', item.type) +
      statusPicker(item) +
      `<label>Story bible<textarea name="body">${esc(item.body)}</textarea></label>
  <p>Changes apply to ${links.length} linked scene${links.length === 1 ? '' : 's'}. Written prose stays as drafted.</p>` +
      (person
        ? `<label class="inline"><input name="pinned" type="checkbox" ${current().cast.includes(id) ? 'checked' : ''}>Keep in this scene’s cast without dialogue</label>`
        : btn('editScene()', 'pin', 'Change this scene’s location', 'switchPlace')),
    (v) => {
      Object.assign(item, { name: v.name, type: v.type, body: v.body, status: v.status })
      if (person) {
        if (!v.pinned) current().cast = current().cast.filter((n) => n !== id)
        else if (!current().cast.includes(id)) current().cast.push(id)
      }
    },
  )
  if (!person) {
    const switcher = $('.switchPlace')
    switcher.type = 'button'
    switcher.form.oninput = () => {
      switcher.hidden = true
    }
  }
}
function addPerson() {
  form(
    'Link a character',
    linkPicker('Character', 'person', data.people, 'new'),
    (v) => {
      const id = resolveLink(v, 'person', data.people, 'Character')
      if (!current().cast.includes(id)) current().cast.push(id)
    },
    'Link character',
  )
  initPickers()
}
function context() {
  return `<div class="row"><h2>${btn('bible()', 'book', 'Story bible', 'openBible', 'Open story bible')}</h2>${btn('addPerson()', 'plus', '', 'tool', 'Link character')}</div>
 <button class="place" onclick="entry('places',${current().location})">${place().art === 'square' ? '<span class="square"></span>' : ''}<span>${ico('pin')} ${esc(place().name)} ${ico('right')}</span></button>
 ${cast()
   .map(
     (k) =>
       `<button class="person" onclick="entry('people',${k})">${token(k)}<span><b>${esc(data.people[k].name)}</b><small>${esc(data.people[k].type)}</small></span>${ico('right')}</button>`,
   )
   .join('')}
 ${btn('bible()', '', 'Browse all entries', 'browse')}
 ${note()}`
}
function drawer(side) {
  pop(side ? 'Scene context' : 'Project', side ? context() : outline())
}
function editLine(k, l) {
  const lines = beats()[k].lines,
    line = lines[l],
    insert = !line
  form(
    insert ? 'Add line' : 'Edit line',
    linkPicker('Character', 'person', data.people, line?.speaker ?? -1, [[-1, 'Direction']]) +
      `<label>Text<textarea name="text">${esc(line?.text || '')}</textarea></label>` +
      (insert
        ? ''
        : select(
            'Action',
            'action',
            [
              [0, 'Update line'],
              [1, 'Insert new line below'],
              [2, 'Delete this line'],
            ],
            0,
          )),
    (v) => {
      frame = k
      if (v.action === '2') {
        lines.splice(l, 1)
        return
      }
      const next = { speaker: resolveLink(v, 'person', data.people, 'Character'), text: v.text }
      if (insert || v.action === '1') lines.splice(l + 1, 0, next)
      else lines[l] = next
    },
    insert ? 'Add line' : 'Save',
  )
  initPickers()
}
function editBeat(k) {
  const list = beats(),
    b = list[k]
  form(
    b ? 'Edit beat' : 'New beat',
    input('Beat title', 'name', b?.name || '') +
      select(
        'Position',
        'position',
        Array.from({ length: list.length + (b ? 0 : 1) }, (_, i) => [i, String(i + 1)]),
        k,
      ) +
      (b && list.length > 1
        ? '<label class="inline"><input name="remove" type="checkbox"> Delete this beat and its lines</label>'
        : ''),
    (v) => {
      if (b) list.splice(k, 1)
      if (v.remove) {
        frame = Math.min(k, list.length - 1)
        return
      }
      frame = Number(v.position)
      list.splice(frame, 0, { name: v.name, lines: b?.lines ?? [{ text: '', speaker: -1 }] })
    },
  )
}
function manuscript() {
  return `<div class="manuscript">${beats()
    .map(
      (
        { name, lines },
        k,
      ) => `<section class="beat ${k === frame ? 'chosen' : ''}" data-k="${k}" onfocusin="selectBeat(${k})">
 ${view === 1 && !focused ? `<div class="row"><button class="cue" onclick="editBeat(${k})">${seq(k)} &nbsp; ${esc(name)} ${ico('pen')}</button>${btn('editLine(' + k + ',' + lines.length + ')', 'plus', '', 'tool', 'Add line to ' + name)}</div>` : ''}
 ${lines
   .map(
     ({ speaker: id }, l) => `<div class="line ${id < 0 ? 'action' : 'speech'}">
 ${id < 0 ? '' : `<strong>${btn('editLine(' + k + ',' + l + ')', '', speaker(id), 'speaker', 'Change speaker or line')}</strong>`}
 ${field(scenePath() + '.beats.' + k + '.lines.' + l + '.text', speaker(id) + ' in ' + name, true)}
 ${btn('editLine(' + k + ',' + l + ')', 'pen', '', 'lineEdit', 'Edit line ' + (l + 1) + ' in ' + name)}</div>`,
   )
   .join('')}
 ${lines.length ? '' : btn('editLine(' + k + ',0)', 'plus', 'Add line')}</section>`,
    )
    .join('')}</div>
 <div class="addRow scriptTools">${btn('editLine(' + (beats().length - 1) + ',' + beats().at(-1).lines.length + ')', 'plus', 'Line')}${btn('editBeat(' + beats().length + ')', 'plus', 'Beat')}</div>`
}
function sceneTitle() {
  return `<h1>${field(scenePath() + '.name', 'Scene title')}</h1>`
}
function meta() {
  return `<div class="meta">${btn('editScene()', 'pin', place().name, 'location', 'Change location or scene details')}<span>·</span>${field(scenePath() + '.time', 'Time of day')}</div>`
}
function folio() {
  const themeLabel = darkFolio ? 'Use light theme' : 'Use dark theme'
  return `<header>${brand}${project()}
 <nav>${nav(0, 'pen', 'Write')}${nav(1, 'film', 'Storyboard')}${nav(2, 'branch', 'Timeline')}</nav>
 <div class="tools">${btn('theme()', darkFolio ? 'sun' : 'moon', '', 'theme', themeLabel)}${focusBtn()}${ai()}</div></header>
 <div class="layout"><aside class="left">${outline()}<div class="forest"></div></aside>
 <article><div class="paper">
 <button class="eyebrow" onclick="editScene()" title="Edit scene details">Scene ${number(scene)} ${ico('pen')}</button>
 ${sceneTitle()}${meta()}${manuscript()}</div></article>
 <aside class="right">${context()}</aside></div>
 ${footer()}`
}
function card(k, small = false) {
  const b = beats()[k],
    people = [...new Set(b.lines.map((l) => l.speaker).filter((id) => id >= 0))]
  return `<span class="slate ${small ? 'thumb' : ''}">
 <span class="slateCast">${people.length ? people.map(token).join('') : ico('pin')}</span>
 ${small ? '' : `<b>${esc(b.name)}</b><span>${esc(people.length ? people.map(speaker).join('  ·  ') : place().name)}</span>`}
 </span>`
}
function monitor() {
  return `<div class="screen">${card(frame)}${btn('editBeat(' + frame + ')', 'pen', 'Edit beat')}</div>
 <div class="controls">${btn('step(-1)', 'left', '', '', 'Previous shot')}${btn('preview(0)', 'play', 'Play scene')}${btn('step(1)', 'right', '', '', 'Next shot')}<span>${frame + 1} / ${beats().length}</span></div>
 <div class="strip">${beats()
   .map(
     ({ name }, i) =>
       `<button class="${frame === i ? 'lit' : ''}" onclick="selectBeat(${i},true)" aria-label="${esc(name)}">${card(i, true)}<small>${seq(i)}</small><span class="stripName">${esc(name)}</span></button>`,
   )
   .join('')}</div>`
}
function selectBeat(k, scroll = false) {
  const changed = frame !== k
  frame = k
  if (view !== 1 || focused) return
  if (changed) {
    $('.monitor').innerHTML = monitor()
    document.querySelectorAll('article .beat').forEach((el, i) => el.classList.toggle('chosen', k === i))
  }
  if (scroll) $('article .chosen').scrollIntoView({ block: 'nearest', behavior: 'smooth' })
}
function step(n) {
  selectBeat((frame + n + beats().length) % beats().length, true)
}
function rushes() {
  return `<nav class="rail"><button class="emblem" onclick="library()" aria-label="Projects">${mark}</button>${nav(0, 'pen', 'Write')}${nav(1, 'film', 'Board')}${nav(2, 'branch', 'Timeline')}${btn('bible()', 'book', 'Bible')}${btn('versions()', 'script', 'Drafts')}</nav>
 <header>${project()}${btn('drawer(0)', 'down', number(scene) + '  ' + current().name, 'picker')}<div class="tools"><span class="storage"></span>${focusBtn()}${ai()}</div></header>
 <div class="layout"><section class="stage"><div class="stageTitle"><div class="label">Storyboard</div>${meta()}</div><div class="monitor">${monitor()}</div></section>
 <article><div class="paper"><div class="stageTitle"><h2>${field(scenePath() + '.name', 'Scene title')}</h2><span class="words"></span></div>${manuscript()}</div></article></div>`
}
function editMap() {
  const t = data.timeline
  if (!data.people.length) {
    addPerson()
    return
  }
  const tracks = t.tracks.length
    ? t.tracks
    : [
        { person: 0, time: 'One day' },
        { person: Math.min(data.people.length - 1, 1), time: 'One day' },
      ]
  form(
    'Timeline details',
    input('Timeline caption', 'caption', t.caption) +
      select('Opening scene', 'start', choices(data.scenes), t.start) +
      tracks
        .map(
          ({ person, time }, i) =>
            select('Character ' + (i + 1), 'person' + i, choices(data.people), person) +
            input('Elapsed time ' + (i + 1), 'time' + i, time),
        )
        .join('') +
      select('Meeting scene', 'end', choices(data.scenes), t.end),
    (v) => {
      t.caption = v.caption
      t.start = Number(v.start)
      t.end = Number(v.end)
      t.tracks = tracks.map((_, i) => ({ person: Number(v['person' + i]), time: v['time' + i] }))
      scene = t.end
      frame = 0
      selected = ''
    },
  )
}
function atlas() {
  const t = data.timeline
  const node = (n, sub, caption, badge) =>
    `<button onclick="inspect('${n}')" class="node n${n} ${selected === n ? 'selected' : ''}">${badge}<span class="nodeText"><small>${sub}</small><b>${caption}</b></span></button>`
  return `<header>${brand}${project()}<nav>${nav(0, 'pen', 'Write')}${nav(1, 'film', 'Storyboard')}${nav(2, 'branch', 'Timeline')}</nav><div class="tools">${focusBtn()}${ai()}</div></header>
 <div class="layout"><section class="canvas">${
   !t.tracks.length
     ? `<div class="emptyTimeline">${ico('branch')}<h2>Compare two timelines</h2><p>Choose two characters, a starting scene and the scene where they meet. Record how much time passes for each character.</p>${btn(data.people.length < 2 ? 'addPerson()' : 'editMap()', 'plus', data.people.length < 2 ? 'Link a character' : 'Create timeline', 'ask')}</div>`
     : `<div class="maphead"><div class="row"><h2>${field('chapters.' + current().chapter, 'Chapter title')}</h2>${btn('editMap()', 'pen', 'Edit timeline')}</div><p>${field('timeline.caption', 'Timeline caption')}</p></div>
 <div class="map">
 <svg viewBox="0 0 640 500" preserveAspectRatio="none" aria-hidden="true"><path d="M320 48V104 M320 104H184Q147 104 147 141V260Q147 307 194 307H446Q493 307 493 260V141Q493 104 456 104H320 M320 307V410"/><circle cx="320" cy="104" r="5"/><circle cx="320" cy="307" r="5"/></svg>
 <button class="origin" onclick="inspect('start')">${number(t.start)} &nbsp; ${mirror('scenes.' + t.start + '.name')}</button>
 ${t.tracks.map(({ person }, i) => node('track' + i, mirror('timeline.tracks.' + i + '.time'), mirror('people.' + person + '.name'), token(person))).join('')}
 ${node('end', 'Scene ' + number(scene), mirror(scenePath() + '.name'), ico('script'))}
 </div><div class="mapFoot">${ico('pin')}<button onclick="inspect('place')">${mirror('places.' + current().location + '.name')} ↗</button><span>Scene location</span></div>`
 }</section>
 <article><div class="paper">${!selected ? `<div class="stageTitle"><button class="label" onclick="editScene()">Scene ${number(scene)} &nbsp; / &nbsp; ${esc(current().type)} ${ico('pen')}</button>${btn("inspect('end')", 'book', 'Context')}</div>${sceneTitle()}${manuscript()}` : inspector()}</div></article></div>
 ${footer()}`
}
function inspect(n) {
  selected = n
  render()
  if (innerWidth <= 800) $('article').scrollIntoView()
}
function inspector() {
  const t = data.timeline,
    track = selected.startsWith('track') ? Number(selected.slice(-1)) : -1
  const path =
    track >= 0
      ? 'people.' + t.tracks[track].person
      : selected === 'place'
        ? 'places.' + current().location
        : 'scenes.' + t[selected]
  return `${btn("inspect('')", 'back', 'Return to script')}
 <h1>${field(path + '.name', 'Name')}</h1>
 <div class="label">${field(path + '.type', 'Entry type')}</div>
 ${track >= 0 ? `<p>Elapsed time · ${field('timeline.tracks.' + track + '.time', 'Elapsed time')}</p>` : ''}
 ${field(path + '.body', 'Story bible entry', true)}
 ${selected === 'start' ? data.scenes[t.start].beats.map((b, k) => b.lines.map((l, i) => field(path + '.beats.' + k + '.lines.' + i + '.text', 'Opening scene text', true)).join('')).join('') : ''}
 ${note()}`
}
function preview(k) {
  const { name, lines } = beats()[k]
  pop(
    seq(k) + ' · ' + name,
    card(k) +
      lines
        .map(
          ({ speaker: id, text }) =>
            `<p>${id >= 0 ? `<b>${esc(speaker(id))}</b> &nbsp;` : ''}${esc(text)}</p>`,
        )
        .join('') +
      `<div class="answers">${k ? btn('preview(' + (k - 1) + ')', 'left', 'Back') : ''}${k === beats().length - 1 ? btn('dialog.close()', '', 'Finish', 'ask') : btn('preview(' + (k + 1) + ')', 'right', 'Next', 'ask')}</div>`,
  )
}
function toggleFocus() {
  focused = !focused
  selected = ''
  render()
}
function render() {
  dialog.close()
  dialog.replaceChildren()
  const dark = view !== 1 && darkFolio
  document.body.className =
    ['folio', 'rushes', 'atlas'][view] + (focused ? ' focused' : '') + (dark ? ' dark' : '')
  $('main').innerHTML = [folio, rushes, atlas][view]()
  updateStatus()
}
function route() {
  if (!data) return
  const id = location.hash.slice(1)
  view = Math.max(0, routes.indexOf(id))
  focused = false
  selected = ''
  if (view === 2 && data.timeline.tracks.length && scene !== data.timeline.end) {
    scene = data.timeline.end
    frame = 0
  }
  render()
  window.scrollTo(0, 0)
}
addEventListener('hashchange', route)
addEventListener('keydown', (e) => {
  if (!e.defaultPrevented && e.key === 'Escape' && focused && !dialog.open) toggleFocus()
})
