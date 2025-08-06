'use client';

import { useState, useEffect } from 'react';
import { Plus, Search, Edit, Trash2, Bus, Settings, Wrench } from 'lucide-react';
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

interface Bus {
  id: string;
  bus_number: string;
  plate_number: string;
  bus_type: string;
  capacity: number;
  amenities: {
    wifi?: boolean;
    ac?: boolean;
    charging?: boolean;
    entertainment?: boolean;
    meals?: boolean;
  };
  status: string;
  last_service_date: string;
  next_service_date: string;
  created_at: string;
}

export default function AdminBuses() {
  const { user } = useAuth();
  const [buses, setBuses] = useState<Bus[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editingBus, setEditingBus] = useState<Bus | null>(null);
  const [statusFilter, setStatusFilter] = useState('all');
  
  const [busForm, setBusForm] = useState({
    bus_number: '',
    plate_number: '',
    bus_type: 'normal',
    capacity: 45,
    amenities: {
      wifi: false,
      ac: true,
      charging: false,
      entertainment: false,
      meals: false
    },
    status: 'active'
  });

  useEffect(() => {
    if (user && ['admin', 'agent'].includes(user.role)) {
      loadBuses();
    }
  }, [user, statusFilter]);

  const loadBuses = async () => {
    try {
      const params: any = {};
      if (statusFilter !== 'all') params.status = statusFilter;

      const response = await api.getBuses(params);
      if (response.data?.buses) {
        setBuses(response.data.buses);
      }
    } catch (error) {
      toast.error('Failed to load buses');
    } finally {
      setLoading(false);
    }
  };

  const handleAddBus = async () => {
    try {
      const response = await api.createBus(busForm);
      if (response.data) {
        toast.success('Bus added successfully');
        setShowAddDialog(false);
        resetForm();
        loadBuses();
      } else {
        toast.error(response.error || 'Failed to add bus');
      }
    } catch (error) {
      toast.error('Failed to add bus');
    }
  };

  const handleUpdateBus = async () => {
    if (!editingBus) return;
    
    try {
      const response = await api.updateBus(editingBus.id, busForm);
      if (response.data) {
        toast.success('Bus updated successfully');
        setEditingBus(null);
        resetForm();
        loadBuses();
      } else {
        toast.error(response.error || 'Failed to update bus');
      }
    } catch (error) {
      toast.error('Failed to update bus');
    }
  };

  const resetForm = () => {
    setBusForm({
      bus_number: '',
      plate_number: '',
      bus_type: 'normal',
      capacity: 45,
      amenities: {
        wifi: false,
        ac: true,
        charging: false,
        entertainment: false,
        meals: false
      },
      status: 'active'
    });
  };

  const handleAmenityChange = (amenity: string, checked: boolean) => {
    setBusForm(prev => ({
      ...prev,
      amenities: {
        ...prev.amenities,
        [amenity]: checked
      }
    }));
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-100 text-green-800';
      case 'maintenance': return 'bg-yellow-100 text-yellow-800';
      case 'retired': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getBusTypeColor = (type: string) => {
    switch (type) {
      case 'luxury': return 'bg-purple-100 text-purple-800';
      case 'executive': return 'bg-blue-100 text-blue-800';
      default: return 'bg-gray-100 text-gray-800';
    }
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
              <h1 className="text-2xl font-bold text-gray-900">Bus Management</h1>
              <p className="text-gray-600">Manage your bus fleet and vehicle information</p>
            </div>
            <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
              <DialogTrigger asChild>
                <Button className="bg-gradient-to-r from-blue-600 to-green-600 hover:from-blue-700 hover:to-green-700">
                  <Plus className="w-4 h-4 mr-2" />
                  Add New Bus
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Add New Bus</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Bus Number</label>
                      <Input
                        placeholder="TB001"
                        value={busForm.bus_number}
                        onChange={(e) => setBusForm(prev => ({ ...prev, bus_number: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Plate Number</label>
                      <Input
                        placeholder="T123ABC"
                        value={busForm.plate_number}
                        onChange={(e) => setBusForm(prev => ({ ...prev, plate_number: e.target.value }))}
                      />
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Bus Type</label>
                      <Select value={busForm.bus_type} onValueChange={(value) => setBusForm(prev => ({ ...prev, bus_type: value }))}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select bus type" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="normal">Normal</SelectItem>
                          <SelectItem value="executive">Executive</SelectItem>
                          <SelectItem value="luxury">Luxury</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Capacity</label>
                      <Input
                        type="number"
                        min="10"
                        max="60"
                        value={busForm.capacity}
                        onChange={(e) => setBusForm(prev => ({ ...prev, capacity: parseInt(e.target.value) }))}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Amenities</label>
                    <div className="grid grid-cols-3 gap-4">
                      {Object.entries(busForm.amenities).map(([amenity, checked]) => (
                        <label key={amenity} className="flex items-center space-x-2">
                          <Checkbox
                            checked={checked}
                            onCheckedChange={(value) => handleAmenityChange(amenity, value as boolean)}
                          />
                          <span className="text-sm capitalize">{amenity}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="flex justify-end space-x-2">
                    <Button variant="outline" onClick={() => setShowAddDialog(false)}>
                      Cancel
                    </Button>
                    <Button onClick={handleAddBus}>
                      Add Bus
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
                <label className="text-sm font-medium">Filter by Status</label>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger>
                    <SelectValue placeholder="All statuses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="maintenance">Maintenance</SelectItem>
                    <SelectItem value="retired">Retired</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-end">
                <Button onClick={loadBuses} className="w-full">
                  Apply Filters
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Buses Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {loading ? (
            [...Array(6)].map((_, i) => (
              <Card key={i} className="animate-pulse">
                <CardContent className="p-6">
                  <div className="h-4 bg-gray-200 rounded mb-2"></div>
                  <div className="h-4 bg-gray-200 rounded w-2/3 mb-4"></div>
                  <div className="h-8 bg-gray-200 rounded"></div>
                </CardContent>
              </Card>
            ))
          ) : buses.length === 0 ? (
            <div className="col-span-full text-center py-12">
              <Bus className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No buses found</h3>
              <p className="text-gray-600 mb-4">Add your first bus to get started with the booking system.</p>
              <Button onClick={() => setShowAddDialog(true)} className="bg-gradient-to-r from-blue-600 to-green-600 hover:from-blue-700 hover:to-green-700">
                <Plus className="w-4 h-4 mr-2" />
                Add First Bus
              </Button>
            </div>
          ) : (
            buses.map((bus) => (
              <Card key={bus.id} className="hover:shadow-lg transition-shadow">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="font-semibold text-gray-900 text-lg">{bus.bus_number}</h3>
                      <p className="text-sm text-gray-600">{bus.plate_number}</p>
                    </div>
                    <div className="flex space-x-2">
                      <Button variant="ghost" size="sm" onClick={() => {
                        setEditingBus(bus);
                        setBusForm({
                          bus_number: bus.bus_number,
                          plate_number: bus.plate_number,
                          bus_type: bus.bus_type,
                          capacity: bus.capacity,
                          amenities: bus.amenities,
                          status: bus.status
                        });
                      }}>
                        <Edit className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Badge className={getBusTypeColor(bus.bus_type)}>
                        {bus.bus_type.charAt(0).toUpperCase() + bus.bus_type.slice(1)}
                      </Badge>
                      <Badge className={getStatusColor(bus.status)}>
                        {bus.status.charAt(0).toUpperCase() + bus.status.slice(1)}
                      </Badge>
                    </div>

                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Capacity:</span>
                      <span className="text-sm font-medium">{bus.capacity} seats</span>
                    </div>

                    {/* Amenities */}
                    <div className="space-y-2">
                      <p className="text-sm font-medium text-gray-700">Amenities:</p>
                      <div className="flex flex-wrap gap-1">
                        {Object.entries(bus.amenities).map(([amenity, available]) => 
                          available && (
                            <Badge key={amenity} variant="outline" className="text-xs">
                              {amenity}
                            </Badge>
                          )
                        )}
                      </div>
                    </div>

                    <div className="text-xs text-gray-500">
                      Added: {new Date(bus.created_at).toLocaleDateString()}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>

      {/* Edit Bus Dialog */}
      <Dialog open={!!editingBus} onOpenChange={() => setEditingBus(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Bus</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Bus Number</label>
                <Input
                  value={busForm.bus_number}
                  onChange={(e) => setBusForm(prev => ({ ...prev, bus_number: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Plate Number</label>
                <Input
                  value={busForm.plate_number}
                  onChange={(e) => setBusForm(prev => ({ ...prev, plate_number: e.target.value }))}
                />
              </div>
            </div>
            
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Bus Type</label>
                <Select value={busForm.bus_type} onValueChange={(value) => setBusForm(prev => ({ ...prev, bus_type: value }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select bus type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="normal">Normal</SelectItem>
                    <SelectItem value="executive">Executive</SelectItem>
                    <SelectItem value="luxury">Luxury</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Capacity</label>
                <Input
                  type="number"
                  min="10"
                  max="60"
                  value={busForm.capacity}
                  onChange={(e) => setBusForm(prev => ({ ...prev, capacity: parseInt(e.target.value) }))}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Status</label>
                <Select value={busForm.status} onValueChange={(value) => setBusForm(prev => ({ ...prev, status: value }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="maintenance">Maintenance</SelectItem>
                    <SelectItem value="retired">Retired</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Amenities</label>
              <div className="grid grid-cols-3 gap-4">
                {Object.entries(busForm.amenities).map(([amenity, checked]) => (
                  <label key={amenity} className="flex items-center space-x-2">
                    <Checkbox
                      checked={checked}
                      onCheckedChange={(value) => handleAmenityChange(amenity, value as boolean)}
                    />
                    <span className="text-sm capitalize">{amenity}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex justify-end space-x-2">
              <Button variant="outline" onClick={() => setEditingBus(null)}>
                Cancel
              </Button>
              <Button onClick={handleUpdateBus}>
                Update Bus
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}