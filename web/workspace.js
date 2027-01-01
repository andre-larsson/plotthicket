// Project IO. Only appearance, the last open project and model choice live in
// browser preferences. Manuscripts are saved by the local server.
const projectsURL = '/api/projects'
const pref = (key, value) => {
  try {
    if (value === undefined) return localStorage.getItem('plotthicket.' + key)
    localStorage.setItem('plotthicket.' + key, value)
  } catch {}
}
darkFolio = pref('theme') !== 'light'
function theme() {
  darkFolio = !darkFolio
  pref('theme', darkFolio ? 'dark' : 'light')
  render()
}
function blank(title) {
  return {
    version: 2,
    title,
    chapters: ['Chapter one'],
    places: [{ name: 'Unknown place', type: 'Location', body: '' }],
    people: [],
    lore: [],
    scenes: [
      {
        name: 'Untitled scene',
        location: 0,
        time: 'Day',
        type: 'Scene',
        chapter: 0,
        cast: [],
        notes: '',
        body: '',
        beats: [{ name: 'Opening', lines: [{ speaker: -1, text: '' }] }],
      },
    ],
    timeline: { caption: 'Elapsed time', start: 0, end: 0, tracks: [] },
  }
}
function example() {
  const draft = migrate({
    scenes: initial,
    facts,
    notes: initial.map((_, i) =>
      i === 5 ? 'Can we feel how long she waited before anyone says “six years”?' : '',
    ),
  })
  draft.places[0].art = 'square'
  return draft
}
function previousDraft() {
  try {
    const old = JSON.parse(localStorage.getItem('plotthicket-prototypes-1'))
    return old ? (old.version === 2 ? old : migrate(old)) : null
  } catch {
    return null
  }
}
async function api(url, body, signal) {
  const res = await fetch(url, {
    signal,
    ...(body === undefined
      ? {}
      : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  })
  const result = await res.json()
  if (!res.ok) throw new Error(result.error || 'The local server could not complete this request.')
  return result
}
let projectId,
  revision,
  dirty = false,
  saving = null,
  timer,
  saveError = '',
  switching = false
function updateStatus() {
  const text = beats()
    .flatMap((b) => b.lines.map((line) => line.text))
    .join(' ')
  document.title = (dirty ? '• ' : '') + (data.title || 'Untitled') + ' · Plotthicket'
  document
    .querySelectorAll('.words')
    .forEach((el) => (el.textContent = (text.match(/\S+/g) || []).length + ' words'))
  document
    .querySelectorAll('.storage')
    .forEach((el) => (el.textContent = saveError ? 'Unsaved' : dirty || saving ? 'Saving…' : 'Saved on disk'))
}
function save() {
  data.lastScene = scene
  dirty = true
  clearTimeout(timer)
  if (!saveError) timer = setTimeout(flush, 320)
  updateStatus()
}
function flush() {
  clearTimeout(timer)
  if (saving) return saving
  if (!dirty) return Promise.resolve(true)
  saving = (async () => {
    try {
      while (dirty) {
        dirty = false
        const result = await api(projectsURL + '/' + projectId, { data, revision })
        revision = result.revision
      }
      saveError = ''
      $('.warning')?.remove()
      return true
    } catch (error) {
      dirty = true
      saveError = error.message
      $('.warning')?.remove()
      document.body.insertAdjacentHTML(
        'beforeend',
        `<div class="warning" role="alert">Unsaved. ${esc(saveError)} ${btn('flush()', '', 'Retry')} ${btn('saveCopy()', '', 'Save a copy')} ${btn('backup()', '', 'Download')}</div>`,
      )
      return false
    } finally {
      saving = null
      updateStatus()
    }
  })()
  return saving
}
addEventListener('beforeunload', (event) => {
  if (dirty || saving) {
    event.preventDefault()
    event.returnValue = true
    flush()
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && dirty && !saveError) flush()
})
addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault()
    if (!dialog.open && data) flush()
  }
})
function install(doc) {
  projectId = doc.id
  revision = doc.revision
  data = doc.data
  data.lore ??= []
  scene = data.lastScene ?? data.timeline.end
  frame = 0
  pref('last', projectId)
  saveError = ''
  dirty = false
  $('.warning')?.remove()
  route()
}
async function switchTo(id, source, recovery = false) {
  if (switching) return
  switching = true
  $('main').inert = true
  dialog.inert = true
  try {
    if (!recovery && data && !(await flush())) {
      dialog.close()
      return
    }
    if (!id) id = (await api(projectsURL, { data: source })).id
    const doc = await api(projectsURL + '/' + id)
    history.replaceState(null, '', '#write')
    install(doc)
  } catch (error) {
    pop('Could not open project', `<p>${esc(error.message)}</p>${btn('library()', 'grid', 'Projects')}`)
  } finally {
    switching = false
    $('main').inert = false
    dialog.inert = false
  }
}
function saveCopy() {
  if (!saving) switchTo(null, { ...data, title: data.title + ' (copy)' }, !!saveError)
}
function newProject() {
  pop(
    'New project',
    `<form>${input('Project title', 'title')}<div class="answers">${btn('library()', 'back', 'Projects')}<button class="ask">Create project</button></div></form>`,
  )
  const f = $('dialog form')
  f.querySelector('button').type = 'button'
  f.elements.title.focus()
  f.onsubmit = (e) => {
    e.preventDefault()
    switchTo(null, blank(f.elements.title.value.trim()))
  }
}
async function library() {
  pop('Projects', '<p>Opening library…</p>')
  try {
    const files = await api(projectsURL)
    if (!dialog.open) return
    pop(
      'Projects',
      `<div class="projectActions">${btn('newProject()', 'plus', 'New project', 'ask')}${btn('switchTo(null,example())', 'book', 'Open sample')}</div>
   <div class="files">${files.map((file) => `<button ${file.error ? 'disabled' : ''} onclick="switchTo('${file.id}')"><b>${esc(file.title || 'Untitled')}</b><small>${file.error ? file.id : file.id === projectId ? 'Open' : file.count + ' scenes'}</small></button>`).join('')}</div>
   ${data ? `<h3>Current project</h3><div class="projectActions">${btn('exportText()', 'script', 'Markdown')}${btn('backup()', 'down', 'Backup')}${btn('saveCopy()', 'plus', 'Save a copy')}</div><small>projects/${projectId}/project.json</small>` : ''}
   <hr><label>Import a Plotthicket JSON file<input type="file" accept=".json,application/json" onchange="importFile(this)"></label>
   ${previousDraft() ? btn('switchTo(null,previousDraft())', 'plus', 'Import prototype draft as a copy') : ''}`,
    )
  } catch (error) {
    pop('Library unavailable', `<p>${esc(error.message)}</p>${btn('library()', '', 'Retry')}`)
  }
}
async function importFile(el) {
  const file = el.files[0]
  if (!file) return
  try {
    await switchTo(null, JSON.parse(await file.text()))
  } catch {
    pop('Import failed', '<p>Choose a Plotthicket JSON backup.</p>')
  }
}
function download(ext, text) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([text], { type: ext === 'md' ? 'text/markdown' : 'application/json' }),
  )
  a.download = (data.title.replace(/[^\p{L}\p{N} -]/gu, '').trim() || 'Plotthicket') + '.' + ext
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
function backup() {
  download('json', JSON.stringify(data, null, 2))
}
function scriptText(b) {
  return b.lines.map((l) => (l.speaker < 0 ? l.text : speaker(l.speaker) + ': ' + l.text)).join('\n\n')
}
function exportText() {
  const lines = ['# ' + data.title]
  data.chapters.forEach((name, i) => {
    lines.push('## ' + name)
    for (const s of data.scenes.filter((s) => s.chapter === i)) {
      lines.push('### ' + s.name, [data.places[s.location].name, s.time, s.type].join(' · '))
      for (const beat of s.beats) lines.push('#### ' + beat.name, scriptText(beat))
    }
  })
  download('md', lines.join('\n\n') + '\n')
}

// Scene drafts capture the beat order and lines. They share the scene's
// identity, cast and world references and are independent of player routes.
function versions() {
  const s = current(),
    drafts = s.drafts || []
  pop(
    'Scene drafts',
    `<p>Save the current beats and dialogue before trying a new version of <b>${esc(s.name)}</b>.</p>
 <form>${input('Draft name', 'name', 'Draft ' + (drafts.length + 1))}<button class="ask">Save current draft</button></form>
 <div class="files">${drafts.map((d, i) => `<button onclick="compare(${i})"><b>${esc(d.name)}</b><small>Compare →</small></button>`).join('')}</div>`,
  )
  $('dialog form').onsubmit = (e) => {
    e.preventDefault()
    s.drafts = drafts
    drafts.push({ name: e.target.elements.name.value.trim(), beats: structuredClone(s.beats) })
    save()
    versions()
  }
}
function compare(index) {
  const s = current(),
    draft = s.drafts[index]
  const sheet = (title, beats) =>
    `<section><h3>${esc(title)}</h3>${beats.map((b) => `<h4>${esc(b.name)}</h4><p>${esc(scriptText(b))}</p>`).join('')}</section>`
  pop(
    'Compare drafts',
    `<div class="compare">${sheet(draft.name, draft.beats)}${sheet('Working draft', s.beats)}</div><div class="answers">${btn('versions()', 'back', 'Drafts')}${btn('restore(' + index + ')', '', 'Use this version', 'ask')}</div><small>The working draft will be saved as a separate version.</small>`,
  )
}
function restore(index) {
  const s = current()
  s.drafts.push({ name: 'Before restore · ' + new Date().toLocaleString(), beats: s.beats })
  s.beats = structuredClone(s.drafts[index].beats)
  frame = 0
  selected = ''
  save()
  render()
}

const statusPicker = (item) =>
  select(
    'Status',
    'status',
    ['Draft', 'Established', 'Alternative', 'Open', 'Retired'].map((t) => [t, t]),
    item.status || 'Draft',
  )
function bible() {
  const items = [
    ['people', 'Characters'],
    ['places', 'Locations'],
    ['lore', 'World rules and threads'],
  ]
  pop(
    'Story bible',
    `<input type="search" aria-label="Search story bible" placeholder="Search names and notes" oninput="filterBible(this.value)">
 ${items
   .map(
     ([
       group,
       title,
     ]) => `<div class="row"><h3>${title}</h3>${btn("newEntry('" + group + "')", 'plus', '', 'tool', 'New ' + title)}</div>
 <div class="files">${data[group].map((item, i) => `<button data-group="${group}" data-n="${i}" onclick="editEntry('${group}',${i})"><b>${esc(item.name)}</b><small>${esc(item.status || 'Draft')}</small></button>`).join('')}</div>`,
   )
   .join('')}`,
  )
}
function filterBible(query) {
  for (const el of dialog.querySelectorAll('[data-group]')) {
    const entry = data[el.dataset.group][el.dataset.n]
    el.hidden = ![entry.name, entry.body, entry.type, entry.status]
      .join(' ')
      .toLowerCase()
      .includes(query.toLowerCase())
  }
}
function newEntry(group) {
  const type = { people: 'Character', places: 'Location', lore: 'World rule' }[group]
  form(
    'New entry',
    input('Name', 'name') +
      input('Entry type', 'type', type) +
      statusPicker({}) +
      '<label>Notes<textarea name="body"></textarea></label>',
    (v) => data[group].push(v),
  )
}
function editEntry(group, i) {
  if (group !== 'lore') return entry(group, i)
  const item = data.lore[i]
  form(
    'World entry',
    input('Name', 'name', item.name) +
      input('Entry type', 'type', item.type) +
      statusPicker(item) +
      `<label>Notes<textarea name="body">${esc(item.body)}</textarea></label>`,
    (v) => Object.assign(item, v),
  )
}

// No model is contacted when loading the project. Display the exact reference
// text to the writer, including which statements are still tentative.
let pendingAI
dialog.addEventListener('close', () => pendingAI?.abort())
async function ask() {
  const ref = (item) => [item.type, item.name, '(' + (item.status || 'Draft') + ')', item.body].join(' ')
  const s = current()
  const context = [
    data.title,
    data.chapters[s.chapter],
    s.name + ' · ' + s.time,
    s.body,
    ref(place()),
    ...cast().map((i) => ref(data.people[i])),
    ...data.lore.filter((it) => it.status === 'Established').map(ref),
    ...s.beats.map((b) => b.name + '\n' + scriptText(b)),
  ]
    .filter(Boolean)
    .join('\n\n')
  pop(
    'Ask AI',
    `<form id="assistant"><label>Local Ollama model<select name="model" disabled><option>Checking installed models…</option></select></label>
 <div class="examples">${['Inspire', 'Interview', 'Check continuity'].map((x, i) => btn('suggest(' + i + ')', '', x)).join('')}</div>
 <label>Question<textarea name="question" placeholder="What are you working through?" required></textarea></label>
 <details><summary>Review context sent with this request</summary><textarea name="context" aria-label="Context">${esc(context)}</textarea></details>
 <div class="answers"><small role="status"></small><button class="ask" type="submit" disabled>Ask</button></div>
 <div class="reply"></div></form>`,
  )
  const f = $('#assistant'),
    status = f.querySelector('small'),
    send = f.querySelector('[type=submit]')
  f.querySelectorAll('.examples button').forEach((el) => (el.type = 'button'))
  f.onsubmit = async (e) => {
    e.preventDefault()
    if (send.disabled) return
    const body = Object.fromEntries(new FormData(f))
    if (!body.model || !body.question.trim()) return
    const controller = new AbortController()
    pendingAI = controller
    pref('model', body.model)
    send.disabled = true
    status.textContent = 'Thinking…'
    const reply = f.querySelector('.reply')
    reply.replaceChildren()
    try {
      const result = await api('/api/ask', body, controller.signal)
      if (!f.isConnected || !dialog.open) return
      reply.innerHTML = `<label>Suggestion<textarea>${esc(result.text)}</textarea></label><div class="answers">${btn('keep(false)', 'note', 'Add to notes')}${btn('keep(true)', 'plus', 'Append as direction')}</div>`
      reply.querySelectorAll('button').forEach((el) => (el.type = 'button'))
      status.textContent = 'Review before inserting'
      reply.scrollIntoView({ block: 'nearest' })
    } catch (error) {
      status.textContent = error.message
    } finally {
      send.disabled = false
      if (pendingAI === controller) pendingAI = null
    }
  }
  try {
    const names = await api('/api/models')
    if (!names.length)
      throw new Error('No local text model found. Install one in Ollama, then reopen Ask AI.')
    const menu = f.elements.model
    menu.replaceChildren(
      new Option('Choose a local model', ''),
      ...names.map((name) => new Option(name, name)),
    )
    menu.required = true
    if (names.includes(pref('model'))) menu.value = pref('model')
    menu.disabled = send.disabled = false
    f.elements.question.focus()
  } catch (error) {
    f.elements.model.replaceChildren(new Option('Unavailable'))
    status.textContent = error.message
  }
}
function suggest(i) {
  const el = $('#assistant').elements.question
  el.value = [
    'Suggest three different beats that would deepen this scene without changing established facts.',
    'Ask me one question about a character’s motivation. Leave the answer to me.',
    'Check this scene for continuity problems. Cite relevant lines and distinguish uncertainty from contradictions.',
  ][i]
  el.focus()
}
function keep(script) {
  const text = $('.reply textarea').value.trim()
  if (!text) return
  if (script) beats().at(-1).lines.push({ speaker: -1, text })
  else current().notes = [current().notes, text].filter(Boolean).join('\n\n')
  save()
  render()
}
async function start() {
  try {
    const projects = await api(projectsURL)
    const open = projects.find((p) => p.id === pref('last') && !p.error) || projects.find((p) => !p.error)
    if (open) {
      install(await api(projectsURL + '/' + open.id))
      return
    }
    if (projects.length) {
      await library()
      return
    }
    const draft = previousDraft()
    const source = draft || blank('Untitled project')
    if (draft && source.places[0]?.name === 'Stora torg') source.places[0].art = 'square'
    const result = await api(projectsURL, { data: source })
    install({ ...result, data: source })
    if (draft)
      pop(
        'Prototype draft imported',
        '<p>A copy is now saved on disk. Your original browser draft is unchanged.</p>' +
          btn('dialog.close()', '', 'Continue', 'ask'),
      )
  } catch (error) {
    $('main').innerHTML =
      `<div class="loading"><h2>Could not open the library</h2><p>${esc(error.message)}</p>${btn('location.reload()', '', 'Retry', 'ask')} ${btn('library()', 'grid', 'Projects')}</div>`
  }
}
start()
