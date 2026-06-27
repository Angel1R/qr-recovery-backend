const express = require("express");
const router = express.Router();

const {
    crearSolicitud,
    obtenerSolicitudes,
    cancelarSolicitud,
    aprobarSolicitud,
    registrarPinMovil
} = require("../controllers/qrController");

router.post("/create", crearSolicitud);
router.get("/all", obtenerSolicitudes);
router.put("/cancel/:id", cancelarSolicitud);

router.post("/generate-pin", registrarPinMovil);
router.post("/approve", aprobarSolicitud);

module.exports = router;