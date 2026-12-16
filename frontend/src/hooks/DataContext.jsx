import { useCallback, useEffect, useState } from 'react';
import { DataContext } from './contexts';
import { mockServices } from '../services/mockServices';
import { getAssetImageByCategory } from '../assets/images/assetImages';
import { getNowTimestamp, getTodayISO } from '../utils/formatters';

export function DataProvider({ children }) {
  const [db, setDb] = useState(() => mockServices.loadDatabase());

  useEffect(() => {
    mockServices.saveDatabase(db);
  }, [db]);

  const appendLog = useCallback((prevDb, { actor, action, module, target, status = 'SUCCESS' }) => {
    const newLog = {
      id: `LOG-${Date.now().toString().slice(-4)}`,
      actorEmail: actor?.email || 'system@secuam.com',
      actorName: actor?.fullName || 'Hệ thống',
      role: actor?.role || 'SYSTEM',
      action,
      module,
      target,
      ipAddress: '192.168.10.25',
      timestamp: getNowTimestamp(),
      status,
    };
    return [newLog, ...prevDb.activityLogs];
  }, []);

  const appendNotification = useCallback((prevDb, { targetRoles, targetUserId, title, message, type = 'info' }) => {
    const item = {
      id: mockServices.generateId('NTF'),
      targetRoles,
      targetUserId: targetUserId || null,
      title,
      message,
      time: getNowTimestamp(),
      read: false,
      type,
    };
    return [item, ...prevDb.notifications];
  }, []);

  // --- ADMIN: USERS ---
  const createUser = useCallback((payload, actor) => {
    setDb((prev) => {
      const newUser = {
        ...payload,
        id: mockServices.generateId('USR'),
        createdAt: getTodayISO(),
        lastLogin: 'Chưa đăng nhập',
      };
      return {
        ...prev,
        users: [newUser, ...prev.users],
        activityLogs: appendLog(prev, {
          actor,
          action: 'CREATE_USER',
          module: 'Quản lý tài khoản',
          target: `${newUser.email} (${newUser.role})`,
        }),
      };
    });
  }, [appendLog]);

  const updateUser = useCallback((userId, updates, actor) => {
    setDb((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === userId ? { ...u, ...updates } : u)),
      activityLogs: appendLog(prev, {
        actor,
        action: 'UPDATE_USER',
        module: 'Quản lý tài khoản',
        target: updates.email || userId,
      }),
    }));
  }, [appendLog]);

  const toggleUserStatus = useCallback((userId, actor) => {
    setDb((prev) => {
      const targetUser = prev.users.find((u) => u.id === userId);
      if (!targetUser) return prev;
      const nextStatus = targetUser.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE';
      return {
        ...prev,
        users: prev.users.map((u) => (u.id === userId ? { ...u, status: nextStatus } : u)),
        activityLogs: appendLog(prev, {
          actor,
          action: nextStatus === 'LOCKED' ? 'LOCK_USER' : 'UNLOCK_USER',
          module: 'Quản lý tài khoản',
          target: targetUser.email,
          status: nextStatus === 'LOCKED' ? 'WARNING' : 'SUCCESS',
        }),
      };
    });
  }, [appendLog]);

  const deleteUser = useCallback((userId, actor) => {
    setDb((prev) => {
      const targetUser = prev.users.find((u) => u.id === userId);
      return {
        ...prev,
        users: prev.users.filter((u) => u.id !== userId),
        activityLogs: appendLog(prev, {
          actor,
          action: 'DELETE_USER',
          module: 'Quản lý tài khoản',
          target: targetUser?.email || userId,
          status: 'WARNING',
        }),
      };
    });
  }, [appendLog]);

  // --- ADMIN: DEPARTMENTS ---
  const createDepartment = useCallback((payload, actor) => {
    setDb((prev) => {
      const item = { ...payload, id: mockServices.generateId('DEPT') };
      return {
        ...prev,
        departments: [item, ...prev.departments],
        activityLogs: appendLog(prev, {
          actor,
          action: 'CREATE_DEPARTMENT',
          module: 'Quản lý phòng ban',
          target: `${item.code} - ${item.name}`,
        }),
      };
    });
  }, [appendLog]);

  const updateDepartment = useCallback((deptId, updates, actor) => {
    setDb((prev) => ({
      ...prev,
      departments: prev.departments.map((d) => (d.id === deptId ? { ...d, ...updates } : d)),
      activityLogs: appendLog(prev, {
        actor,
        action: 'UPDATE_DEPARTMENT',
        module: 'Quản lý phòng ban',
        target: updates.name || deptId,
      }),
    }));
  }, [appendLog]);

  const deleteDepartment = useCallback((deptId, actor) => {
    setDb((prev) => {
      const target = prev.departments.find((d) => d.id === deptId);
      return {
        ...prev,
        departments: prev.departments.filter((d) => d.id !== deptId),
        activityLogs: appendLog(prev, {
          actor,
          action: 'DELETE_DEPARTMENT',
          module: 'Quản lý phòng ban',
          target: target?.name || deptId,
          status: 'WARNING',
        }),
      };
    });
  }, [appendLog]);

  // --- ADMIN / MANAGER: CATEGORIES ---
  const createCategory = useCallback((payload, actor) => {
    setDb((prev) => {
      const item = { ...payload, id: mockServices.generateId('CAT') };
      return {
        ...prev,
        categories: [item, ...prev.categories],
        activityLogs: appendLog(prev, {
          actor,
          action: 'CREATE_CATEGORY',
          module: 'Danh mục tài sản',
          target: `${item.code} - ${item.name}`,
        }),
      };
    });
  }, [appendLog]);

  const updateCategory = useCallback((catId, updates, actor) => {
    setDb((prev) => ({
      ...prev,
      categories: prev.categories.map((c) => (c.id === catId ? { ...c, ...updates } : c)),
      activityLogs: appendLog(prev, {
        actor,
        action: 'UPDATE_CATEGORY',
        module: 'Danh mục tài sản',
        target: updates.name || catId,
      }),
    }));
  }, [appendLog]);

  const deleteCategory = useCallback((catId, actor) => {
    setDb((prev) => {
      const target = prev.categories.find((c) => c.id === catId);
      return {
        ...prev,
        categories: prev.categories.filter((c) => c.id !== catId),
        activityLogs: appendLog(prev, {
          actor,
          action: 'DELETE_CATEGORY',
          module: 'Danh mục tài sản',
          target: target?.name || catId,
          status: 'WARNING',
        }),
      };
    });
  }, [appendLog]);

  // --- ADMIN: LOCATIONS ---
  const createLocation = useCallback((payload, actor) => {
    setDb((prev) => {
      const item = { ...payload, id: mockServices.generateId('LOC') };
      return {
        ...prev,
        locations: [item, ...prev.locations],
        activityLogs: appendLog(prev, {
          actor,
          action: 'CREATE_LOCATION',
          module: 'Quản lý vị trí',
          target: `${item.code} - ${item.name}`,
        }),
      };
    });
  }, [appendLog]);

  const updateLocation = useCallback((locId, updates, actor) => {
    setDb((prev) => ({
      ...prev,
      locations: prev.locations.map((l) => (l.id === locId ? { ...l, ...updates } : l)),
      activityLogs: appendLog(prev, {
        actor,
        action: 'UPDATE_LOCATION',
        module: 'Quản lý vị trí',
        target: updates.name || locId,
      }),
    }));
  }, [appendLog]);

  const deleteLocation = useCallback((locId, actor) => {
    setDb((prev) => {
      const target = prev.locations.find((l) => l.id === locId);
      return {
        ...prev,
        locations: prev.locations.filter((l) => l.id !== locId),
        activityLogs: appendLog(prev, {
          actor,
          action: 'DELETE_LOCATION',
          module: 'Quản lý vị trí',
          target: target?.name || locId,
          status: 'WARNING',
        }),
      };
    });
  }, [appendLog]);

  // --- ADMIN: SETTINGS ---
  const hydrateSettings = useCallback((nextSettings) => {
    if (!nextSettings) return;
    setDb((prev) => {
      const merged = { ...prev.settings, ...nextSettings };
      const unchanged = Object.keys(merged).every((k) => prev.settings?.[k] === merged[k]);
      return unchanged ? prev : { ...prev, settings: merged };
    });
  }, []);

  const updateSettings = useCallback((newSettings, actor) => {
    setDb((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...newSettings },
      activityLogs: appendLog(prev, {
        actor,
        action: 'UPDATE_SETTINGS',
        module: 'Cấu hình hệ thống',
        target: 'Cập nhật tham số hệ thống & thông báo',
      }),
    }));
  }, [appendLog]);

  // --- MANAGER: ASSETS (CRUD, RECEIVE, DISPOSE) ---
  const createAsset = useCallback((payload, actor) => {
    setDb((prev) => {
      const newAsset = {
        ...payload,
        id: mockServices.generateId('AST'),
        image: payload.image || getAssetImageByCategory(payload.categoryId),
        assignedUserId: payload.assignedUserId || null,
        departmentId: payload.departmentId || null,
        handoverStatus: payload.assignedUserId ? 'PENDING_CONFIRM' : null,
        assignedDate: payload.assignedUserId ? getTodayISO() : null,
        history: [
          {
            id: mockServices.generateId('H'),
            date: getTodayISO(),
            type: 'RECEIVE',
            actor: actor?.fullName || 'Quản lý tài sản',
            note: `Tiếp nhận thiết bị mới (${payload.code}) vào hệ thống`,
          },
        ],
      };
      return {
        ...prev,
        assets: [newAsset, ...prev.assets],
        activityLogs: appendLog(prev, {
          actor,
          action: 'CREATE_ASSET',
          module: 'Quản lý tài sản',
          target: `${newAsset.code} - ${newAsset.name}`,
        }),
      };
    });
  }, [appendLog]);

  const updateAsset = useCallback((assetId, updates, actor) => {
    setDb((prev) => ({
      ...prev,
      assets: prev.assets.map((a) => {
        if (a.id !== assetId) return a;
        const nextCategory = updates.categoryId || a.categoryId;
        return {
          ...a,
          ...updates,
          image: updates.image || (updates.categoryId ? getAssetImageByCategory(nextCategory) : a.image),
          history: [
            ...(a.history || []),
            {
              id: mockServices.generateId('H'),
              date: getTodayISO(),
              type: 'UPDATE',
              actor: actor?.fullName || 'Quản lý tài sản',
              note: 'Cập nhật thông tin hồ sơ tài sản',
            },
          ],
        };
      }),
      activityLogs: appendLog(prev, {
        actor,
        action: 'UPDATE_ASSET',
        module: 'Quản lý tài sản',
        target: updates.code || assetId,
      }),
    }));
  }, [appendLog]);

  const deleteAsset = useCallback((assetId, actor) => {
    setDb((prev) => {
      const target = prev.assets.find((a) => a.id === assetId);
      return {
        ...prev,
        assets: prev.assets.filter((a) => a.id !== assetId),
        activityLogs: appendLog(prev, {
          actor,
          action: 'DELETE_ASSET',
          module: 'Quản lý tài sản',
          target: target ? `${target.code} - ${target.name}` : assetId,
          status: 'WARNING',
        }),
      };
    });
  }, [appendLog]);

  // --- MANAGER: ASSIGN ASSET ---
  const assignAsset = useCallback(
    ({ assetId, employeeId, departmentId, locationId, assignedDate, note }, actor) => {
      setDb((prev) => {
        const asset = prev.assets.find((a) => a.id === assetId);
        const employee = prev.users.find((u) => u.id === employeeId);
        if (!asset || !employee) return prev;

        const assignment = {
          id: mockServices.generateId('ASG'),
          code: `BB-CP-${Date.now().toString().slice(-4)}`,
          assetId,
          employeeId,
          departmentId,
          locationId: locationId || asset.locationId,
          assignedBy: actor?.fullName || 'Quản lý tài sản',
          assignedDate: assignedDate || getTodayISO(),
          handoverStatus: 'PENDING_CONFIRM',
          note: note || 'Cấp phát thiết bị phục vụ công tác',
        };

        return {
          ...prev,
          assignments: [assignment, ...prev.assignments],
          assets: prev.assets.map((a) =>
            a.id === assetId
              ? {
                  ...a,
                  status: 'IN_USE',
                  assignedUserId: employeeId,
                  departmentId,
                  locationId: locationId || a.locationId,
                  handoverStatus: 'PENDING_CONFIRM',
                  assignedDate: assignment.assignedDate,
                  history: [
                    ...(a.history || []),
                    {
                      id: mockServices.generateId('H'),
                      date: assignment.assignedDate,
                      type: 'ASSIGN',
                      actor: actor?.fullName || 'Quản lý tài sản',
                      note: `Cấp phát cho ${employee.fullName} (Phiếu ${assignment.code})`,
                    },
                  ],
                }
              : a
          ),
          notifications: appendNotification(prev, {
            targetRoles: ['EMPLOYEE'],
            targetUserId: employeeId,
            title: `Bạn được bàn giao thiết bị ${asset.code}`,
            message: `${asset.name} đã được cấp phát cho bạn. Vui lòng vào mục Xác nhận bàn giao để kiểm tra.`,
            type: 'warning',
          }),
          activityLogs: appendLog(prev, {
            actor,
            action: 'ASSIGN_ASSET',
            module: 'Cấp phát tài sản',
            target: `${asset.code} -> ${employee.fullName}`,
          }),
        };
      });
    },
    [appendLog, appendNotification]
  );

  // --- MANAGER: RETURN ASSET ---
  const returnAsset = useCallback(
    ({ assetId, conditionAfterReturn, locationId, reason }, actor) => {
      setDb((prev) => {
        const asset = prev.assets.find((a) => a.id === assetId);
        if (!asset) return prev;
        const prevUser = prev.users.find((u) => u.id === asset.assignedUserId);

        const returnRecord = {
          id: mockServices.generateId('RET'),
          code: `BB-TH-${Date.now().toString().slice(-4)}`,
          assetId,
          previousUserId: asset.assignedUserId,
          returnedBy: prevUser?.fullName || 'Không xác định',
          processedBy: actor?.fullName || 'Quản lý tài sản',
          returnDate: getTodayISO(),
          conditionAfterReturn: conditionAfterReturn || 'IN_STOCK',
          reason: reason || 'Thu hồi về kho quản lý',
        };

        return {
          ...prev,
          returns: [returnRecord, ...prev.returns],
          assets: prev.assets.map((a) =>
            a.id === assetId
              ? {
                  ...a,
                  status: conditionAfterReturn || 'IN_STOCK',
                  assignedUserId: null,
                  departmentId: null,
                  handoverStatus: null,
                  assignedDate: null,
                  locationId: locationId || a.locationId,
                  history: [
                    ...(a.history || []),
                    {
                      id: mockServices.generateId('H'),
                      date: returnRecord.returnDate,
                      type: 'RETURN',
                      actor: actor?.fullName || 'Quản lý tài sản',
                      note: `Thu hồi từ ${returnRecord.returnedBy} — Lý do: ${returnRecord.reason}`,
                    },
                  ],
                }
              : a
          ),
          notifications: prevUser
            ? appendNotification(prev, {
                targetRoles: ['EMPLOYEE'],
                targetUserId: prevUser.id,
                title: `Đã hoàn tất thu hồi ${asset.code}`,
                message: `Thiết bị ${asset.name} đã được thu hồi về kho (${returnRecord.code}).`,
                type: 'info',
              })
            : prev.notifications,
          activityLogs: appendLog(prev, {
            actor,
            action: 'RETURN_ASSET',
            module: 'Thu hồi tài sản',
            target: `${asset.code} (Từ ${returnRecord.returnedBy})`,
          }),
        };
      });
    },
    [appendLog, appendNotification]
  );

  // --- MANAGER: TRANSFER ASSET ---
  const transferAsset = useCallback(
    ({ assetId, toLocationId, toDepartmentId, reason }, actor) => {
      setDb((prev) => {
        const asset = prev.assets.find((a) => a.id === assetId);
        if (!asset) return prev;
        const toLoc = prev.locations.find((l) => l.id === toLocationId);

        const transferRecord = {
          id: mockServices.generateId('TRF'),
          code: `BB-DC-${Date.now().toString().slice(-4)}`,
          assetId,
          fromLocationId: asset.locationId,
          toLocationId,
          fromDepartmentId: asset.departmentId,
          toDepartmentId: toDepartmentId || asset.departmentId,
          transferDate: getTodayISO(),
          processedBy: actor?.fullName || 'Quản lý tài sản',
          reason: reason || 'Điều chuyển theo nhu cầu vận hành',
        };

        return {
          ...prev,
          transfers: [transferRecord, ...prev.transfers],
          assets: prev.assets.map((a) =>
            a.id === assetId
              ? {
                  ...a,
                  locationId: toLocationId,
                  departmentId: toDepartmentId || a.departmentId,
                  history: [
                    ...(a.history || []),
                    {
                      id: mockServices.generateId('H'),
                      date: transferRecord.transferDate,
                      type: 'TRANSFER',
                      actor: actor?.fullName || 'Quản lý tài sản',
                      note: `Điều chuyển đến ${toLoc?.name || toLocationId} — ${transferRecord.reason}`,
                    },
                  ],
                }
              : a
          ),
          activityLogs: appendLog(prev, {
            actor,
            action: 'TRANSFER_ASSET',
            module: 'Điều chuyển tài sản',
            target: `${asset.code} -> ${toLoc?.name || toLocationId}`,
          }),
        };
      });
    },
    [appendLog]
  );

  // --- MANAGER: MAINTENANCE SCHEDULES ---
  const createMaintenance = useCallback((payload, actor) => {
    setDb((prev) => {
      const asset = prev.assets.find((a) => a.id === payload.assetId);
      const item = {
        ...payload,
        id: mockServices.generateId('MNT'),
        code: `BT-2026-${Math.floor(100 + Math.random() * 899)}`,
        completedDate: payload.status === 'COMPLETED' ? getTodayISO() : null,
      };
      return {
        ...prev,
        maintenanceSchedules: [item, ...prev.maintenanceSchedules],
        assets: prev.assets.map((a) => {
          if (a.id !== payload.assetId) return a;
          const nextStatus = payload.status === 'IN_PROGRESS' ? 'MAINTENANCE' : a.status;
          return {
            ...a,
            status: nextStatus,
            history: [
              ...(a.history || []),
              {
                id: mockServices.generateId('H'),
                date: getTodayISO(),
                type: 'MAINTENANCE',
                actor: actor?.fullName || 'Quản lý tài sản',
                note: `Tạo lịch bảo trì ${item.code}: ${item.title}`,
              },
            ],
          };
        }),
        activityLogs: appendLog(prev, {
          actor,
          action: 'CREATE_MAINTENANCE',
          module: 'Bảo trì & Sửa chữa',
          target: `${item.code} (${asset?.code || payload.assetId})`,
        }),
      };
    });
  }, [appendLog]);

  const updateMaintenance = useCallback((mntId, updates, actor) => {
    setDb((prev) => {
      const current = prev.maintenanceSchedules.find((m) => m.id === mntId);
      if (!current) return prev;
      const nextStatus = updates.status || current.status;
      return {
        ...prev,
        maintenanceSchedules: prev.maintenanceSchedules.map((m) =>
          m.id === mntId
            ? {
                ...m,
                ...updates,
                completedDate: nextStatus === 'COMPLETED' ? m.completedDate || getTodayISO() : m.completedDate,
              }
            : m
        ),
        assets: prev.assets.map((a) => {
          if (a.id !== current.assetId) return a;
          let assetStatus = a.status;
          if (nextStatus === 'IN_PROGRESS') assetStatus = 'MAINTENANCE';
          if (nextStatus === 'COMPLETED') {
            assetStatus = a.assignedUserId ? 'IN_USE' : 'IN_STOCK';
          }
          return {
            ...a,
            status: assetStatus,
            history:
              nextStatus === 'COMPLETED'
                ? [
                    ...(a.history || []),
                    {
                      id: mockServices.generateId('H'),
                      date: getTodayISO(),
                      type: 'MAINTENANCE_DONE',
                      actor: actor?.fullName || 'Quản lý tài sản',
                      note: `Hoàn thành bảo trì ${current.code} — Chi phí: ${Number(updates.cost ?? current.cost).toLocaleString('vi-VN')} đ`,
                    },
                  ]
                : a.history,
          };
        }),
        activityLogs: appendLog(prev, {
          actor,
          action: 'UPDATE_MAINTENANCE',
          module: 'Bảo trì & Sửa chữa',
          target: `${current.code} (${nextStatus})`,
        }),
      };
    });
  }, [appendLog]);

  // --- EMPLOYEE & MANAGER: REPAIR / DAMAGE / MAINTENANCE REQUESTS (SYNCED!) ---
  const createRepairRequest = useCallback(
    ({ assetId, requestType, issueType, priority, description, imageName }, actor) => {
      setDb((prev) => {
        const asset = prev.assets.find((a) => a.id === assetId);
        const now = getNowTimestamp();
        const req = {
          id: mockServices.generateId('REQ'),
          code: `YC-2026-${Math.floor(100 + Math.random() * 899)}`,
          assetId,
          requesterId: actor?.id,
          requestType: requestType || 'DAMAGE',
          issueType: issueType || 'Sự cố thiết bị',
          priority: priority || 'MEDIUM',
          description,
          imageName: imageName || '',
          status: 'PENDING',
          managerNote: '',
          resolution: '',
          cost: 0,
          createdAt: now,
          updatedAt: now,
        };

        return {
          ...prev,
          repairRequests: [req, ...prev.repairRequests],
          assets: prev.assets.map((a) => {
            if (a.id !== assetId) return a;
            const shouldMarkBroken = requestType === 'DAMAGE';
            return {
              ...a,
              status: shouldMarkBroken ? 'BROKEN' : a.status,
              history: [
                ...(a.history || []),
                {
                  id: mockServices.generateId('H'),
                  date: getTodayISO(),
                  type: 'REQUEST',
                  actor: actor?.fullName || 'Nhân viên',
                  note: `Gửi yêu cầu ${req.code}: ${issueType}`,
                },
              ],
            };
          }),
          notifications: appendNotification(prev, {
            targetRoles: ['MANAGER'],
            title: `Yêu cầu mới ${req.code} từ ${actor?.fullName}`,
            message: `${asset?.code || ''} - ${asset?.name || ''}: ${issueType}`,
            type: requestType === 'DAMAGE' ? 'warning' : 'info',
          }),
          activityLogs: appendLog(prev, {
            actor,
            action: requestType === 'DAMAGE' ? 'REPORT_DAMAGE' : 'CREATE_REQUEST',
            module: requestType === 'DAMAGE' ? 'Báo hỏng thiết bị' : 'Yêu cầu bảo trì',
            target: `${req.code} (${asset?.code || assetId})`,
            status: requestType === 'DAMAGE' ? 'WARNING' : 'SUCCESS',
          }),
        };
      });
    },
    [appendLog, appendNotification]
  );

  const updateRepairRequestStatus = useCallback(
    (requestId, { status, managerNote, resolution, cost }, actor) => {
      setDb((prev) => {
        const req = prev.repairRequests.find((r) => r.id === requestId);
        if (!req) return prev;
        const asset = prev.assets.find((a) => a.id === req.assetId);
        const now = getNowTimestamp();

        const updatedRequests = prev.repairRequests.map((r) =>
          r.id === requestId
            ? {
                ...r,
                status,
                managerNote: managerNote ?? r.managerNote,
                resolution: resolution ?? r.resolution,
                cost: cost !== undefined ? Number(cost) : r.cost,
                updatedAt: now,
              }
            : r
        );

        const updatedAssets = prev.assets.map((a) => {
          if (a.id !== req.assetId) return a;
          let nextAssetStatus = a.status;
          if (status === 'IN_PROGRESS') nextAssetStatus = 'MAINTENANCE';
          if (status === 'COMPLETED') nextAssetStatus = a.assignedUserId ? 'IN_USE' : 'IN_STOCK';
          if (status === 'REJECTED' && a.status === 'BROKEN') {
            nextAssetStatus = a.assignedUserId ? 'IN_USE' : 'IN_STOCK';
          }
          return {
            ...a,
            status: nextAssetStatus,
            history: [
              ...(a.history || []),
              {
                id: mockServices.generateId('H'),
                date: getTodayISO(),
                type: 'REQUEST_UPDATE',
                actor: actor?.fullName || 'Quản lý tài sản',
                note: `Cập nhật yêu cầu ${req.code} -> ${status}${resolution ? `: ${resolution}` : ''}`,
              },
            ],
          };
        });

        const statusLabels = {
          APPROVED: 'Đã tiếp nhận',
          IN_PROGRESS: 'Đang xử lý',
          COMPLETED: 'Đã hoàn thành',
          REJECTED: 'Đã từ chối',
        };

        return {
          ...prev,
          repairRequests: updatedRequests,
          assets: updatedAssets,
          notifications: appendNotification(prev, {
            targetRoles: ['EMPLOYEE'],
            targetUserId: req.requesterId,
            title: `Cập nhật yêu cầu ${req.code}: ${statusLabels[status] || status}`,
            message: `${asset?.name || ''} — ${managerNote || resolution || 'Quản lý đã cập nhật trạng thái xử lý.'}`,
            type: status === 'REJECTED' ? 'warning' : 'info',
          }),
          activityLogs: appendLog(prev, {
            actor,
            action: 'UPDATE_REPAIR_REQUEST',
            module: 'Xử lý yêu cầu sửa chữa',
            target: `${req.code} -> ${status}`,
          }),
        };
      });
    },
    [appendLog, appendNotification]
  );

  // --- EMPLOYEE: CONFIRM HANDOVER / REQUEST RETURN ---
  const confirmAssetHandover = useCallback((assetId, actor) => {
    setDb((prev) => {
      const asset = prev.assets.find((a) => a.id === assetId);
      if (!asset) return prev;
      return {
        ...prev,
        assets: prev.assets.map((a) =>
          a.id === assetId
            ? {
                ...a,
                handoverStatus: 'CONFIRMED',
                history: [
                  ...(a.history || []),
                  {
                    id: mockServices.generateId('H'),
                    date: getTodayISO(),
                    type: 'CONFIRM',
                    actor: actor?.fullName || 'Nhân viên',
                    note: 'Nhân viên xác nhận đã nhận bàn giao tài sản',
                  },
                ],
              }
            : a
        ),
        assignments: prev.assignments.map((asg) =>
          asg.assetId === assetId && asg.employeeId === actor?.id
            ? { ...asg, handoverStatus: 'CONFIRMED' }
            : asg
        ),
        notifications: appendNotification(prev, {
          targetRoles: ['MANAGER'],
          title: `${actor?.fullName} đã xác nhận nhận ${asset.code}`,
          message: `Phiếu bàn giao thiết bị ${asset.name} đã được nhân viên xác nhận.`,
          type: 'info',
        }),
        activityLogs: appendLog(prev, {
          actor,
          action: 'CONFIRM_HANDOVER',
          module: 'Xác nhận bàn giao',
          target: `${asset.code} - ${asset.name}`,
        }),
      };
    });
  }, [appendLog, appendNotification]);

  const requestAssetReturn = useCallback((assetId, reason, actor) => {
    setDb((prev) => {
      const asset = prev.assets.find((a) => a.id === assetId);
      if (!asset) return prev;
      return {
        ...prev,
        assets: prev.assets.map((a) =>
          a.id === assetId
            ? {
                ...a,
                handoverStatus: 'PENDING_RETURN',
                history: [
                  ...(a.history || []),
                  {
                    id: mockServices.generateId('H'),
                    date: getTodayISO(),
                    type: 'RETURN_REQUEST',
                    actor: actor?.fullName || 'Nhân viên',
                    note: `Nhân viên đề nghị trả tài sản: ${reason || 'Không còn nhu cầu sử dụng'}`,
                  },
                ],
              }
            : a
        ),
        notifications: appendNotification(prev, {
          targetRoles: ['MANAGER'],
          title: `Đề nghị trả thiết bị ${asset.code}`,
          message: `${actor?.fullName} yêu cầu bàn giao trả lại ${asset.name}. Lý do: ${reason || 'Hết nhu cầu sử dụng'}`,
          type: 'warning',
        }),
        activityLogs: appendLog(prev, {
          actor,
          action: 'REQUEST_RETURN',
          module: 'Xác nhận bàn giao',
          target: `${asset.code} (${reason || 'Trả thiết bị'})`,
        }),
      };
    });
  }, [appendLog, appendNotification]);

  // --- MANAGER: INVENTORY / STOCKTAKE ---
  const createStocktake = useCallback(({ title, assetIds }, actor) => {
    setDb((prev) => {
      const selectedAssets = prev.assets.filter((a) =>
        assetIds && assetIds.length > 0 ? assetIds.includes(a.id) : a.status !== 'DISPOSED'
      );
      const stocktake = {
        id: mockServices.generateId('STK'),
        code: `KK-${new Date().getFullYear()}-${Math.floor(10 + Math.random() * 89)}`,
        title,
        createdDate: getTodayISO(),
        auditor: actor?.fullName || 'Quản lý tài sản',
        status: 'IN_PROGRESS',
        items: selectedAssets.map((a) => ({
          assetId: a.id,
          expectedLocationId: a.locationId,
          actualLocationId: a.locationId,
          expectedStatus: a.status,
          actualStatus: a.status,
          result: 'MATCH',
          note: '',
        })),
      };
      return {
        ...prev,
        stocktakes: [stocktake, ...prev.stocktakes],
        activityLogs: appendLog(prev, {
          actor,
          action: 'CREATE_STOCKTAKE',
          module: 'Kiểm kê tài sản',
          target: `${stocktake.code} (${selectedAssets.length} tài sản)`,
        }),
      };
    });
  }, [appendLog]);

  const updateStocktakeItem = useCallback((stocktakeId, assetId, updates) => {
    setDb((prev) => ({
      ...prev,
      stocktakes: prev.stocktakes.map((stk) => {
        if (stk.id !== stocktakeId) return stk;
        return {
          ...stk,
          items: stk.items.map((item) => (item.assetId === assetId ? { ...item, ...updates } : item)),
        };
      }),
    }));
  }, []);

  const completeStocktake = useCallback((stocktakeId, actor) => {
    setDb((prev) => {
      const stk = prev.stocktakes.find((s) => s.id === stocktakeId);
      return {
        ...prev,
        stocktakes: prev.stocktakes.map((s) =>
          s.id === stocktakeId ? { ...s, status: 'COMPLETED' } : s
        ),
        activityLogs: appendLog(prev, {
          actor,
          action: 'COMPLETE_STOCKTAKE',
          module: 'Kiểm kê tài sản',
          target: stk?.code || stocktakeId,
        }),
      };
    });
  }, [appendLog]);

  // --- NOTIFICATIONS & RESET ---
  const markNotificationsRead = useCallback((role, userId) => {
    setDb((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => {
        const matchesRole = !n.targetRoles || n.targetRoles.includes(role);
        const matchesUser = !n.targetUserId || n.targetUserId === userId;
        return matchesRole && matchesUser ? { ...n, read: true } : n;
      }),
    }));
  }, []);

  const resetAllDemoData = useCallback(() => {
    const fresh = mockServices.resetDatabase();
    setDb(fresh);
  }, []);

  const value = {
    ...db,
    createUser,
    updateUser,
    toggleUserStatus,
    deleteUser,
    createDepartment,
    updateDepartment,
    deleteDepartment,
    createCategory,
    updateCategory,
    deleteCategory,
    createLocation,
    updateLocation,
    deleteLocation,
    hydrateSettings,
    updateSettings,
    createAsset,
    updateAsset,
    deleteAsset,
    assignAsset,
    returnAsset,
    transferAsset,
    createMaintenance,
    updateMaintenance,
    createRepairRequest,
    updateRepairRequestStatus,
    confirmAssetHandover,
    requestAssetReturn,
    createStocktake,
    updateStocktakeItem,
    completeStocktake,
    markNotificationsRead,
    resetAllDemoData,
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}
