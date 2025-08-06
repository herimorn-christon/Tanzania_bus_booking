'use client';

import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { Search, MapPin, Calendar, Clock, Users, ArrowRight, Wifi, Zap, Coffee, Tv } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import Link from 'next/link';
import { api } from '@/lib/api';
import { toast } from 'sonner';

interface Trip {
  id: string;
  departure_time: string;
  arrival_time: string;
  route_name: string;
  origin: string;
  destination: string;
  final_fare: number;
  available_seats: number;
  bus_number: string;
  bus_type: string;
  amenities: {
    wifi?: boolean;
    ac?: boolean;
    charging?: boolean;
    entertainment?: boolean;
    meals?: boolean;
  };
  estimated_duration_hours: number;
  trip_date: string;
}

export default function SearchPage() {
  const searchParams = useSearchParams();
  const [searchForm, setSearchForm] = useState({
    origin: searchParams.get('origin') || '',
    destination: searchParams.get('destination') || '',
    date: searchParams.get('date') || '',
    passengers: parseInt(searchParams.get('passengers') || '1')
  });
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    if (searchForm.origin && searchForm.destination && searchForm.date) {
      handleSearch();
    }
  }, []);

  const handleSearch = async () => {
    if (!searchForm.origin || !searchForm.destination || !searchForm.date) {
      toast.error('Please fill in all search fields');
      return;
    }

    setLoading(true);
    setSearched(true);

    try {
      const response = await api.searchTrips(searchForm);
      
      if (response.data?.trips) {
        setTrips(response.data.trips);
        if (response.data.trips.length === 0) {
          toast.info('No buses found for your search criteria');
        }
      } else {
        toast.error('Failed to search trips');
      }
    } catch (error) {
      toast.error('An error occurred while searching');
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('sw-TZ', {
      style: 'currency',
      currency: 'TZS',
      minimumFractionDigits: 0
    }).format(amount);
  };

  const formatTime = (time: string) => {
    return new Date(`2000-01-01T${time}`).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
  };

  const getBusTypeColor = (type: string) => {
    switch (type) {
      case 'luxury': return 'bg-purple-100 text-purple-800';
      case 'executive': return 'bg-blue-100 text-blue-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getAmenityIcon = (amenity: string) => {
    switch (amenity) {
      case 'wifi': return <Wifi className="w-4 h-4" />;
      case 'charging': return <Zap className="w-4 h-4" />;
      case 'meals': return <Coffee className="w-4 h-4" />;
      case 'entertainment': return <Tv className="w-4 h-4" />;
      default: return null;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Search Form */}
        <Card className="mb-8">
          <CardContent className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700 flex items-center">
                  <MapPin className="w-4 h-4 mr-1" />
                  From
                </label>
                <Input 
                  placeholder="Origin city" 
                  value={searchForm.origin}
                  onChange={(e) => setSearchForm(prev => ({ ...prev, origin: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700 flex items-center">
                  <MapPin className="w-4 h-4 mr-1" />
                  To
                </label>
                <Input 
                  placeholder="Destination city" 
                  value={searchForm.destination}
                  onChange={(e) => setSearchForm(prev => ({ ...prev, destination: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700 flex items-center">
                  <Calendar className="w-4 h-4 mr-1" />
                  Date
                </label>
                <Input 
                  type="date" 
                  value={searchForm.date}
                  onChange={(e) => setSearchForm(prev => ({ ...prev, date: e.target.value }))}
                  min={new Date().toISOString().split('T')[0]}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700 flex items-center">
                  <Users className="w-4 h-4 mr-1" />
                  Passengers
                </label>
                <Input 
                  type="number" 
                  min="1" 
                  max="10"
                  value={searchForm.passengers}
                  onChange={(e) => setSearchForm(prev => ({ ...prev, passengers: parseInt(e.target.value) }))}
                />
              </div>
              <Button 
                onClick={handleSearch}
                className="bg-gradient-to-r from-blue-600 to-green-600 hover:from-blue-700 hover:to-green-700"
                disabled={loading}
              >
                <Search className="w-4 h-4 mr-2" />
                {loading ? 'Searching...' : 'Search'}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Results */}
        {loading && (
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <Card key={i}>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-6 w-48" />
                      <Skeleton className="h-4 w-24" />
                    </div>
                    <Skeleton className="h-10 w-24" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {searched && !loading && trips.length === 0 && (
          <Card>
            <CardContent className="p-12 text-center">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Search className="w-8 h-8 text-gray-400" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No buses found</h3>
              <p className="text-gray-600 mb-4">
                We couldn't find any buses for your search criteria. Try adjusting your search parameters.
              </p>
              <Button variant="outline" onClick={() => window.location.reload()}>
                Try Different Search
              </Button>
            </CardContent>
          </Card>
        )}

        {trips.length > 0 && (
          <>
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">
                Available Buses
              </h2>
              <p className="text-gray-600">
                {trips.length} bus{trips.length !== 1 ? 'es' : ''} found for {searchForm.origin} to {searchForm.destination} on {new Date(searchForm.date).toLocaleDateString()}
              </p>
            </div>

            <div className="space-y-4">
              {trips.map((trip) => (
                <Card key={trip.id} className="hover:shadow-lg transition-shadow">
                  <CardContent className="p-6">
                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
                      {/* Trip Info */}
                      <div className="flex-1">
                        <div className="flex items-center gap-4 mb-4">
                          <div className="text-center">
                            <div className="text-2xl font-bold text-gray-900">
                              {formatTime(trip.departure_time)}
                            </div>
                            <div className="text-sm text-gray-600">{trip.origin}</div>
                          </div>
                          
                          <div className="flex-1 flex items-center">
                            <div className="flex-1 border-t-2 border-dashed border-gray-300 relative">
                              <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-white px-2">
                                <Clock className="w-4 h-4 text-gray-400" />
                              </div>
                            </div>
                          </div>
                          
                          <div className="text-center">
                            <div className="text-2xl font-bold text-gray-900">
                              {formatTime(trip.arrival_time)}
                            </div>
                            <div className="text-sm text-gray-600">{trip.destination}</div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-4 text-sm text-gray-600">
                          <span>{trip.estimated_duration_hours}h journey</span>
                          <span>•</span>
                          <span>Bus {trip.bus_number}</span>
                          <span>•</span>
                          <Badge className={getBusTypeColor(trip.bus_type)}>
                            {trip.bus_type.charAt(0).toUpperCase() + trip.bus_type.slice(1)}
                          </Badge>
                          <span>•</span>
                          <span className={trip.available_seats < 5 ? 'text-red-600 font-medium' : 'text-green-600'}>
                            {trip.available_seats} seats left
                          </span>
                        </div>

                        {/* Amenities */}
                        {Object.keys(trip.amenities).length > 0 && (
                          <div className="flex items-center gap-2 mt-3">
                            {Object.entries(trip.amenities).map(([amenity, available]) => 
                              available && (
                                <div key={amenity} className="flex items-center gap-1 text-xs text-gray-600 bg-gray-100 px-2 py-1 rounded">
                                  {getAmenityIcon(amenity)}
                                  <span className="capitalize">{amenity}</span>
                                </div>
                              )
                            )}
                          </div>
                        )}
                      </div>

                      {/* Price and Book Button */}
                      <div className="text-center lg:text-right">
                        <div className="text-3xl font-bold text-green-600 mb-2">
                          {formatCurrency(trip.final_fare)}
                        </div>
                        <div className="text-sm text-gray-600 mb-4">per person</div>
                        <Button 
                          className="w-full lg:w-auto bg-gradient-to-r from-blue-600 to-green-600 hover:from-blue-700 hover:to-green-700"
                          asChild
                        >
                          <Link href={`/booking/${trip.id}`}>
                            Select Seats
                            <ArrowRight className="w-4 h-4 ml-2" />
                          </Link>
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}