'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, MapPin, Clock, Users, CreditCard, Phone, Mail, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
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
  amenities: any;
  estimated_duration_hours: number;
  trip_date: string;
  seats: Seat[];
}

interface Seat {
  id: string;
  seat_number: string;
  row_number: number;
  column_number: number;
  seat_type: string;
  is_available: boolean;
  is_booked: boolean;
}

export default function BookingPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [step, setStep] = useState(1); // 1: Seat Selection, 2: Passenger Details, 3: Payment
  
  const [passengerDetails, setPassengerDetails] = useState({
    passenger_name: user ? `${user.first_name} ${user.last_name}` : '',
    passenger_phone: user?.phone || '',
    passenger_email: user?.email || '',
    special_requests: ''
  });

  useEffect(() => {
    loadTripDetails();
  }, [params.tripId]);

  const loadTripDetails = async () => {
    try {
      const response = await api.getTripDetails(params.tripId as string);
      if (response.data?.trip) {
        setTrip(response.data.trip);
      } else {
        toast.error('Trip not found');
        router.push('/search');
      }
    } catch (error) {
      toast.error('Failed to load trip details');
      router.push('/search');
    } finally {
      setLoading(false);
    }
  };

  const handleSeatSelect = (seatNumber: string) => {
    if (selectedSeats.includes(seatNumber)) {
      setSelectedSeats(selectedSeats.filter(s => s !== seatNumber));
    } else if (selectedSeats.length < 4) { // Max 4 seats per booking
      setSelectedSeats([...selectedSeats, seatNumber]);
    } else {
      toast.error('Maximum 4 seats can be selected');
    }
  };

  const getSeatColor = (seat: Seat) => {
    if (seat.is_booked) return 'bg-red-500 cursor-not-allowed';
    if (selectedSeats.includes(seat.seat_number)) return 'bg-blue-500 text-white';
    if (seat.seat_type === 'premium') return 'bg-yellow-100 hover:bg-yellow-200 border-yellow-300';
    return 'bg-gray-100 hover:bg-gray-200 border-gray-300';
  };

  const handleBooking = async () => {
    if (selectedSeats.length === 0) {
      toast.error('Please select at least one seat');
      return;
    }

    if (!passengerDetails.passenger_name || !passengerDetails.passenger_phone) {
      toast.error('Please fill in all required passenger details');
      return;
    }

    setBookingLoading(true);

    try {
      const bookingData = {
        trip_id: params.tripId as string,
        seat_numbers: selectedSeats,
        ...passengerDetails
      };

      const response = await api.createBooking(bookingData);
      
      if (response.data?.booking) {
        toast.success('Booking created successfully!');
        router.push(`/payment/${response.data.booking.id}`);
      } else {
        toast.error(response.error || 'Booking failed');
      }
    } catch (error) {
      toast.error('Failed to create booking');
    } finally {
      setBookingLoading(false);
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

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading trip details...</p>
        </div>
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600">Trip not found</p>
          <Button onClick={() => router.push('/search')} className="mt-4">
            Back to Search
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <Button
            variant="ghost"
            onClick={() => router.back()}
            className="mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Search
          </Button>
          
          <div className="bg-white rounded-lg p-6 shadow-sm">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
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
                  <Badge className="bg-blue-100 text-blue-800">
                    {trip.bus_type.charAt(0).toUpperCase() + trip.bus_type.slice(1)}
                  </Badge>
                  <span>•</span>
                  <span>{new Date(trip.trip_date).toLocaleDateString()}</span>
                </div>
              </div>

              <div className="text-center lg:text-right">
                <div className="text-3xl font-bold text-green-600 mb-2">
                  {formatCurrency(trip.final_fare)}
                </div>
                <div className="text-sm text-gray-600">per person</div>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2">
            {step === 1 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Users className="w-5 h-5 mr-2" />
                    Select Your Seats
                  </CardTitle>
                  <p className="text-gray-600">
                    Choose your preferred seats. Selected seats: {selectedSeats.length}
                  </p>
                </CardHeader>
                <CardContent>
                  {/* Bus Layout */}
                  <div className="bg-gray-50 p-6 rounded-lg">
                    <div className="text-center mb-4">
                      <div className="inline-block bg-gray-800 text-white px-4 py-2 rounded-t-lg">
                        Driver
                      </div>
                    </div>
                    
                    <div className="grid gap-2 max-w-md mx-auto">
                      {Array.from({ length: Math.max(...trip.seats.map(s => s.row_number)) }).map((_, rowIndex) => {
                        const rowNumber = rowIndex + 1;
                        const rowSeats = trip.seats.filter(s => s.row_number === rowNumber);
                        
                        return (
                          <div key={rowNumber} className="flex justify-center gap-2">
                            <div className="flex gap-1">
                              {rowSeats.filter(s => s.column_number <= 2).map(seat => (
                                <button
                                  key={seat.seat_number}
                                  onClick={() => !seat.is_booked && handleSeatSelect(seat.seat_number)}
                                  disabled={seat.is_booked}
                                  className={`w-10 h-10 rounded border-2 text-xs font-medium transition-colors ${getSeatColor(seat)}`}
                                >
                                  {seat.seat_number}
                                </button>
                              ))}
                            </div>
                            
                            <div className="w-4"></div> {/* Aisle */}
                            
                            <div className="flex gap-1">
                              {rowSeats.filter(s => s.column_number > 2).map(seat => (
                                <button
                                  key={seat.seat_number}
                                  onClick={() => !seat.is_booked && handleSeatSelect(seat.seat_number)}
                                  disabled={seat.is_booked}
                                  className={`w-10 h-10 rounded border-2 text-xs font-medium transition-colors ${getSeatColor(seat)}`}
                                >
                                  {seat.seat_number}
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Legend */}
                    <div className="flex justify-center gap-6 mt-6 text-xs">
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 bg-gray-100 border border-gray-300 rounded"></div>
                        <span>Available</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 bg-blue-500 rounded"></div>
                        <span>Selected</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 bg-red-500 rounded"></div>
                        <span>Booked</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 bg-yellow-100 border border-yellow-300 rounded"></div>
                        <span>Premium</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 flex justify-end">
                    <Button
                      onClick={() => setStep(2)}
                      disabled={selectedSeats.length === 0}
                      className="bg-gradient-to-r from-blue-600 to-green-600 hover:from-blue-700 hover:to-green-700"
                    >
                      Continue to Passenger Details
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {step === 2 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <User className="w-5 h-5 mr-2" />
                    Passenger Details
                  </CardTitle>
                  <p className="text-gray-600">
                    Enter passenger information for the booking
                  </p>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-gray-700 flex items-center">
                        <User className="w-4 h-4 mr-1" />
                        Full Name *
                      </label>
                      <Input
                        placeholder="Enter full name"
                        value={passengerDetails.passenger_name}
                        onChange={(e) => setPassengerDetails(prev => ({ ...prev, passenger_name: e.target.value }))}
                        required
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-gray-700 flex items-center">
                        <Phone className="w-4 h-4 mr-1" />
                        Phone Number *
                      </label>
                      <Input
                        placeholder="+255 712 345 678"
                        value={passengerDetails.passenger_phone}
                        onChange={(e) => setPassengerDetails(prev => ({ ...prev, passenger_phone: e.target.value }))}
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700 flex items-center">
                      <Mail className="w-4 h-4 mr-1" />
                      Email Address (Optional)
                    </label>
                    <Input
                      type="email"
                      placeholder="Enter email address"
                      value={passengerDetails.passenger_email}
                      onChange={(e) => setPassengerDetails(prev => ({ ...prev, passenger_email: e.target.value }))}
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">
                      Special Requests (Optional)
                    </label>
                    <Textarea
                      placeholder="Any special requests or requirements..."
                      value={passengerDetails.special_requests}
                      onChange={(e) => setPassengerDetails(prev => ({ ...prev, special_requests: e.target.value }))}
                      rows={3}
                    />
                  </div>

                  <div className="flex justify-between pt-4">
                    <Button
                      variant="outline"
                      onClick={() => setStep(1)}
                    >
                      Back to Seat Selection
                    </Button>
                    <Button
                      onClick={handleBooking}
                      disabled={bookingLoading || !passengerDetails.passenger_name || !passengerDetails.passenger_phone}
                      className="bg-gradient-to-r from-blue-600 to-green-600 hover:from-blue-700 hover:to-green-700"
                    >
                      {bookingLoading ? 'Creating Booking...' : 'Proceed to Payment'}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Booking Summary */}
          <div className="lg:col-span-1">
            <Card className="sticky top-8">
              <CardHeader>
                <CardTitle>Booking Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Route:</span>
                    <span className="font-medium">{trip.origin} → {trip.destination}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Date:</span>
                    <span className="font-medium">{new Date(trip.trip_date).toLocaleDateString()}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Time:</span>
                    <span className="font-medium">{formatTime(trip.departure_time)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Bus:</span>
                    <span className="font-medium">{trip.bus_number}</span>
                  </div>
                </div>

                <Separator />

                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Selected Seats:</span>
                    <span className="font-medium">
                      {selectedSeats.length > 0 ? selectedSeats.join(', ') : 'None'}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Passengers:</span>
                    <span className="font-medium">{selectedSeats.length}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Price per seat:</span>
                    <span className="font-medium">{formatCurrency(trip.final_fare)}</span>
                  </div>
                </div>

                <Separator />

                <div className="flex justify-between text-lg font-bold">
                  <span>Total Amount:</span>
                  <span className="text-green-600">
                    {formatCurrency(trip.final_fare * selectedSeats.length)}
                  </span>
                </div>

                {selectedSeats.length > 0 && (
                  <div className="text-xs text-gray-500 bg-gray-50 p-3 rounded">
                    <p className="font-medium mb-1">Important Notes:</p>
                    <ul className="space-y-1">
                      <li>• Seats are held for 30 minutes</li>
                      <li>• Cancellation allowed up to 2 hours before departure</li>
                      <li>• Please arrive 30 minutes before departure</li>
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}