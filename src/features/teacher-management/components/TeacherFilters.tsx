import React from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DEPARTMENTS } from '../constants';

interface TeacherFiltersProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  selectedDepartment: string;
  onDepartmentChange: (value: string) => void;
  selectedStatus?: string;
  onStatusChange?: (value: string) => void;
  departments?: string[];
}

export function TeacherFilters({
  searchTerm,
  onSearchChange,
  selectedDepartment,
  onDepartmentChange,
  selectedStatus = 'all',
  onStatusChange,
  departments,
}: TeacherFiltersProps) {
  const deptOptions = Array.isArray(departments) && departments.length > 0 ? departments : DEPARTMENTS;
  const hasActiveFilters =
    Boolean(searchTerm.trim()) ||
    selectedDepartment !== 'all' ||
    (Boolean(onStatusChange) && selectedStatus !== 'all');

  const handleClear = () => {
    onSearchChange('');
    onDepartmentChange('all');
    onStatusChange?.('all');
  };

  return (
    <Card className="border border-indigo-100/70 shadow-md bg-white rounded-2xl">
      <CardContent className="p-4 sm:p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          {/* Search Teacher Name/ID/Email */}
          <div className={`space-y-1.5 ${onStatusChange ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
            <Label className="text-xs font-semibold text-slate-600">Teacher Name / ID / Email</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <Input
                placeholder="Search teachers by name, ID, or email..."
                value={searchTerm}
                onChange={(e) => onSearchChange(e.target.value)}
                className="pl-9 h-10 text-xs rounded-xl border-slate-200 focus:border-indigo-500 focus:ring-indigo-100"
              />
            </div>
          </div>

          {/* Department Filter */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-slate-600">Department</Label>
            <Select value={selectedDepartment} onValueChange={onDepartmentChange}>
              <SelectTrigger className="h-10 text-xs rounded-xl border-slate-200 focus:border-indigo-500">
                <SelectValue placeholder="All Departments" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Departments</SelectItem>
                {deptOptions.map(dept => (
                  <SelectItem key={dept} value={dept}>{dept}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Status Filter */}
          {onStatusChange && (
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-600">Status</Label>
              <Select value={selectedStatus} onValueChange={onStatusChange}>
                <SelectTrigger className="h-10 text-xs rounded-xl border-slate-200 focus:border-indigo-500">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="active">Active Staff</SelectItem>
                  <SelectItem value="leave">On Leave</SelectItem>
                  <SelectItem value="inactive">Inactive / Resigned</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {hasActiveFilters && (
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex justify-end">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClear}
              className="h-8 px-3 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 gap-1.5 rounded-lg"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear Filters
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

