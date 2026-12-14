import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { Badge } from '../../components/common/Badge';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import { getAuditLogsApi } from '../../services/auditLogService';
import { getUsersApi } from '../../services/userService';
import { ROLE_META } from '../../utils/formatters';

export default function AdminActivityLogs() {
  const { isApiSession } = useAuth();
  const { activityLogs, users } = useData();
  const { toast } = useToast();

  const [search, setSearch] = useState('');
  const [userFilter, setUserFilter] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [apiLogs, setApiLogs] = useState([]);
  const [apiUsers, setApiUsers] = useState([]);
  const [loadingList, setLoadingList] = useState(false);

  useEffect(() => {
    if (!isApiSession) return undefined;
    let active = true;
    getUsersApi()
      .then((list) => {
        if (active) setApiUsers(list);
      })
      .catch(() => {
        // Bỏ qua nếu không tải được danh sách người dùng cho bộ lọc
      });
    return () => {
      active = false;
    };
  }, [isApiSession]);

  const loadApiLogs = useCallback(async () => {
    if (!isApiSession) return;
    setLoadingList(true);
    try {
      const list = await getAuditLogsApi({
        search,
        actorEmail: userFilter,
        fromDate: startDate,
        toDate: endDate,
      });
      setApiLogs(list);
    } catch (err) {
      toast.error(err?.message || 'Không thể tải nhật ký hoạt động từ API.');
    } finally {
      setLoadingList(false);
    }
  }, [isApiSession, search, userFilter, startDate, endDate, toast]);

  useEffect(() => {
    if (!isApiSession) return undefined;
    const timer = setTimeout(() => {
      loadApiLogs();
    }, 200);
    return () => clearTimeout(timer);
  }, [isApiSession, loadApiLogs]);

  const userOptions = isApiSession ? apiUsers : users;

  const filteredLogs = useMemo(() => {
    if (isApiSession) return apiLogs;
    const kw = search.trim().toLowerCase();
    return activityLogs.filter((log) => {
      const matchSearch =
        !kw ||
        log.actorName.toLowerCase().includes(kw) ||
        log.actorEmail.toLowerCase().includes(kw) ||
        log.action.toLowerCase().includes(kw) ||
        log.target.toLowerCase().includes(kw) ||
        log.module.toLowerCase().includes(kw);

      const matchUser = userFilter === 'ALL' || log.actorEmail === userFilter;
      const logDate = log.timestamp.slice(0, 10);
      const matchStart = !startDate || logDate >= startDate;
      const matchEnd = !endDate || logDate <= endDate;

      return matchSearch && matchUser && matchStart && matchEnd;
    });
  }, [isApiSession, apiLogs, activityLogs, search, userFilter, startDate, endDate]);

  const columns = [
    {
      key: 'timestamp',
      label: 'Thời gian',
      sortable: true,
      render: (r) => <span className="font-mono text-xs text-slate-600 whitespace-nowrap">{r.timestamp}</span>,
    },
    {
      key: 'actorName',
      label: 'Người thực hiện',
      sortable: true,
      render: (r) => (
        <div>
          <div className="font-semibold text-slate-900">{r.actorName}</div>
          <div className="text-xs text-slate-500">{r.actorEmail}</div>
        </div>
      ),
    },
    {
      key: 'role',
      label: 'Vai trò',
      render: (r) => <Badge tone={ROLE_META[r.role]?.tone || 'slate'}>{r.role}</Badge>,
    },
    {
      key: 'action',
      label: 'Hành động',
      sortable: true,
      render: (r) => (
        <div>
          <span className="font-mono text-xs font-bold text-blue-800">{r.action}</span>
          <div className="text-xs text-slate-500">{r.module}</div>
        </div>
      ),
    },
    {
      key: 'target',
      label: 'Đối tượng tác động',
      render: (r) => <span className="text-xs font-medium text-slate-800">{r.target}</span>,
    },
    {
      key: 'ipAddress',
      label: isApiSession ? 'Địa chỉ IP' : 'Địa chỉ IP mẫu',
      render: (r) => <span className="font-mono text-xs text-slate-500">{r.ipAddress}</span>,
    },
    {
      key: 'status',
      label: 'Mức độ',
      render: (r) => (
        <Badge tone={r.status === 'WARNING' ? 'amber' : r.status === 'FAILED' ? 'red' : 'emerald'}>
          {r.status}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Nhật ký Hoạt động Hệ thống"
        description="Ghi nhận tự động mọi thao tác quản trị, cấp phát, thu hồi và xử lý yêu cầu theo thời gian thực."
        actions={
          isApiSession ? (
            <button
              type="button"
              onClick={loadApiLogs}
              disabled={loadingList}
              className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loadingList ? 'animate-spin' : ''}`} />
              Làm mới
            </button>
          ) : null
        }
      />

      <DataTable
        columns={columns}
        data={filteredLogs}
        loading={isApiSession && loadingList}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm hành động, đối tượng, email..."
        defaultPageSize={10}
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={userFilter}
              onChange={(e) => setUserFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg outline-none"
            >
              <option value="ALL">Tất cả người dùng</option>
              {userOptions.map((u) => {
                const filterVal = u.email || u.username;
                return (
                  <option key={u.id} value={filterVal}>
                    {u.fullName} ({u.role})
                  </option>
                );
              })}
            </select>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-2.5 py-2 text-sm bg-white border border-slate-300 rounded-lg outline-none"
              title="Từ ngày"
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-2.5 py-2 text-sm bg-white border border-slate-300 rounded-lg outline-none"
              title="Đến ngày"
            />
            {(userFilter !== 'ALL' || startDate || endDate || search) && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setUserFilter('ALL');
                  setStartDate('');
                  setEndDate('');
                }}
                className="px-3 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                Xóa bộ lọc
              </button>
            )}
          </div>
        }
      />
    </div>
  );
}
