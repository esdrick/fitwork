# FitWork — Especificación Numérica de Diseño y Movimiento (Apple Liquid Glass)

> Basada en la metodología de especificación numérica exacta (sin adjetivos vagos: toda "sensación" se traduce en píxeles, opacidad, desenfoque y parámetros físicos de resorte).

---

## 1. Principios y Lista Negativa ("Lo que NO hacemos")

1. **Un componente, una acción clara:** cada control ejecuta un verbo preciso con amortiguación física (botón → comprimir y rebotar; tab → deslizar cápsula de cristal; sheet → desplegar con inercia y arrastrar para cerrar; widget flotante → morfar entre cápsula de descanso y botón play).
2. **Sin cortes bruscos:** toda transición entre vistas, pestañas, modales, expansiones de tarjetas y filtros usa física *spring* o *layout morphing*.
3. **Lista negativa estricta:**
   - **NO** brillos neón (`drop-shadow` difusos de color intenso ni `box-shadow` luminosos exagerados).
   - **NO** degradados morados/cyberpunk genéricos.
   - **NO** bordes gruesos de alto contraste ni líneas decorativas de cuadrícula.
   - **NO** escalados bruscos lineales (`ease` genérico en interacciones táctiles).
   - **NO** sobrecargar textos o etiquetas técnicas innecesarias.

---

## 2. Sistema de Materiales Liquid Glass (Dark & Light)

### 2.1 Paleta Base y Acentos (Marca FitWork)
| Token | Dark Mode (Default) | Light Mode (`[data-theme="light"]`) |
|---|---|---|
| Fondo principal (`--black`) | `#000000` | `#FFFFFF` |
| Superficie secundaria (`--gray-900`) | `#1C1C1E` | `#F5F5F7` |
| Superficie terciaria (`--gray-800`) | `#2C2C2E` | `#EFEFF4` |
| Acento de marca (`--gold`) | `#FDD209` (`253, 210, 9`) | `#0066FF` (`0, 102, 255`) |
| Texto principal (`--white`) | `#FFFFFF` | `#1D1D1F` |
| Texto secundario (`--gray-400`) | `#8E8E93` | `#6E6E73` |
| Éxito / Peligro / Alerta | `#30D158` / `#FF453A` / `#FBBF24` | `#34C759` / `#FF3B30` / `#F59E0B` |

### 2.2 Capas de Cristal Líquido (Valores Numéricos Exactos)
Cada superficie de cristal combina **4 capas ópticas**: fondo translúcido, `backdrop-filter: blur() saturate()`, borde hairline refractivo y reflejo especular superior (`inset 0 1px 0`).

| Nivel | Dark Mode | Light Mode | Backdrop Filter |
|---|---|---|---|
| **Glass Surface (Cards / Tiles)** | `rgba(28, 28, 32, 0.68)` | `rgba(255, 255, 255, 0.72)` | `blur(20px) saturate(180%)` |
| **Glass Elevated (Nav / Floating FAB)** | `rgba(24, 24, 28, 0.74)` | `rgba(255, 255, 255, 0.78)` | `blur(28px) saturate(200%)` |
| **Glass Sheet / Modal** | `rgba(22, 22, 26, 0.86)` | `rgba(250, 250, 252, 0.88)` | `blur(32px) saturate(190%)` |
| **Glass Pill / Control activo** | `rgba(255, 255, 255, 0.12)` | `rgba(15, 20, 25, 0.07)` | `blur(14px) saturate(180%)` |
| **Glass Specular Top Edge** | `inset 0 1px 0 rgba(255, 255, 255, 0.16)` | `inset 0 1px 0 rgba(255, 255, 255, 0.92)` | — |
| **Glass Rim Border** | `1px solid rgba(255, 255, 255, 0.14)` | `1px solid rgba(15, 20, 25, 0.08)` | — |
| **Shadow Elevación Flotante** | `0 18px 40px -8px rgba(0, 0, 0, 0.65)` | `0 14px 34px -8px rgba(15, 20, 25, 0.14)` | — |

---

## 3. Reglas Geométricas y Espaciado

- **Alturas estándar de controles:** `32px` (chips/pills compactos), `40px` (controles secundarios / segmentos), `48px` (botones primarios / CTA).
- **Separación mínima entre controles de cristal:** `8px`.
- **Radios de esquina:**
  - `--radius-sm`: `12px`
  - `--radius-md`: `18px`
  - `--radius-lg`: `24px`
  - `--radius-xl`: `28px`
  - Cápsulas / Pills / Nav flotante: `9999px` (o `38px` en barra de `76px`).
- **Espaciado generoso:** mantener respiro visual dentro de tarjetas (`18–20px` padding) y entre bloques bento (`14–16px`).

---

## 4. Física de Movimiento (Parámetros de Resorte Exactos)

Conversión directa de frecuencia angular natural $\omega$ y razón de amortiguación $\zeta$ a Framer Motion ($k = \omega^2$, $c = 2\zeta\omega$, $m = 1$):

| Preset | Origen físico ($\omega, \zeta$) | Framer Motion (`stiffness`, `damping`, `mass`) | Uso exacto |
|---|---|---|---|
| `SPRING_PRESS` | $\omega = 16, \zeta = 0.60$ | `{ stiffness: 380, damping: 24, mass: 0.8 }` | Tap/press en botones, pills, tiles (`scale: 0.96`) |
| `SPRING_LIQUID` | $\omega = 16, \zeta = 0.62$ | `{ stiffness: 260, damping: 20, mass: 0.9 }` | Morphing de `layoutId` (tabs, segmented controls, FAB) |
| `SPRING_SHEET` | $\omega = 18, \zeta = 0.78$ | `{ stiffness: 320, damping: 30, mass: 0.95 }` | Apertura/cierre de BottomSheet y modales (sin rebote excesivo) |
| `SPRING_PAGE` | $\omega = 17, \zeta = 0.85$ | `{ stiffness: 290, damping: 29, mass: 0.9 }` | Transición entre pantallas (`opacity` + `y: 10px → 0`, `scale: 0.992 → 1`) |
| `SPRING_STAGGER_ITEM` | $\omega = 16, \zeta = 0.72$ | `{ stiffness: 280, damping: 24, mass: 0.85 }` | Entrada escalonada de tarjetas (`staggerChildren: 0.045s`) |
| `SPRING_GENTLE` | $\omega = 12, \zeta = 0.65$ | `{ stiffness: 180, damping: 18, mass: 1 }` | Anillos de progreso, barras y expansiones de acordeón |

### Reglas de Rendimiento y Accesibilidad
- Respetar siempre `prefers-reduced-motion` mediante `<MotionConfig reducedMotion="user">`.
- Animar exclusivamente propiedades aceleradas por GPU (`transform`, `opacity`, `clip-path`).
- Duración percibida de micro-interacciones: `180–320ms`. Nunca bloquear clics durante animaciones de salida (`mode="popLayout"` o `initial={false}`).

---

## 5. Mapa de Aplicación en Toda la App

1. **Sistema base (`app/globals.css`, `lib/motion.js`, `components/LiquidMotion.jsx`, `app/providers.jsx`)**:
   - Tokens Liquid Glass Dark/Light, reflejo especular superior y micro-compresión táctil.
   - `MotionConfig reducedMotion="user"` global.
   - Primitivos reutilizables: `LiquidPage`, `LiquidCard`, `LiquidButton`, `LiquidSegmentedControl`, `LiquidCollapse`, `LiquidStagger`, `LiquidStaggerItem`.
2. **Shell global (`app/page.jsx`, `components/AppHeader.jsx`, `components/BottomSheet.jsx`, `components/GlobalWorkoutFloatingWidget.jsx`, `components/OfflineBanner.jsx`, `components/ExerciseDetailModal.jsx`, `components/ExtraWorkoutModal.jsx`)**:
   - `BottomNavBar` con cápsula deslizante `layoutId="bottom-nav-pill"` y botón central FitCoach con respuesta elástica sin brillo neón barato.
   - Transiciones suaves con `AnimatePresence` entre las 12 páginas.
   - `BottomSheet` con entrada/salida *spring*, backdrop difuminado y gesto *drag-to-dismiss*.
   - `GlobalWorkoutFloatingWidget` con *layout morph* líquido entre botón Play y cápsula de temporizador de descanso.
   - `AppHeader` con cristal refractivo en estado colapsado y micro-interacción elástica en el logo.
3. **Pantallas principales (`Dashboard`, `Workouts`, `Routines`, `Exercises`)**:
   - Entrada escalonada de tarjetas bento, segmented controls con cápsula deslizante, expansiones suaves de paneles y feedback táctil unificado.
4. **Pantallas secundarias (`Wellness`, `Nutrition`, `MuscleProgress`, `WeeklySummary`, `CoachChatPage`, `Profile`, `Login`, `Onboarding`)**:
   - Mismo lenguaje de superficies Liquid Glass, transiciones de pestañas/modos con `layoutId`, modales y formularios fluidos.
