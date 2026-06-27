const mongoose = require("mongoose");

const requestSchema = new mongoose.Schema({
    correo: {
        type: String,
        required: false
    },
    telefono: {
        type: String,
        required: false
    },
    servicio: {
        type: String,
        default: "Servicio normal" // Mantiene tu configuración original
    },
    qrId: {
        type: String,
        unique: true,
        required: true // Asegura que siempre exista un UUID para el QR
    },
    pin: {
        type: String,
        default: null
    },
    status: {
        type: String,
        default: "Pendiente"
    },
    expiresAt: { 
        type: Date, 
        required: true // <-- Obligatorio para controlar la caducidad de 10 minutos
    }
},
{
    timestamps: true
});

module.exports = mongoose.model("Request", requestSchema);