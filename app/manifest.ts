import { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'TanzaniaBus - Bus Booking System',
    short_name: 'TanzaniaBus',
    description: 'Book bus tickets online across Tanzania. Safe, comfortable, and reliable travel with real-time booking and mobile money payments.',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#2563eb',
    icons: [
      {
        src: '/icon-192x192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon-512x512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
    categories: ['travel', 'transportation', 'booking'],
    lang: 'en',
    orientation: 'portrait-primary',
  }
}