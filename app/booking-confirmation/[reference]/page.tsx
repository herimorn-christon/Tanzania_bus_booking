'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { CheckCircle, Download, MapPin, Calendar, Clock, Users, Phone, Mail, QrCode } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { api } from '@/lib/api';
import { toast } from 'sonner';

interface BookingConfirmation {
  id: string;
  booking_reference: string;
  passenger_name: string;
  passenger_phone: string;
  passenger_email: string;
  seat_numbers: string[];
  total_amount: number;
  booking_status: string;
  payment_status: string;
  trip_date: string;
  departure_datetime: string;
  arrival_datetime: string;
  route_name: string;
  origin: string;
  destination: string;
  bus_number: string;
  bus_type: string;
  departure_time: string;
  arrival_time: string;
  created_at: string;
}

export default function BookingConfirmationPage() {
  const params = useParams();
  const [booking, setBooking] = useState<BookingConfirmation | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadBookingDetails();
  }, [params.reference]);

  const loadBookingDetails = async () => {
    try {
      const response = await api.getBooking(params.reference as string);
      if (response.data?.booking) {
        setBooking(response.data.booking);
      } else {
        toast.error('Booking not found');
      }
    } catch (error) {
      toast.error('Failed to load booking details');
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

  const handleDownloadTicket = () => {
    // TODO: Implement PDF ticket generation
    toast.info('PDF ticket download will be implemented');
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading booking details...</p>
        </div>
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600">Booking not found</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Success Header */}
        <div className="text-center mb-8">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-10 h-10 text-green-600" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Booking Confirmed!</h1>
          <p className="text-gray-600">
            Your bus ticket has been successfully booked. Please save this confirmation for your records.
          </p>
        </div>

        {/* Ticket Card */}
        <Card className="mb-8 print:shadow-none">
          <CardHeader className="bg-gradient-to-r from-blue-600 to-green-600 text-white">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-2xl">TanzaniaBus E-Ticket</CardTitle>
                <p className="text-blue-100">Booking Reference: {booking.booking_reference}</p>
              </div>
              <div className="text-right">
                <Badge className="bg-white text-blue-600 mb-2">
                  {booking.booking_status.toUpperCase()}
                </Badge>
                <div className="w-16 h-16 bg-white bg-opacity-20 rounded-lg flex items-center justify-center">
                  <QrCode className="w-8 h-8" />
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-8">
            {/* Trip Details */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Trip Details</h3>
                <div className="space-y-3">
                  <div className="flex items-center">
                    <MapPin className="w-5 h-5 text-gray-400 mr-3" />
                    <div>
                      <p className="font-medium">{booking.origin} → {booking.destination}</p>
                      <p className="text-sm text-gray-600">{booking.route_name}</p>
                    </div>
                  </div>
                  <div className="flex items-center">
                    <Calendar className="w-5 h-5 text-gray-400 mr-3" />
                    <div>
                      <p className="font-medium">{new Date(booking.trip_date).toLocaleDateString()}</p>
                      <p className="text-sm text-gray-600">Travel Date</p>
                    </div>
                  </div>
                  <div className="flex items-center">
                    <Clock className="w-5 h-5 text-gray-400 mr-3" />
                    <div>
                      <p className="font-medium">{formatTime(booking.departure_time)} - {formatTime(booking.arrival_time)}</p>
                      <p className="text-sm text-gray-600">Departure - Arrival</p>
                    </div>
                  </div>
                  <div className="flex items-center">
                    <Users className="w-5 h-5 text-gray-400 mr-3" />
                    <div>
                      <p className="font-medium">Bus {booking.bus_number}</p>
                      <p className="text-sm text-gray-600 capitalize">{booking.bus_type} Class</p>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Passenger Details</h3>
                <div className="space-y-3">
                  <div className="flex items-center">
                    <Users className="w-5 h-5 text-gray-400 mr-3" />
                    <div>
                      <p className="font-medium">{booking.passenger_name}</p>
                      <p className="text-sm text-gray-600">Passenger Name</p>
                    </div>
                  </div>
                  <div className="flex items-center">
                    <Phone className="w-5 h-5 text-gray-400 mr-3" />
                    <div>
                      <p className="font-medium">{booking.passenger_phone}</p>
                      <p className="text-sm text-gray-600">Phone Number</p>
                    </div>
                  </div>
                  {booking.passenger_email && (
                    <div className="flex items-center">
                      <Mail className="w-5 h-5 text-gray-400 mr-3" />
                      <div>
                        <p className="font-medium">{booking.passenger_email}</p>
                        <p className="text-sm text-gray-600">Email Address</p>
                      </div>
                    </div>
                  )}
                  <div className="bg-blue-50 p-4 rounded-lg">
                    <p className="font-medium text-blue-900">Seat Numbers</p>
                    <p className="text-2xl font-bold text-blue-600">{booking.seat_numbers.join(', ')}</p>
                  </div>
                </div>
              </div>
            </div>

            <Separator className="my-8" />

            {/* Payment Summary */}
            <div className="bg-gray-50 p-6 rounded-lg">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Payment Summary</h3>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-gray-600">Number of Seats:</span>
                  <span className="font-medium">{booking.seat_numbers.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Price per Seat:</span>
                  <span className="font-medium">{formatCurrency(booking.total_amount / booking.seat_numbers.length)}</span>
                </div>
                <Separator />
                <div className="flex justify-between text-lg font-bold">
                  <span>Total Amount:</span>
                  <span className="text-green-600">{formatCurrency(booking.total_amount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Payment Status:</span>
                  <Badge className={booking.payment_status === 'paid' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}>
                    {booking.payment_status.toUpperCase()}
                  </Badge>
                </div>
              </div>
            </div>

            {/* Important Information */}
            <div className="mt-8 p-6 bg-yellow-50 border border-yellow-200 rounded-lg">
              <h4 className="font-semibold text-yellow-900 mb-2">Important Information</h4>
              <ul className="text-sm text-yellow-800 space-y-1">
                <li>• Please arrive at the departure point 30 minutes before departure time</li>
                <li>• Carry a valid ID for verification</li>
                <li>• This ticket is non-transferable</li>
                <li>• Cancellation is allowed up to 2 hours before departure</li>
                <li>• Keep this confirmation for your records</li>
              </ul>
            </div>
          </CardContent>
        </Card>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center print:hidden">
          <Button onClick={handleDownloadTicket} className="bg-gradient-to-r from-blue-600 to-green-600 hover:from-blue-700 hover:to-green-700">
            <Download className="w-4 h-4 mr-2" />
            Download PDF Ticket
          </Button>
          <Button variant="outline" onClick={handlePrint}>
            Print Ticket
          </Button>
        </div>
      </div>
    </div>
  );
}