import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Amprator Shipping',
    short_name: 'Amprator',
    description:
      'Vehicle shipping from the USA and Canada to Afghanistan through either Mersin or UAE with tracking, invoicing, and delivery operations.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#071321',
    theme_color: '#D4AF37',
    categories: ['business', 'logistics', 'productivity'],
    icons: [
      {
        src: '/favicon.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/favicon.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/apple-icon',
        sizes: '180x180',
        type: 'image/png',
      },
    ],
  };
}
