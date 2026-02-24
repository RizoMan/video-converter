# Convertidor TS a MP4

Aplicación standalone para convertir archivos .ts (Transport Stream) a formato MP4.

## Características

- Interfaz gráfica moderna y fácil de usar
- Conversión local sin necesidad de conexión a internet
- Drag & drop para archivos
- Funciona como aplicación de escritorio (Electron)
- También disponible como servidor web

## Requisitos Previos

- Node.js (v14 o superior)
- FFmpeg instalado en el sistema

### Instalación de FFmpeg

**Windows:**
```bash
# Usando Chocolatey
choco install ffmpeg

# O descarga desde: https://ffmpeg.org/download.html
```

**macOS:**
```bash
brew install ffmpeg
```

**Linux:**
```bash
sudo apt-get install ffmpeg
```

## Instalación

```bash
npm install
```

## Uso

### Modo Electron (Aplicación de Escritorio)

```bash
npm run electron
```

### Modo Servidor Web

```bash
npm start
```

Luego abre tu navegador en `http://localhost:3000`

## Construcción de Ejecutables

### Windows

```bash
npm run build:win
```

Genera instalador NSIS y versión portable en la carpeta `dist/`

### macOS

```bash
npm run build:mac
```

Genera archivo DMG en la carpeta `dist/`

### Linux

```bash
npm run build:linux
```

Genera AppImage y paquete DEB en la carpeta `dist/`

### Todas las plataformas

```bash
npm run build
```

## Estructura del Proyecto

```
video-converter/
├── main.js           # Proceso principal de Electron
├── preload.js        # Script de precarga para seguridad
├── index.js          # Servidor Express (modo web)
├── public/           # Interfaz de usuario
│   └── index.html
├── uploads/          # Archivos temporales de entrada
├── downloads/        # Archivos convertidos
└── assets/           # Iconos de la aplicación
```

## Notas

- Los archivos temporales se eliminan automáticamente después de la conversión
- La aplicación Electron inicia un servidor local en el puerto 3000
- Para iconos personalizados, coloca tus archivos en la carpeta `assets/`:
  - `icon.ico` para Windows
  - `icon.icns` para macOS
  - `icon.png` para Linux (512x512px recomendado)

## Licencia

ISC
