import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Switchr - File Converter & PDF Tools',
    short_name: 'Switchr',
    description: 'Free file tools that run in your browser: PDF, image, video, audio, documents and ZIP.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#EEF1F6',
    theme_color: '#FFFFFF',
    categories: ['utilities', 'productivity', 'photo', 'video'],
    icons: [
      {
        src: '/favicon.ico',
        sizes: 'any',
        type: 'image/x-icon',
      },
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/logo.svg',
        sizes: '512x512',
        type: 'image/svg+xml',
      },
    ],
    shortcuts: [
      ['Merge PDF', '/convert/merge-pdf'],
      ['Compress PDF', '/convert/compress-pdf'],
      ['HEIC to JPG', '/convert/heic-to-jpg'],
      ['All tools', '/tools'],
    ].map(([name, url]) => ({ name, url, icons: [{ src: '/icon-192.png', sizes: '192x192' }] })),
  }
}
