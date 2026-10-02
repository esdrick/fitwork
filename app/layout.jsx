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
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0a' },
  ],
}

export default function RootLayout({ children }) {
  return (
    <html lang="es" data-theme="dark" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('theme')||'dark';var c=t==='dark'?'#0a0a0a':'#ffffff';document.documentElement.setAttribute('data-theme',t);document.documentElement.style.backgroundColor=c;}catch(e){document.documentElement.setAttribute('data-theme','dark');}`,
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
