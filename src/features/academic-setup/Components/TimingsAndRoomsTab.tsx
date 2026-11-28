import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Clock, DoorOpen, Flag, Plus, Trash2, Save, Layers, CheckCircle2 } from "lucide-react";
import { WorkingDaysConfig, Classroom, SchoolHouse, BellPeriod } from '../Constants';
import { toast } from '../../../components/ui/Toast';

interface TimingsAndRoomsTabProps {
  workingDaysConfig: WorkingDaysConfig;
  classrooms: Classroom[];
  houses: SchoolHouse[];
  onUpdateWorkingDays: (config: WorkingDaysConfig) => void;
  onSaveWorkingDays?: (config: WorkingDaysConfig) => Promise<void> | void;
  onSaveClassrooms: (rooms: Classroom[]) => void;
  onCreateRoom?: (room: Omit<Classroom, 'id'>) => Promise<void> | void;
  onDeleteRoom?: (roomId: string) => Promise<void> | void;
  onSaveHouses: (houses: SchoolHouse[]) => void;
  onCreateHouse?: (house: Omit<SchoolHouse, 'id'>) => Promise<void> | void;
  onDeleteHouse?: (houseId: string) => Promise<void> | void;
}

const WEEK_DAYS: Array<'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun'> = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function TimingsAndRoomsTab({
  workingDaysConfig,
  classrooms = [],
  houses = [],
  onUpdateWorkingDays,
  onSaveWorkingDays,
  onSaveClassrooms,
  onCreateRoom,
  onDeleteRoom,
  onSaveHouses,
  onCreateHouse,
  onDeleteHouse,
}: TimingsAndRoomsTabProps) {
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomCode, setNewRoomCode] = useState('');
  const [newRoomType, setNewRoomType] = useState<Classroom['type']>('CLASSROOM');
  const [newRoomCapacity, setNewRoomCapacity] = useState(40);

  const [newHouseName, setNewHouseName] = useState('');
  const [newHouseColor, setNewHouseColor] = useState('#6366F1');

  const toggleDay = (day: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun') => {
    onUpdateWorkingDays({
      ...workingDaysConfig,
      days: {
        ...workingDaysConfig.days,
        [day]: !workingDaysConfig.days[day],
      },
    });
  };

  const handleAddPeriod = () => {
    const nextOrder = workingDaysConfig.periods.length + 1;
    const newPeriod: BellPeriod = {
      id: `per_${Date.now()}`,
      order: nextOrder,
      label: `Period ${nextOrder}`,
      startTime: '13:45',
      endTime: '14:25',
      type: 'CLASS',
    };
    onUpdateWorkingDays({
      ...workingDaysConfig,
      periods: [...workingDaysConfig.periods, newPeriod],
    });
  };

  const handlePeriodChange = (id: string, field: keyof BellPeriod, val: string) => {
    onUpdateWorkingDays({
      ...workingDaysConfig,
      periods: workingDaysConfig.periods.map(p => (p.id === id ? { ...p, [field]: val } : p)),
    });
  };

  const handleDeletePeriod = (id: string) => {
    onUpdateWorkingDays({
      ...workingDaysConfig,
      periods: workingDaysConfig.periods.filter(p => p.id !== id),
    });
  };

  const handleAddRoom = async () => {
    if (!newRoomName.trim() || !newRoomCode.trim()) return;
    const payload: Omit<Classroom, 'id'> = {
      name: newRoomName.trim(),
      code: newRoomCode.trim().toUpperCase(),
      type: newRoomType,
      capacity: Math.max(1, Number(newRoomCapacity) || 40),
      floor: 'Ground Floor',
    };
    if (onCreateRoom) {
      await onCreateRoom(payload);
    } else {
      onSaveClassrooms([...classrooms, { id: `rm_${Date.now()}`, ...payload }]);
      toast.success(`Added ${payload.name}`);
    }
    setNewRoomName('');
    setNewRoomCode('');
  };

  const handleDeleteRoom = async (id: string) => {
    if (onDeleteRoom) {
      await onDeleteRoom(id);
    } else {
      onSaveClassrooms(classrooms.filter(r => r.id !== id));
    }
  };

  const handleAddHouse = async () => {
    if (!newHouseName.trim()) return;
    const payload: Omit<SchoolHouse, 'id'> = {
      name: newHouseName.trim(),
      color: newHouseColor,
      motto: 'Strive for Excellence',
    };
    if (onCreateHouse) {
      await onCreateHouse(payload);
    } else {
      onSaveHouses([...houses, { id: `hs_${Date.now()}`, ...payload }]);
      toast.success(`Added ${payload.name}`);
    }
    setNewHouseName('');
  };

  const handleDeleteHouse = async (id: string) => {
    if (onDeleteHouse) {
      await onDeleteHouse(id);
    } else {
      onSaveHouses(houses.filter(h => h.id !== id));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
          <Clock className="h-5 w-5 text-cyan-600" />
          Bell Schedule, Classrooms & Houses
        </h3>
        <p className="text-sm text-slate-500">
          Configure school working days, daily bell timings, physical rooms/labs, and student houses.
        </p>
      </div>

      {/* Working Days & Bell Schedule */}
      <Card className="border border-slate-200 shadow-sm bg-white">
        <CardHeader className="pb-3 border-b border-slate-100">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base font-bold text-slate-800">Working Days & Bell Schedule</CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Select active school days and define period slots for timetable generation.
              </CardDescription>
            </div>
            <Button size="sm" variant="outline" onClick={handleAddPeriod} className="text-xs border-cyan-200 text-cyan-700 hover:bg-cyan-50">
              <Plus className="h-3.5 w-3.5 mr-1" /> Add Period Slot
            </Button>
          </div>
        </CardHeader>
        <CardContent className="pt-4 space-y-5">
          {/* Working Days Toggle */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-600 mr-2">Working Days:</span>
            {WEEK_DAYS.map((day) => {
              const active = workingDaysConfig.days[day];
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleDay(day)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all flex items-center gap-1.5 ${
                    active
                      ? 'bg-cyan-600 text-white border-cyan-600 shadow-sm'
                      : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {active && <CheckCircle2 className="h-3 w-3" />}
                  {day}
                </button>
              );
            })}
          </div>

          {/* Bell Schedule Table */}
          <div className="border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 text-left">Slot Label</th>
                  <th className="py-2.5 px-3 text-left">Type</th>
                  <th className="py-2.5 px-3 text-left">Start Time</th>
                  <th className="py-2.5 px-3 text-left">End Time</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {workingDaysConfig.periods.map((per) => (
                  <tr key={per.id} className="hover:bg-slate-50/70">
                    <td className="py-2 px-3">
                      <Input
                        value={per.label}
                        onChange={(e) => handlePeriodChange(per.id, 'label', e.target.value)}
                        className="h-8 text-xs font-medium bg-white"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <Select value={per.type} onValueChange={(v) => handlePeriodChange(per.id, 'type', v)}>
                        <SelectTrigger className="h-8 text-xs bg-white w-[120px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-white z-[100]">
                          <SelectItem value="CLASS">Class</SelectItem>
                          <SelectItem value="BREAK">Break</SelectItem>
                          <SelectItem value="LUNCH">Lunch</SelectItem>
                          <SelectItem value="ASSEMBLY">Assembly</SelectItem>
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="py-2 px-3">
                      <Input
                        type="time"
                        value={per.startTime}
                        onChange={(e) => handlePeriodChange(per.id, 'startTime', e.target.value)}
                        className="h-8 text-xs bg-white w-[115px]"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <Input
                        type="time"
                        value={per.endTime}
                        onChange={(e) => handlePeriodChange(per.id, 'endTime', e.target.value)}
                        className="h-8 text-xs bg-white w-[115px]"
                      />
                    </td>
                    <td className="py-2 px-3 text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDeletePeriod(per.id)}
                        className="h-8 w-8 text-rose-500 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex justify-end">
            <Button
              size="sm"
              onClick={() => (onSaveWorkingDays ? onSaveWorkingDays(workingDaysConfig) : toast.success('Bell schedule saved!'))}
              className="gradient-cyan text-white text-xs gap-1.5"
            >
              <Save className="h-3.5 w-3.5" /> Save Bell Schedule
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Classrooms/Labs & Houses Side by Side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Classrooms & Labs Registry */}
        <Card className="border border-slate-200 shadow-sm bg-white">
          <CardHeader className="pb-3 border-b border-slate-100">
            <CardTitle className="text-base font-bold text-slate-800 flex items-center gap-2">
              <DoorOpen className="h-4 w-4 text-indigo-600" />
              Rooms & Labs Registry
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Track physical classrooms and labs with seating capacity.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4 space-y-4">
            <div className="grid grid-cols-[1fr_90px_110px_75px_auto] gap-2 items-end">
              <div>
                <Label className="text-[10px] text-slate-500">Room Name</Label>
                <Input placeholder="Room 103" value={newRoomName} onChange={(e) => setNewRoomName(e.target.value)} className="h-8 text-xs" />
              </div>
              <div>
                <Label className="text-[10px] text-slate-500">Code</Label>
                <Input placeholder="R-103" value={newRoomCode} onChange={(e) => setNewRoomCode(e.target.value)} className="h-8 text-xs uppercase" />
              </div>
              <div>
                <Label className="text-[10px] text-slate-500">Type</Label>
                <Select value={newRoomType} onValueChange={(v: any) => setNewRoomType(v)}>
                  <SelectTrigger className="h-8 text-xs bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white z-[100]">
                    <SelectItem value="CLASSROOM">Classroom</SelectItem>
                    <SelectItem value="LAB">Lab</SelectItem>
                    <SelectItem value="AUDITORIUM">Auditorium</SelectItem>
                    <SelectItem value="LIBRARY">Library</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[10px] text-slate-500">Seats</Label>
                <Input type="number" value={newRoomCapacity} onChange={(e) => setNewRoomCapacity(Number(e.target.value))} className="h-8 text-xs" />
              </div>
              <Button size="sm" onClick={handleAddRoom} disabled={!newRoomName.trim() || !newRoomCode.trim()} className="h-8 px-2.5 gradient-indigo text-white">
                <Plus className="h-3.5 w-3.5" />
              </Button>
            </div>

            <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl max-h-60 overflow-y-auto">
              {classrooms.map((rm) => (
                <div key={rm.id} className="p-2.5 px-3 flex items-center justify-between text-xs hover:bg-slate-50">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-[10px] bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded font-semibold">{rm.code}</span>
                    <div>
                      <p className="font-semibold text-slate-800">{rm.name}</p>
                      <p className="text-[10px] text-slate-400">{rm.type} • {rm.capacity} Seats</p>
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => handleDeleteRoom(rm.id)} className="h-7 w-7 text-rose-500 hover:bg-rose-50">
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* School Houses */}
        <Card className="border border-slate-200 shadow-sm bg-white">
          <CardHeader className="pb-3 border-b border-slate-100">
            <CardTitle className="text-base font-bold text-slate-800 flex items-center gap-2">
              <Flag className="h-4 w-4 text-amber-500" />
              School Houses & Co-Curricular
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Define student houses for inter-house competitions and pastoral groups.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4 space-y-4">
            <div className="flex gap-2 items-end">
              <div className="flex-1">
                <Label className="text-[10px] text-slate-500">House Name</Label>
                <Input placeholder="e.g. Bose House" value={newHouseName} onChange={(e) => setNewHouseName(e.target.value)} className="h-8 text-xs" />
              </div>
              <div>
                <Label className="text-[10px] text-slate-500">Color</Label>
                <Input type="color" value={newHouseColor} onChange={(e) => setNewHouseColor(e.target.value)} className="h-8 w-12 p-1 cursor-pointer" />
              </div>
              <Button size="sm" onClick={handleAddHouse} disabled={!newHouseName.trim()} className="h-8 px-3 gradient-indigo text-white">
                <Plus className="h-3.5 w-3.5 mr-1" /> Add
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {houses.map((hs) => (
                <div key={hs.id} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between bg-slate-50/50">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="h-4 w-4 rounded-full shrink-0 shadow-sm" style={{ backgroundColor: hs.color }} />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800 truncate">{hs.name}</p>
                      <p className="text-[10px] text-slate-400 truncate">{hs.motto || 'Active House'}</p>
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => handleDeleteHouse(hs.id)} className="h-7 w-7 text-rose-500 hover:bg-rose-50 shrink-0">
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default TimingsAndRoomsTab;

