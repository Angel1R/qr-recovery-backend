require('dotenv').config();

const express = require('express');
const cors = require('cors');

const conectarDB = require('./config/mongo');

const app = express();

conectarDB();

app.use(cors());
app.use(express.json());

app.use('/api', require('./routes/qrRoutes'));

app.get('/', (req,res)=>{
    res.send("API QR funcionando");
});

module.exports = app;