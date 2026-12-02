import { INITIAL_USERS, INITIAL_ROLES } from '../data/mockUsers';
import { INITIAL_DEPARTMENTS } from '../data/mockDepartments';
import { INITIAL_CATEGORIES } from '../data/mockCategories';
import { INITIAL_LOCATIONS } from '../data/mockLocations';
import {
  INITIAL_ASSETS,
  INITIAL_ASSIGNMENTS,
  INITIAL_RETURNS,
  INITIAL_TRANSFERS,
  INITIAL_STOCKTAKES,
} from '../data/mockAssets';
import {
  INITIAL_MAINTENANCE_SCHEDULES,
  INITIAL_REPAIR_REQUESTS,
} from '../data/mockMaintenance';
import {
  INITIAL_ACTIVITY_LOGS,
  INITIAL_SETTINGS,
  INITIAL_NOTIFICATIONS,
} from '../data/mockReports';

const DB_STORAGE_KEY = 'secuam_mock_db_v1';
const AUTH_STORAGE_KEY = 'secuam_auth_session_v1';

export function buildSeedDatabase() {
  return {
    users: INITIAL_USERS,
    roles: INITIAL_ROLES,
    departments: INITIAL_DEPARTMENTS,
    categories: INITIAL_CATEGORIES,
    locations: INITIAL_LOCATIONS,
    assets: INITIAL_ASSETS,
    assignments: INITIAL_ASSIGNMENTS,
    returns: INITIAL_RETURNS,
    transfers: INITIAL_TRANSFERS,
    stocktakes: INITIAL_STOCKTAKES,
    maintenanceSchedules: INITIAL_MAINTENANCE_SCHEDULES,
    repairRequests: INITIAL_REPAIR_REQUESTS,
    activityLogs: INITIAL_ACTIVITY_LOGS,
    settings: INITIAL_SETTINGS,
    notifications: INITIAL_NOTIFICATIONS,
  };
}

export const mockServices = {
  loadDatabase() {
    try {
      const raw = localStorage.getItem(DB_STORAGE_KEY);
      if (!raw) {
        const seed = buildSeedDatabase();
        localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(seed));
        return seed;
      }
      const parsed = JSON.parse(raw);
      const seed = buildSeedDatabase();
      // Merge keys safely in case new collections were added
      return {
        ...seed,
        ...parsed,
        settings: { ...seed.settings, ...(parsed.settings || {}) },
      };
    } catch {
      const seed = buildSeedDatabase();
      localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
  },

  saveDatabase(db) {
    try {
      localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Ignore storage quota errors cleanly
    }
  },

  resetDatabase() {
    const seed = buildSeedDatabase();
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(seed));
    return seed;
  },

  loadSession() {
    try {
      const raw = localStorage.getItem(AUTH_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  saveSession(session) {
    try {
      if (session) {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
      } else {
        localStorage.removeItem(AUTH_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  },

  generateId(prefix) {
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `${prefix}-${Date.now().toString().slice(-4)}${rand}`;
  },
};
