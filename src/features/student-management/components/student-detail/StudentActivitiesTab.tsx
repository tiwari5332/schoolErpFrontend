import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../../../components/ui/card";
import { Badge } from "../../../../components/ui/badge";
import studentService from '@/api/services/studentService';

interface StudentActivityItem {
  id: string;
  category?: string;
  title: string;
  time: string;
  status: 'good' | 'warning' | 'info' | string;
  badge?: string;
}

interface StudentActivitiesTabProps {
  studentId?: string;
  activities?: StudentActivityItem[];
}

export function StudentActivitiesTab({ studentId, activities: initialActivities }: StudentActivitiesTabProps) {
  const [fetchedActivities, setFetchedActivities] = useState<{ studentId: string; items: StudentActivityItem[] }>({
    studentId: '',
    items: [],
  });

  useEffect(() => {
    if (Array.isArray(initialActivities) || !studentId) return;
    let cancelled = false;
    studentService
      .getStudentById(studentId)
      .then((res) => {
        if (!cancelled) {
          setFetchedActivities({
            studentId,
            items: Array.isArray(res?.recentActivities) ? res.recentActivities : [],
          });
        }
      })
      .catch(() => {
        if (!cancelled) setFetchedActivities({ studentId, items: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [studentId, initialActivities]);

  const activities = Array.isArray(initialActivities)
    ? initialActivities
    : fetchedActivities.studentId === studentId
    ? fetchedActivities.items
    : [];

  return (
    <Card className="border-0 shadow-xl hover-lift glass-card">
      <CardHeader>
        <CardTitle className="text-lg font-semibold bg-gradient-to-r from-cyan-600 to-blue-600 bg-clip-text text-transparent">
          Recent Activities &amp; Lifecycle Timeline
        </CardTitle>
        <CardDescription>Live events synced across admissions, exams, behavior, fees, and leaves</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {activities.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">No activity events recorded yet for this student.</p>
        ) : (
          activities.map((activity, index) => (
            <div key={activity.id || index} className={`flex items-start gap-3 p-4 rounded-xl border transition-all duration-200 hover:shadow-lg ${
              activity.status === 'good' ? 'bg-gradient-to-r from-emerald-50/50 to-green-50/50 border-emerald-100' :
              activity.status === 'warning' ? 'bg-gradient-to-r from-amber-50/50 to-yellow-50/50 border-amber-100' :
              'bg-gradient-to-r from-cyan-50/50 to-blue-50/50 border-cyan-100'
            }`}>
              <div className={`w-3 h-3 rounded-full mt-1.5 ${
                activity.status === 'good' ? 'bg-emerald-500' :
                activity.status === 'warning' ? 'bg-amber-500' :
                'bg-cyan-500'
              }`}></div>
              <div className="flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-slate-900">{activity.title}</p>
                  {activity.category && (
                    <Badge variant="outline" className="text-[10px] uppercase tracking-wider text-slate-500">
                      {activity.category}
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <p className="text-xs text-slate-500">{activity.time}</p>
                  {activity.badge && (
                    <Badge variant="outline" className="text-xs bg-white text-indigo-700 border-indigo-200">
                      {activity.badge}
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
