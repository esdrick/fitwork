import './globals.css'
import { Providers } from './providers'

export const metadata = {
  title: 'FitWork — Tu Entrenador Personal & Nutrición IA',
  description: 'Gestión inteligente de entrenamientos, rutinas, nutrición y coaching IA.',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-touch-icon.png?v=2', sizes: '180x180', type: 'image/png' },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'FitWork',
  },
  other: {
    'apple-mobile-web-app-capable': 'yes',
    'mobile-web-app-capable': 'yes',
  },
}

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
}

export default function RootLayout({ children }) {
  return (
    <html lang="es" data-theme="light" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{
              if('serviceWorker' in navigator){
                navigator.serviceWorker.getRegistrations().then(function(regs){
                  regs.forEach(function(r){r.unregister();});
                });
              }
              var t=localStorage.getItem('theme')||'light';
              var c=t==='dark'?'#000000':'#F2F2F7';
              document.documentElement.setAttribute('data-theme',t);
              document.documentElement.style.backgroundColor=c;
              document.documentElement.style.colorScheme=t==='dark'?'dark':'light';
              document.querySelectorAll('meta[name="theme-color"]').forEach(function(el){el.remove()});
              ['', '(prefers-color-scheme: light)', '(prefers-color-scheme: dark)'].forEach(function(m){
                var meta=document.createElement('meta');
                meta.name='theme-color';
                if(m)meta.media=m;
                meta.content=c;
                document.head.appendChild(meta);
              });
              var s=document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
              if(s)s.setAttribute('content','default');
            }catch(e){document.documentElement.setAttribute('data-theme','light');}`,
          }}
        />
      </head>
      <body suppressHydrationWarning>
        <Providers>
          <div className="app-container">
            {children}
          </div>
        </Providers>
      </body>
    </html>
  )
}
