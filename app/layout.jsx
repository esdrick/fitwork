import './globals.css'
import { Providers } from './providers'

export const metadata = {
  title: 'FitWork — Tu Entrenador Personal & Nutrición IA',
  description: 'Gestión inteligente de entrenamientos, rutinas, nutrición y coaching IA.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'FitWork',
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
    <html lang="es" data-theme="dark" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{
              if('serviceWorker' in navigator){
                navigator.serviceWorker.getRegistrations().then(function(regs){
                  regs.forEach(function(r){r.unregister();});
                });
              }
              var t=localStorage.getItem('theme')||'dark';
              var c=t==='dark'?'#09090b':'#f6f7f9';
              document.documentElement.setAttribute('data-theme',t);
              document.documentElement.style.backgroundColor=c;
              document.documentElement.style.colorScheme=t==='dark'?'dark':'light';
              if(document.body)document.body.style.backgroundColor=c;
              document.querySelectorAll('meta[name="theme-color"]').forEach(function(el){el.setAttribute('content',c)});
              var s=document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
              if(s)s.setAttribute('content',t==='dark'?'black-translucent':'default');
            }catch(e){document.documentElement.setAttribute('data-theme','dark');}`,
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
