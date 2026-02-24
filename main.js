const { app, BrowserWindow } = require('electron');
const path = require('path');
const express = require('express');
const multer = require('multer');
const ffmpeg = require('fluent-ffmpeg');
const fs = require('fs');

let mainWindow;
let server;
const activeJobs = new Map();

// Asegurar que las rutas sean absolutas
const rootDir = path.resolve(__dirname);
const uploadsDir = path.join(rootDir, 'uploads');
const downloadsDir = path.join(rootDir, 'downloads');

// Crear directorios con manejo de errores
[uploadsDir, downloadsDir].forEach(dir => {
    if (!fs.existsSync(dir)) {
        try {
            fs.mkdirSync(dir, { recursive: true });
            fs.chmodSync(dir, 0o777);
        } catch (err) {
            console.error(`Error al crear directorio ${dir}:`, err);
        }
    }
});

function createServer() {
    const expressApp = express();

    const storage = multer.diskStorage({
        destination: function (req, file, cb) {
            cb(null, uploadsDir);
        },
        filename: function (req, file, cb) {
            const safeName = file.originalname.replace(/[^a-zA-Z0-9.]/g, '_');
            cb(null, `${Date.now()}-${safeName}`);
        }
    });

    const upload = multer({ storage: storage }).single('file');

    expressApp.use(express.static('public'));
    expressApp.use('/downloads', express.static(downloadsDir));

    expressApp.get('/progress/:jobId', (req, res) => {
        const jobId = req.params.jobId;

        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        res.flushHeaders();

        const sendProgress = (progress) => {
            res.write(`data: ${JSON.stringify(progress)}\n\n`);
        };

        // If job already has progress, send it immediately
        if (activeJobs.has(jobId)) {
            const job = activeJobs.get(jobId);
            sendProgress({ ...job });

            if (job.status === 'completed' || job.status === 'error') {
                res.end();
                return;
            }
        }

        const interval = setInterval(() => {
            if (activeJobs.has(jobId)) {
                const job = activeJobs.get(jobId);
                sendProgress({ ...job });

                if (job.status === 'completed' || job.status === 'error') {
                    clearInterval(interval);
                    res.end();
                }
            }
        }, 500);

        req.on('close', () => {
            clearInterval(interval);
        });
    });

    expressApp.post('/convert', (req, res) => {
        upload(req, res, function (err) {
            if (err) {
                console.error('Error en la subida:', err);
                return res.status(400).json({ error: true, message: err.message });
            }

            if (!req.file) {
                return res.status(400).json({ error: true, message: 'No se recibió ningún archivo' });
            }

            const inputPath = path.join(uploadsDir, req.file.filename);
            const outputFileName = `${Date.now()}_output.mp4`;
            const outputPath = path.join(downloadsDir, outputFileName);
            const jobId = Date.now().toString();

            activeJobs.set(jobId, { percent: 0, status: 'processing' });

            console.log('Rutas:', {
                input: inputPath,
                output: outputPath
            });

            try {
                fs.accessSync(uploadsDir, fs.constants.W_OK);
                fs.accessSync(downloadsDir, fs.constants.W_OK);
            } catch (err) {
                console.error('Error de permisos:', err);
                return res.status(500).json({
                    error: true,
                    message: 'Error de permisos en los directorios'
                });
            }

            const command = ffmpeg(inputPath)
                .outputOptions([
                    '-y',
                    '-c:v copy',
                    '-c:a aac',
                    '-b:a 192k',
                    '-strict experimental'
                ])
                .on('start', function (commandLine) {
                    console.log('Comando FFmpeg:', commandLine);
                })
                .on('progress', function (progress) {
                    console.log('Progreso:', progress.percent);
                    if (activeJobs.has(jobId)) {
                        activeJobs.get(jobId).percent = progress.percent;
                    }
                })
                .on('error', function (err, stdout, stderr) {
                    console.error('Error FFmpeg:', err.message);
                    console.error('stderr:', stderr);

                    try {
                        fs.unlinkSync(inputPath);
                    } catch (e) {
                        console.error('Error al eliminar archivo de entrada:', e);
                    }

                    if (activeJobs.has(jobId)) {
                        activeJobs.get(jobId).status = 'error';
                        activeJobs.get(jobId).message = err.message;
                    }
                })
                .on('end', function () {
                    console.log('Conversión completada');
                    if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) {
                        try {
                            fs.unlinkSync(inputPath);
                        } catch (e) {
                            console.error('Error al eliminar archivo de entrada:', e);
                        }

                        if (activeJobs.has(jobId)) {
                            activeJobs.get(jobId).status = 'completed';
                            activeJobs.get(jobId).percent = 100;
                            activeJobs.get(jobId).outputFile = `/downloads/${outputFileName}`;
                        }
                    } else {
                        if (activeJobs.has(jobId)) {
                            activeJobs.get(jobId).status = 'error';
                            activeJobs.get(jobId).message = 'El archivo de salida no se generó correctamente';
                        }
                    }

                    // Limpieza: eliminar el trabajo después de 5 minutos
                    setTimeout(() => {
                        activeJobs.delete(jobId);
                    }, 300000);
                });

            try {
                command.save(outputPath);
                res.json({
                    success: true,
                    jobId: jobId
                });
            } catch (error) {
                console.error('Error al iniciar FFmpeg:', error);
                res.status(500).json({
                    error: true,
                    message: 'Error al iniciar la conversión'
                });
            }
        });
    });

    const PORT = 3000;
    server = expressApp.listen(PORT, () => {
        console.log(`Servidor corriendo en http://localhost:${PORT}`);
        console.log('Directorios:');
        console.log('- Uploads:', uploadsDir);
        console.log('- Downloads:', downloadsDir);
    });

    return PORT;
}

function createWindow() {
    const PORT = createServer();

    mainWindow = new BrowserWindow({
        width: 900,
        height: 700,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js')
        },
        icon: path.join(__dirname, 'assets', 'icon.png'),
        autoHideMenuBar: true,
        title: 'Convertidor TS a MP4'
    });

    mainWindow.loadURL(`http://localhost:${PORT}`);

    // Abrir DevTools en desarrollo (comentar en producción)
    // mainWindow.webContents.openDevTools();

    mainWindow.on('closed', function () {
        mainWindow = null;
    });
}

app.whenReady().then(() => {
    createWindow();

    app.on('activate', function () {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

app.on('window-all-closed', function () {
    if (server) {
        server.close();
    }
    if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
    if (server) {
        server.close();
    }
});
