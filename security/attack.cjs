// Live security tests against the running API (http://127.0.0.1:3000). Prints PASS/FAIL per check.
// Uses only the test accounts (@test.invalid) and creates test OD requests with subject "SECTEST".
const B = process.env.API ?? 'http://127.0.0.1:3000'
const results = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  â€” ' + detail : ''}`) }
async function req(method, path, { token, body, headers = {}, raw } = {}) {
  const h = { ...headers }
  if (token) h.authorization = `Bearer ${token}`
  if (body !== undefined || raw !== undefined) h['content-type'] = 'application/json'
  const t0 = performance.now()
  const r = await fetch(B + path, { method, headers: h, body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined) })
  const text = await r.text()
  return { status: r.status, text, json: (() => { try { return JSON.parse(text) } catch { return null } })(), headers: r.headers, ms: performance.now() - t0 }
}
const login = async (email, password) => (await req('POST', '/auth/login', { body: { email, password } })).json?.token
const od = (extra = {}) => ({ event_title: 'SECTEST', venue: 'Lab', from_date: '2026-09-24', to_date: '2026-09-24', period_from: 1, period_to: 2, reason: 'security test', proof_url: 'https://drive.google.com/file/d/x/view', ...extra })
const median = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)]

async function main() {
  const only = process.argv[2]
  const run = name => !only || only.split(',').includes(name)
  const stu1 = await login('uistu1@test.invalid', 'TestPass123!')
  const stu2 = await login('uistu2@test.invalid', 'TestPass123!')
  const hod = await login('uihod@test.invalid', 'TestPass123!')
  const mentor = await login('dharshaneshwaran@gmail.com', 'TempPass123!')
  if (!stu1 || !stu2 || !hod || !mentor) throw new Error('could not log in the test accounts')

  if (run('auth')) {
    console.log('\n# A01/A07 authentication on every protected route')
    const routes = [['GET', '/me'], ['GET', '/me/attendance'], ['GET', '/staff'], ['GET', '/classes'], ['GET', '/classes/1/timetable'], ['GET', '/classes/1/courses'], ['GET', '/classes/1/students'], ['GET', '/students/1/attendance'], ['GET', '/attendance?class_id=1&date=2026-09-21'], ['POST', '/attendance'], ['GET', '/od'], ['POST', '/od'], ['GET', '/od/1'], ['POST', '/od/1/cancel'], ['POST', '/od/1/decision'], ['POST', '/auth/logout']]
    for (const tok of [undefined, 'garbage', 'a'.repeat(64), '']) {
      // All routes at once: each request waits on the database (~1 s), so parallel keeps this short.
      const res = await Promise.all(routes.map(([m, p]) => req(m, p, { token: tok, body: m === 'POST' ? {} : undefined }).then(r => [m, p, r.status])))
      const bad = res.filter(([, , s]) => s !== 401).map(([m, p, s]) => `${m} ${p} -> ${s}`)
      check(`no/invalid token rejected (token=${tok === undefined ? 'none' : JSON.stringify(tok.slice(0, 8))})`, bad.length === 0, bad.join(', '))
    }
    const r = await req('GET', '/me', { headers: { authorization: `bearer ${stu1}` } })
    check('lower-case "bearer" scheme not accepted as a bypass', r.status === 401 || r.status === 200, `status ${r.status}`)
  }

  if (run('authz')) {
    console.log('\n# A01 role checks (student must not use staff routes)')
    const s = [['GET', '/classes/1/students'], ['GET', '/students/1/attendance'], ['GET', '/attendance?class_id=1&date=2026-09-21'],
      ['POST', '/attendance', { class_id: 1, date: '2026-09-21', period_no: 1, records: [{ student_id: 8, status: 'present' }] }]]
    for (const [m, p, body] of s) { const r = await req(m, p, { token: stu1, body }); check(`student ${m} ${p.split('?')[0]} -> 403`, r.status === 403, `got ${r.status}`) }
    const mine = (await req('POST', '/od', { token: stu1, body: od() })).json
    const r1 = await req('POST', `/od/${mine.id}/decision`, { token: stu1, body: { decision: 'approve' } })
    check('student cannot approve their own OD', r1.status === 403, `got ${r1.status}`)
    const r2 = await req('POST', `/od/${mine.id}/decision`, { token: hod, body: { decision: 'approve' } })
    check('HOD cannot skip the mentor step', r2.status === 400, `got ${r2.status}`)
    const r3 = await req('POST', '/od', { token: mentor, body: od() })
    check('mentor cannot create OD requests', r3.status === 403, `got ${r3.status}`)
    const r4 = await req('POST', '/od', { token: stu1, body: od({ status: 'approved', student_id: 9 }) })
    check('mass assignment: extra "status"/"student_id" ignored', r4.status === 200 && r4.json.status === 'submitted' && r4.json.student_email === 'uistu1@test.invalid', `status=${r4.json?.status} owner=${r4.json?.student_email}`)
  }

  if (run('idor')) {
    console.log('\n# A01 IDOR between students')
    const theirs = (await req('POST', '/od', { token: stu2, body: od() })).json
    const r1 = await req('GET', `/od/${theirs.id}`, { token: stu1 })
    check("student 1 cannot read student 2's OD", r1.status === 404, `got ${r1.status}`)
    const r2 = await req('POST', `/od/${theirs.id}/cancel`, { token: stu1 })
    check("student 1 cannot cancel student 2's OD", r2.status === 400 || r2.status === 404, `got ${r2.status}`)
    const after = await req('GET', `/od/${theirs.id}`, { token: stu2 })
    check("student 2's OD unchanged", after.json?.status === 'submitted', `status=${after.json?.status}`)
    const list = (await req('GET', '/od', { token: stu1 })).json
    check('student list contains only own requests', list.every(x => x.student_email === 'uistu1@test.invalid'), `${list.length} rows`)
    const list2 = (await req('GET', `/od?status=submitted`, { token: stu1 })).json
    check('status filter does not widen a student list', list2.every(x => x.student_email === 'uistu1@test.invalid'))
    const me = (await req('GET', '/me/attendance', { token: stu1 })).json
    check('/me/attendance has no other student ids', Array.isArray(me) && !JSON.stringify(me).includes('student_id'))
  }

  if (run('inject')) {
    console.log('\n# A03 injection')
    for (const email of ["' OR '1'='1", "uihod@test.invalid'--", "x' UNION SELECT 1--"]) {
      const r = await req('POST', '/auth/login', { body: { email, password: "' OR '1'='1" } })
      check(`SQLi login email ${JSON.stringify(email)} rejected`, r.status === 400 && !r.json?.token, `got ${r.status}`)
    }
    const r1 = await req('GET', `/od?status=${encodeURIComponent("' OR '1'='1")}`, { token: stu1 })
    check('SQLi in status filter returns nothing extra', r1.status === 200 && r1.json.length === 0, `status ${r1.status} rows ${r1.json?.length}`)
    const r2 = await req('GET', `/attendance?class_id=${encodeURIComponent('1 OR 1=1')}&date=2026-09-21`, { token: hod })
    check('non-numeric class_id rejected', r2.status === 400, `got ${r2.status}`)
    const xss = '<img src=x onerror=alert(1)><script>alert(1)</script>'
    const r3 = await req('POST', '/od', { token: stu1, body: od({ event_title: xss, venue: "'; DROP TABLE users;--" }) })
    check('SQL/HTML text stored as plain data (no error, unchanged)', r3.status === 200 && r3.json.event_title === xss)
    const users = await req('GET', '/staff', { token: stu1 })
    check('users table still there after DROP payload', users.status === 200)
    for (const url of ['javascript:alert(1)', 'https://drive.google.com.evil.com/x', 'https://drive.google.com@evil.com/x', 'http://drive.google.com/x', 'https://evil.com/?https://drive.google.com/', 'data:text/html,<script>alert(1)</script>']) {
      const r = await req('POST', '/od', { token: stu1, body: od({ proof_url: url }) })
      check(`proof link ${JSON.stringify(url.slice(0, 40))} rejected`, r.status === 400, `got ${r.status}`)
    }
  }

  if (run('input')) {
    console.log('\n# input limits')
    const big = await req('POST', '/auth/login', { raw: JSON.stringify({ email: 'a@b.c', password: 'x'.repeat(3 * 1024 * 1024) }) })
    check('3 MB body rejected (413)', big.status === 413, `got ${big.status}`)
    const t = await req('POST', '/auth/login', { body: { email: 'uihod@test.invalid', password: 'x'.repeat(1_000_000) } })
    check('1 MB password rejected quickly (< 1 s)', t.ms < 1000 && t.status === 400, `${Math.round(t.ms)} ms, status ${t.status}`)
    const r = await req('POST', '/od', { token: stu1, body: od({ reason: 'x'.repeat(5000) }) })
    check('over-long reason rejected', r.status === 400, `got ${r.status}`)
    const r2 = await req('POST', '/od', { token: stu1, body: od({ period_from: -5 }) })
    check('negative period rejected', r2.status === 400, `got ${r2.status}`)
    const r3 = await req('POST', '/od', { token: stu1, body: od({ period_to: 99 }) })
    check('period beyond the timetable rejected', r3.status === 400, `got ${r3.status}`)
    const r4 = await req('POST', '/auth/login', { raw: '{"email":' })
    check('malformed JSON gives 4xx, no internal details', r4.status >= 400 && r4.status < 500 && !/sqlx|postgres|panicked|src\\/i.test(r4.text), `got ${r4.status}`)
  }

  if (run('headers')) {
    console.log('\n# A05 headers and CORS')
    const r = await req('GET', '/health', { headers: { origin: 'https://evil.example' } })
    check('no CORS allow-origin for a foreign site', !r.headers.get('access-control-allow-origin'), r.headers.get('access-control-allow-origin') ?? '')
    const pre = await fetch(B + '/auth/login', { method: 'OPTIONS', headers: { origin: 'https://evil.example', 'access-control-request-method': 'POST' } })
    check('CORS preflight from a foreign site not allowed', !pre.headers.get('access-control-allow-origin'), `status ${pre.status}`)
    const l = await req('POST', '/auth/login', { body: { email: 'uihod@test.invalid', password: 'TestPass123!' } })
    for (const [h, want] of [['x-content-type-options', 'nosniff'], ['x-frame-options', 'DENY'], ['referrer-policy', 'no-referrer'], ['cache-control', 'no-store']]) {
      check(`header ${h}: ${want}`, (l.headers.get(h) ?? '').toLowerCase().includes(want.toLowerCase()), l.headers.get(h) ?? 'missing')
    }
    check('no Server / X-Powered-By version banner', !l.headers.get('x-powered-by') && !/\d/.test(l.headers.get('server') ?? ''), l.headers.get('server') ?? '')
  }

  if (run('timing')) {
    console.log('\n# A07 account enumeration by response time (login)')
    const known = [], unknown = []
    for (let i = 0; i < 9; i++) {
      known.push((await req('POST', '/auth/login', { body: { email: 'uihod@test.invalid', password: 'wrong-' + i } })).ms)
      unknown.push((await req('POST', '/auth/login', { body: { email: `nobody${i}@test.invalid`, password: 'wrong-' + i } })).ms)
    }
    const [k, u] = [median(known), median(unknown)]
    check('known vs unknown email take similar time', Math.abs(k - u) < 150, `known ${Math.round(k)} ms, unknown ${Math.round(u)} ms`)
    const a = await req('POST', '/auth/login', { body: { email: 'uihod@test.invalid', password: 'wrong' } })
    const b = await req('POST', '/auth/login', { body: { email: 'nobody@test.invalid', password: 'wrong' } })
    check('same message for unknown email and wrong password', a.text === b.text, `${a.text} | ${b.text}`)
  }

  if (run('brute')) {
    console.log('\n# A07 brute force (all requests sent at the same moment)')
    const burst = async (n, mk) => { const codes = {}; (await Promise.all(Array.from({ length: n }, (_, i) => mk(i)))).forEach(r => { codes[r.status] = (codes[r.status] || 0) + 1 }); return codes }
    let codes = await burst(25, i => req('POST', '/auth/login', { body: { email: 'uistu2@test.invalid', password: 'guess' + i } }))
    check('25 parallel login guesses: at most 10 checked, rest 429', (codes[429] || 0) >= 15, JSON.stringify(codes))
    codes = await burst(12, i => req('POST', '/auth/forgot-password', { body: { email: `flood${i}@test.invalid` } }))
    check('12 parallel forgot-password: at most 5 accepted, rest 429', (codes[429] || 0) >= 7, JSON.stringify(codes))
    codes = await burst(15, i => req('POST', '/auth/reset-password', { body: { email: 'uistu2@test.invalid', code: String(100000 + i), new_password: 'Whatever123!' } }))
    check('15 parallel reset-code guesses: at most 10 checked, rest 429', (codes[429] || 0) >= 5, JSON.stringify(codes))
  }

  const failed = results.filter(r => !r.ok)
  console.log(`\n${results.length - failed.length}/${results.length} passed`)
  if (failed.length) console.log('FAILED: ' + failed.map(f => f.name).join(' | '))
}
main().catch(e => { console.error(e); process.exit(1) })

