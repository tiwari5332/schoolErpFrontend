import { Department } from '../features/academic-setup/Constants';

const PRESET_COLORS = [
  '#3B82F6', '#6366F1', '#8B5CF6', '#EC4899', '#10B981', '#F59E0B', '#06B6D4', '#64748B'
];

/**
 * Normalizes backend Department API response formats:
 * - { items: [ { id, name, hodId, hodName, status, createdAt, updatedAt } ] }
 * - { data: { items: [ ... ] } }
 * - { data: [ ... ] }
 * - [ ... ]
 */
export function normalizeDepartments(raw: any): Department[] {
  let list: any[] = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (raw && Array.isArray(raw.items)) {
    list = raw.items;
  } else if (raw && raw.data && Array.isArray(raw.data.items)) {
    list = raw.data.items;
  } else if (raw && Array.isArray(raw.data)) {
    list = raw.data;
  } else if (raw && typeof raw === 'object') {
    const possibleArray = Object.values(raw).find(v => Array.isArray(v));
    if (possibleArray && Array.isArray(possibleArray)) {
      list = possibleArray;
    }
  }

  return list.map((item: any, index: number) => {
    const color = item.color || PRESET_COLORS[index % PRESET_COLORS.length];
    const isStatusActive = !item.status || item.status.toString().toUpperCase() === 'ACTIVE' || item.status === 'Active';

    return {
      id: item.id || item._id || item.departmentId || `DEP-${String(index + 1).padStart(3, '0')}`,
      name: item.name || '',
      code: item.code || '',
      category: item.category || 'ACADEMIC',
      description: item.description || '',
      hodId: item.hodId || item.hodTeacherId || null,
      hodName: item.hodName || null,
      hodTeacherId: item.hodTeacherId || item.hodId || null,
      hodApprovalRequired: Boolean(item.hodApprovalRequired),
      teacherIds: Array.isArray(item.teacherIds) ? item.teacherIds : [],
      status: isStatusActive ? 'Active' : 'Inactive',
      rawStatus: item.status || 'ACTIVE',
      color,
      createdAt: item.createdAt || null,
      updatedAt: item.updatedAt || null,
    };
  });
}

