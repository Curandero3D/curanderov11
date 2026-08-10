# Curandero 3D — Personalizador de Nombres para Lápices (Fase 1 / MVP)

Customizador paramétrico 100% en el navegador: escribe un nombre, ajusta el
soporte (hexagonal o redondo), la tipografía (TTF/OTF propio), colores y
exporta STL / OBJ / 3MF listos para Bambu Studio. No requiere backend.

## 1. Instalar y correr en local

```bash
npm install
npm run dev
```

Abre http://localhost:3000

## 2. Fuentes: ya incluidas ✅

Ya vienen 5 fuentes libres (licencia OFL/redistribuible) dentro de
`public/fonts/`: Poppins Bold (la de por defecto, recomendada porque sus
trazos gruesos imprimen mejor a tamaño pequeño), Poppins Medium, Poppins
Regular, DejaVu Serif Bold y Liberation Mono Bold. Se eligen desde el
selector "Elegir fuente incluida..." en el panel, y el usuario también
puede subir su propio .ttf/.otf en cualquier momento.

## 3. WhatsApp: ya configurado ✅

`WHATSAPP_NUMBER` en `app/page.tsx` ya apunta a `524772435064`. Si cambias
de número, edita esa constante (lada de país + número, sin "+").

## 4. Desplegar

### Vercel (recomendado, un clic)
1. Sube este proyecto a un repo de GitHub.
2. Entra a vercel.com → "Add New Project" → importa el repo.
3. Vercel detecta Next.js automáticamente. Deploy.

### Netlify
1. Sube el repo a GitHub.
2. En Netlify → "Add new site" → "Import an existing project".
3. Ya incluye `netlify.toml` con el plugin de Next.js configurado.

## Qué incluye esta Fase 1

- Panel de parámetros completo (texto, tipografía, tamaño, bordes, soporte,
  acabado, colores) según el brief.
- Vista previa 3D en tiempo real (React Three Fiber) con órbita, zoom y pan.
- Modo **"Letras como base"**: cada letra trae su propio clip integrado (mismo
  perfil hex/redondo, con o sin abertura) y se sujeta directo al lápiz, sin un
  tubo largo debajo — como en los porta-nombres donde cada letra es su propio
  anillo a lo largo del lápiz.
- **Grosor de borde libre** (ya no limitado a 5 valores fijos) y, en modo
  "Letras como base", el borde también se perfora — nunca tapa el túnel del
  lápiz sin importar qué tan grueso lo pongas.
- En modo "Letras como base", el selector **"Forma"** (hexagonal/redondo)
  ahora define el perfil real del túnel perforado, no solo el del tubo.
- El botón de pedido descarga automáticamente el **STL** (además de la
  imagen) antes de abrir WhatsApp. Nota honesta: WhatsApp no permite adjuntar
  archivos automáticamente desde un link — ni el navegador ni la app lo
  habilitan, por seguridad — así que el archivo queda listo en Descargas
  para adjuntarlo con un toque dentro del chat que se abre. Una integración
  que sí adjunte sin intervención requeriría la API oficial de WhatsApp
  Business (cuenta de Meta aprobada, backend propio) — eso es Fase 3.
- **Optimizado para celular**: en pantallas chicas aparecen dos pestañas
  ("⚙ Parámetros" / "👁 Vista 3D") en vez de partir la pantalla en dos
  mitades chicas, y los controles (números, checkboxes, selects, botones)
  son más grandes para tocarlos con el dedo con comodidad.
- Motor geométrico paramétrico en el navegador (`lib/holderGeometry.ts`,
  `lib/textGeometry.ts`): genera el soporte tipo "clip" (hex o redondo) con
  abertura ajustable para presión sobre el lápiz, y el texto en relieve
  extruido directamente desde el contorno vectorial de la fuente subida
  (usando `opentype.js`), como cuerpos independientes (soporte / borde /
  cada letra) — pensado para impresión multicolor AMS. El borde tiene dos
  estilos: rectángulo redondeado clásico, o un contorno que "abraza" la
  silueta real de las letras (inflada por el margen que definas, usando
  `clipper-lib` para el offset de polígonos).
- Exportación STL y OBJ (usando los exporters oficiales de three.js) y un
  exportador 3MF propio que preserva un color por cuerpo (compatible con
  Bambu Studio).
- Botón de pedido: arma el mensaje con nombre, fuente, medidas y colores,
  descarga automáticamente una captura del modelo y abre WhatsApp
  (`wa.me`) con el mensaje precargado. WhatsApp no permite adjuntar
  imágenes por URL, así que la captura se descarga para que el cliente la
  adjunte con un toque.
- Tema claro/oscuro, responsive, SEO básico (metadata, OpenGraph).

## Limitaciones honestas de esta fase (y qué falta para el brief completo)

Este MVP resuelve el customizador — la pieza más visible y valiosa — pero
el brief original pide un producto de negocio completo. Falta:

1. **Grabado real (engrave) y unión booleana de cuerpos.** Ahora mismo el
   texto se coloca en relieve como cuerpo independiente (correcto y
   suficiente para impresión multicolor). Un grabado real (restar el
   texto del material) requiere booleanos CSG sólidos — se puede añadir
   con `three-bvh-csg` en el navegador, o mejor, con el motor CAD real
   (ver punto 2).
2. **Exportación STEP y motor CAD exacto (CadQuery/Build123d).** Three.js
   genera mallas trianguladas (STL/OBJ/3MF), no sólidos B-Rep. Para STEP
   real y para geometría paramétrica exacta (chaflanes, filetes reales,
   tolerancias de ingeniería) se necesita un backend Python con CadQuery
   o Build123d en Docker, con una API REST que reciba los parámetros y
   devuelva los archivos. Es un servicio aparte (Fly.io / Railway / un
   VPS), no algo que corra en Vercel/Netlify.
3. **Biblioteca de diseños, catálogo de plantillas subible sin código, y
   panel de administración con contraseña.** Requieren base de datos
   (ej. Firebase/Postgres) y autenticación — no incluidos aún.
4. **Registro y descarga de pedidos del lado del servidor.** Ahora el
   pedido va directo a WhatsApp del cliente; no queda guardado en ningún
   lado para que tú lo administres desde un panel.

Si quieres, seguimos con la Fase 2 (backend CadQuery + Docker + API REST
para STEP/3MF de precisión) o la Fase 3 (biblioteca, catálogo y panel de
administración con Firebase, reutilizando lo que ya construimos aquí).
