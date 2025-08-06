'use client';

import { useState } from 'react';
import { Search, ChevronDown, ChevronRight, HelpCircle, Book, CreditCard, MapPin, Phone, Clock } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import Link from 'next/link';

const faqCategories = [
  {
    title: 'Booking & Reservations',
    icon: Book,
    faqs: [
      {
        question: 'How do I book a bus ticket online?',
        answer: 'You can book tickets by visiting our homepage, entering your departure and destination cities, selecting your travel date, choosing your preferred bus and seats, then completing the payment process.'
      },
      {
        question: 'Can I book tickets for multiple passengers?',
        answer: 'Yes, you can book up to 4 seats in a single booking. Simply select multiple seats during the booking process and enter the passenger details for each seat.'
      },
      {
        question: 'How far in advance can I book tickets?',
        answer: 'You can book tickets up to 30 days in advance. We recommend booking early, especially during peak travel seasons and holidays.'
      },
      {
        question: 'Can I modify or cancel my booking?',
        answer: 'Yes, you can cancel your booking up to 2 hours before departure time. Modifications depend on seat availability and may incur additional charges.'
      }
    ]
  },
  {
    title: 'Payment & Pricing',
    icon: CreditCard,
    faqs: [
      {
        question: 'What payment methods do you accept?',
        answer: 'We accept M-Pesa, Tigo Pesa, Airtel Money, and bank transfers. Mobile money payments are processed instantly for immediate booking confirmation.'
      },
      {
        question: 'Are there any booking fees?',
        answer: 'No, we don\'t charge any additional booking fees. The price you see is the final price you pay.'
      },
      {
        question: 'How do refunds work?',
        answer: 'Refunds are processed within 3-5 business days for cancellations made at least 2 hours before departure. A small processing fee may apply.'
      },
      {
        question: 'Do you offer student or group discounts?',
        answer: 'Yes, we offer special rates for students (with valid ID) and groups of 10 or more passengers. Contact our customer service for more details.'
      }
    ]
  },
  {
    title: 'Travel Information',
    icon: MapPin,
    faqs: [
      {
        question: 'What should I bring for my journey?',
        answer: 'Please bring a valid ID, your booking confirmation (digital or printed), and arrive at the departure point 30 minutes early. Pack light refreshments for longer journeys.'
      },
      {
        question: 'What is your baggage policy?',
        answer: 'Each passenger is allowed one carry-on bag and one checked bag up to 20kg. Additional baggage may incur extra charges.'
      },
      {
        question: 'Are your buses air-conditioned?',
        answer: 'Yes, all our buses are equipped with air conditioning. Executive and luxury buses also feature additional amenities like WiFi and charging ports.'
      },
      {
        question: 'What happens if my bus is delayed?',
        answer: 'We provide real-time updates via SMS and email. In case of significant delays, we offer alternative arrangements or full refunds.'
      }
    ]
  },
  {
    title: 'Customer Support',
    icon: Phone,
    faqs: [
      {
        question: 'How can I contact customer support?',
        answer: 'You can reach us via phone (+255 123 456 789), email (support@tanzaniabus.com), or through our contact form. Our support team is available 24/7.'
      },
      {
        question: 'What if I lose my ticket?',
        answer: 'Don\'t worry! Your booking is stored in our system. Just provide your booking reference number and ID at the departure point.'
      },
      {
        question: 'Can I get a receipt for my booking?',
        answer: 'Yes, you\'ll receive an email receipt immediately after payment. You can also download receipts from your booking history in your account.'
      },
      {
        question: 'How do I report a complaint or feedback?',
        answer: 'We value your feedback! You can submit complaints or suggestions through our contact form, email, or by calling our customer service line.'
      }
    ]
  }
];

const quickHelp = [
  {
    title: 'Track Your Bus',
    description: 'Get real-time location updates',
    icon: MapPin,
    action: 'Track Now',
    link: '/track'
  },
  {
    title: 'Emergency Contact',
    description: '24/7 emergency support',
    icon: Phone,
    action: 'Call Now',
    link: 'tel:+255911000000'
  },
  {
    title: 'Schedule Information',
    description: 'View all routes and times',
    icon: Clock,
    action: 'View Schedules',
    link: '/routes'
  }
];

export default function HelpPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [openItems, setOpenItems] = useState<string[]>([]);

  const toggleItem = (id: string) => {
    setOpenItems(prev => 
      prev.includes(id) 
        ? prev.filter(item => item !== id)
        : [...prev, id]
    );
  };

  const filteredFAQs = faqCategories.map(category => ({
    ...category,
    faqs: category.faqs.filter(faq => 
      faq.question.toLowerCase().includes(searchTerm.toLowerCase()) ||
      faq.answer.toLowerCase().includes(searchTerm.toLowerCase())
    )
  })).filter(category => category.faqs.length > 0);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero Section */}
      <div className="bg-gradient-to-r from-blue-600 to-green-600 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="text-center">
            <HelpCircle className="w-16 h-16 mx-auto mb-4" />
            <h1 className="text-4xl md:text-5xl font-bold mb-4">Help & Support</h1>
            <p className="text-xl text-blue-100 max-w-2xl mx-auto mb-8">
              Find answers to common questions or get in touch with our support team.
            </p>
            
            {/* Search Bar */}
            <div className="max-w-2xl mx-auto">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <Input
                  placeholder="Search for help topics..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-12 h-14 text-lg bg-white text-gray-900"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Quick Help Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          {quickHelp.map((item, index) => (
            <Card key={index} className="hover:shadow-lg transition-shadow cursor-pointer">
              <CardContent className="p-6 text-center">
                <div className="w-16 h-16 bg-gradient-to-r from-blue-100 to-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <item.icon className="w-8 h-8 text-blue-600" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">{item.title}</h3>
                <p className="text-gray-600 mb-4">{item.description}</p>
                <Button variant="outline" asChild>
                  <Link href={item.link}>{item.action}</Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* FAQ Section */}
        <div className="space-y-8">
          <div className="text-center">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">Frequently Asked Questions</h2>
            <p className="text-gray-600 max-w-2xl mx-auto">
              Browse through our most common questions and answers. Can't find what you're looking for? Contact our support team.
            </p>
          </div>

          {filteredFAQs.length === 0 && searchTerm ? (
            <Card>
              <CardContent className="p-12 text-center">
                <Search className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">No results found</h3>
                <p className="text-gray-600 mb-4">
                  We couldn't find any FAQs matching "{searchTerm}". Try different keywords or contact our support team.
                </p>
                <Button asChild>
                  <Link href="/contact">Contact Support</Link>
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-6">
              {filteredFAQs.map((category, categoryIndex) => (
                <Card key={categoryIndex}>
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <category.icon className="w-6 h-6 mr-3 text-blue-600" />
                      {category.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {category.faqs.map((faq, faqIndex) => {
                        const itemId = `${categoryIndex}-${faqIndex}`;
                        const isOpen = openItems.includes(itemId);
                        
                        return (
                          <Collapsible key={faqIndex}>
                            <CollapsibleTrigger
                              onClick={() => toggleItem(itemId)}
                              className="flex items-center justify-between w-full p-4 text-left bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors"
                            >
                              <span className="font-medium text-gray-900">{faq.question}</span>
                              {isOpen ? (
                                <ChevronDown className="w-5 h-5 text-gray-500" />
                              ) : (
                                <ChevronRight className="w-5 h-5 text-gray-500" />
                              )}
                            </CollapsibleTrigger>
                            <CollapsibleContent className="px-4 pb-4">
                              <p className="text-gray-600 leading-relaxed">{faq.answer}</p>
                            </CollapsibleContent>
                          </Collapsible>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Contact Support Section */}
        <div className="mt-16">
          <Card className="bg-gradient-to-r from-blue-50 to-green-50 border-blue-200">
            <CardContent className="p-8 text-center">
              <h3 className="text-2xl font-bold text-gray-900 mb-4">Still Need Help?</h3>
              <p className="text-gray-600 mb-6 max-w-2xl mx-auto">
                Our customer support team is available 24/7 to assist you with any questions or concerns you may have.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button size="lg" asChild>
                  <Link href="/contact">Contact Support</Link>
                </Button>
                <Button size="lg" variant="outline" asChild>
                  <a href="tel:+255123456789">Call Us Now</a>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

// Enable static generation for better performance
export const dynamic = 'force-static';
export const revalidate = 86400; // Revalidate daily