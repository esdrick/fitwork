import './globals.css'
import { Providers } from './providers'

export const metadata = {
  title: 'FitWork — Tu Entrenador Personal & Nutrición IA',
  description: 'Gestión inteligente de entrenamientos, rutinas, nutrición y coaching IA.',
}

export default function RootLayout({ children }) {
  return (
    <html lang="es" suppressHydrationWarning>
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
