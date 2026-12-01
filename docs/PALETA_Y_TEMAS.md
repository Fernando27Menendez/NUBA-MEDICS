> **Actualización 23/10/2026:** el código actual usa el modelo en español. Para nombres vigentes, migración y validación, consulta [Modelo en español](MODELO_EN_ESPANOL.md). Las referencias técnicas anteriores de este documento describen el historial o planes previos; no ejecutes SQL antiguo contra el esquema traducido.

# Reservania: paleta y temas

Fuente de implementación: `src/app/globals.css`, variables de `:root` y
`:root[data-theme='dark']`. Sustituye la paleta morada previa para la interfaz.

## Referencia del usuario

| Color | HEX | RGB | Uso |
|---|---|---|---|
| Amarillo cálido | #FED24F | 254, 210, 79 | Acentos y atención en oscuro |
| Amarillo limón | #FFF449 | 255, 244, 73 | Reservado para detalles pequeños |
| Lima | #B2D959 | 178, 217, 89 | Acción principal en oscuro |
| Verde hoja | #7EC151 | 126, 193, 81 | Color de marca de referencia |

Los tonos originales no son adecuados para texto pequeño sobre blanco. Por eso
la interfaz clara emplea una variante verde profunda para botones y enlaces.
No es necesario usar los cuatro colores en todas las pantallas.

## Roles implementados

| Rol | Claro | Oscuro |
|---|---|---|
| Fondo | #F7F8EF | #141A12 |
| Tarjetas/formularios | #FFFFFF | #1E271A |
| Superficie secundaria | #EEF2E4 | #293322 |
| Texto principal | #202B1C | #EEF3E6 |
| Texto secundario | #606C57 | #B2BDA7 |
| Acción principal | #36651F | #B2D959 |
| Texto de acción | #FFFFFF | #19220F |

Libre sigue siendo verde; pendiente de adelanto amarillo; ocupado rojo.
Los estados conservan etiquetas, además del color. La elección de tema no cambia
reservas, precios, plazos ni permisos.

## Cambio de tema

Control global Claro/Oscuro; guarda la elección en `localStorage` bajo
`reservania-theme`. Sin elección previa adopta la preferencia del sistema al
montar el componente. Se sincroniza entre pestañas. Si el almacenamiento está
bloqueado, el cambio sigue funcionando en la página actual.

La transición es un barrido lateral curvo de 550 ms, inspirado en la referencia
estática de «Fluir», no una reproducción exacta de la animación de Canva.
Usa View Transitions cuando está disponible; en otros navegadores cambia directamente.
Con movimiento reducido no se anima. La preferencia guardada se aplica al montar;
puede verse brevemente el tema claro durante la carga inicial.

## Referencias y criterio

- Material Design 3, roles de color: https://m3.material.io/styles/color/the-color-system
- W3C, contraste de texto: https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html
- W3C, movimiento por interacción: https://www.w3.org/WAI/WCAG21/Understanding/animation-from-interactions.html

Objetivo: texto normal con contraste mínimo 4.5:1 y estados distinguibles por texto.
Estas referencias son guías, no una puntuación de aceptación de Reservania.
Los 886 votos de la captura indican popularidad de esa paleta, no una prueba de
usabilidad. Pendiente validar preferencia y comprensión con usuarios del negocio.
