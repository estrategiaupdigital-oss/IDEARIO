# Ideario App · Sistema de diseño (MASTER)

Fuente única de verdad para el diseño de Ideario App en web, tablet, PC y la app Android.
Sigue el patrón *Master + Overrides* de la skill **UI/UX Pro Max** (`.claude/skills/ui-ux-pro-max`):
si existe `design-system/ideario/pages/<pantalla>.md`, sus reglas mandan sobre este archivo para esa pantalla.

> **Regla de oro:** la identidad de Ideario no se cambia. La skill propone por defecto una paleta y
> fuentes genéricas para apps de productividad (verde azulado + naranja, Plus Jakarta Sans). **No se usan.**
> De la skill se aplican sus reglas de calidad (accesibilidad, toque, rendimiento, movimiento), no su estética.

## 1. Identidad

| Elemento | Valor |
|---|---|
| Logo | "Ideario" con letras de colores (`--palette-*`), versión app: "Id" morado `#74089c` |
| Fuente de texto | DM Sans (`/fonts/dm-sans.woff2`, `font-display: swap`) |
| Fuente de títulos | Regards Regular (`/fonts/regards.woff2`) |
| Fuente de indicadores | Manrope (`/fonts/manrope.woff2`) |
| Temas | Claro, Oscuro, Sistema · Fondo grafito, neón o blanco |
| Paleta de marca | `nexo` («Ideario»): `#FFC800 #86D2DB #3FF18B #FF240E #00E8FC #FF3E96 #752A9E #D890D3 #FFEDE6` |
| Otras paletas | Escalas, Combinaciones, Teamwork, Espectro (definidas en `appearancePalettes`, `public/app.js`) |
| Acento | Por sección o personalizado (`--accent`, con `--on-accent` calculado para contraste) |
| Asistente | Robot SVG (`assistantFigure()`), animaciones suaves que se pausan fuera de pantalla |

## 2. Tokens

### Color (semánticos; nunca un color suelto en componentes nuevos)
| Token | Uso |
|---|---|
| `--surface` | Fondo de tarjetas |
| `--raised` | Elementos elevados dentro de tarjetas (chips, celdas, barras) |
| `--line` | Bordes y separadores (visibles en claro y oscuro) |
| `--ink` / `--muted` | Texto principal / secundario (contraste ≥ 4.5:1) |
| `--accent` / `--on-accent` | Acción principal y su texto |
| `--theme-ink` / `--theme-muted` | Texto sobre fondo neón |
| Estados | Vencida `#ef4444` (claro `#c81e1e`), pronto `#f59e0b`, completada verde de la paleta |

### Espaciado (rejilla 4/8)
`--ds-1:4px · --ds-2:8px · --ds-3:12px · --ds-4:16px · --ds-5:20px · --ds-6:24px · --ds-8:32px`

Márgenes de página: celular 16 px · tablet 20 px · PC 32 px (Calendario incluido).

### Forma y tamaños
| Token | Valor |
|---|---|
| `--ds-card-radius` | 24 px |
| `--ds-control` | 40 px (botones en PC/tablet ≥ 32 px) |
| Botones en celular (táctil) | ≥ 44 px de alto; pie de ventanas 44 px |
| Objetivo mínimo web | 24 × 24 px (WCAG 2.2) |
| `--icon-sm` / `--icon-md` | 16 px en botones con texto / 18 px en botones de solo icono; trazo 1.85 |

### Tipografía
- Títulos de página: celular 28 px / 1.1; PC según pantalla.
- Texto mínimo: 11 px solo en etiquetas; cuerpo 14 px.
- Cifras: `font-variant-numeric: tabular-nums` en resúmenes, tablas, gráficos y fechas.

### Movimiento
- Duraciones 120–250 ms, solo `transform`/`opacity`/`scale`.
- Al tocar: `scale: .97` en 120 ms.
- `prefers-reduced-motion` y **modo ligero** (equipos con ≤ 3 GB de RAM, ≤ 4 núcleos o ahorro de datos):
  sin animaciones de paso entre pantallas, robot con una sola animación, sin desenfoques.

### Vidrio (Liquid Glass)
Solo en superficies sobre portadas: `background:#ffffff1f; border:1px solid #ffffff38; backdrop-filter: blur(8–12px)`.
Se desactiva en modo ligero.

## 3. Patrones de interacción

- **Botón Atrás** (Android y navegador): primero cierra ventana, menú o lista abierta; luego cambia de pantalla.
- **Guardado optimista:** el cambio se ve al instante; si el servidor falla, vuelve atrás y avisa.
- **Guardando…:** si un formulario tarda más de 250 ms, el botón muestra un indicador y queda bloqueado.
- **Vibración:** solo al completar una tarea (éxito) y al fallar un guardado (error).
- **Teclados:** correo (`inputmode=email`), enlaces (`inputmode=url`), búsquedas (`enterkeyhint=search`).
- **Vacíos:** toda lista vacía muestra un mensaje y cómo empezar.
- **Avisos:** 4 s (6 s para errores y advertencias); se pausan al pasar el cursor.

## 4. Rendimiento (reglas obligatorias)

- Imágenes guardadas como data URL, pero **mostradas como blob** (`workspaceImage`) para no copiarlas en cada redibujado.
- `/api/workspace` comprimido (brotli/gzip) y con `ETag`: si no hay cambios responde 304.
- Los guardados se envían comprimidos (gzip) cuando el navegador lo permite.
- Toda petición tiene tiempo límite; el arranque reintenta y avisa si el servidor está despertando.
- Copia local (Cache Storage) del último espacio de trabajo y de la carcasa de la app: abre al instante.
- Listas largas: primeras 24 filas y el resto en segundo plano; `content-visibility:auto` en tarjetas y filas.
- Nada de reglas CSS para clases que no existen: antes de añadir estilos, comprobar que la clase se usa.

## 5. Lista de verificación antes de entregar (de la skill)

- [ ] Contraste ≥ 4.5:1 en claro, oscuro, neón y blanco.
- [ ] Foco visible con teclado; todos los botones con nombre accesible.
- [ ] Objetivos táctiles ≥ 44 px en celular, ≥ 24 px en web; 8 px entre ellos.
- [ ] Sin desborde horizontal a 375, 768, 1024, 1440 px y en horizontal.
- [ ] Movimiento reducido y modo ligero respetados.
- [ ] Botón Atrás cierra ventanas antes de navegar.
- [ ] Sin emojis como iconos; iconos de una sola familia y trazo.
- [ ] Pruebas de regresión (`docktap`, `drawer`, `menus`, `phone`, `photo`, `psave`, `picker`, `back`, `optim`) sin errores.
