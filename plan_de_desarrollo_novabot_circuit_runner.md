# 🎮 Documento de Diseño y Arquitectura: "NovaBot: Circuit Runner"

## 📌 Instrucciones para el Modelo Programador (AI Context)

Actúa como un desarrollador experto en videojuegos HTML5 Canvas y JavaScript Vanilla. Vamos a construir un juego de plataformas y acción 2D ("Run & Gun" estilo clásico) inspirado en la estética limpia, futurista, blanca y azul neón de robots espaciales amigables, **100% original y libre de derechos de autor**.

### Reglas de Desarrollo:

1. **Un solo archivo (o arquitectura limpia):** Inicialmente trabajaremos todo en un único archivo `index.html` (con CSS y JS embebidos) para facilitar las pruebas rápidas, a menos que se indique lo contrario.

2. **Gráficos Procedurales (Sin assets externos):** Todo debe dibujarse usando la API de Canvas 2D (formas geométricas, degradados, sombras/brillos `shadowBlur`) para evitar problemas de carga de imágenes y garantizar cero infracciones de copyright.

3. **Desarrollo Iterativo:** El juego consta de 10 niveles. **Programaremos estrictamente un nivel a la vez**, empezando por el motor base y el Nivel 1. Asegúrate de dejar la estructura de datos de los niveles preparada (ej. un array de objetos o matriz) para añadir los siguientes niveles fácilmente.

## 🤖 Concepto y Estética (Original IP)

* **Nombre del Proyecto:** NovaBot: Circuit Runner

* **Protagonista:** **Nova**, un pequeño robot explorador de carcasa blanca brillante, visor digital azul cian con ojos expresivos y propulsores láser en las botas.

* **Paleta de Colores:** Blanco puro (`#FFFFFF`), Gris metálico claro (`#E2E8F0`), Azul Neón (`#00F0FF`), Azul Profundo (`#0F172A`), Naranja Energía (`#FF6B00`) para peligros/enemigos.

* **Estilo Visual:** Minimalista, tecnológico, con fondos con efecto *parallax* geométrico (circuitos, estrellas, nubes poligonales o estructuras orbitales).

## ⚙️ Mecánicas Principales (Core Gameplay)

1. **Movimiento Horizontal:** Desplazamiento fluido izquierda/derecha con aceleración y frenado suave (`A`/`D` o `Flechas`).

2. **Salto y Propulsión Láser (Hover-Lasers):**

   * Al pulsar `Espacio` o `W` / `Flecha Arriba`, Nova da un salto normal.

   * Si se mantiene pulsado el botón de salto en el aire, activa sus **láseres plantares** (emiten haces de luz azul hacia abajo que dañan a enemigos debajo de él) permitiendo planear/flotar horizontalmente.

   * **Barra de Energía Láser:** El vuelo láser consume energía rápidamente. Al tocar el suelo, la barra se recarga automáticamente tras un breve instante (0.5s). Si se vacía por completo, debe esperar a tocar suelo para recargar.

3. **Disparo (Blaster de Plasma):**

   * Pulsando `J`, `Z` o `Clic Izquierdo`, Nova dispara proyectiles de energía azul en línea recta.

   * Cadencia de tiro controlada (cooldown corto) y límite de proyectiles simultáneos en pantalla para mantener la jugabilidad clásica.

4. **Sistema de Vidas y Daño:**

   * Nova tiene **3 Vidas** (representadas como baterías o núcleos de energía en el HUD).

   * Al recibir daño, obtiene 1.5 segundos de invulnerabilidad (parpadeo) y un ligero retroceso (*knockback*).

   * Caer al vacío resta 1 vida y devuelve a Nova a la última plataforma segura (o reinicia el nivel si se queda sin vidas).

5. **Obstáculos y Entorno:**

   * **Pinchos de Plasma:** Destrucción instantánea o daño de 1 núcleo.

   * **Plataformas Móviles:** Horizontales y verticales.

   * **Plataformas Frágiles:** Se deshacen 1 segundo después de pisarlas y reaparecen a los 3 segundos.

   * **Barreras Láser Intermitentes:** Se encienden y apagan en ciclos de 2 segundos.

## 👾 Catálogo de Enemigos (Sin Copyright)

1. **Crawler-01 (Terrestre):** Pequeño dron con ruedas que patrulla una plataforma de extremo a extremo. (1 HP).

2. **Hover-Eye (Aéreo):** Esfera flotante con un ojo rojo que oscila verticalmente y dispara un proyectil lento cada 3 segundos. (2 HP).

3. **Shield-Bot (Defensivo):** Robot con escudo frontal azul. Solo recibe daño si se le dispara por la espalda o usando los láseres de los pies desde arriba. (3 HP).

4. **Turret-X (Estático):** Torreta anclada al techo o suelo que dispara ráfagas en ángulo. (2 HP).

5. **Jefe de Sector (Nivel 10):** **Core-Guardian**, un núcleo mecánico gigante con brazos flotantes que alterna patrones de disparo y barridos láser. (20 HP).

## 🗺️ Diseño de los 10 Niveles

### Nivel 1: Bahía de Calibración (Tutorial Activo)

* **Ambientación:** Plataforma de pruebas orbital, cielo azul claro y estructuras blancas.

* **Mecánica introducida:** Movimiento básico, saltos simples, uso del láser plantar para cruzar un foso ancho y disparo contra *Crawlers-01*.

* **Obstáculos:** Fosos básicos y escalones.

* **Objetivo:** Llegar al portal de teletransporte al final del recorrido.

### Nivel 2: Puente de Datos

* **Ambientación:** Autopista de información flotante con circuitos luminosos en el fondo.

* **Mecánica introducida:** Plataformas móviles horizontales y uso combinado de planeo láser + disparo en el aire.

* **Enemigos:** *Crawlers-01* y primeros *Hover-Eyes*.

* **Obstáculos:** Fosos largos que requieren gestionar bien la barra de energía láser.

### Nivel 3: Jardines Sintéticos

* **Ambientación:** Cúpula espacial con vegetación geométrica verde neón y cascadas digitales.

* **Mecánica introducida:** Plataformas verticales y saltos de precisión.

* **Enemigos:** *Hover-Eyes* posicionados estratégicamente para molestar durante los saltos.

* **Obstáculos:** Pinchos de plasma en zonas bajas.

### Nivel 4: Fundición de Microchips

* **Ambientación:** Interior industrial tonos naranja y gris oscuro.

* **Mecánica introducida:** Plataformas frágiles (se caen al pisarlas) y barreras láser intermitentes.

* **Enemigos:** *Turrets-X* en las paredes y *Crawlers-01*.

* **Obstáculos:** Fosos de plasma fundido en la parte inferior.

### Nivel 5: Torre de Comunicaciones (Ascenso)

* **Ambientación:** Nivel con scroll principalmente vertical hacia arriba.

* **Mecánica introducida:** Escalada rápida usando el impulso del salto y el ajuste fino con el láser plantar.

* **Enemigos:** *Hover-Eyes* y *Turrets-X* en los bordes.

* **Obstáculos:** Corrientes de aire ascendentes (impulsan a Nova sin gastar energía láser).

### Nivel 6: Sector de Seguridad

* **Ambientación:** Pasillos de alta seguridad con luces de alerta roja/azul.

* **Mecánica introducida:** Combate táctico contra los *Shield-Bots* (requiere saltarles encima con el láser plantar o rodearlos).

* **Enemigos:** *Shield-Bots* y *Crawlers-01*.

* **Obstáculos:** Puertas láser sincronizadas.

### Nivel 7: Cinturón de Asteroides Metálicos

* **Ambientación:** Espacio profundo con estrellas y restos de satélites flotando.

* **Mecánica introducida:** Gravedad ligeramente reducida (saltos más altos y planeo más largo).

* **Enemigos:** Enjambres de *Hover-Eyes*.

* **Obstáculos:** Plataformas pequeñas muy separadas entre sí (plataformeo puro).

### Nivel 8: Laboratorio Criogénico

* **Ambientación:** Tonos cian muy pálidos y hielo digital.

* **Mecánica introducida:** Suelo resbaladizo (menor fricción al frenar, exige usar el láser plantar para estabilizar aterrizajes).

* **Enemigos:** *Shield-Bots* sobre suelo resbaladizo y *Turrets-X*.

* **Obstáculos:** Pinchos de hielo y plataformas móviles rápidas.

### Nivel 9: El Núcleo del Reactor

* **Ambientación:** Arquitectura compleja, rápida y llena de energía naranja/azul.

* **Mecánica introducida:** Prueba final de todas las habilidades combinadas (plataformas frágiles + láseres intermitentes + enemigos aéreos y con escudo).

* **Enemigos:** Todos los tipos estándar en oleadas densas.

* **Obstáculos:** Tramos largos sin suelo firme donde hay que encadenar planeos sobre enemigos.

### Nivel 10: Cámara del Guardián (Jefe Final)

* **Ambientación:** Arena cerrada de combate en el centro de la estación espacial.

* **Mecánica introducida:** Combate contra jefe (*Core-Guardian*).

* **Desarrollo:** Una sala con 3 plataformas flotantes a distintas alturas para esquivar los ataques del jefe. Nova debe disparar al núcleo cuando abra su coraza y usar los láseres plantares para esquivar sus barridos inferiores.

## 📱 Preparación para Android y Dispositivos Táctiles (Fase de Exportación)

Para empaquetar el juego posteriormente con **Capacitor** (APK/AAB) o como **PWA**, el código debe cumplir con las siguientes especificaciones técnicas:

1. **Escalado Responsive (Aspect Ratio 16:9):**

   * Mantener la resolución lógica interna fija (`800x450`) para no alterar las físicas ni las colisiones.

   * Escalar el elemento `<canvas>` mediante CSS (`object-fit: contain` o cálculo dinámico por JS) para ocupar el máximo de pantalla en modo horizontal (*Landscape*) con fondo negro (`#000`) en los bordes sobrantes.

   * Bloquear el scroll, el zoom por doble toque y el menú contextual (`touch-action: none; user-select: none;`).

2. **Controles Virtuales Multi-Touch:**

   * Usar los eventos `touchstart`, `touchmove` y `touchend` recorriendo `e.changedTouches` (identificando cada dedo por su `identifier`) para permitir pulsar dirección, salto y disparo de forma simultánea.

   * **Distribución HUD Táctil:**

     * *Esquina inferior izquierda:* Botones circulares semitransparentes para **Izquierda (`◀`)** y **Derecha (`▶`)** con un margen generoso para deslizar el pulgar entre ambos sin levantar el dedo.

     * *Esquina inferior derecha:* Botón **Disparo (`FIRE`)** y botón **Salto/Láser (`JUMP`)** ligeramente elevados en diagonal (estilo mando clásico).

   * Los controles táctiles deben coexistir con el teclado (pueden mostrarse automáticamente al detectar pantalla táctil o activarse mediante un botón toggle en el HUD).

3. **Audio Safe-Start:**

   * Inicializar o reanudar (`audioCtx.resume()`) cualquier sintetizador Web Audio API dentro del primer evento `touchstart` o `keydown` del usuario para evitar bloqueos en Android WebView.

## 🚀 Prompts de Ejecución (Copia y pega según la fase)

### Prompt Fase 1: Motor Base y Nivel 1

> "Lee atentamente este Documento de Diseño (`GDD_NovaBot_Antigravity.md`). Vamos a empezar creando únicamente la **Fase 1: El Motor Base y el Nivel 1 (Bahía de Calibración)** en un solo archivo `index.html`.
>
> Asegúrate de incluir:
>
> 1. Un canvas centrado de 800x450px con estética limpia y moderna.
>
> 2. El personaje Nova dibujado proceduralmente (cuerpo blanco, ojos azules, animación sencilla de caminar/saltar y el haz láser azul bajo sus pies al planear).
>
> 3. HUD superior claro con las 3 vidas (núcleos) y la barra de energía del láser plantar.
>
> 4. El Nivel 1 completo y jugable con plataformas, fosos, 3 o 4 enemigos Crawler-01 que patrullan y se destruyen al dispararles, y la meta final que muestre un mensaje de 'Nivel 1 Completado'.
>
> 5. Código limpio, bien comentado y estructurado para que en el siguiente paso podamos añadir el Nivel 2 fácilmente."

### Prompt Fase Móvil: Adaptación Táctil para Android

> "Adapta el código actual siguiendo la sección **Preparación para Android y Dispositivos Táctiles** del documento `GDD_NovaBot_Antigravity.md`. Haz que el canvas escale manteniendo su proporción 16:9 en pantalla completa horizontal, bloquea los gestos por defecto del navegador móvil y añade los controles virtuales multi-touch (Izquierda, Derecha, Salto/Láser y Disparo) mapeados directamente a las mismas variables de estado de entrada que usa el teclado."