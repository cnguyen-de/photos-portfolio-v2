/**
 * Runs the built site with sample photos, in its own data folder. The login accepts everyone as
 * admin, so this only listens on this computer. Delete .wrangler/demo to start over.
 */
import { execFileSync, spawn } from 'node:child_process'
import { existsSync } from 'node:fs'

const SITE = 'http://localhost:3100'
const GOOGLE = 'http://localhost:3101'
const STORAGE = ['--local', '--persist-to', '.wrangler/demo']
const WRANGLER = 'node_modules/.bin/wrangler'
const EMAIL = 'admin@example.com'

interface Album {
  title: string
  text: string
  ids: number[]
  /** Parts of the album, with some of its photos. */
  sections?: Omit<Album, 'sections'>[]
}

// Numbers are photo ids on picsum.photos (free Unsplash photos).
const ALBUMS: Album[] = [
  {
    title: 'Hoa mùa xuân',
    text: 'Hoa đào, hoa sen và những bông hoa dại.',
    ids: [82, 306, 106, 152, 239, 118],
  },
  {
    title: 'Biển',
    text: 'Những ngày bên bờ biển.\nSóng, gió và một chiếc thuyền nhỏ.',
    ids: [124, 218, 13, 37, 213, 14, 108, 16, 74],
  },
  { title: 'Núi và rừng', text: '', ids: [177, 29, 28, 235, 15, 227, 190, 10] },
  {
    title: 'Phố cổ',
    text: 'Đi dạo qua những thành phố cũ.',
    ids: [164, 308, 257, 49, 299, 318, 57, 238, 122],
    sections: [
      { title: 'Buổi sáng', text: 'Phố còn vắng, nắng vừa lên.', ids: [257, 49, 299] },
      { title: 'Buổi tối', text: '', ids: [238, 122] },
    ],
  },
  { title: 'Trà và cà phê', text: 'Một buổi sáng yên tĩnh.', ids: [225, 63, 326, 312, 42, 102] },
  {
    title: 'Mùa vàng',
    text: 'Ánh nắng cuối ngày trên cánh đồng.',
    ids: [110, 65, 112, 85, 62, 103, 59],
  },
  { title: 'Những người bạn', text: '', ids: [237, 200, 40, 130] },
  { title: 'Tết 2027', text: '', ids: [] },
]
const HOMEPAGE = [164, 124, 110, 177, 82, 49]
const GALLERY = [306, 218, 308, 65, 29, 225, 237, 257, 112, 13, 106, 318, 28, 63, 213, 200]
const LIKES: Record<number, number> = {
  82: 14,
  124: 11,
  164: 9,
  237: 8,
  306: 6,
  177: 5,
  65: 4,
  225: 3,
  49: 2,
  110: 2,
  29: 1,
  308: 1,
}
const SHAPES = ['1800/1200', '1200/1800', '1600/1200', '1400/1400', '1800/1100']

async function api(path: string, cookie: string, body: unknown) {
  const raw = body instanceof ArrayBuffer
  const response = await fetch(`${SITE}/api/admin/collections${path}`, {
    method: 'POST',
    headers: { cookie, 'content-type': raw ? 'application/octet-stream' : 'application/json' },
    body: raw ? body : JSON.stringify(body),
  })
  if (!response.ok) throw new Error(`${path} answered ${response.status}`)
  return (await response.json()) as { id: string }
}

async function download(id: number, shape: string) {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(`https://picsum.photos/id/${id}/${shape}`).catch(() => null)
    if (response?.ok) return response.arrayBuffer()
    if (attempt === 3) throw new Error(`Photo ${id} could not be downloaded`)
  }
}

/** Follows the login redirects by hand, because fetch keeps no cookies. */
async function login() {
  const jar = new Map<string, string>()
  let url = `${SITE}/auth/google`
  for (let hop = 0; hop < 4; hop++) {
    const cookie = [...jar].map((pair) => pair.join('=')).join('; ')
    const response = await fetch(url, { redirect: 'manual', headers: { cookie } })
    for (const line of response.headers.getSetCookie()) {
      const [name, ...value] = line.split(';')[0]!.split('=')
      jar.set(name!, value.join('='))
    }
    const next = response.headers.get('location')
    if (!next || next === '/') break
    url = new URL(next, url).href
  }
  return [...jar].map((pair) => pair.join('=')).join('; ')
}

async function fill() {
  const cookie = await login()
  const stored = new Map<number, string>()
  for (const album of ALBUMS) {
    console.log(`Adding "${album.title}" (${album.ids.length} photos)`)
    const { id } = await api('', cookie, { title: album.title, description: album.text })
    const files = await Promise.all(
      album.ids.map((photo, i) => download(photo, SHAPES[(photo + i) % SHAPES.length]!))
    )
    for (const [i, file] of files.entries()) {
      const photo = album.ids[i]!
      stored.set(photo, (await api(`/${id}/upload?name=photo-${photo}.jpg`, cookie, file)).id)
    }
    const ids = album.ids.map((photo) => stored.get(photo)!)
    if (ids.length) await api(`/${id}/order`, cookie, { ids })
    for (const { title, text, ids: own } of album.sections ?? []) {
      const body = { title, description: text, ids: own.map((photo) => stored.get(photo)!) }
      await api(`/${id}/sections`, cookie, body)
    }
  }
  const pick = (photos: number[]) => ({ ids: photos.map((photo) => stored.get(photo)!) })
  for (const [id, photos] of [
    ['homepage', HOMEPAGE],
    ['gallery', GALLERY],
  ] as const) {
    await api(`/${id}/photos`, cookie, pick(photos))
    await api(`/${id}/order`, cookie, pick(photos))
  }
  const likes = Object.entries(LIKES).flatMap(([photo, count]) =>
    Array.from({ length: count }, (_, i) => {
      const createdAt = Date.now() - i * 26 * 60 * 60 * 1000
      return `('${stored.get(Number(photo))}', 'demo-${i}', ${createdAt})`
    })
  )
  database(
    'execute',
    'photos-portfolio',
    '--command',
    `insert into likes values ${likes.join(', ')}`
  )
}

function database(...args: string[]) {
  execFileSync(WRANGLER, ['d1', ...args, ...STORAGE], {
    env: { ...process.env, CI: '1' },
    stdio: ['ignore', 'ignore', 'inherit'],
  })
}

if (!existsSync('.output/server/index.mjs')) throw new Error('Run "pnpm build" first')

database('migrations', 'apply', 'photos-portfolio')

const vars = {
  NUXT_APP_SECRET: 'demo-only-secret-with-over-32-characters',
  NUXT_ADMIN_EMAILS: EMAIL,
  NUXT_OAUTH_GOOGLE_CLIENT_ID: 'demo',
  NUXT_OAUTH_GOOGLE_CLIENT_SECRET: 'demo',
  NUXT_OAUTH_GOOGLE_AUTHORIZATION_URL: `${GOOGLE}/auth`,
  NUXT_OAUTH_GOOGLE_TOKEN_URL: `${GOOGLE}/token`,
  NUXT_OAUTH_GOOGLE_USER_URL: `${GOOGLE}/user`,
}
const children = [
  spawn('node', ['tests/e2e/fake-google.ts'], {
    stdio: 'inherit',
    env: { ...process.env, FAKE_GOOGLE_PORT: '3101', FAKE_GOOGLE_EMAIL: EMAIL },
  }),
  spawn(
    WRANGLER,
    [
      ...['dev', '--ip', 'localhost', '--port', '3100', ...STORAGE],
      ...Object.entries(vars).flatMap(([name, value]) => ['--var', `${name}:${value}`]),
    ],
    { stdio: ['ignore', 'ignore', 'inherit'] }
  ),
]
const stop = () => children.forEach((child) => child.kill())
process.on('exit', stop)
process.on('SIGINT', () => process.exit())
process.on('SIGTERM', () => process.exit())
for (const child of children) child.on('exit', () => process.exit(1))

let albums: unknown[] | undefined
for (let i = 0; i < 80 && !albums; i++) {
  await new Promise((resolve) => setTimeout(resolve, 250))
  albums = await fetch(`${SITE}/api/albums`).then(
    (r) => r.json(),
    () => undefined
  )
}
if (!albums) throw new Error('The site did not start')
if (!albums.length) await fill()
console.log(`\nReady: ${SITE}\nLogin: open ${SITE}/login and press "Login with Google"`)
