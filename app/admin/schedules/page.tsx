'use client';

import { useState, useEffect } from 'react';
import { Plus, Search, Edit, Trash2, Calendar, Clock, Bus, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { toast } from 'sonner';

interface Schedule {
  id: string;
  route_id: string;
  bus_id: string;
  departure_time: string;
  arrival_time: string;
  days_of_week: number[];
  effective_from: string;
  effective_until: string;
  fare_modifier: number;
  status: string;
  route_name: string;
  origin: string;
  destination: string;
  bus_number: string;
  bus_type: string;
  created_at: string;
}

interface Route {
  id: string;
  route_name: string;
  origin: string;
  destination: string;
}

interface Bus {
  id: string;
  bus_number: string;
  bus_type: string;
  capacity: number;
  status: string;
}

const daysOfWeek = [
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
  { value: 7, label: 'Sunday' }
];

export default function AdminSchedules() {
  const { user } = useAuth();
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [buses, setBuses] = useState<Bus[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<Schedule | null>(null);
  
  const [scheduleForm, setScheduleForm] = useState({
    route_id: '',
    bus_id: '',
    departure_time: '',
    arrival_time: '',
    days_of_week: [] as number[],
    effective_from: '',
    effective_until: '',
    fare_modifier: 1.0
  });

  useEffect(() => {
    if (user && user.role === 'admin') {
      loadData();
    }
  }, [user]);

  const loadData = async () => {
    try {
      const [schedulesRes, routesRes, busesRes] = await Promise.all([
        api.getSchedules(),
        api.getRoutes(),
        api.getBuses({ status: 'active' })
      ]);
      if (schedulesRes.data?.schedules) setSchedules(schedulesRes.data.schedules);
      if (routesRes.data?.routes) setRoutes(routesRes.data.routes);
      if (busesRes.data?.buses) setBuses(busesRes.data.buses);
    } catch (error) {
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const handleAddSchedule = async () => {
    try {
      const response = await api.createSchedule(scheduleForm);
      if (response.data) {
        toast.success('Schedule created successfully');
        setShowAddDialog(false);
        resetForm();
        loadData();
      } else {
        toast.error(response.error || 'Failed to create schedule');
      }
    } catch (error) {
      toast.error('Failed to create schedule');
    }
  };

  const handleUpdateSchedule = async () => {
    if (!editingSchedule) return;
    
    try {
      const response = await api.updateSchedule(editingSchedule.id, scheduleForm);
      if (response.data) {
        toast.success('Schedule updated successfully');
        setEditingSchedule(null);
        resetForm();
        loadData();
      } else {
        toast.error(response.error || 'Failed to update schedule');
      }
    } catch (error) {
      toast.error('Failed to update schedule');
    }
  };

  const handleDeleteSchedule = async (scheduleId: string) => {
    if (!confirm('Are you sure you want to delete this schedule?')) return;
    
    try {
      const response = await api.deleteSchedule(scheduleId);
      if (response.data) {
        toast.success('Schedule deleted successfully');
        loadData();
      } else {
        toast.error(response.error || 'Failed to delete schedule');
      }
    } catch (error) {
      toast.error('Failed to delete schedule');
    }
  };

  const resetForm = () => {
    setScheduleForm({
      route_id: '',
      bus_id: '',
      departure_time: '',
      arrival_time: '',
      days_of_week: [],
      effective_from: '',
      effective_until: '',
      fare_modifier: 1.0
    });
  };

  const handleDayToggle = (day: number) => {
    setScheduleForm(prev => ({
      ...prev,
      days_of_week: prev.days_of_week.includes(day)
        ? prev.days_of_week.filter(d => d !== day)
        : [...prev.days_of_week, day].sort()
    }));
  };

  const formatDays = (days: number[]) => {
    return days.map(day => daysOfWeek.find(d => d.value === day)?.label.slice(0, 3)).join(', ');
  };

  if (!user || user.role !== 'admin') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600">Access denied. Admin privileges required.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Schedule Management</h1>
              <p className="text-gray-600">Manage bus schedules and timetables</p>
            </div>
            <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
              <DialogTrigger asChild>
                <Button className="bg-gradient-to-r from-blue-600 to-green-600 hover:from-blue-700 hover:to-green-700">
                  <Plus className="w-4 h-4 mr-2" />
                  Add New Schedule
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Add New Schedule</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Route</label>
                      <Select value={scheduleForm.route_id} onValueChange={(value) => setScheduleForm(prev => ({ ...prev, route_id: value }))}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select route" />
                        </SelectTrigger>
                        <SelectContent>
                          {routes.map(route => (
                            <SelectItem key={route.id} value={route.id}>
                              {route.origin} → {route.destination}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Bus</label>
                      <Select value={scheduleForm.bus_id} onValueChange={(value) => setScheduleForm(prev => ({ ...prev, bus_id: value }))}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select bus" />
                        </SelectTrigger>
                        <SelectContent>
                          {buses.map(bus => (
                            <SelectItem key={bus.id} value={bus.id}>
                              {bus.bus_number} ({bus.bus_type})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Departure Time</label>
                      <Input
                        type="time"
                        value={scheduleForm.departure_time}
                        onChange={(e) => setScheduleForm(prev => ({ ...prev, departure_time: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Arrival Time</label>
                      <Input
                        type="time"
                        value={scheduleForm.arrival_time}
                        onChange={(e) => setScheduleForm(prev => ({ ...prev, arrival_time: e.target.value }))}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Operating Days</label>
                    <div className="grid grid-cols-4 gap-2">
                      {daysOfWeek.map(day => (
                        <label key={day.value} className="flex items-center space-x-2">
                          <Checkbox
                            checked={scheduleForm.days_of_week.includes(day.value)}
                            onCheckedChange={() => handleDayToggle(day.value)}
                          />
                          <span className="text-sm">{day.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Effective From</label>
                      <Input
                        type="date"
                        value={scheduleForm.effective_from}
                        onChange={(e) => setScheduleForm(prev => ({ ...prev, effective_from: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Effective Until</label>
                      <Input
                        type="date"
                        value={scheduleForm.effective_until}
                        onChange={(e) => setScheduleForm(prev => ({ ...prev, effective_until: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Fare Modifier</label>
                      <Input
                        type="number"
                        step="0.1"
                        min="0.5"
                        max="3.0"
                        value={scheduleForm.fare_modifier}
                        onChange={(e) => setScheduleForm(prev => ({ ...prev, fare_modifier: parseFloat(e.target.value) }))}
                      />
                    </div>
                  </div>

                  <div className="flex justify-end space-x-2">
                    <Button variant="outline" onClick={() => setShowAddDialog(false)}>
                      Cancel
                    </Button>
                    <Button onClick={handleAddSchedule}>
                      Create Schedule
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Schedules Table */}
        <Card>
          <CardHeader>
            <CardTitle>All Schedules ({schedules.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
                <p className="text-gray-600">Loading schedules...</p>
              </div>
            ) : schedules.length === 0 ? (
              <div className="text-center py-8">
                <Calendar className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">No schedules found</h3>
                <p className="text-gray-600">Create your first schedule to get started.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-3 px-4 font-medium text-gray-600">Route</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-600">Bus</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-600">Time</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-600">Days</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-600">Fare Modifier</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-600">Status</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-600">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {schedules.map((schedule) => (
                      <tr key={schedule.id} className="border-b hover:bg-gray-50">
                        <td className="py-3 px-4">
                          <div className="flex items-center">
                            <MapPin className="w-4 h-4 text-gray-400 mr-2" />
                            <div>
                              <div className="font-medium text-gray-900">
                                {schedule.origin} → {schedule.destination}
                              </div>
                              <div className="text-sm text-gray-500">{schedule.route_name}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center">
                            <Bus className="w-4 h-4 text-gray-400 mr-2" />
                            <div>
                              <div className="font-medium text-gray-900">{schedule.bus_number}</div>
                              <div className="text-sm text-gray-500 capitalize">{schedule.bus_type}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center">
                            <Clock className="w-4 h-4 text-gray-400 mr-2" />
                            <div>
                              <div className="font-medium text-gray-900">
                                {schedule.departure_time} - {schedule.arrival_time}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-sm text-gray-600">
                            {formatDays(schedule.days_of_week)}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant="outline" className={schedule.fare_modifier > 1 ? 'text-orange-600' : 'text-green-600'}>
                            {schedule.fare_modifier}x
                          </Badge>
                        </td>
                        <td className="py-3 px-4">
                          <Badge className={schedule.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}>
                            {schedule.status}
                          </Badge>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center space-x-2">
                            <Button variant="ghost" size="sm" onClick={() => {
                              setEditingSchedule(schedule);
                              setScheduleForm({
                                route_id: schedule.route_id,
                                bus_id: schedule.bus_id,
                                departure_time: schedule.departure_time,
                                arrival_time: schedule.arrival_time,
                                days_of_week: schedule.days_of_week,
                                effective_from: schedule.effective_from,
                                effective_until: schedule.effective_until || '',
                                fare_modifier: schedule.fare_modifier
                              });
                            }}>
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => handleDeleteSchedule(schedule.id)}>
                              <Trash2 className="w-4 h-4 text-red-600" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Edit Schedule Dialog */}
      <Dialog open={!!editingSchedule} onOpenChange={() => setEditingSchedule(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Schedule</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Route</label>
                <Select value={scheduleForm.route_id} onValueChange={(value) => setScheduleForm(prev => ({ ...prev, route_id: value }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select route" />
                  </SelectTrigger>
                  <SelectContent>
                    {routes.map(route => (
                      <SelectItem key={route.id} value={route.id}>
                        {route.origin} → {route.destination}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Bus</label>
                <Select value={scheduleForm.bus_id} onValueChange={(value) => setScheduleForm(prev => ({ ...prev, bus_id: value }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select bus" />
                  </SelectTrigger>
                  <SelectContent>
                    {buses.map(bus => (
                      <SelectItem key={bus.id} value={bus.id}>
                        {bus.bus_number} ({bus.bus_type})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Departure Time</label>
                <Input
                  type="time"
                  value={scheduleForm.departure_time}
                  onChange={(e) => setScheduleForm(prev => ({ ...prev, departure_time: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Arrival Time</label>
                <Input
                  type="time"
                  value={scheduleForm.arrival_time}
                  onChange={(e) => setScheduleForm(prev => ({ ...prev, arrival_time: e.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Operating Days</label>
              <div className="grid grid-cols-4 gap-2">
                {daysOfWeek.map(day => (
                  <label key={day.value} className="flex items-center space-x-2">
                    <Checkbox
                      checked={scheduleForm.days_of_week.includes(day.value)}
                      onCheckedChange={() => handleDayToggle(day.value)}
                    />
                    <span className="text-sm">{day.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Effective From</label>
                <Input
                  type="date"
                  value={scheduleForm.effective_from}
                  onChange={(e) => setScheduleForm(prev => ({ ...prev, effective_from: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Effective Until</label>
                <Input
                  type="date"
                  value={scheduleForm.effective_until}
                  onChange={(e) => setScheduleForm(prev => ({ ...prev, effective_until: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Fare Modifier</label>
                <Input
                  type="number"
                  step="0.1"
                  min="0.5"
                  max="3.0"
                  value={scheduleForm.fare_modifier}
                  onChange={(e) => setScheduleForm(prev => ({ ...prev, fare_modifier: parseFloat(e.target.value) }))}
                />
              </div>
            </div>

            <div className="flex justify-end space-x-2">
              <Button variant="outline" onClick={() => setEditingSchedule(null)}>
                Cancel
              </Button>
              <Button onClick={handleUpdateSchedule}>
                Update Schedule
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}