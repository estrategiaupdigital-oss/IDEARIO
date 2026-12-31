# Ideario · Sistema de diseño visual

**Guía obligatoria para todas las superficies de Ideario.** Se aplica al espacio de trabajo, las vistas compartidas con clientes y las aplicaciones que las presentan. Una pantalla nueva debe poder diseñarse con estas reglas, los componentes del proyecto y datos reales, sin consultar imágenes externas.

[DESIGN.md](DESIGN.md) reúne los tokens de referencia para Stitch. Los valores dinámicos de cada paleta se resuelven en el tema de la aplicación.

## 1. Cómo componer una pantalla

El usuario debe identificar de inmediato **qué está viendo, qué requiere atención y dónde actuar**. Conserva las secciones y su orden. Aplica la composición Bento dentro de cada contenedor existente.

1. **Contexto.** Encabeza la vista con el título y, cuando aporte información, la marca, fecha o alcance del filtro. Mantén la acción principal junto al contexto.
2. **Jerarquía.** Destaca el dato que guía la decisión. Usa una superficie de acento para el indicador principal del grupo. Reserva superficies neutras para comparar el resto.
3. **Detalle.** Agrupa por afinidad. Alinea las cifras comparables y separa los bloques con espacio o una línea fina. Evita encerrar cada línea en su propia tarjeta.
4. **Acción.** Sitúa las acciones junto al objeto que modifican. Usa verbos concretos como «Abrir», «Aprobar» y «Guardar cambios». Mantén la acción secundaria visible sin competir con la principal.

**Ejemplo de referencia.** En «Avance del equipo», el título y el periodo explican el alcance, el anillo muestra el porcentaje y el texto indica cuántas tareas se completaron sobre el total. Debajo, cada estado reúne su cifra y etiqueta en un botón que filtra la lista. Al reducir el ancho, conserva los valores, las etiquetas y el filtro. Reutiliza [renderAssistantHome y progressDial](public/app.js) para este patrón.

## 2. Fuentes del sistema y compatibilidad

| Responsabilidad | Implementación vigente |
| --- | --- |
| Paletas, modos, acentos y contraste | [public/theme.js](public/theme.js) · `appearancePalettes`, `applyAppearance()`, `saveAppearance()` |
| Superficies Bento, menús y aprobación | [public/controls.css](public/controls.css) y [public/controls.js](public/controls.js) |
| Componentes, iconos y distribución del equipo | [public/app.js](public/app.js) y [public/style.css](public/style.css) |
| Cronograma y lista de clientes | [public/client-schedule.js](public/client-schedule.js) y [public/client-schedule.css](public/client-schedule.css) |
| Página compartida | [public/share.js](public/share.js) y [public/share.css](public/share.css) |

Esta guía concreta la presentación Bento aprobada y complementa [MASTER.md](design-system/ideario/MASTER.md). Conserva sus reglas de interacción, rendimiento y accesibilidad, así como las excepciones por pantalla que establezca en `design-system/ideario/pages/`. Las menciones anteriores a paletas en `app.js` y a fondos independientes describen versiones previas. El catálogo actual reside en `theme.js` y el fondo vigente es Bento.

## 3. Color, identidad y preferencias

La **paleta de marca** se llama Ideario (`nexo`). La **configuración inicial** usa Ideario (`nexo`), modo claro, acento automático unificado, fondo Bento y neón desactivado. La selección guardada tiene prioridad. Conserva Lima (`graphiteLime`) y todas las combinaciones anteriores. Los códigos siguientes documentan el catálogo y solo se definen en la capa de tema.

| Posición de color | Lima | Ideario |
| --- | --- | --- |
| `gold` | `#BEFA23` | `#FFC800` |
| `sky` | `#7FC6FF` | `#86D2DB` |
| `green` | `#42DCA0` | `#3FF18B` |
| `red` | `#FF7967` | `#FF240E` |
| `cyan` | `#49E2DA` | `#00E8FC` |
| `pink` | `#FD80B4` | `#FF3E96` |
| `purple` | `#BCA0FF` | `#752A9E` |
| `orchid` | `#FFB052` | `#D890D3` |
| `cream` | `#F8ECAE` | `#FFEDE6` |

Las posiciones identifican funciones dentro del catálogo. Por ejemplo, `gold` corresponde al verde lima en Lima. Conserva el logotipo multicolor, el icono «Id», las imágenes de marca y las personalidades de Ario.

**Catálogo de 49 paletas.** Conserva nombres, claves, valores, orden del selector, escalas generadas y equivalencias de preferencias anteriores. Consulta los valores completos en `appearancePalettes`.

| Familia | Opciones |
| --- | --- |
| Ideario · 6 | Océano, Orquídea, Terracota, Bosque, Lima, Ideario |
| Escalas de color · 13 | Amapola, Cereza, Violeta, Púrpura, Azul Crayola, Azul celeste, Gris acero, Turquesa, Amazonita, Arlequín, Amarillo cromo, Naranja intenso, Castaño |
| Combinaciones · 18 | Granate, Tropical, Sorbete, Peonía, Arcilla, Esmeralda, Ocre, Tinta y rojo, Costa, Glaciar, Laguna, Iris, Coral, Hielo, Ópalo, Caramelo, Espectro, Espectro pastel |
| Teamwork · 12 | Rosa Teamwork, Pizarra Teamwork, Morado, Índigo, Azul, Verde azulado, Verde, Amarillo, Naranja, Rojo, Marrón, Neutros |

### Identidad y aplicación

La preferencia retirada `electric` se resuelve como `nexo`. Conserva el modo, el acento personalizado y las demás preferencias. En Apariencia → Acabado, Grafito (`graphite`, predeterminado) usa superficies neutras y Tinta (`ink`) extiende el matiz de la paleta al fondo, tarjetas y controles. La selección se guarda por navegador en el campo `finish` de `nexo-appearance` y se aplica mediante `data-finish` en el espacio de trabajo y el portal de clientes. Conserva la paleta y el modo al cambiar de acabado.

Usa `--ds-canvas` para el lienzo, `--b-card` para tarjetas, `--b-raised` para interiores y `--ds-feature` para superficies destacadas. Conserva la geometría al cambiar de tema. Reserva el acento sólido para acciones, selecciones e indicadores.

Usa `--ds-display` (Regards Regular) en títulos de página, sección, tarjeta y diálogo, `--ds-heading` (Manrope semibold) en indicadores y `--ds-body` (DM Sans) en contenido y controles. Reutiliza `--ds-widget` (24 px), `--ds-panel` (16 px), `--ds-pill` y `--ds-touch` (44 px). En Inicio conserva los cinco filtros de Agenda en una fila en celular, la tarjeta de avance en `--ds-feature` con el anillo en `--plot-primary`, sus tres filtros y el panel de Ario con acción en `--ds-action` y texto en `--ds-action-ink`. Los meses ofrecen el recuento al enfocar, tocar o pasar el puntero.

### Claro, oscuro y sistema

Bases compartidas por las 49 paletas

| Base antes de aplicar el matiz | Claro | Oscuro |
| --- | --- | --- |
| Lienzo | `#F4F4F2` | `#0B0B0B` |
| Tarjeta | `#FFFFFF` | `#151515` |
| Superficie interior | `#F2F2F0` | `#1F1F1F` |
| Texto principal | `#111111` | `#F3F3F1` |
| Texto secundario | `#545650` | `#BCBDBA` |

El modo **Sistema** sigue `prefers-color-scheme`, incluidos los cambios durante la sesión. El tema combina la base con el matiz de la colección y el acento activo. La tarjeta recibe un matiz más sutil que su superficie interior. Mantén las capas diferenciadas y legibles en ambos modos.

Apariencia guarda la configuración en `nexo-appearance`. Conserva el acento unificado, por sección, de paleta o personalizado y la opción de tonos neón. Las etiquetas personalizadas por el equipo conservan prioridad. En estados y formatos usa fondo profundo, contorno cromático interior de 1 px y texto claro en ambos modos. Con el acento unificado, mezcla 80 % de acento y 20 % de categoría para las etiquetas sin color personalizado. Un cambio de tema actualiza toda la interfaz sin mover elementos, cambiar dimensiones, reiniciar formularios o modificar datos.

## 4. Design Tokens

Usa las variables del contexto del componente. El tema calcula los colores de contraste. Si falta un rol reutilizable, defínelo en la capa compartida y documenta su función. Evita copiar estilos calculados de una captura.

| Uso | Variables |
| --- | --- |
| Fondo, navegación, tarjeta y capa interior | `--canvas`, `--chrome`, `--surface`, `--raised`, `--inset` |
| Texto, separación y borde | `--ink`, `--muted`, `--line`, `--panel-edge` |
| Acción principal y contenido sobre ella | `--accent` con `--on-accent` |
| Acento legible sobre superficie neutra, foco | `--accent-ink`, `--focus-ring` |
| Selección, fondos suaves y paneles relacionados | `--b-active` con `--b-on-active`, `--accent-soft`, `--panel-secondary`, `--panel-tertiary` |
| Entrada de datos y menús | `--field-surface`, `--field-line`, `--menu-shadow` |
| Éxito, advertencia, error e información | `--positive`, `--warning`, `--danger`, `--info` y sus fondos terminados en `-bg` |
| Finalización y etiquetas | `--completed-paper`, `--completed-ink`, `--task-pill-fill`, `--task-pill-ink` |
| Superposición y separador | `--ds-overlay` y `--ds-divider` |
| Interacción y selección | `--ds-hover`, `--ds-selection`, `--ds-inverse` con `--ds-on-inverse` |
| Revisión, confirmación y peligro | `--ds-review` con `--ds-review-ink`, `--ds-positive` con `--ds-positive-bg`, `--ds-critical` con `--ds-critical-bg` |
| Series y pista | `--plot-primary`, `--series-plan`, `--series-done`, `--b-track` |

Para un color secundario, empareja fondo y texto de la misma posición, por ejemplo `--palette-sky` con `--on-palette-sky`. Usa `--palette-sky-ink` para texto de ese tono sobre fondo neutro y `--plot-sky` para datos. En una tarjeta destacada aplica `--on-accent` también a los iconos, subtítulos y cifras. Evita asumir que el texto será negro.

## 5. Tipografía, geometría y ritmo

- **Fuentes locales.** Regards Regular para títulos, Manrope para indicadores y DM Sans para lectura y controles. Las tres se sirven en WOFF2 con `font-display: swap` y respaldo `system-ui, sans-serif`.
- **Jerarquía.** Usa `--ds-title` para el título de pantalla (24–38 px), `--ds-subtitle` para el título de módulo (16–19 px) y `--ds-label` para las etiquetas (13 px). Cuerpo de 14–16 px e interlineado de 1,4–1,6. Metadatos de 12–13 px. Reserva 11 px para etiquetas breves.
- **Cifras.** Usa `font-variant-numeric: tabular-nums` en fechas, tablas y métricas. Indicador principal de 34–48 px, secundarios de 24–30 px, peso 400 e interlineado 1. Mantén las unidades y el denominador próximos y en menor tamaño.
- **Espacio.** La escala `--ds-1`, `--ds-2`, `--ds-3`, `--ds-4`, `--ds-5`, `--ds-6`, `--ds-8` corresponde a 4, 8, 12, 16, 20, 24 y 32 px. Usa 4–8 px entre icono y etiqueta, 12–16 px entre grupos y 16–24 px de relleno en tarjetas. En contenedores fluidos usa `--ds-gap` (10–16 px) y `--ds-pad` (14–22 px).
- **Forma.** Tarjetas principales de 24 px de radio como referencia, dentro de 20–28 px. Respeta las variantes compactas del componente. Interiores de 12–18 px y píldoras de 999 px. Usa `--ds-card-radius`, `--r-card`, `--r-inner` y `--r-control` según el contexto. Borde fino de 1 px cuando ayude a separar.

## 6. Componentes y estados

| Componente | Composición y comportamiento |
| --- | --- |
| Tarjeta de indicador | Etiqueta con icono, cifra y contexto temporal o total. Destaca el primer indicador del grupo. En los demás usa fondo neutro y color secundario en el indicador. |
| Agenda y filas de tareas | Marca o avatar, título, responsables, fecha y estado. Conserva «Abrir», la aprobación y las acciones existentes. Al expandir, agrupa contenido, estado y fechas, observaciones y finalmente recursos y enlaces. |
| Aprobación | Muestra una marca de verificación y conserva el botón de aprobación donde exista. Por pedido expreso, la fila aprobada se tiñe con el acento (16 % en la lista, 12 % en tablas y Agenda) y el botón «Aprobado» queda en acento sólido. Al aprobar, un destello recorre la fila y la marca aparece con un salto breve (`celebrateApproval`); se omite con movimiento reducido. |
| Tarea completada | Aplica `.is-completed` solo con `status === 'done'` o `stage === 'done'` en el portal. Usa fondo atenuado, título tachado y etiquetas discretas. Conserva el contraste de las acciones y del detalle editable. La aprobación y la publicación son independientes. |
| Tablas y calendario | Encabezados suaves, columnas estables y divisores finos. Conserva el valor completo al abrir el detalle. Distingue hoy, selección, entrega, publicación, festivo y vencimiento con texto, icono o forma además del color. |
| Marcas, proyectos y equipo | Identidad y nombre primero, métricas comparables después, progreso y próxima acción al final. En el listado la portada ocupa la franja superior. En el tablero, por boceto aprobado, el perfil va en una tarjeta cuadrada a la izquierda y la portada llena la tarjeta de la derecha, con el nombre arriba a la izquierda y las estadísticas abajo a la derecha sobre vidrio sutil (`--glass`, por pedido expreso), sólido en modo ligero. En celular el nombre y las estadísticas pasan debajo. Los datos mantienen el fondo del tema. «Portada» es el acento inicial. Usa el color dominante de la portada, luego el logotipo y por último el tono asignado. «Mi tema» y «Propio» se eligen por marca en Apariencia y se guardan en este navegador. Al salir se recupera el acento global. |
| Cronograma | En `.metric-tile`, coloca la etiqueta encima del dato. La cifra y el anillo comparten la segunda fila. Conserva la escala de actividad semanal, el día seleccionado y las cantidades legibles con teclado, puntero y tacto. |
| Clientes | Comparte `.client-plan` entre la cuenta y el enlace público. Destaca la marca en la cabecera. Agrupa selector de vista, filtros y avance. En la lista, distingue el detalle abierto con un borde y una acción de cierre en contraste. Mantén los comentarios compartidos separados de las observaciones internas. |
| Formularios y modales | Título, cierre accesible, etiquetas persistentes, controles agrupados y pie de acciones. En creación de tareas conserva la marca al principio. Permite desplazar el cuerpo con el teclado abierto. Mantén visibles los errores junto al campo. |
| Avisos y comentarios | Agrupa avisos por fecha. Distingue categoría, hora, objeto y acción «Ver». Mantén el destino exacto del aviso. Separa las observaciones internas de las que puede ver el cliente. |
| Vacío, carga y error | Explica el estado y ofrece el siguiente paso permitido. Conserva el espacio durante la carga. Evita envíos duplicados. Si falla el guardado, comunica el fallo y facilita la recuperación sin perder el borrador. |

### Botones, iconos y selectores

- Usa `.btn.primary` para la acción principal y `.btn` para las secundarias. Para eliminar, usa el tratamiento de peligro y un verbo explícito. Los filtros son píldoras con selección perceptible.
- Reutiliza `menuIcon()` e `iconShapes`. SVG de 24 × 24 unidades, trazo 1,85, extremos y uniones redondeados, `currentColor`. Usa `--icon-sm` de 16 px junto a texto y `--icon-md` de 18 px en acciones de solo icono. Da un nombre accesible al botón y oculta el dibujo decorativo al lector de pantalla.
- Diferencia reposo, puntero encima, foco visible, pulsación, selección y deshabilitado. Usa `aria-current` para navegación, `aria-pressed` para alternancias y `aria-expanded` para desplegables. No dependas de pasar el puntero para descubrir una acción.
- Conserva el control de formulario original y su validación. Reutiliza los menús compartidos, la navegación con flechas, el cierre con Escape y la devolución del foco. Evita desplegables que queden fuera de la pantalla.

### Gráficas e indicadores

Mantén los cálculos, escalas, valores y filtros originales. Usa barras sólidas de extremos redondeados, líneas limpias y anillos de progreso con la cifra legible. En el resumen de Inicio, compara las dos series mensuales con columnas redondeadas sobre una escala común. Las barras horizontales de estado conservan el filtro y muestran cero sin relleno. En entregas mensuales, identifica programadas y completadas con la misma pareja de colores en leyenda y gráfica. En el resumen usa los cinco tonos de `--summary-*` derivados de la paleta activa para los estados, anillos y series. Distingue completadas por el color de su leyenda. En las demás vistas, para estados usa las variantes `--plot-*` y `--timeline-*` de `todo`, `doing`, `review`, `done` y `late`.

Muestra unidad, periodo y valor exacto. Un dato ausente se distingue de cero. Ofrece la información de las ayudas emergentes también al enfocar y al tocar. Si la cifra ya figura en texto, marca el anillo decorativo con `aria-hidden="true"`.

## 7. Adaptación, accesibilidad y movimiento

| Contexto | Comportamiento esperado |
| --- | --- |
| Celular, hasta 700 px | Margen habitual de 16 px. Apila los interiores y conserva el orden de lectura. Mantén Inicio, Marcas, Calendario, Cronograma y Más en la navegación inferior. Respeta las áreas seguras. |
| Tablet y anchos intermedios | Margen de referencia de 20 px. Ajusta columnas y etiquetas según el contenido. Conserva los puntos de quiebre propios de cada vista. |
| Escritorio amplio, desde 1280 px con pestañas | Márgenes de 32 px y contenido a todo el ancho de la pantalla, sin tope. Las tarjetas y tablas se reparten el espacio. Mantén la navegación superior y las acciones de cuenta existentes. |

Evita el desplazamiento horizontal de la página. Una tabla ancha puede desplazarse dentro de su contenedor. Mantén el foco y el orden de teclado al adaptar el diseño. Permite nombres largos y enlaces sin deformar las tarjetas.

- **Contraste.** Objetivo mínimo de 4,5:1 para texto y 3:1 para indicadores y límites necesarios para reconocer un control. Comprueba los colores finales sobre el fondo real.
- **Toque.** Objetivos de al menos 44 × 44 px en celular, separados 8 px. En escritorio usa controles de 40 px o compactos de 36 px y conserva el mínimo web de 24 × 24 px. Entradas táctiles de 16 px para evitar el zoom de iOS.
- **Movimiento.** Transiciones de 120–250 ms mediante transformación u opacidad. Respeta `prefers-reduced-motion` y el modo ligero. Pausa las animaciones de Ario fuera de pantalla.

## 8. Restricciones y revisión antes de entregar

La excepción aprobada es Aurora (`aurora`), un acabado opcional con degradado de la paleta en tarjetas destacadas. El lienzo conserva un fondo sólido. En Inicio, el panel completo de Ario comparte el efecto y usa el contraste de la paleta en sus controles. En Cronograma destaca el total de tareas y en Proyectos el total de proyectos. Las barras continuas muestran la actividad diaria y las etiquetas distinguen entrega, publicación y vencimiento. Respeta movimiento reducido y modo ligero.

Evita otros degradados, brillos, sombras pesadas, fondos decorativos que dificulten la lectura, emojis como iconos de interfaz ni colores fijos en componentes. Limita el vidrio sutil a las superposiciones existentes sobre portadas y desactívalo en modo ligero. Conserva la geometría al cambiar de tema.

Un cambio visual conserva módulos, orden, rutas, permisos, integraciones, formularios y lógica de negocio. No sustituyas datos reales por ejemplos ni elimines controles para ganar espacio. Para un rediseño integral, registra el estado inicial, presenta el alcance y los archivos previstos, trabaja en una rama independiente y valida una pantalla piloto antes de extender el cambio. Publica o fusiona únicamente con autorización.

- [ ] Comparar el antes y el después. Verificar acciones, teclado, foco, cierre, guardado y estados vacío, carga, error y éxito.
- [ ] Revisar claro, oscuro y sistema, el acento personalizado y la persistencia al recargar. Si cambia el sistema global, comprobar las 49 paletas en claro y oscuro en escritorio y celular.
- [ ] Probar a 375, 768, 1024 y 1440 px, también en horizontal. Revisar áreas seguras, textos largos, teclado virtual y menús cerca de los bordes.
- [ ] Comprobar las vistas de equipo y clientes afectadas, sin exponer controles ni datos internos.
- [ ] Ejecutar las pruebas aplicables de [MASTER.md](design-system/ideario/MASTER.md) y la suite del repositorio con `node --test test/*.test.mjs`. Registrar alcance, resultados y limitaciones.

### Inicio · concepto C

La cabecera de Inicio usa un fondo liso sin figuras. El saludo y la fecha conservan el contraste del acento. En Grafito el lienzo es neutro en todas las secciones. La Agenda usa filtros redondeados y divisores finos. Los indicadores usan el color sólido de cada estado con su texto de contraste. El acento identifica los totales y el anillo de avance. Aurora conserva sus superficies especiales. Las etiquetas de tareas conservan su diseño y sus colores personalizados.

En Inicio, el fondo cambia suavemente entre el acento y un segundo tono de la paleta activa. Con movimiento reducido se omite y en modo ligero se reproduce una vez. Ario aparece directamente sobre su tarjeta, sin círculo de fondo.

### Fechas especiales de Colombia

En el espacio del equipo, la opción de decoración en Apariencia se guarda por navegador. La fecha de Bogotá activa un cambio cromático suave en la cabecera de julio, agosto, septiembre, octubre y diciembre. Los tonos proceden de la paleta activa. Las fechas especiales cambian el matiz sin añadir símbolos ni desplazar el contenido. En diciembre se mantienen la nieve y el gorro de Ario clásico. Los SVG decorativos no reciben eventos ni se anuncian al lector de pantalla. En modo ligero o con movimiento reducido, la luz y la nieve permanecen estáticas.

### Interacción y profundidad

Los bordes internos de las tarjetas usan `--ds-edge` y la selección usa `--ds-keyline`. Las sombras comparten `--ds-depth`. Los filtros de Agenda comparten una franja. La selección usa la superficie inversa y el contador usa el acento. Las iniciales de cada marca conservan su tono de paleta. En Grafito y Tinta, Ario usa el color cielo de la paleta y su color de contraste. El calendario semanal y diario comparte un fondo continuo y destaca la fecha actual con el acento.

Los botones responden en 80 ms y vuelven en 200 ms con `--ds-release`. Las tarjetas mantienen su posición al pasar el cursor. Al navegar, las cifras, los anillos y las barras entran en 240 ms cuando su panel se hace visible. Las cifras mantienen su valor y ancho reales. El modo ligero y la preferencia de movimiento reducido omiten estas entradas.

En Marcas, los accesos y las fechas del directorio usan el tono de la marca y su color de texto asociado. El anillo y la barra comparten el tono de gráfico de esa misma paleta. Dentro del tablero, el mes abierto y los filtros usan el acento activo. El orden inicial no se destaca como filtro. Al expandir la portada se animan las cifras y el progreso. El cambio entre Lista y Tabla conserva la cabecera en su sitio.

En Inicio, la Agenda sigue el modo: hoja clara en claro y tarjeta oscura en oscuro, por pedido expreso. La barra inferior agrupa el acceso a Calendario y la paginación. El panel conserva la columna existente en escritorio y se adapta al ancho disponible en móvil. Las etiquetas mantienen los colores del espacio de trabajo.

En Inicio, el logo, la navegación y el saludo comparten un único fondo cromático con margen exterior de 6 a 10 px. Al desplazar la página, la barra superior recupera el fondo del tema para mantener la lectura sobre el contenido. El panel se adapta a la altura real de la navegación y a los márgenes de seguridad del dispositivo.

En Calendario, Festivo y Fecha especial usan `--holiday` y `--observance` con sus variantes `--on-*` y `--*-ink`. `theme.js` elige el primer tono de `calendarTones` que se distingue del acento activo, por pedido expreso de que estas fechas no se confundan con otros eventos en ninguna paleta. El lateral son dos tarjetas independientes.

En Cronograma, el selector muestra el nombre completo de cada marca con su tono. El avance de la marca y las filas de Proyectos usan `--brand-plot`. Las columnas del tablero distinguen el estado también por la forma del símbolo. La lista de Proyectos separa las filas con líneas finas. En Equipo, el tono de la persona va en el aro de la foto y las cifras y los botones se alinean entre tarjetas.

Por pedido expreso, ninguna tarjeta, fila o nombre lleva una franja de color al costado. Para puntero y foco usa `--ds-keyline` o `--ds-hover`. Los anillos miden su trazo en unidades del dibujo: `vector-effect:non-scaling-stroke` desajusta el arco respecto del porcentaje.

La nieve de diciembre se dibuja con `drawSnow()` según el tamaño real del banner. Cubre desde la navegación hasta el borde inferior y se recalcula al cambiar el tamaño de la ventana.

En la cabecera del tablero, la barra y el anillo de avance se tiñen con el acento de la marca, tomado de su portada, por pedido expreso. En claro se oscurece el mismo matiz para mantener el contraste sobre el vidrio.
