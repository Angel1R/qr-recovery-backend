const Request = require("../models/Request");
const crypto = require("crypto");

// Expresiones regulares para validación estricta en el servidor
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const soloNumerosRegex = /^\d+$/;

const crearSolicitud = async (req, res) => {
    try {
        const { correo, telefono } = req.body;

        // 1. Validación preventiva global (Evitar campos vacíos)
        if (!correo && !telefono) {
            return res.status(400).json({ mensaje: "Debe proporcionar al menos un método de recuperación." });
        }

        const filtrosUsuario = [];

        // 2. Validar formato de Correo e integrarlo al filtro
        if (correo && correo.trim() !== "") {
            if (!emailRegex.test(correo.trim())) {
                return res.status(400).json({ mensaje: "Formato de correo inválido enviado al servidor." });
            }
            filtrosUsuario.push({ correo: correo.trim() });
        }

        // 3. Validar formato de Teléfono e integrarlo al filtro
        if (telefono && telefono.trim() !== "") {
            const telefonoLimpio = telefono.replace('+', '').trim(); 
            if (!soloNumerosRegex.test(telefonoLimpio)) {
                return res.status(400).json({ mensaje: "El número telefónico contiene caracteres ilegales." });
            }
            filtrosUsuario.push({ telefono: telefono.trim() });
        }

        // 4. Auto-cancelación de solicitudes pendientes previas del mismo usuario
        if (filtrosUsuario.length > 0) {
            await Request.updateMany(
                {
                    status: "Pendiente",
                    $or: filtrosUsuario
                },
                { 
                    $set: { status: "Cancelado" } 
                }
            );
        }

        // 5. Configurar el tiempo de expiración (CORREGIDO: 1000 ms = 1 segundo)
        const minutosDeVida = 2;
        const tiempoExpiracion = new Date(Date.now() + minutosDeVida * 60 * 1000); 

        // 6. Registrar la nueva solicitud limpia con su fecha de caducidad
        const nuevaSolicitud = new Request({
            correo: correo ? correo.trim() : undefined,
            telefono: telefono ? telefono.trim() : undefined,
            qrId: crypto.randomUUID(),
            expiresAt: tiempoExpiracion 
        });

        await nuevaSolicitud.save();
        res.status(201).json(nuevaSolicitud);

    } catch (error) {
        res.status(500).json({
            mensaje: "Error interno del servidor: " + error.message
        });
    }
}

const obtenerSolicitudes = async (req, res) => {
    try {
        const ahora = new Date();

        // CONTROL AUTOMÁTICO DE EXPIRACIÓN:
        // Busca registros pendientes cuya fecha de expiración sea menor a 'ahora'
        await Request.updateMany(
            { status: "Pendiente", expiresAt: { $lt: ahora } },
            { $set: { status: "Cancelado" } }
        );

        const solicitudes = await Request.find().sort({ createdAt: -1 });
        res.json(solicitudes);
    } catch (error) {
        res.status(500).json({ mensaje: error.message });
    }
}

const cancelarSolicitud = async (req, res) => {
    try {
        // 🔥 SOLUCIÓN AL ERROR 500: Usamos findByIdAndUpdate para saltarnos la 
        // validación estricta de documentos antiguos que no tienen 'expiresAt'.
        const solicitud = await Request.findByIdAndUpdate(
            req.params.id,
            { $set: { status: "Cancelado" } },
            { new: true } // Retorna el objeto ya modificado
        );

        if (!solicitud) {
            return res.status(404).json({ mensaje: "No encontrada" });
        }

        res.json(solicitud);

    } catch (error) {
        res.status(500).json({ mensaje: error.message });
    }
}

// 1. EL MÓVIL LLAMA A ESTA FUNCIÓN AL ESCANEAR
const registrarPinMovil = async (req, res) => {
    try {
        const { qrId, pin } = req.body;

        const solicitud = await Request.findOne({
            qrId: qrId,
            status: "Pendiente",
            expiresAt: { $gt: new Date() }
        });

        if (!solicitud) {
            return res.status(400).json({ mensaje: "El QR no existe o ya expiró." });
        }

        solicitud.pin = pin;
        solicitud.status = "Escaneado"; // <-- ESTADO INTERMEDIO
        await solicitud.save();

        res.json({ mensaje: "PIN registrado. Esperando verificación en Web.", solicitud });
    } catch (error) {
        res.status(500).json({ mensaje: error.message });
    }
};

// 2. LA WEB LLAMA A ESTA FUNCIÓN AL ESCRIBIR EL PIN
const aprobarSolicitud = async (req, res) => {
    try {
        const { qrId, pin } = req.body;

        const solicitud = await Request.findOne({
            qrId: qrId,
            status: "Escaneado", // <-- Solo procesa si ya fue escaneado
            expiresAt: { $gt: new Date() }
        });

        if (!solicitud) {
            return res.status(400).json({ mensaje: "La solicitud expiró o requiere ser escaneada de nuevo." });
        }

        // Validación estricta del PIN en el servidor
        if (solicitud.pin !== pin) {
            return res.status(400).json({ mensaje: "El PIN de seguridad es incorrecto." });
        }

        solicitud.status = "Aprobado"; // <-- AQUÍ SÍ SE APRUEBA EL ACCESO
        await solicitud.save();

        res.json({ mensaje: "Autenticación exitosa", solicitud });
    } catch (error) {
        res.status(500).json({ mensaje: error.message });
    }
};

module.exports = {
    crearSolicitud,
    obtenerSolicitudes,
    cancelarSolicitud,
    aprobarSolicitud,
    registrarPinMovil
};