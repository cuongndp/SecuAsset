/**
 * Kiểm tra người dùng có quyền thực hiện hành động (view | create | update | delete)
 * trên phân hệ permCode khớp với danh sách Permissions từ Backend (`<permCode>.<action>`).
 */
export function hasPermission(user, permCode, action = 'view') {
  if (!user) return false;
  const perms = Array.isArray(user.permissions) ? user.permissions : [];
  if (perms.length === 0) {
    return user.role === 'ADMIN';
  }
  const target = `${String(permCode).toLowerCase()}.${String(action).toLowerCase()}`;
  return perms.includes(target);
}
