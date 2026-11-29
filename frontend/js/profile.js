const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^0\d{9}$/;

const MOCK_PERMISSIONS = {
  // [Xem, Thêm, Sửa, Xóa]
  ADMIN:      { 'Tài sản': [1,1,1,1], 'Danh mục và vị trí': [1,1,1,1], 'Mã QR': [1,1,1,1], 'Bảo trì và sửa chữa': [1,1,1,1], 'Người dùng và phân quyền': [1,1,1,1], 'Báo cáo': [1,1,1,1] },
  MANAGER:    { 'Tài sản': [1,1,1,0], 'Danh mục và vị trí': [1,1,1,0], 'Mã QR': [1,1,0,0], 'Bảo trì và sửa chữa': [1,1,1,0], 'Người dùng và phân quyền': [0,0,0,0], 'Báo cáo': [1,0,0,0] },
  TECHNICIAN: { 'Tài sản': [1,0,0,0], 'Danh mục và vị trí': [1,0,0,0], 'Mã QR': [1,0,0,0], 'Bảo trì và sửa chữa': [1,1,1,0], 'Người dùng và phân quyền': [0,0,0,0], 'Báo cáo': [0,0,0,0] },
};

const MOCK_TASKS = {
  1: [],
  2: [
    { code: 'CAM-0012', name: 'Camera cổng chính',  type: 'Bảo trì định kỳ', due: '2026-11-28', status: 'Sắp đến hạn' },
    { code: 'SRV-0003', name: 'Máy chủ lưu trữ NVR', type: 'Kiểm tra',        due: '2026-12-05', status: 'Đã lên lịch' },
  ],
  3: [
    { code: 'SNS-0045', name: 'Cảm biến cửa kho B', type: 'Sửa chữa', due: '2026-11-22', status: 'Quá hạn' },
  ],
};

const MOCK_ACTIVITY = {
  1: [
    { at: '2026-11-24T01:11:00', text: 'Đăng nhập hệ thống' },
    { at: '2026-11-24T00:55:00', text: 'Tạo tài khoản an.nv' },
    { at: '2026-11-24T00:51:00', text: 'Khởi tạo tài khoản quản trị' },
  ],
  2: [
    { at: '2026-11-23T16:40:00', text: 'Đăng nhập hệ thống' },
    { at: '2026-11-20T10:15:00', text: 'Cập nhật số điện thoại' },
  ],
  3: [
    { at: '2026-11-02T11:00:00', text: 'Tài khoản bị khóa bởi quản trị viên' },
    { at: '2026-11-01T08:05:00', text: 'Đăng nhập hệ thống' },
  ],
};

// ===== Lớp gọi dữ liệu: chỉ sửa chỗ này khi nối backend =====
const api = {
  async listUsers() {
    return dataApi.listUsers();
  },
  async updateProfile(id, data) {
    if (USE_MOCK) {
      await wait(500);
      Object.assign(findMock(id), data, { updatedAt: new Date().toISOString() });
      return clone(findMock(id));
    }
    return profileRequest('PUT', `/users/${id}/profile`, data);
  },
  async changePassword(id, newPassword) {
    if (USE_MOCK) { await wait(500); return true; }
    return profileRequest('PUT', `/users/${id}/password`, { newPassword });
  },
  async setActive(id, isActive) {
    if (USE_MOCK) {
      await wait(400);
      Object.assign(findMock(id), { isActive });
      return clone(findMock(id));
    }
    return profileRequest('PUT', `/users/${id}/active`, { isActive });
  },
};

async function profileRequest(method, path, body) {
  const token = localStorage.getItem(TOKEN_KEY);
  const res = await fetch(API_BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.status === 204 ? true : res.json();
}
const findMock = (id) => MOCK_USERS.find((u) => u.id === id);

// ===== Trạng thái =====
let users = [];
let current = null;      // người đang được xem
let editing = false;
let activeTab = 'info';

// ===== Phần tử =====
const $ = (id) => document.getElementById(id);
const infoList = $('infoList');
const sidePane = $('sidePane');
const notice = $('notice');

// ===== Hàm phụ =====
function showNotice(type, text) {
  notice.className = 'notice notice--' + type;
  notice.textContent = text;
  notice.hidden = false;
}
function hideNotice() { notice.hidden = true; }

const ICON = {
  crown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/></svg>',
  mail:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>',
  phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/></svg>',
  lockd: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  edit:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
  key:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/></svg>',
  unlock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7-2.5"/></svg>',
  hist:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 8v5l3 2"/></svg>',
};

// ===== Vẽ tab Thông tin =====
function renderInfo() {
  const u = current;
  const role = ROLE_INFO[u.role] || { label: u.role, cls: '' };
  const isSelf = u.id === ME_ID;

  const field = (id, label, type, value, hint) => `
    <div class="row">
      <dt><label for="${id}">${label}</label></dt>
      <dd>
        <div style="width:100%">
          <input class="input" id="${id}" name="${id}" type="${type}" value="${esc(value)}" autocomplete="off">
          <div class="err" id="${id}Err"></div>
          ${hint ? `<div class="hint">${hint}</div>` : ''}
        </div>
      </dd>
    </div>`;

  infoList.innerHTML = `
    ${editing ? field('fullName', 'Họ tên', 'text', u.fullName) : `<div class="row"><dt>Họ tên</dt><dd>${esc(u.fullName)}</dd></div>`}
    <div class="row"><dt>Tên đăng nhập</dt><dd>${esc(u.username)}${editing ? '<span class="hint">Không đổi được</span>' : ''}</dd></div>
    <div class="row"><dt>Vai trò</dt><dd><span class="badge ${role.cls}">${u.role === 'ADMIN' ? ICON.crown : ''}${esc(role.label)}</span></dd></div>
    ${editing ? field('email', 'Email', 'email', u.email) : `<div class="row"><dt>Email</dt><dd>${ICON.mail}${esc(u.email) || '—'}</dd></div>`}
    ${editing ? field('phone', 'Điện thoại', 'tel', u.phone, '10 chữ số, bắt đầu bằng 0')
              : `<div class="row"><dt>Điện thoại</dt><dd>${u.phone ? ICON.phone : ''}${fmtPhone(u.phone)}</dd></div>`}
    <div class="row"><dt>Trạng thái</dt><dd>${u.isActive
      ? `<span class="badge badge--ok">${ICON.check}Đang hoạt động</span>`
      : `<span class="badge badge--off">${ICON.lockd}Đã khóa</span>`}</dd></div>
    <div class="row"><dt>Lần đăng nhập cuối</dt><dd>${fmtDate(u.lastLogin)}</dd></div>
    <div class="row"><dt>Được tạo lúc</dt><dd>${fmtDate(u.createdAt)}</dd></div>
    <div class="row"><dt>Cập nhật lần cuối</dt><dd>${fmtDate(u.updatedAt)}</dd></div>
  `;

  const avatar = `<div class="avatar" aria-hidden="true">${esc(initials(u.fullName))}</div>`;
  const head = `${avatar}<div class="name">${esc(u.fullName)}</div><div class="sub">${esc(u.username)}</div>`;

  sidePane.innerHTML = editing
    ? `${head}
       <button type="submit" class="btn btn--primary" id="saveBtn">Lưu thay đổi</button>
       <button type="button" class="btn btn--ghost" id="cancelBtn">Hủy</button>`
    : `${head}
       <button type="button" class="btn btn--amber" id="editBtn">${ICON.edit}Chỉnh sửa hồ sơ</button>
       <button type="button" class="btn btn--primary" id="pwdBtn">${ICON.key}Đổi mật khẩu</button>
       <button type="button" class="btn btn--danger" id="lockBtn" ${isSelf ? 'disabled title="Không thể tự khóa tài khoản của mình"' : ''}>
         ${u.isActive ? ICON.lockd + 'Khóa tài khoản' : ICON.unlock + 'Mở khóa tài khoản'}
       </button>
       <button type="button" class="btn btn--outline" id="logBtn">${ICON.hist}Xem nhật ký hoạt động</button>`;
}

// ===== Vẽ các tab còn lại =====
function renderRoles() {
  const perms = MOCK_PERMISSIONS[current.role] || {};
  const rows = Object.entries(perms).map(([name, p]) =>
    `<tr><td>${esc(name)}</td>${p.map((v) => v ? '<td class="yes">✓</td>' : '<td class="no">—</td>').join('')}</tr>`).join('');
  const role = ROLE_INFO[current.role] || { label: current.role, cls: '' };
  $('panel-roles').innerHTML = `
    <h3 class="sec">Vai trò: <span class="badge ${role.cls}">${esc(role.label)}</span></h3>
    <div class="table-wrap"><table>
      <thead><tr><th>Chức năng</th><th class="c">Xem</th><th class="c">Thêm</th><th class="c">Sửa</th><th class="c">Xóa</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>`;
}

function renderTasks() {
  const list = MOCK_TASKS[current.id] || [];
  $('panel-tasks').innerHTML = list.length
    ? `<div class="table-wrap"><table>
         <thead><tr><th>Mã tài sản</th><th>Tên tài sản</th><th>Loại việc</th><th>Hạn</th><th>Trạng thái</th></tr></thead>
         <tbody>${list.map((t) => `<tr><td>${esc(t.code)}</td><td>${esc(t.name)}</td><td>${esc(t.type)}</td><td>${fmtDate(t.due + 'T00:00:00').split(',')[0]}</td><td>${esc(t.status)}</td></tr>`).join('')}</tbody>
       </table></div>`
    : '<div class="empty">Chưa có việc bảo trì nào được giao.</div>';
}

function renderActivity() {
  const list = MOCK_ACTIVITY[current.id] || [];
  $('panel-activity').innerHTML = list.length
    ? `<ul class="timeline">${list.map((a) => `<li><div>${esc(a.text)}</div><div class="when">${fmtDate(a.at)}</div></li>`).join('')}</ul>`
    : '<div class="empty">Chưa có hoạt động nào.</div>';
}

function renderAll() {
  renderInfo();
  renderRoles();
  renderTasks();
  renderActivity();
}

// ===== Chuyển tab =====
function setTab(name) {
  activeTab = name;
  document.querySelectorAll('.tab').forEach((t) => {
    const on = t.dataset.tab === name;
    t.classList.toggle('is-active', on);
    t.setAttribute('aria-selected', on);
  });
  ['info', 'roles', 'tasks', 'activity'].forEach((n) => { $('panel-' + n).hidden = n !== name; });
}
document.querySelector('.tabs').addEventListener('click', (e) => {
  const t = e.target.closest('.tab');
  if (t) setTab(t.dataset.tab);
});

// ===== Chọn người dùng để xem =====
function setCurrent(id) {
  current = users.find((u) => u.id === id);
  editing = false;
  hideNotice();
  renderAll();
}
$('userSelect').addEventListener('change', (e) => setCurrent(Number(e.target.value)));

// ===== Nút bên phải (ủy quyền sự kiện vì nội dung vẽ lại liên tục) =====
sidePane.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  if (btn.id === 'editBtn')   { editing = true; hideNotice(); renderInfo(); $('fullName').focus(); }
  if (btn.id === 'cancelBtn') { editing = false; renderInfo(); }
  if (btn.id === 'pwdBtn')    openPwd();
  if (btn.id === 'lockBtn')   openLock();
  if (btn.id === 'logBtn')    setTab('activity');
});

// ===== Lưu hồ sơ =====
$('panel-info').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!editing) return;

  const data = {
    fullName: $('fullName').value.trim(),
    email: $('email').value.trim(),
    phone: $('phone').value.replace(/\s/g, ''),
  };
  const errs = {};
  if (!data.fullName) errs.fullName = 'Vui lòng nhập họ tên';
  if (!data.email) errs.email = 'Vui lòng nhập email';
  else if (!EMAIL_RE.test(data.email)) errs.email = 'Email không hợp lệ';
  if (data.phone && !PHONE_RE.test(data.phone)) errs.phone = 'Số điện thoại gồm 10 chữ số, bắt đầu bằng 0';

  ['fullName', 'email', 'phone'].forEach((k) => {
    $(k + 'Err').textContent = errs[k] || '';
    $(k).classList.toggle('is-invalid', !!errs[k]);
  });
  const firstBad = Object.keys(errs)[0];
  if (firstBad) { $(firstBad).focus(); return; }

  const btn = $('saveBtn');
  btn.disabled = true;
  btn.textContent = 'Đang lưu…';
  try {
    const saved = await api.updateProfile(current.id, data);
    Object.assign(current, saved);
    editing = false;
    renderInfo();
    if (current.id === ME_ID) {
      const nameEl = document.querySelector('.me-name');
      if (nameEl) nameEl.textContent = current.fullName;
    }
    showNotice('ok', 'Đã lưu hồ sơ.');
  } catch (err) {
    btn.disabled = false;
    btn.textContent = 'Lưu thay đổi';
    showNotice('error', 'Không lưu được hồ sơ. Vui lòng thử lại.');
  }
});

// ===== Hộp thoại đổi mật khẩu =====
const pwdDialog = $('pwdDialog');
function openPwd() {
  $('pwdForm').reset();
  $('pwdNewErr').textContent = '';
  $('pwdConfirmErr').textContent = '';
  $('pwdFor').textContent = 'Tài khoản: ' + current.username;
  pwdDialog.showModal();
  $('pwdNew').focus();
}
$('pwdForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const a = $('pwdNew').value;
  const b = $('pwdConfirm').value;
  const e1 = a.length < 8 ? 'Mật khẩu tối thiểu 8 ký tự' : '';
  const e2 = a !== b ? 'Mật khẩu nhập lại không khớp' : '';
  $('pwdNewErr').textContent = e1;
  $('pwdConfirmErr').textContent = e1 ? '' : e2;
  if (e1 || e2) return;
  try {
    await api.changePassword(current.id, a);
    pwdDialog.close();
    showNotice('ok', 'Đã đổi mật khẩu.');
  } catch (err) {
    $('pwdConfirmErr').textContent = 'Không đổi được mật khẩu. Vui lòng thử lại.';
  }
});

// ===== Hộp thoại khóa / mở khóa =====
const lockDialog = $('lockDialog');
function openLock() {
  const lock = current.isActive;
  $('lockTitle').textContent = lock ? 'Khóa tài khoản' : 'Mở khóa tài khoản';
  $('lockText').textContent = lock
    ? `Tài khoản ${current.username} sẽ không đăng nhập được cho đến khi được mở khóa.`
    : `Cho phép tài khoản ${current.username} đăng nhập trở lại?`;
  $('lockConfirm').textContent = lock ? 'Khóa' : 'Mở khóa';
  lockDialog.showModal();
}
$('lockConfirm').addEventListener('click', async () => {
  try {
    const saved = await api.setActive(current.id, !current.isActive);
    Object.assign(current, saved);
    lockDialog.close();
    renderInfo();
    showNotice('ok', current.isActive ? 'Đã mở khóa tài khoản.' : 'Đã khóa tài khoản.');
  } catch (err) {
    lockDialog.close();
    showNotice('error', 'Không thực hiện được. Vui lòng thử lại.');
  }
});

// Nút Hủy trong hộp thoại
document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));

// ===== Khởi động =====
(async function init() {
  try {
    users = await api.listUsers();
  } catch (err) {
    showNotice('error', 'Không tải được dữ liệu người dùng.');
    return;
  }
  const me = users.find((u) => u.id === ME_ID);

  // Chỉ Quản trị viên mới được chọn xem hồ sơ người khác
  if (me.role === 'ADMIN') {
    $('viewAs').hidden = false;
    $('userSelect').innerHTML = users
      .map((u) => `<option value="${u.id}">${esc(u.fullName)}${u.id === ME_ID ? ' (Tôi)' : ''}</option>`).join('');
  }

  setCurrent(ME_ID);
})();