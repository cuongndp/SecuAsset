import React, { useState } from 'react';

const INITIAL_ALERTS = [
  {
    id: 'AL-01',
    type: 'Quá hạn bảo trì',
    asset: 'CAM-T3-01 - Camera hành lang tầng 3',
    severity: 'HIGH',
    detail: 'Quá hạn 5 ngày theo lịch định kỳ',
    resolved: false,
  },
  {
    id: 'AL-02',
    type: 'Sắp hết bảo hành',
    asset: 'NVR-02 - Đầu ghi hình phòng Server',
    severity: 'MEDIUM',
    detail: 'Còn 14 ngày hết hạn bảo hành hãng',
    resolved: false,
  },
  {
    id: 'AL-03',
    type: 'Thiếu kiểm kê',
    asset: 'SEN-B1-09 - Cảm biến khói hầm B1',
    severity: 'HIGH',
    detail: 'Chưa được quét trong đợt kiểm kê Q4',
    resolved: false,
  },
  {
    id: 'AL-04',
    type: 'Sắp hết bảo hành',
    asset: 'SW-POE-04 - Switch PoE tầng 2',
    severity: 'LOW',
    detail: 'Còn 28 ngày hết hạn bảo hành',
    resolved: true,
  },
];

const SEVERITY_LABEL = {
  ALL: 'Tất cả',
  HIGH: 'Cao',
  MEDIUM: 'Trung bình',
  LOW: 'Thấp',
};

const SEVERITY_COLOR = {
  HIGH: '#dc2626',
  MEDIUM: '#d97706',
  LOW: '#2563eb',
};

export default function AlertsPage() {
  const [alerts, setAlerts] = useState(INITIAL_ALERTS);
  const [severityFilter, setSeverityFilter] = useState('ALL');

  const toggleResolved = (id) => {
    setAlerts((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, resolved: !item.resolved } : item
      )
    );
  };

  const filteredAlerts = alerts.filter(
    (item) => severityFilter === 'ALL' || item.severity === severityFilter
  );

  const unresolvedCount = alerts.filter((a) => !a.resolved).length;

  return (
    <div style={{ padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h2 style={{ margin: 0 }}>Cảnh báo thiết bị & hiện trường</h2>
        <span style={{ fontSize: 14, color: '#475569' }}>
          Chưa xử lý: <strong>{unresolvedCount}</strong> / {alerts.length}
        </span>
      </div>

      {/* Bộ lọc theo mức độ */}
      <div style={{ marginBottom: 16, display: 'flex', gap: 10 }}>
        {['ALL', 'HIGH', 'MEDIUM', 'LOW'].map((level) => (
          <button
            key={level}
            type="button"
            onClick={() => setSeverityFilter(level)}
            style={{
              padding: '6px 14px',
              background: severityFilter === level ? '#1e293b' : '#e2e8f0',
              color: severityFilter === level ? '#fff' : '#0f172a',
              border: 'none',
              borderRadius: 6,
              cursor: 'pointer',
              fontWeight: severityFilter === level ? 600 : 400,
            }}
          >
            {SEVERITY_LABEL[level]}
          </button>
        ))}
      </div>

      {/* Bảng danh sách cảnh báo */}
      <table style={{ width: '100%', borderCollapse: 'collapse', background: '#fff', border: '1px solid #e2e8f0' }}>
        <thead>
          <tr style={{ background: '#f1f5f9', textAlign: 'left' }}>
            <th style={{ padding: 10 }}>Mã</th>
            <th style={{ padding: 10 }}>Loại cảnh báo</th>
            <th style={{ padding: 10 }}>Thiết bị</th>
            <th style={{ padding: 10 }}>Mức độ</th>
            <th style={{ padding: 10 }}>Chi tiết</th>
            <th style={{ padding: 10 }}>Trạng thái</th>
            <th style={{ padding: 10 }}>Thao tác</th>
          </tr>
        </thead>
        <tbody>
          {filteredAlerts.map((item) => (
            <tr
              key={item.id}
              style={{
                borderBottom: '1px solid #e2e8f0',
                opacity: item.resolved ? 0.6 : 1,
                background: item.resolved ? '#f8fafc' : '#fff',
              }}
            >
              <td style={{ padding: 10 }}>{item.id}</td>
              <td style={{ padding: 10 }}>{item.type}</td>
              <td style={{ padding: 10 }}>
                <strong>{item.asset}</strong>
              </td>
              <td style={{ padding: 10 }}>
                <span
                  style={{
                    color: '#fff',
                    background: SEVERITY_COLOR[item.severity],
                    padding: '3px 8px',
                    borderRadius: 4,
                    fontSize: 12,
                  }}
                >
                  {SEVERITY_LABEL[item.severity]}
                </span>
              </td>
              <td style={{ padding: 10 }}>{item.detail}</td>
              <td style={{ padding: 10 }}>
                {item.resolved ? 'Đã xử lý' : 'Chưa xử lý'}
              </td>
              <td style={{ padding: 10 }}>
                <button
                  type="button"
                  onClick={() => toggleResolved(item.id)}
                  style={{
                    padding: '5px 10px',
                    borderRadius: 4,
                    border: '1px solid #cbd5e1',
                    background: item.resolved ? '#fff' : '#16a34a',
                    color: item.resolved ? '#0f172a' : '#fff',
                    cursor: 'pointer',
                  }}
                >
                  {item.resolved ? 'Mở lại' : 'Đánh dấu đã xử lý'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}