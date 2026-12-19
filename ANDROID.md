# CosmoBot en Android

El juego son scripts clásicos sin build: funciona igual abierto desde `file://`, servido por
http(s) o dentro de un WebView. Ya trae lo que necesita una app de Android:

| Qué | Dónde |
| --- | --- |
| Pantalla completa, horizontal, iconos | `manifest.json`, `icons/` |
| Juego sin conexión (sólo por http/https) | `sw.js` (se registra solo en `js/main.js`) |
| Pausa al minimizar, audio suspendido, guardado | `js/ui/pause-menu.js` |
| Botón «atrás» (TWA, Cordova y Capacitor) | `js/ui/pause-menu.js` |
| Vibración | `js/core/haptics.js` (Ajustes → Accesibilidad) |
| Copia de la partida como texto | Ajustes → Partida → Exportar / Importar |

## Opción A — TWA (Trusted Web Activity), la más sencilla

1. Publica la carpeta del juego en un hosting **https** (GitHub Pages, Netlify…).
2. Instala Bubblewrap: `npm i -g @bubblewrap/cli`
3. `bubblewrap init --manifest https://TU-DOMINIO/manifest.json` y luego `bubblewrap build`.
4. Sube a tu web el `assetlinks.json` que genera Bubblewrap (en `/.well-known/`), para que la
   app se abra sin barra de navegador.

El «atrás» de Android llega como navegación del historial: el juego lo intercepta (cierra el
panel abierto o pausa) y en el menú principal deja salir de la app.

## Opción B — Capacitor (app nativa con los ficheros dentro del APK)

1. `npm init -y && npm i @capacitor/core @capacitor/cli @capacitor/android @capacitor/app`
2. `npx cap init CosmoBot com.tudominio.cosmobot --web-dir .`
   (o copia el juego a una carpeta `www/` y usa `--web-dir www`)
3. `npx cap add android && npx cap open android`
4. En `AndroidManifest.xml`, en la actividad: `android:screenOrientation="sensorLandscape"`.

Con `@capacitor/app` instalado, el botón «atrás» se gestiona con `App.addListener("backButton")`
y la pausa con los eventos `pause` / `resume`; ambos ya están conectados.

## Pruebas

- `index.html?debug=1` — panel de depuración, hitboxes (F2), modo dios (F3), +bits (F4),
  completar sector (F6), siguiente (F7), desbloquear todo (F8), todo el hardware (F9),
  validar el sector actual (F10: superficies alcanzables en verde, inalcanzables en rojo,
  trampas en naranja).
- `index.html?validate=1` — validador de niveles (`js/core/level-validator.js`): revisa los datos
  de todos los sectores (campos, tipos, compuertas, piezas, enemigos sin suelo o junto a la
  aparición…) y, en los de física clásica, simula miles de saltos con la física base de CosmoBot
  para demostrar que la meta, las Holo-Banderas y las piezas de hardware se alcanzan. Informe en
  pantalla, líneas `VALIDATE …` en la consola y `<body data-validate="done:E errors W warnings">`.
- `index.html?autotest=1` — recorre el Hub, los 51 sectores, los paneles y los modos extra
  simulando entradas, sin tocar la partida guardada. El resultado sale en la consola
  (`AUTOTEST done:0 errors`) y en `<body data-selftest>`.
- `index.html?debug=1&scene=pause:0` — abre una pantalla concreta (`settings:access`,
  `extras:records`, `shop:items`, `clear:0`, `hub:6560`, `tutorial`, `timeattack:0`…).
