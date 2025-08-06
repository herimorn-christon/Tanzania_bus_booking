'use client';

import { useState, useEffect } from 'react';
import { Search, MapPin, Calendar, ArrowRight, Star, Shield, Clock, Phone, Users, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';

interface Route {
  id: string;
  route_name: string;
  origin: string;
  destination: string;
  base_fare: number;
  estimated_duration_hours: number;
}

const testimonials = [
  { 
    name: 'Amina Hassan', 
    location: 'Dar es Salaam', 
    rating: 5, 
    text: 'Huduma nzuri sana! Tiketi yangu ilifika haraka na safari ilikuwa salama.',
    avatar: 'https://images.pexels.com/photos/1239291/pexels-photo-1239291.jpeg?auto=compress&cs=tinysrgb&w=100'
  },
  { 
    name: 'John Massawe', 
    location: 'Arusha', 
    rating: 5, 
    text: 'Professional service and comfortable buses. Highly recommended!',
    avatar: 'https://images.pexels.com/photos/2379004/pexels-photo-2379004.jpeg?auto=compress&cs=tinysrgb&w=100'
  },
  { 
    name: 'Grace Mwalimu', 
    location: 'Mwanza', 
    rating: 5, 
    text: 'Easy booking process and excellent customer support. Thank you!',
    avatar: 'https://images.pexels.com/photos/1181686/pexels-photo-1181686.jpeg?auto=compress&cs=tinysrgb&w=100'
  }
];

const features = [
  {
    icon: Shield,
    title: 'Safe & Secure',
    description: 'Licensed buses with experienced drivers and comprehensive insurance coverage.'
  },
  {
    icon: Clock,
    title: 'Real-time Booking',
    description: 'Live seat availability and instant booking confirmation with e-tickets.'
  },
  {
    icon: Phone,
    title: '24/7 Support',
    description: 'Round-the-clock customer support in English and Kiswahili.'
  },
  {
    icon: Users,
    title: 'Trusted by Thousands',
    description: 'Over 50,000 satisfied customers across Tanzania trust our service.'
  }
];

export default function Home() {
  const [searchFrom, setSearchFrom] = useState('');
  const [searchTo, setSearchTo] = useState('');
  const [searchDate, setSearchDate] = useState('');
  const [popularRoutes, setPopularRoutes] = useState<Route[]>([]);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    loadPopularRoutes();
    
    // Set default date to tomorrow
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    setSearchDate(tomorrow.toISOString().split('T')[0]);
  }, []);

  const loadPopularRoutes = async () => {
    try {
      const response = await api.getPopularRoutes();
      if (response.data?.routes) {
        setPopularRoutes(response.data.routes);
      }
    } catch (error) {
      console.error('Failed to load popular routes:', error);
    }
  };

  const handleSearch = () => {
    if (!searchFrom || !searchTo || !searchDate) {
      alert('Please fill in all search fields');
      return;
    }

    const searchParams = new URLSearchParams({
      origin: searchFrom,
      destination: searchTo,
      date: searchDate,
      passengers: '1'
    });

    router.push(`/search?${searchParams.toString()}`);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('sw-TZ', {
      style: 'currency',
      currency: 'TZS',
      minimumFractionDigits: 0
    }).format(amount);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white">
      {/* Hero Section */}
      <section className="relative py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h1 className="text-4xl md:text-6xl font-bold text-gray-900 mb-6">
              Book Your Next
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-green-600"> Journey</span>
            </h1>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto mb-8">
              Safe, comfortable, and reliable bus travel across Tanzania. Book your tickets online and travel with confidence.
            </p>
          </div>

          {/* Search Form */}
          <Card className="max-w-4xl mx-auto shadow-xl border-0 bg-white/80 backdrop-blur-sm">
            <CardContent className="p-8">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700 flex items-center">
                    <MapPin className="w-4 h-4 mr-1" />
                    From
                  </label>
                  <Input 
                    placeholder="Dar es Salaam" 
                    value={searchFrom}
                    onChange={(e) => setSearchFrom(e.target.value)}
                    className="h-12"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700 flex items-center">
                    <MapPin className="w-4 h-4 mr-1" />
                    To
                  </label>
                  <Input 
                    placeholder="Arusha" 
                    value={searchTo}
                    onChange={(e) => setSearchTo(e.target.value)}
                    className="h-12"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700 flex items-center">
                    <Calendar className="w-4 h-4 mr-1" />
                    Date
                  </label>
                  <Input 
                    type="date" 
                    value={searchDate}
                    onChange={(e) => setSearchDate(e.target.value)}
                    className="h-12"
                    min={new Date().toISOString().split('T')[0]}
                  />
                </div>
                <Button 
                  onClick={handleSearch}
                  className="h-12 bg-gradient-to-r from-blue-600 to-green-600 hover:from-blue-700 hover:to-green-700 text-white font-medium"
                  disabled={loading}
                >
                  <Search className="w-4 h-4 mr-2" />
                  Search Buses
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Popular Routes */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 bg-gray-50">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">Popular Routes</h2>
            <p className="text-gray-600 max-w-2xl mx-auto">
              Discover our most traveled routes across Tanzania with comfortable buses and competitive prices.
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {popularRoutes.map((route, index) => (
              <Card key={route.id} className="hover:shadow-lg transition-shadow cursor-pointer group">
                <div className="aspect-video relative overflow-hidden rounded-t-lg">
                  <img 
                    src={`https://images.pexels.com/photos/${2382681 + index}/pexels-photo-${2382681 + index}.jpeg?auto=compress&cs=tinysrgb&w=400`}
                    alt={`${route.origin} to ${route.destination}`}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                </div>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-semibold text-gray-900">{route.origin}</h3>
                    <ArrowRight className="w-4 h-4 text-gray-400" />
                    <h3 className="font-semibold text-gray-900">{route.destination}</h3>
                  </div>
                  <div className="flex items-center justify-between text-sm text-gray-600 mb-3">
                    <span>{route.estimated_duration_hours}h journey</span>
                    <span className="font-semibold text-green-600">
                      {formatCurrency(route.base_fare)}
                    </span>
                  </div>
                  <Button 
                    className="w-full" 
                    variant="outline"
                    onClick={() => {
                      setSearchFrom(route.origin);
                      setSearchTo(route.destination);
                      document.querySelector('input[placeholder="Dar es Salaam"]')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                  >
                    Select Route
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">Why Choose TanzaniaBus?</h2>
            <p className="text-gray-600 max-w-2xl mx-auto">
              We're committed to providing the best bus travel experience across Tanzania.
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {features.map((feature, index) => (
              <div key={index} className="text-center">
                <div className="w-16 h-16 bg-gradient-to-r from-blue-600 to-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
                  <feature.icon className="w-8 h-8 text-white" />
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-2">{feature.title}</h3>
                <p className="text-gray-600">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 bg-gray-50">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">What Our Customers Say</h2>
            <p className="text-gray-600 max-w-2xl mx-auto">
              Join thousands of satisfied travelers who trust TanzaniaBus for their journeys.
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {testimonials.map((testimonial, index) => (
              <Card key={index} className="bg-white">
                <CardContent className="p-6">
                  <div className="flex items-center mb-4">
                    <img 
                      src={testimonial.avatar}
                      alt={testimonial.name}
                      className="w-12 h-12 rounded-full object-cover mr-4"
                    />
                    <div>
                      <h4 className="font-semibold text-gray-900">{testimonial.name}</h4>
                      <p className="text-sm text-gray-600">{testimonial.location}</p>
                    </div>
                  </div>
                  <div className="flex items-center mb-3">
                    {[...Array(testimonial.rating)].map((_, i) => (
                      <Star key={i} className="w-4 h-4 text-yellow-400 fill-current" />
                    ))}
                  </div>
                  <p className="text-gray-700 italic">"{testimonial.text}"</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 bg-gradient-to-r from-blue-600 to-green-600">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl font-bold text-white mb-4">
            Ready to Start Your Journey?
          </h2>
          <p className="text-xl text-blue-100 mb-8">
            Book your bus ticket now and travel across Tanzania with confidence.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button 
              size="lg" 
              className="bg-white text-blue-600 hover:bg-gray-100"
              onClick={() => document.querySelector('input[placeholder="Dar es Salaam"]')?.scrollIntoView({ behavior: 'smooth' })}
            >
              Book Now
            </Button>
            <Button 
              size="lg" 
              variant="outline" 
              className="border-white text-white hover:bg-white hover:text-blue-600"
              asChild
            >
              <Link href="/routes">View All Routes</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}