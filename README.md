# Batalla de Brazos Locos (Epic Crazy Arms Battles)

Juego web 3D de combate arcade en primera persona con estética *cartoon*, física expresiva de brazos y partidas rápidas contra bots o en multijugador local.

---

## Características principales

- **Combate 3D en primera persona** ejecutado directamente en el navegador mediante WebGL y Three.js.
- **Modos de juego variados:**
  - **Todos contra Todos (FFA)**
  - **Equipos** (configurable de `1v1` hasta `5v5`)
  - **Práctica vs Bots** (5 niveles de dificultad)
  - **Multijugador Local** en pantalla dividida para 2 a 4 jugadores (mediante Gamepad API)
  - **Tutorial interactivo** paso a paso
- **4 arenas temáticas interactivas** con plataformas, zonas dinámicas y elementos ambientales.
- **Amplio arsenal de 30 armas** (15 cuerpo a cuerpo y 15 a distancia), además de agarre, lanzamiento y golpes cargados.
- **Personalización de personaje:** selección de colores y trajes con vista previa 3D interactiva.
- **Reglas de partida configurables:** tipo de armas permitidas, nivel de daño, número de vidas, tiempo de partida y modo de reaparición.
- **Audio integrado:** música arcade de fondo y efectos de sonido generados mediante Web Audio API.
- **Soporte multi-dispositivo:** teclado + ratón, mandos (Gamepad API) y diseño adaptable para pantallas táctiles.

---

## Stack tecnológico

- **Lenguaje:** TypeScript
- **Renderizado 3D:** Three.js (ES Modules)
- **Empaquetado y desarrollo local:** esbuild + Node.js
- **Interfaz y estilos:** HTML5 + CSS3 responsivo
- **APIs web nativas:** WebGL, Web Audio API, Pointer Lock API, Gamepad API y Fullscreen API

---

## Requisitos

- **Node.js** `18+` (para compilar y ejecutar el entorno de desarrollo local).
- Un navegador moderno con soporte para **WebGL** y **ES Modules**.
- Conexión a internet para resolver las dependencias servidas por CDN en tiempo de ejecución.

---

## Instalación y ejecución en local

1. Instala las dependencias de desarrollo:

   ```bash
   npm install
   ```

2. Inicia el servidor de desarrollo (observa cambios en `src/` y recompila automáticamente):

   ```bash
   npm run dev
   ```

3. Abre en tu navegador:

   ```text
   http://localhost:8000
   ```

> **Nota para Windows PowerShell:** si la política de ejecución de PowerShell restringe `npm.ps1`, ejecuta los comandos con `npm.cmd` (por ejemplo, `npm.cmd run dev`) o utiliza `node scripts/dev.mjs`.

### Scripts disponibles

| Comando | Descripción |
| :--- | :--- |
| `npm run dev` | Levanta el servidor local en el puerto `8000` y recompila `dist/bundle.js` al guardar cambios en `src/`. |
| `npm run build` | Genera el bundle de producción en `dist/bundle.js`. |
| `npm run typecheck` | Ejecuta la verificación estricta de tipos con TypeScript (`tsc --noEmit`). |

---

## Controles

### Teclado y ratón (PC)

| Acción | Control |
| :--- | :--- |
| Moverse | `W` `A` `S` `D` |
| Cámara | Ratón (clic en la pantalla para activar Pointer Lock) |
| Saltar / Recuperarse de noqueo | `Espacio` |
| Correr / Agacharse | `Shift` / `Ctrl` o `C` |
| Golpear / Disparar / Lanzar rival | `Clic Izquierdo` |
| Agarrar rival / Golpe cargado | `Clic Derecho` |
| Recoger arma / Lanzar arma | `E` / `G` |
| Tabla de puntuaciones / Pausa | `Tab` / `Esc` |

### Mando / Gamepad (1 jugador o Multijugador Local 2–4 jugadores)

| Acción | Control |
| :--- | :--- |
| Moverse / Girar cámara | Stick izquierdo / Stick derecho |
| Atacar o disparar / Agarrar | `R2` / `L2` |
| Saltar / Agacharse / Recoger / Lanzar | `A` / `B` / `X` / `Y` |
| Pausa | `Start` |

---

## Despliegue estático (GitHub Pages)

El proyecto utiliza rutas relativas y es completamente estático, por lo que puede alojarse directamente en **GitHub Pages** u otro servicio de hosting estático:

1. Asegúrate de tener compilada la última versión:

   ```bash
   npm run build
   ```

2. Sube los cambios a tu rama principal (`main`).
3. En GitHub, ve a **Settings → Pages → Build and deployment**, selecciona **Deploy from a branch**, elige `main` con la carpeta `/ (root)` y guarda los cambios.

---

## Licencias y créditos

Las licencias de los paquetes de terceros y tipografías incluidas se encuentran documentadas en [LICENSES.txt](LICENSES.txt) y [assets/fonts/OFL.txt](assets/fonts/OFL.txt).

> Proyecto actualmente en desarrollo privado.
