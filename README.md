<div align="center">

# 🥊 Batalla de Brazos Locos
### *Epic Crazy Arms Battles*

**Juego web 3D de combate arcade en primera persona con estética *cartoon*, física expresiva y acción frenética directamente en el navegador.**

<p>
  <img src="https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Three.js-0.186-000000?style=for-the-badge&logo=threedotjs&logoColor=white" alt="Three.js" />
  <img src="https://img.shields.io/badge/WebGL-3D-990000?style=for-the-badge&logo=webgl&logoColor=white" alt="WebGL" />
  <img src="https://img.shields.io/badge/esbuild-Bundler-FFCF00?style=for-the-badge&logo=esbuild&logoColor=1a1625" alt="esbuild" />
  <img src="https://img.shields.io/badge/Estado-En%20Desarrollo-7C3AED?style=for-the-badge" alt="Estado" />
</p>

<p>
  <a href="#-características-principales">Características</a> •
  <a href="#-modos-de-juego-y-arenas">Modos y Arenas</a> •
  <a href="#-instalación-y-ejecución">Instalación</a> •
  <a href="#-controles">Controles</a> •
  <a href="#-despliegue">Despliegue</a>
</p>

</div>

---

## ✨ Características principales

| | Característica | Detalle |
| :---: | :--- | :--- |
| 🎯 | **Combate 3D en primera persona** | Acción arcade fluida en el navegador usando WebGL y Three.js sin descargas ni plugins. |
| 🦾 | **Física expresiva y agarres** | Golpes rápidos, ataques cargados, agarre y lanzamiento de rivales, y recuperación de noqueos. |
| 🧰 | **Arsenal de 30 armas** | **15 armas cuerpo a cuerpo** y **15 armas a distancia**, además de poder lanzarlas en combate. |
| 🎨 | **Personalización 3D** | Selector de colores y trajes temáticos con vista previa interactiva rotable en el lobby. |
| ⚙️ | **Reglas a medida** | Configura tipos de armas, nivel de daño, vidas, tiempo de partida y modo de reaparición. |
| 🔊 | **Audio dinámico** | Música arcade de fondo y efectos de sonido sintetizados mediante Web Audio API. |
| 📱 | **Multi-dispositivo** | Compatible con teclado + ratón, mandos (Gamepad API) y diseño adaptable para móvil. |

---

## 🕹️ Modos de juego y arenas

```mermaid
flowchart LR
    A["🏠 Menú Principal"] --> B["🎨 Sala de Preparación (Personaje y Reglas)"]
    B --> C["⚔️ Combate 3D en Arena"]
    C --> D["🏆 Podio y Resultados"]
    D -->|Revancha| B
```

### Modos disponibles

- **⚔️ Todos contra Todos (FFA):** combate libre donde cada luchador pelea por la victoria.
- **🛡️ Equipos (`1v1` a `5v5`):** batallas por escuadrones con tamaño configurable.
- **🤖 Práctica vs Bots:** entrena frente a IA con **5 niveles de dificultad**.
- **🎮 Multijugador Local (2–4 jugadores):** pantalla dividida en el mismo equipo usando mandos.
- **🎓 Tutorial interactivo:** guía paso a paso para dominar movimiento, combate y mecánicas clave.

### 4 arenas temáticas

| Arena | Ambientación |
| :--- | :--- |
| 🚀 **La Estación Espacial de Espuma** | Plataformas flotantes, zonas de baja gravedad y compuertas láser. |
| 🎋 **El Dojo Flotante del Bambú** | Templos de madera, puentes colgantes y trampolines de aire. |
| 🧱 **El Castillo de Bloques Gigantes** | Escenario colosal de juguetes con torres escalables y corrientes de aire. |
| 🌋 **La Arena Volcánica de Juguete** | Islas rocosas conectadas por pasarelas móviles sobre lava brillante. |

---

## 🛠️ Stack tecnológico

| Capa | Tecnología |
| :--- | :--- |
| **Lenguaje** | TypeScript (modo estricto) |
| **Gráficos 3D** | Three.js (ES Modules + `GLTFLoader`) |
| **UI y estilos** | HTML5 + CSS3 responsivo |
| **Build & Dev** | esbuild + Node.js |
| **APIs web** | WebGL, Web Audio API, Pointer Lock API, Gamepad API, Fullscreen API |

---

## 🚀 Instalación y ejecución

### Requisitos previos

- **Node.js** `18+`
- Navegador moderno con soporte para **WebGL** y **ES Modules**
- Conexión a internet para resolver las dependencias cargadas por CDN

### Puesta en marcha en local

```bash
# 1. Instalar dependencias de desarrollo
npm install

# 2. Iniciar servidor local con recompilación automática
npm run dev
```

Abre **`http://localhost:8000`** en tu navegador. Cada cambio guardado en `src/` recompilará `dist/bundle.js` automáticamente.

> [!TIP]
> **Windows PowerShell:** si la política de ejecución bloquea `npm.ps1`, utiliza `npm.cmd run dev` o ejecuta directamente `node scripts/dev.mjs`.

### Scripts disponibles

| Script | Qué hace |
| :--- | :--- |
| `npm run dev` | Levanta el servidor local (`http://localhost:8000`) y recompila `dist/bundle.js` al detectar cambios. |
| `npm run build` | Compila el bundle listo para producción en `dist/bundle.js`. |
| `npm run typecheck` | Valida el tipado del proyecto con TypeScript (`tsc --noEmit`). |

---

## 🎮 Controles

<details open>
<summary><strong>💻 Teclado y Ratón (PC)</strong></summary>

| Acción | Control |
| :--- | :--- |
| Moverse | <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> |
| Cámara (1ª persona) | `Ratón` *(clic en pantalla para bloquear puntero)* |
| Saltar / Recuperarse de noqueo | <kbd>Espacio</kbd> |
| Correr / Agacharse | <kbd>Shift</kbd> / <kbd>Ctrl</kbd> o <kbd>C</kbd> |
| Golpear / Disparar / Lanzar rival | `Clic Izquierdo` |
| Agarrar rival / Golpe cargado | `Clic Derecho` |
| Recoger arma / Lanzar arma | <kbd>E</kbd> / <kbd>G</kbd> |
| Puntuaciones / Pausa | <kbd>Tab</kbd> / <kbd>Esc</kbd> |

</details>

<details>
<summary><strong>🎮 Mando / Gamepad (1 jugador o Multijugador Local 2–4 jugadores)</strong></summary>

| Acción | Control |
| :--- | :--- |
| Moverse / Girar cámara | `Stick Izq.` / `Stick Der.` |
| Atacar o disparar / Agarrar | <kbd>R2</kbd> / <kbd>L2</kbd> |
| Saltar / Agacharse | <kbd>A</kbd> / <kbd>B</kbd> |
| Recoger arma / Lanzar arma | <kbd>X</kbd> / <kbd>Y</kbd> |
| Menú de pausa | <kbd>Start</kbd> |

</details>

---

## 🌐 Despliegue

El despliegue en **GitHub Pages** está automatizado mediante GitHub Actions ([`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml)):

- Cada `push` a la rama `main` ejecuta automáticamente `npm ci`, `npm run typecheck` y `npm run build`.
- Publica únicamente los archivos estáticos necesarios (`index.html`, `dist/bundle.js`, `assets/` y `LICENSES.txt`).
- También puede lanzarse manualmente desde la pestaña **Actions → Deploy to GitHub Pages → Run workflow**.

---

## 📄 Licencias

Las licencias de terceros y tipografías incluidas están disponibles en [LICENSES.txt](LICENSES.txt) y [assets/fonts/OFL.txt](assets/fonts/OFL.txt).

> [!NOTE]
> Proyecto en desarrollo activo (actualmente privado).
