# ⚡ Expansión de Diseño: "Juice", Cámara Dinámica y Progresión Móvil

## 📌 Contexto para el Modelo Programador
Este documento complementa a `GDD_NovaBot_Antigravity.md`. Su objetivo es transformar la base jugable en una experiencia pulida estilo juego móvil premium, añadiendo retroalimentación visual (*game feel*), transiciones cinematográficas entre niveles, economía interna con tienda de mejoras y modos de desafío.

**Regla de oro:** Mantener todo 100% procedural (Canvas 2D + Web Audio API) y guardar el progreso del jugador usando `localStorage`.

---

## 🎥 1. Cámara Dinámica y "Game Feel" (Sensación de Impacto)

Para que el juego se sienta vivo y contundente, implementa un sistema de cámara avanzado y efectos de partículas:

1. **Cámara con *Look-Ahead* y Suavizado (*Lerp*):**
   * La cámara no debe estar rígidamente pegada al centro de Nova. Debe desplazarse ligeramente hacia adelante según la dirección a la que mire el jugador (`offsetX` suave) para dar mayor visibilidad de los enemigos y plataformas que vienen.
   * **Zoom Dinámico:** Hacer un ligero zoom-out (`0.92x`) cuando Nova mantiene activo el vuelo láser en el aire para ampliar el campo de visión, y volver suavemente a `1.0x` al aterrizar.
2. **Screen Shake (Temblor de Cámara):**
   * Pequeño temblor direccional al disparar armas pesadas.
   * Temblor medio al destruir un enemigo o aterrizar desde muy alto.
   * Temblor fuerte al recibir daño o destruir al Jefe Final.
3. **Hitstop (Congelación de Impacto) y Partículas:**
   * Al destruir un enemigo o golpear al jefe, congelar la lógica durante `2-3 frames` (30-50ms) y lanzar chispas geométricas (triángulos/cuadrados de colores neón con gravedad y desvanecimiento).
   * **Estela de Movimiento (*Trail*):** Al usar los láseres de los pies o hacer un salto rápido, dejar 3 o 4 siluetas semitransparentes cian detrás de Nova.
   * **Flash de Daño:** Cuando un enemigo recibe un impacto, pintarlo completamente de blanco puro durante `50ms` antes de volver a su color original.

---

## 📱 2. Flujo de Pantallas estilo Juego Android (UI/UX)

Reemplaza los cortes bruscos entre niveles por transiciones visuales atractivas y claras en pantalla táctil:

1. **Pantalla de Título (Main Menu):**
   * Fondo animado en tiempo real (Nova volando o corriendo en piloto automático sobre circuitos iluminados).
   * Botones grandes táctiles: **[ JUGAR ]**, **[ ARMERÍA / MEJORAS ]** y **[ MODO 1 VIDA ]**.
   * Contador superior de **Data-Bits** (moneda del juego) acumulados.
2. **Cortinilla de Inicio de Nivel (*Level Intro Splash*):**
   * Al entrar a cualquier nivel, mostrar durante **2.2 segundos** una tarjeta futurista animada sobre el escenario con:
     * Etiqueta superior: `SECTOR 0X`
     * Título grande: `NOMBRE DEL NIVEL` (ej. *PUENTE DE DATOS*)
     * Subtítulo de condición: `OBJETIVO: ALCANZAR PORTAL` o `¡ALERTA: PROTOCOLO 1 VIDA!`
   * Durante esta animación, Nova aparece teletransportándose en un haz de luz vertical desde arriba antes de ceder el control al jugador.
3. **Pantalla de Nivel Completado (*Stage Clear*):**
   * Al tocar el portal final, ralentizar el tiempo (*slow-motion* 0.3x) durante 1 segundo mientras Nova es absorbido hacia arriba.
   * Mostrar panel resumen con: Enemigos eliminados, Bonus sin recibir daño, **Data-Bits ganados** y botones táctiles para **[ SIGUIENTE NIVEL ]** o **[ IR A LA TIENDA ]**.

---

## 🛒 3. Economía, Tienda de Mejoras y Armería

Los enemigos destruidos y ciertos bloques secretos sueltan **Data-Bits** (orbes brillantes cian/dorados) que son atraídos magnéticamente hacia Nova cuando está cerca.

Entre niveles (o desde el menú principal), el jugador puede gastar sus Data-Bits en dos pestañas:

### Pestaña A: Mejoras de Chasis (Upgrades Permanentes)
* **Núcleos de Energía (Vidas Máximas):** Empieza con 3. Se puede ampliar hasta **5 vidas máximas** (Coste: 100 / 250 Data-Bits).
* **Batería de Propulsión (Láser Plantar):** Aumenta la duración del vuelo láser en un +25% por nivel y acelera su recarga en el suelo (3 niveles de mejora).
* **Imán de Datos:** Aumenta el radio de atracción de los Data-Bits recogidos (2 niveles).

### Pestaña B: Armería (Selector de Arma Equipada)
El jugador puede desbloquear y equipar **1 arma principal** antes de empezar el nivel:
1. **Blaster Estándar (Gratis / Inicial):** Disparo único rápido, alcance medio, daño `1`.
2. **Dispersor Tri-Beam (150 Data-Bits):** Dispara 3 rayos en abanico cerrado (ideal contra enemigos aéreos *Hover-Eyes*). Daño `1` por rayo, cadencia media.
3. **Cañón de Plasma Pesado (300 Data-Bits):** Proyectil grande que atraviesa escudos frontales (*Shield-Bots*) y causa explosión en área. Cadencia lenta, daño `3`.
4. **Láser Continuo de Pulso (450 Data-Bits):** Rayo rápido de alta velocidad con retroceso mínimo.

---

## 💀 4. Niveles y Modo "Núcleo Crítico" (1 Sola Vida)

Para aumentar la rejugabilidad y la emoción:
* **Niveles Especiales de Alta Tensión:** En los niveles avanzados (ej. Nivel 6 y Nivel 9) o activando el **Modificador "Núcleo Crítico"** en el selector de nivel, Nova juega con **1 sola vida máxima** (el HUD muestra el núcleo en rojo pulsante).
* **Recompensa:** Completar un nivel en modo 1 Vida otorga un **multiplicador x2 en todos los Data-Bits** conseguidos y desbloquea un aspecto visual alternativo para Nova (ej. *Carcasa Negro Carbono y Neón Dorado*).

---

## 🚀 Prompts de Ejecución para Antigravity (Paso a Paso)

Usa estos prompts de uno en uno para mantener el código estable y ahorrar créditos:

### Prompt A: Cámara Dinámica, Partículas y Pantallas de Nivel
> "Lee el documento `GDD_NovaBot_Juice_Y_Progresion.md`. Actualiza el motor actual del juego para añadir:
> 1. Cámara con suavizado (lerp), ligero desplazamiento hacia la dirección que mira Nova (look-ahead), zoom suave al volar con el láser y efecto screen-shake al disparar/recibir daño.
> 2. Efectos de impacto: parpadeo blanco en enemigos golpeados, partículas geométricas al destruirlos y estela cian tras Nova al usar los láseres de los pies.
> 3. Pantalla de Título inicial con botón JUGAR y una animación de presentación de 2 segundos al iniciar cada nivel mostrando el número de sector, el título del nivel y la animación de teletransporte de Nova."

### Prompt B: Economía (Data-Bits), Tienda y Armas
> "Siguiendo `GDD_NovaBot_Juice_Y_Progresion.md`, implementa el sistema de progresión persistente con `localStorage`:
> 1. Haz que los enemigos suelten monedas llamadas 'Data-Bits' con atracción magnética hacia Nova y muéstralas en el HUD.
> 2. Crea la pantalla de 'Nivel Completado' con resumen de recompensas y acceso a la **Tienda de Mejoras**.
> 3. Implementa la Tienda con botones táctiles grandes donde se puedan comprar: aumento de vidas máximas (de 3 a 5), mejora de duración del láser plantar y el desbloqueo/equipamiento de las 3 armas nuevas (Tri-Beam, Plasma Pesado y Láser de Pulso)."

### Prompt C: Modo Desafío 1 Vida y Skins
> "Implementa el **Modo Núcleo Crítico (1 Vida)** descrito en `GDD_NovaBot_Juice_Y_Progresion.md`. Añade un interruptor en el menú de inicio para activar el modo de 1 sola vida con recompensa x2 de Data-Bits, cambia el color del núcleo en el HUD a rojo pulsante cuando esté activo y desbloquea la skin 'Carbono & Oro' para Nova al superar cualquier nivel en este modo."