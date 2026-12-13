# Monetra

Aplicación web de finanzas personales con almacenamiento local. Esta versión **no utiliza Supabase, Firebase, cuentas, ni ningún backend**.

## Ejecutar en tu computadora

1. Instala Node.js (versión LTS).
2. Descomprime el proyecto y abre una terminal en esa carpeta.
3. Ejecuta:

```bash
npm install
npm run dev
```

4. Abre la dirección local que Vite muestre en la terminal.

## Publicar en Netlify

1. Sube estos archivos a un repositorio de GitHub.
2. En Netlify, importa ese repositorio.
3. Configura:
   - Build command: `npm run build`
   - Publish directory: `dist`
4. Despliega. No necesitas variables de entorno ni conectar una base de datos.

## Cómo se guardan los datos

Los movimientos y preferencias se guardan en `localStorage` del navegador. Eso significa:
- No necesitas registrarte ni iniciar sesión.
- Los datos no se envían a un servidor.
- Los datos no se sincronizan entre dispositivos o navegadores.
- Si borras los datos del sitio o cambias de navegador/dispositivo, puedes perderlos.
- Usa **Personalización → Exportar respaldo** para descargar una copia JSON y **Importar respaldo** para restaurarla.

## Incluye

- Resumen de ingresos, gastos y balance.
- Registro, edición y eliminación de movimientos.
- Categorías, fechas y notas.
- Historial con búsqueda y filtros.
- Gráfico de actividad de seis meses.
- Personalización de color, moneda, nombre y widgets.
- Exportación e importación de respaldos.

## Estructura

```text
monetra/
├── index.html
├── package.json
├── netlify.toml
├── README.md
└── src/
    ├── main.jsx
    └── style.css
```
