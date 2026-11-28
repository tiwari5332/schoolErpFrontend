import { ClassGroup, Section } from '../features/academic-setup/Constants';

/**
 * Normalizes backend Classes API response formats:
 * - { items: [ { id, name, displayOrder, sections: [ { id, name, capacity, classTeacherId, classTeacherName, studentCount } ], subjectIds } ] }
 * - { data: { items: [ ... ] } }
 * - { data: [ ... ] }
 * - [ ... ]
 */
export function normalizeClasses(raw: any): ClassGroup[] {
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
    const possibleArray = Object.values(raw).find((v) => Array.isArray(v));
    if (possibleArray && Array.isArray(possibleArray)) {
      list = possibleArray;
    }
  }

  return list.map((item: any, index: number) => {
    const displayOrder = Number(item.displayOrder ?? item.sequenceOrder ?? index + 1);
    const sections: Section[] = Array.isArray(item.sections)
      ? item.sections.map((sec: any, secIdx: number) => ({
          id: sec.id || `SEC-${String(index + 1).padStart(2, '0')}-${String(secIdx + 1).padStart(2, '0')}`,
          name: sec.name || '',
          capacity: Number(sec.capacity) || 40,
          classTeacherId: sec.classTeacherId || null,
          classTeacherName: sec.classTeacherName || null,
          studentCount: typeof sec.studentCount === 'number'
            ? sec.studentCount
            : (Array.isArray(sec.studentIds) ? sec.studentIds.length : 0),
          studentIds: Array.isArray(sec.studentIds) ? sec.studentIds : [],
        }))
      : [];

    const className = item.name || item.grade || `Class ${displayOrder}`;

    return {
      id: item.id || `CLS-${String(index + 1).padStart(3, '0')}`,
      name: className,
      grade: className,
      displayOrder,
      sequenceOrder: displayOrder,
      departmentId: item.departmentId || null,
      stream: item.stream || 'General',
      sections,
      subjectIds: Array.isArray(item.subjectIds) ? item.subjectIds : [],
    };
  });
}

