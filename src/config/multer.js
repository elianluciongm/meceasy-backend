const multer = require("multer");

// A foto só é persistida depois da validação da OS e da otimização no controller.
// memoryStorage impede que uploads inválidos deixem arquivos órfãos no repositório.
module.exports = multer({
    storage: multer.memoryStorage(),
    fileFilter: (req, file, cb) => {
        if (!["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(file.mimetype)) {
            const error = new Error("Use uma imagem JPG, PNG ou WebP."); error.status = 400;
            return cb(error);
        }
        cb(null, true);
    },
    limits: { fileSize: 15 * 1024 * 1024, files: 1 },
});
