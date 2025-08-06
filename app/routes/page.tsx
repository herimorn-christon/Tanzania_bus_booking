'use client';

import { useState, useEffect } from 'react';
import { Plus, Search, Edit, Trash2, MapPin, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { toast } from 'sonner';

interface Route {
  id: string;
  route_name: string;
  origin: string;
  destination: string;
  distance_km: number;
  estimated_duration_hours: number;
  base_fare: number;
  status: string;
  created_at: string;
}

export default function AdminRoutes() {
  const { user } = useAuth();
  const [routes, setRoutes] = useState<Route[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editingRoute, setEditingRoute] = useState<Route | null>(null);
  
  const [routeForm, setRouteForm] = useState({
    route_name: '',
    origin: '',
    destination: '',
    distance_km: 0,
    estimated_duration_hours: 0,
    base_fare: 0
  });

  useEffect(() => {
    if (user && user.role === 'admin') {
      loadRoutes();
    }
  }, [user]);

  const loadRoutes = async () => {
    try {
      const response = await api.getRoutes();
      if (response.data?.routes) {
        setRoutes(response.data.routes);
      }
    } catch (error) {
      toast.error('Failed to load routes');
    } finally {
      setLoading(false);
    }
  };

  const handleAddRoute = async () => {
    try {
      const response = await api.createRoute(routeForm);
      if (response.data) {
        toast.success('Route added successfully');
        setShowAddDialog(false);
        resetForm();
        loadRoutes();
      } else {
        toast.error(response.error || 'Failed to add route');
      }
    } catch (error) {
      toast.error('Failed to add route');
    }
  };

  const handleUpdateRoute = async () => {
    if (!editingRoute) return;
    
    try {
      const response = await api.updateRoute(editingRoute.id, routeForm);
      if (response.data) {
        toast.success('Route updated successfully');
        setEditingRoute(null);
        resetForm();
        loadRoutes();
      } else {
        toast.error(response.error || 'Failed to update route');
      }
    } catch (error) {
      toast.error('Failed to update route');
    }
  };

  const resetForm = () => {
    setRouteForm({
      route_name: '',
      origin: '',
      destination: '',
      distance_km: 0,
      estimated_duration_hours: 0,
      base_fare: 0
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('sw-TZ', {
      style: 'currency',
      currency: 'TZS',
      minimumFractionDigits: 0
    }).format(amount);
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
              <h1 className="text-2xl font-bold text-gray-900">Route Management</h1>
              <p className="text-gray-600">Manage bus routes and destinations</p>
            </div>
            <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
              <DialogTrigger asChild>
                <Button className="bg-gradient-to-r from-blue-600 to-green-600 hover:from-blue-700 hover:to-green-700">
                  <Plus className="w-4 h-4 mr-2" />
                  Add New Route
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Add New Route</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Route Name</label>
                    <Input
                      placeholder="Dar es Salaam to Arusha Express"
                      value={routeForm.route_name}
                      onChange={(e) => setRouteForm(prev => ({ ...prev, route_name: e.target.value }))}
                    />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Origin</label>
                      <Input
                        placeholder="Dar es Salaam"
                        value={routeForm.origin}
                        onChange={(e) => setRouteForm(prev => ({ ...prev, origin: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Destination</label>
                      <Input
                        placeholder="Arusha"
                        value={routeForm.destination}
                        onChange={(e) => setRouteForm(prev => ({ ...prev, destination: e.target.value }))}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Distance (km)</label>
                      <Input
                        type="number"
                        min="1"
                        value={routeForm.distance_km}
                        onChange={(e) => setRouteForm(prev => ({ ...prev, distance_km: parseFloat(e.target.value) }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Duration (hours)</label>
                      <Input
                        type="number"
                        min="0.5"
                        step="0.5"
                        value={routeForm.estimated_duration_hours}
                        onChange={(e) => setRouteForm(prev => ({ ...prev, estimated_duration_hours: parseFloat(e.target.value) }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Base Fare (TZS)</label>
                      <Input
                        type="number"
                        min="1000"
                        value={routeForm.base_fare}
                        onChange={(e) => setRouteForm(prev => ({ ...prev, base_fare: parseFloat(e.target.value) }))}
                      />
                    </div>
                  </div>

                  <div className="flex justify-end space-x-2">
                    <Button variant="outline" onClick={() => setShowAddDialog(false)}>
                      Cancel
                    </Button>
                    <Button onClick={handleAddRoute}>
                      Add Route
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Routes Grid */}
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
          ) : routes.length === 0 ? (
            <div className="col-span-full text-center py-12">
              <MapPin className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No routes found</h3>
              <p className="text-gray-600">Add your first route to get started.</p>
            </div>
          ) : (
            routes.map((route) => (
              <Card key={route.id} className="hover:shadow-lg transition-shadow">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-semibold text-gray-900 text-lg">{route.route_name}</h3>
                    <Button variant="ghost" size="sm" onClick={() => {
                      setEditingRoute(route);
                      setRouteForm({
                        route_name: route.route_name,
                        origin: route.origin,
                        destination: route.destination,
                        distance_km: route.distance_km,
                        estimated_duration_hours: route.estimated_duration_hours,
                        base_fare: route.base_fare
                      });
                    }}>
                      <Edit className="w-4 h-4" />
                    </Button>
                  </div>

                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center space-x-2">
                      <MapPin className="w-4 h-4 text-gray-400" />
                      <span className="text-sm font-medium">{route.origin}</span>
                    </div>
                    <span className="text-gray-400">→</span>
                    <div className="flex items-center space-x-2">
                      <MapPin className="w-4 h-4 text-gray-400" />
                      <span className="text-sm font-medium">{route.destination}</span>
                    </div>
                  </div>

                  <div className="space-y-2 mb-4">
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Distance:</span>
                      <span className="text-sm font-medium">{route.distance_km} km</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Duration:</span>
                      <span className="text-sm font-medium">{route.estimated_duration_hours}h</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Base Fare:</span>
                      <span className="text-sm font-medium text-green-600">
                        {formatCurrency(route.base_fare)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <Badge className={route.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}>
                      {route.status.charAt(0).toUpperCase() + route.status.slice(1)}
                    </Badge>
                    <div className="text-xs text-gray-500">
                      Added: {new Date(route.created_at).toLocaleDateString()}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>

      {/* Edit Route Dialog */}
      <Dialog open={!!editingRoute} onOpenChange={() => setEditingRoute(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Route</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Route Name</label>
              <Input
                value={routeForm.route_name}
                onChange={(e) => setRouteForm(prev => ({ ...prev, route_name: e.target.value }))}
              />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Origin</label>
                <Input
                  value={routeForm.origin}
                  onChange={(e) => setRouteForm(prev => ({ ...prev, origin: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Destination</label>
                <Input
                  value={routeForm.destination}
                  onChange={(e) => setRouteForm(prev => ({ ...prev, destination: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Distance (km)</label>
                <Input
                  type="number"
                  min="1"
                  value={routeForm.distance_km}
                  onChange={(e) => setRouteForm(prev => ({ ...prev, distance_km: parseFloat(e.target.value) }))}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Duration (hours)</label>
                <Input
                  type="number"
                  min="0.5"
                  step="0.5"
                  value={routeForm.estimated_duration_hours}
                  onChange={(e) => setRouteForm(prev => ({ ...prev, estimated_duration_hours: parseFloat(e.target.value) }))}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Base Fare (TZS)</label>
                <Input
                  type="number"
                  min="1000"
                  value={routeForm.base_fare}
                  onChange={(e) => setRouteForm(prev => ({ ...prev, base_fare: parseFloat(e.target.value) }))}
                />
              </div>
            </div>

            <div className="flex justify-end space-x-2">
              <Button variant="outline" onClick={() => setEditingRoute(null)}>
                Cancel
              </Button>
              <Button onClick={handleUpdateRoute}>
                Update Route
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}