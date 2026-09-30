const nodemailer = require("nodemailer");

function obterConfiguracao() {
    const user = process.env.EMAIL_USER;
    const pass = process.env.EMAIL_PASS;

    if (!user || !pass) {
        throw new Error("Configuração do e-mail não encontrada: EMAIL_USER/EMAIL_PASS.");
    }

    return {
        host: process.env.EMAIL_HOST || "smtp.titan.email",
        port: Number(process.env.EMAIL_PORT || 465),
        secure: String(process.env.EMAIL_SECURE ?? "true").toLowerCase() === "true",
        auth: {
            user,
            pass,
        },
    };
}

function criarTransporter() {
    return nodemailer.createTransport(obterConfiguracao());
}

async function enviarCodigoVerificacao({ destinatario, nome, codigo }) {
    if (!destinatario) {
        throw new Error("Cliente não possui e-mail cadastrado.");
    }

    const transporter = criarTransporter();
    const remetente = process.env.EMAIL_FROM || process.env.EMAIL_USER;

    const info = await transporter.sendMail({
        from: `MecEasy <${remetente}>`,
        to: destinatario,
        subject: "Seu código de verificação - MecEasy",
        text: [
            `Olá, ${nome || "cliente"}!`,
            "",
            "Seu código de verificação para acessar a Área do Cliente do MecEasy é:",
            "",
            codigo,
            "",
            "Este código é válido por 10 minutos e pode ser utilizado uma única vez.",
            "Se você não solicitou esse acesso, ignore este e-mail.",
            "",
            "MecEasy Gestão",
        ].join("\n"),
        html: `
            <div style="font-family:Arial,Helvetica,sans-serif;max-width:620px;margin:0 auto;padding:32px;background:#f7f8fa;color:#1f2937;">
                <div style="background:#ffffff;border-radius:16px;padding:32px;border:1px solid #e5e7eb;">
                    <h2 style="margin-top:0;color:#111827;">MecEasy</h2>
                    <p>Olá, <strong>${escapeHtml(nome || "cliente")}</strong>!</p>
                    <p>Recebemos uma solicitação de acesso à sua Área do Cliente.</p>
                    <p style="margin:28px 0 10px;">Seu código de verificação é:</p>
                    <div style="font-size:34px;font-weight:700;letter-spacing:8px;text-align:center;padding:18px;background:#f3f4f6;border-radius:12px;color:#111827;">
                        ${codigo}
                    </div>
                    <p style="margin-top:24px;">Este código é válido por <strong>10 minutos</strong> e pode ser utilizado uma única vez.</p>
                    <p style="color:#6b7280;font-size:14px;">Se você não solicitou esse acesso, ignore este e-mail.</p>
                    <hr style="border:0;border-top:1px solid #e5e7eb;margin:28px 0;">
                    <p style="margin:0;color:#6b7280;font-size:13px;">MecEasy Gestão</p>
                </div>
            </div>
        `,
    });

    return info;
}

function escapeHtml(valor) {
    return String(valor)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

async function verificarConfiguracaoEmail() {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
        console.warn("[EMAIL] EMAIL_USER/EMAIL_PASS não configurados. Envio por e-mail desabilitado.");
        return false;
    }

    try {
        await criarTransporter().verify();
        console.log("[EMAIL] Conexão SMTP com o Titan verificada com sucesso.");
        return true;
    } catch (error) {
        console.error("[EMAIL] Não foi possível verificar a conexão SMTP com o Titan:", error.message);
        return false;
    }
}

module.exports = {
    enviarCodigoVerificacao,
    verificarConfiguracaoEmail,
};
