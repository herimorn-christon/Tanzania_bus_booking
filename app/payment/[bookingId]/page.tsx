'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, CreditCard, Phone, CheckCircle, Clock, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { api } from '@/lib/api';
import { toast } from 'sonner';

interface Booking {
  id: string;
  booking_reference: string;
  passenger_name: string;
  passenger_phone: string;
  seat_numbers: string[];
  total_amount: number;
  booking_status: string;
  payment_status: string;
  trip_date: string;
  departure_datetime: string;
  route_name: string;
  origin: string;
  destination: string;
  bus_number: string;
  departure_time: string;
  arrival_time: string;
}

export default function PaymentPage() {
  const params = useParams();
  const router = useRouter();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('mpesa');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<'pending' | 'processing' | 'success' | 'failed'>('pending');

  useEffect(() => {
    loadBookingDetails();
  }, [params.bookingId]);

  const loadBookingDetails = async () => {
    try {
      // For demo purposes, we'll use the booking ID as reference
      const response = await api.getBooking(params.bookingId as string);
      if (response.data?.booking) {
        setBooking(response.data.booking);
        setPhoneNumber(response.data.booking.passenger_phone);
      } else {
        toast.error('Booking not found');
        router.push('/');
      }
    } catch (error) {
      toast.error('Failed to load booking details');
      router.push('/');
    } finally {
      setLoading(false);
    }
  };

  const handlePayment = async () => {
    if (!phoneNumber) {
      toast.error('Please enter your phone number');
      return;
    }

    setPaymentLoading(true);
    setPaymentStatus('processing');

    try {
      const paymentData = {
        booking_id: booking?.id,
        phone_number: phoneNumber,
        amount: booking?.total_amount
      };

      const response = await api.initiatePayment(paymentData);
      
      if (response.data?.transaction_id) {
        toast.success('Payment request sent! Please check your phone.');
        
        // Simulate payment processing
        setTimeout(() => {
          setPaymentStatus('success');
          toast.success('Payment completed successfully!');
        }, 5000);
      } else {
        setPaymentStatus('failed');
        toast.error(response.error || 'Payment initiation failed');
      }
    } catch (error) {
      setPaymentStatus('failed');
      toast.error('Payment failed. Please try again.');
    } finally {
      setPaymentLoading(false);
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
          <Button onClick={() => router.push('/')} className="mt-4">
            Go Home
          </Button>
        </div>
      </div>
    );
  }

  if (paymentStatus === 'success') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Card className="max-w-md w-full mx-4">
          <CardContent className="p-8 text-center">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-green-600" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Payment Successful!</h2>
            <p className="text-gray-600 mb-6">
              Your booking has been confirmed. You will receive an SMS and email confirmation shortly.
            </p>
            <div className="space-y-2 text-sm text-left bg-gray-50 p-4 rounded-lg mb-6">
              <div className="flex justify-between">
                <span>Booking Reference:</span>
                <span className="font-medium">{booking.booking_reference}</span>
              </div>
              <div className="flex justify-between">
                <span>Amount Paid:</span>
                <span className="font-medium">{formatCurrency(booking.total_amount)}</span>
              </div>
            </div>
            <div className="space-y-2">
              <Button 
                onClick={() => router.push(`/booking-confirmation/${booking.booking_reference}`)}
                className="w-full bg-gradient-to-r from-blue-600 to-green-600 hover:from-blue-700 hover:to-green-700"
              >
                View Ticket
              </Button>
              <Button 
                variant="outline" 
                onClick={() => router.push('/')}
                className="w-full"
              >
                Book Another Trip
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <Button
            variant="ghost"
            onClick={() => router.back()}
            className="mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          
          <h1 className="text-3xl font-bold text-gray-900">Complete Your Payment</h1>
          <p className="text-gray-600 mt-2">
            Booking Reference: <span className="font-medium">{booking.booking_reference}</span>
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Payment Form */}
          <div>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <CreditCard className="w-5 h-5 mr-2" />
                  Payment Method
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Payment Method Selection */}
                <div className="space-y-4">
                  <label className="text-sm font-medium text-gray-700">
                    Choose Payment Method
                  </label>
                  <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mpesa">
                        <div className="flex items-center">
                          <Phone className="w-4 h-4 mr-2" />
                          M-Pesa
                        </div>
                      </SelectItem>
                      <SelectItem value="tigo-pesa">
                        <div className="flex items-center">
                          <Phone className="w-4 h-4 mr-2" />
                          Tigo Pesa
                        </div>
                      </SelectItem>
                      <SelectItem value="airtel-money">
                        <div className="flex items-center">
                          <Phone className="w-4 h-4 mr-2" />
                          Airtel Money
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Phone Number Input */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">
                    Phone Number
                  </label>
                  <Input
                    type="tel"
                    placeholder="+255 712 345 678"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    className="text-lg"
                  />
                  <p className="text-xs text-gray-500">
                    Enter the phone number registered with your mobile money account
                  </p>
                </div>

                {/* Payment Status */}
                {paymentStatus === 'processing' && (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <div className="flex items-center">
                      <Clock className="w-5 h-5 text-blue-600 mr-2" />
                      <div>
                        <p className="font-medium text-blue-900">Processing Payment</p>
                        <p className="text-sm text-blue-700">
                          Please check your phone and enter your PIN to complete the payment.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {paymentStatus === 'failed' && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                    <div className="flex items-center">
                      <AlertCircle className="w-5 h-5 text-red-600 mr-2" />
                      <div>
                        <p className="font-medium text-red-900">Payment Failed</p>
                        <p className="text-sm text-red-700">
                          Please try again or use a different payment method.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Payment Button */}
                <Button
                  onClick={handlePayment}
                  disabled={paymentLoading || !phoneNumber || paymentStatus === 'processing'}
                  className="w-full h-12 bg-gradient-to-r from-blue-600 to-green-600 hover:from-blue-700 hover:to-green-700 text-lg"
                >
                  {paymentLoading ? 'Processing...' : `Pay ${formatCurrency(booking.total_amount)}`}
                </Button>

                {/* Payment Info */}
                <div className="text-xs text-gray-500 bg-gray-50 p-4 rounded-lg">
                  <p className="font-medium mb-2">Payment Information:</p>
                  <ul className="space-y-1">
                    <li>• You will receive a payment prompt on your phone</li>
                    <li>• Enter your mobile money PIN to complete payment</li>
                    <li>• Payment confirmation will be sent via SMS</li>
                    <li>• Your booking will be confirmed immediately after payment</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Booking Summary */}
          <div>
            <Card>
              <CardHeader>
                <CardTitle>Booking Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Trip Details */}
                <div className="space-y-3">
                  <div className="flex items-center gap-4">
                    <div className="text-center">
                      <div className="text-xl font-bold text-gray-900">
                        {formatTime(booking.departure_time)}
                      </div>
                      <div className="text-sm text-gray-600">{booking.origin}</div>
                    </div>
                    
                    <div className="flex-1 border-t-2 border-dashed border-gray-300"></div>
                    
                    <div className="text-center">
                      <div className="text-xl font-bold text-gray-900">
                        {formatTime(booking.arrival_time)}
                      </div>
                      <div className="text-sm text-gray-600">{booking.destination}</div>
                    </div>
                  </div>

                  <div className="text-center text-sm text-gray-600">
                    {new Date(booking.trip_date).toLocaleDateString()} • Bus {booking.bus_number}
                  </div>
                </div>

                <Separator />

                {/* Passenger Details */}
                <div className="space-y-2">
                  <h4 className="font-medium text-gray-900">Passenger Details</h4>
                  <div className="text-sm space-y-1">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Name:</span>
                      <span>{booking.passenger_name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Phone:</span>
                      <span>{booking.passenger_phone}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Seats:</span>
                      <span>{booking.seat_numbers.join(', ')}</span>
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Payment Summary */}
                <div className="space-y-2">
                  <h4 className="font-medium text-gray-900">Payment Summary</h4>
                  <div className="text-sm space-y-1">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Passengers:</span>
                      <span>{booking.seat_numbers.length}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Price per seat:</span>
                      <span>{formatCurrency(booking.total_amount / booking.seat_numbers.length)}</span>
                    </div>
                  </div>
                  
                  <Separator />
                  
                  <div className="flex justify-between text-lg font-bold">
                    <span>Total Amount:</span>
                    <span className="text-green-600">{formatCurrency(booking.total_amount)}</span>
                  </div>
                </div>

                {/* Status */}
                <div className="pt-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">Booking Status:</span>
                    <Badge variant="outline" className="bg-yellow-50 text-yellow-800 border-yellow-200">
                      {booking.booking_status}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-sm text-gray-600">Payment Status:</span>
                    <Badge variant="outline" className="bg-red-50 text-red-800 border-red-200">
                      {booking.payment_status}
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}