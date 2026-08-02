const multer = require("multer");
const path = require("path");
const fs = require("fs");

const pastaUploads = path.resolve(__dirname, "../uploads/vistorias");

if (!fs.existsSync(pastaUploads)) {
    fs.mkdirSync(pastaUploads, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, pastaUploads);
    },

    filename: (req, file, cb) => {
        const extensao = path.extname(file.originalname);
        const nomeArquivo = `${Date.now()}-${Math.round(Math.random() * 1e9)}${extensao}`;

        cb(null, nomeArquivo);
    },
});

const fileFilter = (req, file, cb) => {
    const tiposPermitidos = ["image/jpeg", "image/png", "image/jpg", "image/webp"];

    if (tiposPermitidos.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error("Tipo de arquivo inválido. Envie apenas imagens."), false);
    }
};

const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024,
    },
});

module.exports = upload;