# Especificación Técnica: Motor Fake 3D (2.5D) y Expansión de Niveles

Este documento detalla la arquitectura matemática para transformar un motor de plataformas 2D en HTML5 Canvas a un entorno **2.5D con profundidad volumétrica real**, además de los nuevos arquetipos de enemigos y 5 niveles dinámicos (incluyendo modo nave-mando estilo *Astro Bot*).

---

## 1. Arquitectura de Cámara y Renderizado Fake 3D (2.5D)

Para lograr profundidad tridimensional sin WebGL, el renderizado debe sustituir los rectángulos planos por **proyecciones hacia un punto de fuga dinámico** anclado al centro de la cámara.

### A. Extrusión Volumétrica por Punto de Fuga (3D Box Projection)
Cada entidad con volumen (plataformas, bloques, enemigos) tiene una cara frontal en el plano de juego ($Z = 1.0$) y una cara trasera proyectada hacia el centro de la pantalla $(C_x, C_y)$ según su profundidad $d$:

$$X_{back} = X_{front} + (C_x - X_{front}) \cdot d$$
$$Y_{back} = Y_{front} + (C_y - Y_{front}) \cdot d$$

* **Orden de dibujado (Painter's Algorithm):**
  1. Dibujar cara trasera (color base oscurecido un 50%).
  2. Dibujar caras laterales, superior e inferior uniendo los vértices frontales con los traseros mediante polígonos (`ctx.beginPath()`, `ctx.lineTo()`), aplicando sombreado direccional (cara superior más clara, inferiores más oscuras).
  3. Dibujar cara frontal con detalles, bordes brillantes y textura.

### B. Cámara Dinámica (Tilt, Dolly Zoom y Look-Ahead)
La matriz de transformación del Canvas antes de dibujar el mundo debe aplicar:
* **Look-Ahead:** La cámara se adelanta suavemente (`lerp` factor `0.08`) en la dirección del vector velocidad del jugador $(V_x, V_y)$.
* **Camera Tilt (Dutch Angle):** Rotación sutil del canvas proporcional a la velocidad horizontal:
  $$\theta_{tilt} = \text{clamp}(V_x \cdot 0.0025, -0.05, 0.05) \text{ radianes}$$
* **Dolly Zoom Dinámico:** El nivel de zoom $S$ se reduce ligeramente a altas velocidades o en saltos altos para ampliar el campo de visión:
  $$S_{target} = 1.0 - \min\left(0.18, \frac{\sqrt{V_x^2 + V_y^2}}{3500}\right)$$

### C. Capas de Profundidad (Parallax Z-Index + Foreground)
* **Fondo Lejano ($Z = 0.2$ a $0.5$):** Elementos con desaturación/niebla atmosférica (`globalAlpha` o mezcla con color de fondo).
* **Plano Jugable ($Z = 1.0$):** Sombra proyectada dinámicamente desde el jugador hacia la plataforma inferior más cercana (escalando radio y opacidad según la distancia vertical $\Delta Y$).
* **Primer Plano / Foreground ($Z = 1.35$):** Elementos arquitectónicos (cables, pilares, siluetas desenfocadas) que pasan por delante del jugador a velocidad multiplicada por $1.35$, creando efecto de paralaje inverso.

### D. Suelo en Perspectiva "Mode 7" (Para niveles de alta velocidad)
En secciones de vuelo o tren, renderizar el suelo mediante *scanlines* horizontales desde el horizonte $Y_h$ hasta el borde inferior de pantalla:
$$z(y) = \frac{1}{y - Y_h}$$
El desplazamiento de textura horizontal y vertical se escala por $z(y)$ en cada línea, generando un suelo 3D infinito de alto rendimiento.

---

## 2. Nuevos Arquetipos de Enemigos

| Nombre | Comportamiento e IA | Interacción / Debilidad | Visual 2.5D |
| :--- | :--- | :--- | :--- |
| **Cortocircuito** *(Kamikaze)* | Patrulla errática. Al detectar al jugador en rango $R$, emite alerta sonora/visual durante `0.8s` y embiste en línea recta a gran velocidad. | Si choca contra un muro o escudo, queda aturdido `2s` y puede usarse como plataforma de rebote o proyectil. | Esfera con chispas dinámicas y estela de partículas eléctricas. |
| **Torreta Prisma** *(Control de Zona)* | Fija en techos o paredes. Barre un ángulo de $90^\circ$ con un láser continuo cada `3s`. | Invulnerable de frente. Debe golpearse en su núcleo trasero o aprovechar su fase de enfriamiento. | Pirámide extruida en 2.5D con haz de luz aditivo (`globalCompositeOperation = 'lighter'`). |
| **Batería Pilón** *(Soporte / Escudo)* | Estático o lento. Proyecta un aura hexagonal que vuelve invulnerables a los enemigos cercanos. | Prioridad alta: al destruirlo, desactiva los escudos enemigos en un radio de `300px`. | Cilindro 2.5D con anillos de energía pulsantes hacia sus aliados. |
| **Glitch-Mimic** *(Emboscada)* | Se disfraza de ítem coleccionable o plataforma de salto. Al acercarse el jugador a `< 60px`, revela su forma real y lanza una onda expansiva corta. | Tras revelar su forma, huye saltando; derrotarlo otorga multiplicador de puntos/monedas. | Efecto de aberración cromática (desfase RGB) cada `1.5s` como pista visual. |

---

## 3. Diseño de los 5 Nuevos Niveles Dinámicos

### Nivel 1: Autopista Dual-Sense (Modo Nave-Mando / Homenaje Astro Bot)
* **Cambio de Gameplay:** El jugador pilota una nave con silueta de mando de consola en *scroll* lateral de alta velocidad con suelo en perspectiva Mode 7.
* **Controles Adaptados:**
  * *Arriba / Abajo:* Inclina la nave (aplicando rotación 2.5D en el eje X/Z visual).
  * *Botón Acción 1 (X):* Pulso sónico frontal.
  * *Botón Acción 2 (O / Dash):* Impulso turbo con escudo deflector temporal.
* **Dinámica:** Túnel de fibra óptica con aros de aceleración, rampas de datos líquidos para hacer *surf* y oleadas de *Cortocircuitos*.
* **Jefe Final:** *Módem Corrupto* que bloquea el portal; requiere disparar a sus puertos Ethernet cuando se abren.

### Nivel 2: Núcleo Magnético (Gravedad Invertida)
* **Mecánica:** Arcos de polaridad (Norte Azul / Sur Rojo) y botón de inversión gravitacional en puntos designados.
* **Dinámica:** Plataformeo vertical/horizontal donde el techo se convierte en suelo.
* **Interacción:** Bloques metálicos flotantes que se repelen o atraen según la polaridad actual del jugador, permitiendo usarlos como escudos móviles contra *Torretas Prisma*.

### Nivel 3: Fábrica de Ritmo (Beat-Sync)
* **Mecánica:** Sincronización con el BPM de la música (ej. 120 BPM = 1 pulso cada `0.5s`).
* **Dinámica:** Plataformas rojas y azules alternan su estado sólido/fantasma cada 4 tiempos. Pistones y láseres golpean al compás.
* **Bonificación Overdrive:** Si el jugador salta o hace *dash* en una ventana de $\pm 80\text{ms}$ respecto al pulso musical, obtiene mayor velocidad y alcance de ataque.

### Nivel 4: Persecución en el Tren de Datos (Auto-Runner Táctico)
* **Mecánica:** El escenario avanza automáticamente sobre los techos de un tren magnético mientras una tormenta de borrado de datos avanza desde el borde izquierdo.
* **Variación de Vagones:**
  * *Vagones Hielo:* Fricción reducida (`0.98`), máxima inercia.
  * *Vagones Elásticos:* Impulso vertical $\times 1.6$.
  * *Vagones Inestables:* Se desprenden y caen al vacío `1.2s` después de pisarlos.
* **Evento Dinámico:** Un dron artillado vuela en paralelo disparando misiles teleidirigidos que destruyen vagones.

### Nivel 5: Dimensión Espejo (Mundo Cartucho 8-Bits vs 2.5D)
* **Mecánica:** Alternancia instantánea entre dos planos mediante una tecla dedicada (`Shift` / `E` / Botón táctil).
* **Modo 2.5D (Moderno):** Gráficos con extrusión volumétrica completa, físicas fluidas con inercia y *Baterías Pilón* con escudos activos.
* **Modo 8-Bits (Retro):** Paleta limitada, renderizado plano con píxeles gruesos, físicas rígidas sin inercia; los enemigos con escudo se convierten en bloques estáticos empujables y aparecen puentes ocultos para cruzar abismos.

---

## 4. Prompt Directo para Generar el Código Completo

Si vas a usar este documento para pedir la generación del código completo en un único archivo `index.html`, utiliza esta instrucción final:

> *"Implementa esta especificación completa en un único archivo `index.html` autocontenido (HTML5 Canvas + CSS + JS puro, sin dependencias externas). Asegúrate de incluir el selector de niveles para probar cualquiera de los 5 niveles directamente, el renderizador con extrusión 2.5D por punto de fuga, cámara con tilt/zoom dinámico, audio sintetizado con Web Audio API (incluyendo el reloj BPM para el Nivel 3) y controles tanto de teclado como táctiles en pantalla."*