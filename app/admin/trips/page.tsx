'use client';

import { useState, useEffect } from 'react';
import { Calendar, Clock, Bus, MapPin, Users, Play, Square, CheckCircle, XCircle, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { toast } from 'sonner';

interface Trip {
  id: string;
  schedule_id: string;
  trip_date: string;
  departure_datetime: string;
  arrival_datetime: string;
  actual_departure: string;
  actual_arrival: string;
  available_seats: number;
  total_fare: number;
  status: string;
  departure_time: string;
  arrival_time: string;
  route_name: string;
  origin: string;
  destination: string;
  bus_number: string;
  bus_type: string;
  total_bookings: number;
  driver_id: string;
  conductor_id: string;
  notes: string;
}

export default function AdminTrips() {
  const { user } = useAuth();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showGenerateDialog, setShowGenerateDialog] = useState(false);
  const [schedules, setSchedules] = useState([]);
  
  const [generateForm, setGenerateForm] = useState({
    schedule_id: '',
    start_date: '',
    end_date: ''
  });

  useEffect(() => {
    if (user && ['admin', 'agent'].includes(user.role)) {
      loadTrips();
      loadSchedules();
    }
  }, [user, dateFilter, statusFilter]);

  const loadTrips = async () => {
    try {
      const params: any = {};
      if (dateFilter && dateFilter !== '') params.date_from = dateFilter;
      if (statusFilter && statusFilter !== 'all') params.status = statusFilter;

      const response = await api.getTrips(params);
      if (response.data?.trips) {
        setTrips(response.data.trips);
      }
    } catch (error) {
      toast.error('Failed to load trips');
    } finally {
      setLoading(false);
    }
  };

  const loadSchedules = async () => {
    try {
      const response = await api.getSchedules();
      if (response.data?.schedules) {
        setSchedules(response.data.schedules);
      }
    } catch (error) {
      console.error('Failed to load schedules');
    }
  };

  const handleGenerateTrips = async () => {
    try {
      const response = await api.generateTrips(generateForm);
      if (response.data) {
        toast.success(`Generated ${response.data.generated_trips} trips successfully`);
        setShowGenerateDialog(false);
        setGenerateForm({ schedule_id: '', start_date: '', end_date: '' });
        loadTrips();
      } else {
        toast.error(response.error || 'Failed to generate trips');
      }
    } catch (error) {
      toast.error('Failed to generate trips');
    }
  };

  const handleUpdateTripStatus = async (tripId: string, status: string) => {
    try {
      const response = await api.updateTripStatus(tripId, status);
      if (response.data) {
        toast.success('Trip status updated successfully');
        loadTrips();
      } else {
        toast.error(response.error || 'Failed to update trip status');
      }
    } catch (error) {
      toast.error('Failed to update trip status');
    }
  };

//   const formatCurrency = (amount: number) => {
//     return new Intl.NumberFormat('sw-TZ', {
//       style: 'currency',
//       currency: 'TZS',
//       minimumFractionDigits: 0
//     }).format(amount);
//   };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'scheduled': return 'bg-blue-100 text-blue-800';
      case 'boarding': return 'bg-yellow-100 text-yellow-800';
      case 'departed': return 'bg-green-100 text-green-800';
      case 'arrived': return 'bg-purple-100 text-purple-800';
      case 'cancelled': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'scheduled': return <Calendar className="w-4 h-4" />;
      case 'boarding': return <Users className="w-4 h-4" />;
      case 'departed': return <Play className="w-4 h-4" />;
      case 'arrived': return <CheckCircle className="w-4 h-4" />;
      case 'cancelled': return <XCircle className="w-4 h-4" />;
      default: return <Square className="w-4 h-4" />;
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('sw-TZ', {
      style: 'currency',
      currency: 'TZS',
      minimumFractionDigits: 0
    }).format(amount);
  };

  if (!user || !['admin', 'agent'].includes(user.role)) {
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
              <h1 className="text-2xl font-bold text-gray-900">Trip Management</h1>
              <p className="text-gray-600">Manage daily trips and schedules</p>
            </div>
            <Dialog open={showGenerateDialog} onOpenChange={setShowGenerateDialog}>
              <DialogTrigger asChild>
                <Button className="bg-gradient-to-r from-blue-600 to-green-600 hover:from-blue-700 hover:to-green-700">
                  <Plus className="w-4 h-4 mr-2" />
                  Generate Trips
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Generate Trips from Schedule</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Schedule</label>
                    <Select value={generateForm.schedule_id} onValueChange={(value) => setGenerateForm(prev => ({ ...prev, schedule_id: value }))}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select schedule" />
                      </SelectTrigger>
                      <SelectContent>
                        {schedules.map((schedule: any) => (
                          <SelectItem key={schedule.id} value={schedule.id}>
                            {schedule.origin} → {schedule.destination} ({schedule.departure_time})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Start Date</label>
                      <Input
                        type="date"
                        value={generateForm.start_date}
                        onChange={(e) => setGenerateForm(prev => ({ ...prev, start_date: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">End Date</label>
                      <Input
                        type="date"
                        value={generateForm.end_date}
                        onChange={(e) => setGenerateForm(prev => ({ ...prev, end_date: e.target.value }))}
                      />
                    </div>
                  </div>

                  <div className="flex justify-end space-x-2">
                    <Button variant="outline" onClick={() => setShowGenerateDialog(false)}>
                      Cancel
                    </Button>
                    <Button onClick={handleGenerateTrips}>
                      Generate Trips
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Filters */}
        <Card className="mb-6">
          <CardContent className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Filter by Date</label>
                <Input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                />
              </div>
              
              <div className="space-y-2">
                <label className="text-sm font-medium">Filter by Status</label>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger>
                    <SelectValue placeholder="All statuses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    <SelectItem value="scheduled">Scheduled</SelectItem>
                    <SelectItem value="boarding">Boarding</SelectItem>
                    <SelectItem value="departed">Departed</SelectItem>
                    <SelectItem value="arrived">Arrived</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-end">
                <Button onClick={loadTrips} className="w-full">
                  Apply Filters
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Trips Table */}
        <Card>
          <CardHeader>
            <CardTitle>All Trips ({trips.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
                <p className="text-gray-600">Loading trips...</p>
              </div>
            ) : trips.length === 0 ? (
              <div className="text-center py-8">
                <Calendar className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">No trips found</h3>
                <p className="text-gray-600">Generate trips from schedules to get started.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-3 px-4 font-medium text-gray-600">Route</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-600">Date & Time</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-600">Bus</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-600">Bookings</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-600">Revenue</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-600">Status</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-600">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trips.map((trip) => (
                      <tr key={trip.id} className="border-b hover:bg-gray-50">
                        <td className="py-3 px-4">
                          <div className="flex items-center">
                            <MapPin className="w-4 h-4 text-gray-400 mr-2" />
                            <div>
                              <div className="font-medium text-gray-900">
                                {trip.origin} → {trip.destination}
                              </div>
                              <div className="text-sm text-gray-500">{trip.route_name}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center">
                            <Calendar className="w-4 h-4 text-gray-400 mr-2" />
                            <div>
                              <div className="font-medium text-gray-900">
                                {new Date(trip.trip_date).toLocaleDateString()}
                              </div>
                              <div className="text-sm text-gray-500">
                                {trip.departure_time} - {trip.arrival_time}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center">
                            <Bus className="w-4 h-4 text-gray-400 mr-2" />
                            <div>
                              <div className="font-medium text-gray-900">{trip.bus_number}</div>
                              <div className="text-sm text-gray-500 capitalize">{trip.bus_type}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-center">
                            <div className="font-medium text-gray-900">{trip.total_bookings || 0}</div>
                            <div className="text-sm text-gray-500">{trip.available_seats} available</div>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-green-600">
                            {formatCurrency((trip.total_bookings || 0) * trip.total_fare)}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <Select
                            value={trip.status}
                            onValueChange={(value) => handleUpdateTripStatus(trip.id, value)}
                          >
                            <SelectTrigger className="w-32">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="scheduled">Scheduled</SelectItem>
                              <SelectItem value="boarding">Boarding</SelectItem>
                              <SelectItem value="departed">Departed</SelectItem>
                              <SelectItem value="arrived">Arrived</SelectItem>
                              <SelectItem value="cancelled">Cancelled</SelectItem>
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center space-x-2">
                            <Button variant="ghost" size="sm">
                              <Users className="w-4 h-4" />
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
    </div>
  );
}