import { createServer } from 'node:http'

const port = Number(process.env.FAKE_GOOGLE_PORT ?? 3199)
const defaultEmail = process.env.FAKE_GOOGLE_EMAIL ?? ''

/** Stands in for Google sign-in. The account comes from the browser's `fake_google_email` cookie. */
createServer((request, response) => {
  const url = new URL(request.url!, 'http://localhost')
  const json = (body: unknown) => {
    response.setHeader('content-type', 'application/json')
    response.end(JSON.stringify(body))
  }
  if (url.pathname === '/auth') {
    const email =
      /fake_google_email=([^;]+)/.exec(request.headers.cookie ?? '')?.[1] ?? defaultEmail
    const target = new URL(url.searchParams.get('redirect_uri')!)
    target.searchParams.set('code', decodeURIComponent(email))
    target.searchParams.set('state', url.searchParams.get('state') ?? '')
    response.writeHead(302, { location: target.href }).end()
  } else if (url.pathname === '/token') {
    let body = ''
    request.on('data', (chunk) => (body += chunk))
    request.on('end', () => {
      const code = new URLSearchParams(body).get('code') ?? JSON.parse(body || '{}').code
      json({ access_token: code, token_type: 'Bearer' })
    })
  } else if (url.pathname === '/user') {
    const email = request.headers.authorization?.replace('Bearer ', '')
    json({ email, email_verified: true, name: 'Test Admin', picture: '' })
  } else {
    json({ ok: true })
  }
}).listen(port, () => console.log(`Fake Google on ${port}`))
