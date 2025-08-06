'use client';

import { useState, useEffect } from 'react';
import { Calendar, Clock, Users, CheckCircle, MapPin, Phone, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { toast } from 'sonner';

interface Trip {
  id: string;
  trip_date: string;
  departure_time: string;
  arrival_time: string;
  route_name: string;
  origin: string;
  destination: string;
  bus_number: string;
  plate_number: string;
  total_bookings: number;
  checked_in_count: number;
  status: string;
}

interface Passenger {
  id: string;
  booking_reference: string;
  passenger_name: string;
  passenger_phone: string;
  seat_numbers: string[];
  checked_in: boolean;
  check_in_time: string;
  special_requests: string;
  total_amount: number;
}

export default function DriverDashboard() {
  const { user } = useAuth();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [selectedTrip, setSelectedTrip] = useState<Trip | null>(null);
  const [passengers, setPassengers] = useState<Passenger[]>([]);
  const [loading, setLoading] = useState(true);
  const [passengersLoading, setPassengersLoading] = useState(false);

  useEffect(() => {
    if (user && ['driver', 'conductor', 'admin'].includes(user.role)) {
      loadTodayTrips();
    }
  }, [user]);

  const loadTodayTrips = async () => {
    try {
      const response = await api.getTodayManifest();
      if (response.data?.trips) {
        setTrips(response.data.trips);
        if (response.data.trips.length > 0) {
          setSelectedTrip(response.data.trips[0]);
          loadPassengers(response.data.trips[0].id);
        }
      }
    } catch (error) {
      toast.error('Failed to load today\'s trips');
    } finally {
      setLoading(false);
    }
  };

  const loadPassengers = async (tripId: string) => {
    setPassengersLoading(true);
    try {
      const response = await api.getTripPassengers(tripId);
      if (response.data?.passengers) {
        setPassengers(response.data.passengers);
      }
    } catch (error) {
      toast.error('Failed to load passengers');
    } finally {
      setPassengersLoading(false);
    }
  };

  const handleCheckIn = async (bookingId: string, checkedIn: boolean) => {
    try {
      const response = await api.checkInPassenger(bookingId, checkedIn);
      if (response.data) {
        toast.success(checkedIn ? 'Passenger checked in' : 'Check-in cancelled');
        if (selectedTrip) {
          loadPassengers(selectedTrip.id);
        }
      } else {
        toast.error(response.error || 'Failed to update check-in status');
      }
    } catch (error) {
      toast.error('Failed to update check-in status');
    }
  };

  const handleTripStatusUpdate = async (status: string) => {
    if (!selectedTrip) return;
    
    try {
      const response = await api.updateTripStatus(selectedTrip.id, status);
      if (response.data) {
        toast.success('Trip status updated successfully');
        loadTodayTrips();
      } else {
        toast.error(response.error || 'Failed to update trip status');
      }
    } catch (error) {
      toast.error('Failed to update trip status');
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('sw-TZ', {
      style: 'currency',
      currency: 'TZS',
      minimumFractionDigits: 0
    }).format(amount);
  };

  if (!user || !['driver', 'conductor', 'admin'].includes(user.role)) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600">Access denied. Driver/Conductor privileges required.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-green-600 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold">Driver Dashboard</h1>
              <p className="text-blue-100">Welcome back, {user.first_name}!</p>
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold">{new Date().toLocaleDateString()}</div>
              <div className="text-blue-100">Today's Manifest</div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Today's Trips */}
          <div className="lg:col-span-1">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Calendar className="w-5 h-5 mr-2" />
                  Today's Trips
                </CardTitle>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="text-center py-4">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600 mx-auto mb-2"></div>
                    <p className="text-sm text-gray-600">Loading trips...</p>
                  </div>
                ) : trips.length === 0 ? (
                  <div className="text-center py-8">
                    <Calendar className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-600">No trips assigned for today</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {trips.map((trip) => (
                      <div
                        key={trip.id}
                        onClick={() => {
                          setSelectedTrip(trip);
                          loadPassengers(trip.id);
                        }}
                        className={`p-4 rounded-lg border cursor-pointer transition-colors ${
                          selectedTrip?.id === trip.id 
                            ? 'bg-blue-50 border-blue-200' 
                            : 'bg-white hover:bg-gray-50'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <div className="font-medium text-gray-900">
                            {trip.origin} → {trip.destination}
                          </div>
                          <Badge className={trip.status === 'scheduled' ? 'bg-blue-100 text-blue-800' : 'bg-green-100 text-green-800'}>
                            {trip.status}
                          </Badge>
                        </div>
                        <div className="text-sm text-gray-600 space-y-1">
                          <div className="flex items-center">
                            <Clock className="w-3 h-3 mr-1" />
                            {trip.departure_time} - {trip.arrival_time}
                          </div>
                          <div className="flex items-center">
                            <Users className="w-3 h-3 mr-1" />
                            {trip.total_bookings} passengers
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Passenger List */}
          <div className="lg:col-span-2">
            {selectedTrip ? (
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center">
                      <Users className="w-5 h-5 mr-2" />
                      Passenger Manifest
                    </CardTitle>
                    <div className="flex space-x-2">
                      <Button
                        onClick={() => handleTripStatusUpdate('boarding')}
                        disabled={selectedTrip.status !== 'scheduled'}
                        size="sm"
                      >
                        Start Boarding
                      </Button>
                      <Button
                        onClick={() => handleTripStatusUpdate('departed')}
                        disabled={selectedTrip.status !== 'boarding'}
                        size="sm"
                      >
                        Depart
                      </Button>
                      <Button
                        onClick={() => handleTripStatusUpdate('arrived')}
                        disabled={selectedTrip.status !== 'departed'}
                        size="sm"
                      >
                        Arrived
                      </Button>
                    </div>
                  </div>
                  <div className="text-sm text-gray-600">
                    {selectedTrip.origin} → {selectedTrip.destination} • Bus {selectedTrip.bus_number}
                  </div>
                </CardHeader>
                <CardContent>
                  {passengersLoading ? (
                    <div className="text-center py-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
                      <p className="text-gray-600">Loading passengers...</p>
                    </div>
                  ) : passengers.length === 0 ? (
                    <div className="text-center py-8">
                      <Users className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                      <h3 className="text-lg font-semibold text-gray-900 mb-2">No passengers</h3>
                      <p className="text-gray-600">No confirmed bookings for this trip.</p>
                    </div>
                  ) : (
                    <>
                      {/* Summary */}
                      <div className="grid grid-cols-3 gap-4 mb-6">
                        <div className="bg-blue-50 p-4 rounded-lg text-center">
                          <div className="text-2xl font-bold text-blue-600">{passengers.length}</div>
                          <div className="text-sm text-blue-700">Total Passengers</div>
                        </div>
                        <div className="bg-green-50 p-4 rounded-lg text-center">
                          <div className="text-2xl font-bold text-green-600">
                            {passengers.filter(p => p.checked_in).length}
                          </div>
                          <div className="text-sm text-green-700">Checked In</div>
                        </div>
                        <div className="bg-purple-50 p-4 rounded-lg text-center">
                          <div className="text-2xl font-bold text-purple-600">
                            {formatCurrency(passengers.reduce((sum, p) => sum + p.total_amount, 0))}
                          </div>
                          <div className="text-sm text-purple-700">Total Revenue</div>
                        </div>
                      </div>

                      {/* Passenger List */}
                      <div className="space-y-3">
                        {passengers.map((passenger) => (
                          <div key={passenger.id} className="border rounded-lg p-4 bg-white">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center space-x-4">
                                <Checkbox
                                  checked={passenger.checked_in}
                                  onCheckedChange={(checked) => handleCheckIn(passenger.id, checked as boolean)}
                                />
                                <div className="flex items-center space-x-3">
                                  <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                                    <User className="w-5 h-5 text-blue-600" />
                                  </div>
                                  <div>
                                    <div className="font-medium text-gray-900">{passenger.passenger_name}</div>
                                    <div className="text-sm text-gray-500 flex items-center">
                                      <Phone className="w-3 h-3 mr-1" />
                                      {passenger.passenger_phone}
                                    </div>
                                  </div>
                                </div>
                              </div>
                              
                              <div className="text-right">
                                <div className="font-medium text-gray-900">
                                  Seats: {passenger.seat_numbers.join(', ')}
                                </div>
                                <div className="text-sm text-gray-500">
                                  Ref: {passenger.booking_reference}
                                </div>
                                {passenger.checked_in && (
                                  <div className="text-xs text-green-600 flex items-center justify-end mt-1">
                                    <CheckCircle className="w-3 h-3 mr-1" />
                                    Checked in at {new Date(passenger.check_in_time).toLocaleTimeString()}
                                  </div>
                                )}
                              </div>
                            </div>
                            
                            {passenger.special_requests && (
                              <div className="mt-3 p-2 bg-yellow-50 rounded text-sm">
                                <strong>Special Request:</strong> {passenger.special_requests}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="p-12 text-center">
                  <Calendar className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">Select a Trip</h3>
                  <p className="text-gray-600">Choose a trip from the left to view passenger details.</p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}