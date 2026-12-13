import { chromium } from '@playwright/test'
import fs from 'fs'
import { fileURLToPath } from 'url'
import { dirname, resolve } from 'path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const API = 'http://localhost:3000/api/v1'
const APP = 'http://localhost:5173'
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const OUT = resolve(__dirname, '../images')

const now = new Date()
const year = now.getFullYear()
const month = now.getMonth() + 1
const monthKey = `${year}-${String(month).padStart(2, '0')}`
const SUFFIX = String(Date.now()).slice(-6)

const TEST_USER_P1 = `screenshot-test-p1-${SUFFIX}`
const TEST2_USER_P1 = `screenshot-test2-p1-${SUFFIX}`
const PA_USER_P1 = `screenshot-pa-p1-${SUFFIX}`
const TEST_USER_P2 = `screenshot-test-p2-${SUFFIX}`
const PA_USER_P2 = `screenshot-pa-p2-${SUFFIX}`
const CHANGEPWD_USER = `screenshot-changepwd-${SUFFIX}`

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function cleanupPreviousTestData(token) {
  try {
    const users = await api('/users', { token })
    const userList = Array.isArray(users) ? users : users?.list || []
    for (const u of userList) {
      if (String(u.username).startsWith('screenshot-')) {
        await api(`/users/${u.id}`, { method: 'DELETE', token }).catch(() => {})
      }
    }
    const roles = await api('/roles', { token })
    const roleList = Array.isArray(roles) ? roles : []
    for (const r of roleList) {
      if (String(r.name).startsWith('测试角色-截图')) {
        await api(`/roles/${r.id}`, { method: 'DELETE', token }).catch(() => {})
      }
    }
    const shifts = await api('/shift-types', { token })
    const shiftList = Array.isArray(shifts) ? shifts : []
    for (const s of shiftList) {
      if (String(s.code).startsWith('TEST-')) {
        await api(`/shift-types/${s.id}`, { method: 'DELETE', token }).catch(() => {})
      }
    }
    const templates = await api('/schedule-templates', { token })
    const templateList = Array.isArray(templates) ? templates : []
    for (const t of templateList) {
      if (String(t.name).startsWith('截图模板')) {
        await api(`/schedule-templates/${t.id}`, { method: 'DELETE', token }).catch(() => {})
      }
    }
    const projects = await api('/projects', { token })
    const projectList = Array.isArray(projects) ? projects : []
    for (const p of projectList) {
      if (String(p.name).startsWith('截图项目')) {
        await api(`/projects/${p.id}`, { method: 'PUT', token, body: { status: 0 } }).catch(() => {})
      }
    }
    console.log('previous test data cleaned')
  } catch (e) {
    console.log('cleanup previous data skipped', e.message)
  }
}

async function api(path, opts = {}) {
  const headers = { 'Content-Type': 'application/json' }
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`
  if (opts.projectId) headers['X-Project-Id'] = String(opts.projectId)

  const res = await fetch(API + path, {
    headers,
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    console.error('API error', path, data)
    throw new Error(JSON.stringify(data) || res.statusText)
  }
  return data && typeof data === 'object' && 'data' in data ? data.data : data
}

async function login(username, password) {
  return api('/auth/login', { method: 'POST', body: { username, password } })
}

async function changePassword(token, oldPassword, newPassword) {
  return api('/auth/password', {
    method: 'POST',
    token,
    body: { oldPassword, newPassword },
  })
}

async function waitNetwork(page) {
  await page.waitForLoadState('networkidle').catch(() => {})
  await sleep(800)
}

async function screenshot(page, name) {
  const file = `${OUT}/${name}.png`
  // 移除所有 Vant Toast/Notify 遮罩，避免遮挡界面
  await page.locator('.van-toast, .van-notify').evaluateAll((els) => els.forEach((el) => el.remove())).catch(() => {})
  await page.screenshot({ path: file, fullPage: false })
  console.log('screenshot', file)
}

async function loginUI(page, username, password) {
  await page.goto(`${APP}/#/login`)
  await page.getByPlaceholder('请输入用户名').fill(username)
  await page.getByPlaceholder('请输入密码').fill(password)
  await page.getByRole('button', { name: '登录' }).click()
  // 等待登录成功/失败提示消失，避免遮挡后续截图
  await page.locator('.van-toast').waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {})
  await waitNetwork(page)
}

async function selectProject(page, projectName) {
  // 点击顶部项目切换器展开下拉
  await page.locator('.project-selector .van-dropdown-menu__title').click()
  await sleep(300)
  // 在弹出的下拉项中精确匹配第一个选项
  await page.locator('.van-dropdown-item').getByText(projectName).first().click()
  await sleep(800)
}

function makeItems(monthKey, daysInMonth, patternFn) {
  const items = []
  for (let d = 1; d <= daysInMonth; d++) {
    const date = `${monthKey}-${String(d).padStart(2, '0')}`
    const st = patternFn(d)
    if (st) items.push({ workDate: date, shiftTypeId: st })
  }
  return items
}

async function main() {
  if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true })

  // 1. 管理员登录并准备测试数据
  const admin = await login('admin', 'Admin1234')
  const adminToken = admin.access_token
  console.log('admin login ok')

  await cleanupPreviousTestData(adminToken)

  // 创建两个项目
  const project1 = await api('/projects', {
    method: 'POST',
    token: adminToken,
    body: { name: '截图项目一', code: `SHOT-P1-${SUFFIX}`, remark: '用于截图的项目一' },
  })
  const project2 = await api('/projects', {
    method: 'POST',
    token: adminToken,
    body: { name: '截图项目二', code: `SHOT-P2-${SUFFIX}`, remark: '用于截图的项目二' },
  })
  console.log('projects ok', project1.id, project2.id)

  // 为每个项目创建班次类型
  const p1A = await api('/shift-types', {
    method: 'POST',
    token: adminToken,
    projectId: project1.id,
    body: { name: '白班', code: `TEST-A-P1-${SUFFIX}`, color: '#F44336', attendanceType: 1, remark: '' },
  })
  const p1B = await api('/shift-types', {
    method: 'POST',
    token: adminToken,
    projectId: project1.id,
    body: { name: '夜班', code: `TEST-B-P1-${SUFFIX}`, color: '#2196F3', attendanceType: 1, remark: '' },
  })
  const p1Rest = await api('/shift-types', {
    method: 'POST',
    token: adminToken,
    projectId: project1.id,
    body: { name: '休息', code: `TEST-休-P1-${SUFFIX}`, color: '#FFC107', attendanceType: 0, remark: '' },
  })
  const p1ShiftIds = [p1A.id, p1B.id, p1Rest.id]

  const p2A = await api('/shift-types', {
    method: 'POST',
    token: adminToken,
    projectId: project2.id,
    body: { name: '早班', code: `TEST-A-P2-${SUFFIX}`, color: '#4CAF50', attendanceType: 1, remark: '' },
  })
  const p2B = await api('/shift-types', {
    method: 'POST',
    token: adminToken,
    projectId: project2.id,
    body: { name: '晚班', code: `TEST-B-P2-${SUFFIX}`, color: '#9C27B0', attendanceType: 1, remark: '' },
  })
  const p2ShiftIds = [p2A.id, p2B.id]
  console.log('shift types ok')

  // 为每个项目创建角色
  const roleP1 = await api('/roles', {
    method: 'POST',
    token: adminToken,
    projectId: project1.id,
    body: { name: `测试角色-截图-P1-${SUFFIX}`, remark: '仅供截图使用', shiftTypeIds: p1ShiftIds },
  })
  const roleP2 = await api('/roles', {
    method: 'POST',
    token: adminToken,
    projectId: project2.id,
    body: { name: `测试角色-截图-P2-${SUFFIX}`, remark: '仅供截图使用', shiftTypeIds: p2ShiftIds },
  })
  console.log('roles ok')

  // 创建用户：项目一（2普通 + 1项目管理员），项目二（1普通 + 1项目管理员），改密用户
  const p1User = await api('/users', {
    method: 'POST',
    token: adminToken,
    body: { username: TEST_USER_P1, initialPassword: 'Test1234', realName: '项目一员工甲', roleId: roleP1.id, projectId: project1.id },
  })
  const p1User2 = await api('/users', {
    method: 'POST',
    token: adminToken,
    body: { username: TEST2_USER_P1, initialPassword: 'Test1234', realName: '项目一员工乙', roleId: roleP1.id, projectId: project1.id },
  })
  const paP1 = await api('/users', {
    method: 'POST',
    token: adminToken,
    body: { username: PA_USER_P1, initialPassword: 'Test1234', realName: '项目一管理员', roleId: roleP1.id, projectId: project1.id, isProjectAdmin: true },
  })
  const p2User = await api('/users', {
    method: 'POST',
    token: adminToken,
    body: { username: TEST_USER_P2, initialPassword: 'Test1234', realName: '项目二员工', roleId: roleP2.id, projectId: project2.id },
  })
  const paP2 = await api('/users', {
    method: 'POST',
    token: adminToken,
    body: { username: PA_USER_P2, initialPassword: 'Test1234', realName: '项目二管理员', roleId: roleP2.id, projectId: project2.id, isProjectAdmin: true },
  })
  const changePwdUser = await api('/users', {
    method: 'POST',
    token: adminToken,
    body: { username: CHANGEPWD_USER, initialPassword: 'Test1234', realName: '待改密员工', roleId: roleP1.id, projectId: project1.id },
  })
  console.log('users ok')

  // 改密跳过首次登录强制改密
  for (const u of [p1User, p1User2, paP1, p2User, paP2, changePwdUser]) {
    const l = await login(u.username, 'Test1234')
    await changePassword(l.access_token, 'Test1234', 'Test1234')
  }
  console.log('passwords changed')

  // 为两个项目设置时间窗和排班规则
  const startAt = new Date(year, month - 1, 1, 0, 0, 0).toISOString()
  const endAt = new Date(year, month, 0, 23, 59, 59).toISOString()
  for (const pid of [project1.id, project2.id]) {
    await api('/schedule-windows', {
      method: 'PUT',
      token: adminToken,
      projectId: pid,
      body: { monthKey, startAt, endAt },
    })
    const shifts = pid === project1.id ? p1ShiftIds : p2ShiftIds
    await api('/schedule-rules', {
      method: 'PUT',
      token: adminToken,
      projectId: pid,
      body: {
        monthKey,
        rules: [
          { ruleType: 1, shiftTypeId: shifts[0], maxCount: 31 },
          { ruleType: 1, shiftTypeId: shifts[1], maxCount: 31 },
        ],
      },
    })
  }
  console.log('windows and rules ok')

  // 给员工排班
  const daysInMonth = new Date(year, month, 0).getDate()
  const p1UserLogin = await login(p1User.username, 'Test1234')
  const p1User2Login = await login(p1User2.username, 'Test1234')
  const p2UserLogin = await login(p2User.username, 'Test1234')

  const p1Items1 = makeItems(monthKey, daysInMonth, (d) => {
    if (d % 7 === 0 || d % 7 === 6) return p1Rest.id
    if (d % 3 === 0) return p1B.id
    return p1A.id
  })
  const p1Items2 = makeItems(monthKey, daysInMonth, (d) => {
    if (d % 7 === 0) return p1Rest.id
    if (d % 5 === 0) return p1B.id
    return p1A.id
  })
  const p2Items1 = makeItems(monthKey, daysInMonth, (d) => {
    if (d % 7 === 0) return p2B.id
    return p2A.id
  })

  await api('/schedules/mine', { method: 'POST', token: p1UserLogin.access_token, body: { year, month, items: p1Items1 } })
  await api('/schedules/mine', { method: 'POST', token: p1User2Login.access_token, body: { year, month, items: p1Items2 } })
  await api('/schedules/mine', { method: 'POST', token: p2UserLogin.access_token, body: { year, month, items: p2Items1 } })
  console.log('schedules ok')

  // 发起换班（项目一内）
  const p1Mine1 = await api(`/schedules/mine?year=${year}&month=${month}`, { token: p1UserLogin.access_token })
  const p1Mine2 = await api(`/schedules/mine?year=${year}&month=${month}`, { token: p1User2Login.access_token })
  const appSched = p1Mine1.schedules.find((s) => s.shiftType?.id === p1A.id)
  const tgtSched = p1Mine2.schedules.find((s) => s.shiftType?.id === p1A.id && s.workDate !== appSched?.workDate)
  if (appSched && tgtSched) {
    await api('/swaps', {
      method: 'POST',
      token: p1UserLogin.access_token,
      body: {
        applicantScheduleId: appSched.id,
        targetUserId: p1User2.id,
        targetScheduleId: tgtSched.id,
        swapType: 1,
        reason: '家中有事，想换个班',
      },
    })
    console.log('swap ok')
  }

  // 创建初始化模板和系统设置
  await api('/schedule-templates', {
    method: 'POST',
    token: adminToken,
    projectId: project1.id,
    body: {
      name: '截图模板-固定',
      templateType: 1,
      items: [
        { userId: p1User.id, monday: p1A.id, tuesday: p1A.id, wednesday: p1A.id, thursday: p1B.id, friday: p1B.id, saturday: p1Rest.id, sunday: p1Rest.id },
        { userId: p1User2.id, monday: p1B.id, tuesday: p1B.id, wednesday: p1A.id, thursday: p1A.id, friday: p1A.id, saturday: p1Rest.id, sunday: p1Rest.id },
      ],
    },
  })
  await api('/schedule-templates', {
    method: 'POST',
    token: adminToken,
    projectId: project1.id,
    body: {
      name: '截图模板-随机',
      templateType: 2,
      replaceShiftTypeId: p1A.id,
      replacedShiftTypeId: p1B.id,
      targetUserIds: [p1User.id, p1User2.id],
    },
  })
  await api('/settings', {
    method: 'PUT',
    token: adminToken,
    projectId: project1.id,
    body: [{ settingKey: 'defaultScheduleMonth', settingValue: monthKey, remark: '截图用默认月份' }],
  })
  console.log('templates and settings ok')

  // 2. 启动 Playwright 截图
  const browser = await chromium.launch({
    executablePath: CHROME,
    headless: true,
  })

  const capture = async (name, fn) => {
    const context = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true })
    const page = await context.newPage()
    try {
      await fn(page)
      await screenshot(page, name)
    } finally {
      await context.close()
    }
  }

  await capture('login', async (page) => {
    await page.goto(`${APP}/#/login`)
    await waitNetwork(page)
  })

  await capture('change-password', async (page) => {
    await loginUI(page, CHANGEPWD_USER, 'Test1234')
    await page.goto(`${APP}/#/change-password`)
    await waitNetwork(page)
  })

  await capture('dashboard', async (page) => {
    await loginUI(page, p1User.username, 'Test1234')
    await page.goto(`${APP}/#/dashboard`)
    await waitNetwork(page)
  })

  await capture('my-schedule', async (page) => {
    await loginUI(page, p1User.username, 'Test1234')
    await page.goto(`${APP}/#/my-schedule`)
    await waitNetwork(page)
  })

  await capture('my-schedule-user-list', async (page) => {
    await loginUI(page, paP1.username, 'Test1234')
    await page.goto(`${APP}/#/my-schedule`)
    await waitNetwork(page)
  })

  await capture('my-schedule-picker', async (page) => {
    await loginUI(page, p1User.username, 'Test1234')
    await page.goto(`${APP}/#/my-schedule`)
    await waitNetwork(page)
    await page.locator('.days-grid .day-cell').nth(14).click()
    await sleep(500)
  })

  await capture('all-schedule', async (page) => {
    await loginUI(page, p1User.username, 'Test1234')
    await page.goto(`${APP}/#/all-schedule`)
    await waitNetwork(page)
  })

  await capture('all-schedule-admin', async (page) => {
    await loginUI(page, paP1.username, 'Test1234')
    await page.goto(`${APP}/#/all-schedule`)
    await waitNetwork(page)
    await page.locator('.shift-cell').first().click()
    await sleep(500)
  })

  await capture('all-schedule-export', async (page) => {
    await loginUI(page, paP1.username, 'Test1234')
    await page.goto(`${APP}/#/all-schedule`)
    await waitNetwork(page)
  })

  await capture('swap-list', async (page) => {
    await loginUI(page, p1User.username, 'Test1234')
    await page.goto(`${APP}/#/swaps`)
    await waitNetwork(page)
  })

  await capture('swap-admin', async (page) => {
    await loginUI(page, paP1.username, 'Test1234')
    await page.goto(`${APP}/#/swaps`)
    await waitNetwork(page)
  })

  await capture('swap-create', async (page) => {
    await loginUI(page, p1User.username, 'Test1234')
    await page.goto(`${APP}/#/swaps`)
    await waitNetwork(page)
    await page.getByRole('button', { name: '发起换班' }).click()
    await sleep(500)
  })

  await capture('profile', async (page) => {
    await loginUI(page, p1User.username, 'Test1234')
    await page.goto(`${APP}/#/profile`)
    await waitNetwork(page)
  })

  await capture('project-selector', async (page) => {
    await loginUI(page, 'admin', 'Admin1234')
    await page.goto(`${APP}/#/admin/users`)
    await waitNetwork(page)
  })

  await capture('admin-projects', async (page) => {
    await loginUI(page, 'admin', 'Admin1234')
    await page.goto(`${APP}/#/admin/projects`)
    await waitNetwork(page)
  })

  await capture('admin-projects-form', async (page) => {
    await loginUI(page, 'admin', 'Admin1234')
    await page.goto(`${APP}/#/admin/projects`)
    await waitNetwork(page)
    await page.locator('.toolbar .van-button').first().click()
    await sleep(500)
  })

  await capture('admin-users', async (page) => {
    await loginUI(page, 'admin', 'Admin1234')
    await selectProject(page, '截图项目一')
    await page.goto(`${APP}/#/admin/users`)
    await waitNetwork(page)
  })

  await capture('admin-users-form', async (page) => {
    await loginUI(page, 'admin', 'Admin1234')
    await selectProject(page, '截图项目一')
    await page.goto(`${APP}/#/admin/users`)
    await waitNetwork(page)
    await page.locator('.toolbar .van-button').first().click()
    await sleep(500)
  })

  await capture('admin-roles', async (page) => {
    await loginUI(page, 'admin', 'Admin1234')
    await selectProject(page, '截图项目一')
    await page.goto(`${APP}/#/admin/roles`)
    await waitNetwork(page)
  })

  await capture('admin-roles-form', async (page) => {
    await loginUI(page, 'admin', 'Admin1234')
    await selectProject(page, '截图项目一')
    await page.goto(`${APP}/#/admin/roles`)
    await waitNetwork(page)
    await page.locator('.toolbar .van-button').first().click()
    await sleep(500)
  })

  await capture('admin-shift-types', async (page) => {
    await loginUI(page, 'admin', 'Admin1234')
    await selectProject(page, '截图项目一')
    await page.goto(`${APP}/#/admin/shift-types`)
    await waitNetwork(page)
  })

  await capture('admin-shift-types-form', async (page) => {
    await loginUI(page, 'admin', 'Admin1234')
    await selectProject(page, '截图项目一')
    await page.goto(`${APP}/#/admin/shift-types`)
    await waitNetwork(page)
    await page.locator('.toolbar .van-button').first().click()
    await sleep(500)
  })

  await capture('admin-rules', async (page) => {
    await loginUI(page, 'admin', 'Admin1234')
    await selectProject(page, '截图项目一')
    await page.goto(`${APP}/#/admin/schedule-rules`)
    await waitNetwork(page)
  })

  await capture('admin-schedule-templates', async (page) => {
    await loginUI(page, 'admin', 'Admin1234')
    await selectProject(page, '截图项目一')
    await page.goto(`${APP}/#/admin/schedule-templates`)
    await waitNetwork(page)
  })

  await capture('admin-schedule-templates-fixed-form', async (page) => {
    await loginUI(page, 'admin', 'Admin1234')
    await selectProject(page, '截图项目一')
    await page.goto(`${APP}/#/admin/schedule-templates`)
    await waitNetwork(page)
    await page.locator('.toolbar .van-button').first().click()
    await sleep(500)
  })

  await capture('admin-schedule-templates-random-form', async (page) => {
    await loginUI(page, 'admin', 'Admin1234')
    await selectProject(page, '截图项目一')
    await page.goto(`${APP}/#/admin/schedule-templates`)
    await waitNetwork(page)
    await page.locator('.toolbar .van-button').first().click()
    await sleep(500)
    // 切换到随机模板
    await page.locator('.template-type-picker').click().catch(() => {})
  })

  await capture('admin-all-schedule-init', async (page) => {
    await loginUI(page, 'admin', 'Admin1234')
    await selectProject(page, '截图项目一')
    await page.goto(`${APP}/#/all-schedule`)
    await waitNetwork(page)
    await page.getByRole('button', { name: '初始化' }).click()
    await sleep(500)
  })

  await capture('admin-settings', async (page) => {
    await loginUI(page, 'admin', 'Admin1234')
    await selectProject(page, '截图项目一')
    await page.goto(`${APP}/#/admin/settings`)
    await waitNetwork(page)
  })

  await capture('admin-settings-form', async (page) => {
    await loginUI(page, 'admin', 'Admin1234')
    await selectProject(page, '截图项目一')
    await page.goto(`${APP}/#/admin/settings`)
    await waitNetwork(page)
    await page.locator('.month-input').click()
    await sleep(500)
  })

  await capture('admin-schedule-statistics', async (page) => {
    await loginUI(page, 'admin', 'Admin1234')
    await selectProject(page, '截图项目一')
    await page.goto(`${APP}/#/admin/schedule-statistics`)
    await waitNetwork(page)
  })

  await capture('admin-schedule-statistics-range', async (page) => {
    await loginUI(page, 'admin', 'Admin1234')
    await selectProject(page, '截图项目一')
    await page.goto(`${APP}/#/admin/schedule-statistics`)
    await waitNetwork(page)
    await page.getByRole('button', { name: '设置起始月份' }).click()
    await sleep(500)
  })

  await browser.close()
  console.log('all screenshots done')

  // 3. 清理测试数据
  try {
    for (const u of [p1User, p1User2, paP1, p2User, paP2, changePwdUser]) {
      await api(`/users/${u.id}`, { method: 'DELETE', token: adminToken }).catch(() => {})
    }
    await api(`/roles/${roleP1.id}`, { method: 'DELETE', token: adminToken }).catch(() => {})
    await api(`/roles/${roleP2.id}`, { method: 'DELETE', token: adminToken }).catch(() => {})
    for (const s of [p1A, p1B, p1Rest, p2A, p2B]) {
      await api(`/shift-types/${s.id}`, { method: 'DELETE', token: adminToken }).catch(() => {})
    }
    for (const p of [project1, project2]) {
      await api(`/projects/${p.id}`, { method: 'PUT', token: adminToken, body: { status: 0 } }).catch(() => {})
    }
    console.log('cleanup done')
  } catch (e) {
    console.error('cleanup failed', e.message)
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
