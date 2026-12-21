---
name: Ideario
description: Espacio de trabajo para planificar entregas, revisar piezas y coordinar varias marcas.
colors:
  primary: "#FFC800"
  on-primary: "#000000"
  cielo: "#86D2DB"
  completada: "#3FF18B"
  vencida: "#FF240E"
  progreso: "#00E8FC"
  revision: "#FF3E96"
  pendiente: "#752A9E"
  orquidea: "#D890D3"
  crema: "#FFEDE6"
  papel: "#FFFFFF"
  tinta: "#111111"
  lienzo: "#F2F2F0"
  secundario: "#545650"
typography:
  titulo:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontWeight: 650
    lineHeight: 1.16
  subtitulo:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontWeight: 650
    lineHeight: 1.3
  cifra:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontWeight: 480
    letterSpacing: "-0.035em"
  etiqueta:
    fontFamily: "DM Sans, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.4
rounded:
  etiqueta: "8px"
  control: "12px"
  panel: "16px"
  tarjeta: "24px"
  capsula: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  xxl: "32px"
components:
  accion:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.capsula}"
  tarjeta:
    backgroundColor: "{colors.papel}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.tarjeta}"
  estado:
    rounded: "{rounded.etiqueta}"
    typography: "{typography.etiqueta}"
  filtro:
    rounded: "{rounded.control}"
    typography: "{typography.etiqueta}"
  avance:
    typography: "{typography.cifra}"
---
## Overview

Cada tarea debe poder leerse de un vistazo. Primero se identifica la pieza y su marca, después la fecha y el estado. La acción se mantiene junto al dato que modifica. En Inicio, la Agenda concentra el trabajo del día, Avance permite filtrar y Ario ofrece ayuda.

## Colors

La cabecera describe Ideario en modo claro como referencia para Stitch. En la app, `public/theme.js` calcula las 49 paletas y `public/controls.css` resuelve sus superficies. Usa `--b-card`, `--b-raised`, `--b-ink` y `--b-muted` en cada componente. Empareja `--accent` con `--on-accent`.

**Un color por significado.** Los estados toman el tono de `--timeline-*`. Un filtro de estado usa un fondo tintado y una cifra legible. Una etiqueta sólida conserva la tinta de contraste de su propio fondo. En Calendario y Cronograma, cielo identifica entregas y verde identifica publicaciones. El texto conserva el significado al cambiar de paleta.

## Typography

Manrope da jerarquía a títulos y cifras. DM Sans mantiene legibles las tareas y los controles. Usa `--ds-title` y `--ds-subtitle` para escalar los encabezados. Alinea cantidades con cifras tabulares. Mantén la unidad junto al valor y en un tamaño menor.

## Layout

Conserva el orden de las secciones y los anchos de columna. Los contenedores usan `--ds-pad` y `--ds-gap`. En móvil se conservan los cinco filtros y la navegación inferior. Prueba nombres largos y cifras de tres dígitos sin desplazar las acciones.

## Elevation & Depth

En oscuro, el lienzo es la capa más profunda. Los paneles se distinguen por luminosidad y los controles interiores suben un nivel. En claro, las tarjetas de papel se separan del lienzo neutro. Reserva las sombras para menús y superposiciones.

## Shapes

Las esquinas distinguen la escala del objeto. La tarjeta contiene paneles, los paneles contienen controles y las etiquetas usan el radio menor. Las barras terminan en curvas y los iconos mantienen trazos lineales.

## Components

- **Agenda.** La fecha de hoy usa una tinta de selección. La etiqueta de estado conserva su color sólido. La fila se reconoce por alineación y espacio.
- **Avance.** El anillo muestra el porcentaje real. Con cero, la pista queda vacía. Los tres filtros comparten los tonos del resumen y conservan texto, icono y cifra.
- **Marcas.** La portada se limita a la franja superior. El acento sigue la portada, el logotipo o el tono asignado. Respeta «Mi tema» y «Propio». Al salir se recupera el tema global.
- **Calendario y Cronograma.** Las fechas con actividad tienen fondo tonal. Selección, vencimiento y publicación conservan texto o icono. El día elegido actualiza la agenda.
- **Proyectos y Equipo.** Las cifras se alinean y la acción principal mantiene el color de la paleta. Conserva los permisos y las acciones por persona.
- **Ario.** Aurora anima solo las superficies destacadas. Mantén el texto en contraste durante toda la transición y detén el movimiento en modo ligero o con movimiento reducido.

## Do's and Don'ts

- Conserva foco visible, etiquetas de texto y objetivos táctiles de 44 px en móvil.
- Verifica la lectura de cada estado en claro, oscuro y con acento personalizado.
- Evita divisores decorativos entre tareas y colores fijos en componentes.
- No extiendas Aurora al fondo general ni a las filas completadas.
