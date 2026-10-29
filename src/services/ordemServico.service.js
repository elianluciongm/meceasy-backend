const {
    Pecas,
    Servico,
    PecaOS,
    ServicoOS,
    LogOS,
    LogPeca,
} = require("../models");
const { literal } = require("sequelize");
const { quantidadeDecimal, arredondarQuantidade, mostrarQuantidade } = require("./quantidades");
// data é TIMESTAMP WITHOUT TIME ZONE no banco. Gravar a hora civil da oficina,
// não o UTC do servidor, evita um deslocamento de 3h na interface.
const horarioOficinaSql = () => literal("(CURRENT_TIMESTAMP AT TIME ZONE 'America/Sao_Paulo')");

function numeroNaoNegativo(valor, nomeCampo) {
    const numero = Number(valor);
    if (!Number.isFinite(numero) || numero < 0) {
        const erro = new Error(`${nomeCampo} deve ser um número maior ou igual a zero.`);
        erro.status = 400;
        throw erro;
    }
    return numero;
}

function inteiroPositivo(valor, nomeCampo) {
    const numero = Number(valor);
    if (!Number.isInteger(numero) || numero <= 0) {
        const erro = new Error(`${nomeCampo} deve ser um número inteiro maior que zero.`);
        erro.status = 400;
        throw erro;
    }
    return numero;
}

async function registrarLogOS({ ordemServicoId, usuarioId = null, acao, transaction }) {
    return LogOS.create(
        {
            ordem_servico_id: ordemServicoId,
            usuario_id: usuarioId || null,
            acao,
            data: horarioOficinaSql(),
        },
        { transaction }
    );
}

async function registrarMovimentacaoPeca({
    pecaId,
    usuarioId = null,
    ordemServicoId = null,
    tipo,
    quantidade,
    transaction,
}) {
    return LogPeca.create(
        {
            peca_id: pecaId,
            usuario_id: usuarioId || null,
            ordem_servico_id: ordemServicoId || null,
            tipo,
            quantidade,
            data: horarioOficinaSql(),
        },
        { transaction }
    );
}

async function ajustarEstoque({
    pecaId,
    delta,
    usuarioId,
    ordemServicoId = null,
    transaction,
}) {
    if (!delta) return;

    const peca = await Pecas.findByPk(pecaId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
    });

    if (!peca) {
        const erro = new Error("Peça não encontrada.");
        erro.status = 404;
        throw erro;
    }

    // delta positivo adiciona estoque; negativo consome estoque.
    const novaQuantidade = arredondarQuantidade(Number(peca.quantidade) + Number(delta));

    if (novaQuantidade < -0.000001) {
        const erro = new Error(
            `Estoque insuficiente para a peça "${peca.nome}". Disponível: ${mostrarQuantidade(peca.quantidade)}.`
        );
        erro.status = 400;
        throw erro;
    }

    await peca.update({ quantidade: novaQuantidade }, { transaction });

    await registrarMovimentacaoPeca({
        pecaId: peca.id,
        usuarioId,
        ordemServicoId,
        tipo: delta > 0 ? "ENTRADA" : "SAIDA",
        quantidade: Math.abs(Number(delta)),
        transaction,
    });
}

async function sincronizarPecas({ ordem, itensDesejados, usuarioId, transaction }) {
    if (!Array.isArray(itensDesejados)) return;

    const existentes = await PecaOS.findAll({
        where: { ordem_servico_id: ordem.id },
        transaction,
        lock: transaction.LOCK.UPDATE,
    });

    const porId = new Map(existentes.map((item) => [Number(item.id), item]));
    const idsMantidos = new Set();
    const pecasInformadas = new Set();

    for (const bruto of itensDesejados) {
        const quantidade = quantidadeDecimal(bruto.quantidade, "Quantidade da peça");
        const valorUnitario = numeroNaoNegativo(bruto.valor_unitario ?? 0, "Valor unitário");
        const manualNovo = bruto.manual === true && !bruto.peca_id && !bruto.id;

        let pecaId;
        let peca;

        if (manualNovo) {
            const descricao = String(bruto.descricao_manual || "").trim();
            if (!descricao) {
                const erro = new Error("Descrição da peça manual é obrigatória.");
                erro.status = 400;
                throw erro;
            }

            peca = await Pecas.create(
                { nome: `[Compra direta] ${descricao}`, quantidade },
                { transaction }
            );
            pecaId = Number(peca.id);

            await registrarMovimentacaoPeca({
                pecaId,
                usuarioId,
                ordemServicoId: ordem.id,
                tipo: "ENTRADA",
                quantidade,
                transaction,
            });
        } else {
            pecaId = inteiroPositivo(bruto.peca_id, "Peça");
            peca = await Pecas.findByPk(pecaId, { transaction });
            if (!peca) {
                const erro = new Error(`Peça de ID ${pecaId} não encontrada.`);
                erro.status = 404;
                throw erro;
            }
        }

        if (pecasInformadas.has(pecaId)) {
            const erro = new Error("A mesma peça não pode aparecer duas vezes na ordem de serviço.");
            erro.status = 400;
            throw erro;
        }
        pecasInformadas.add(pecaId);

        let existente = null;
        if (bruto.id) {
            existente = porId.get(Number(bruto.id));
            if (!existente) {
                const erro = new Error("Item de peça informado não pertence a esta ordem de serviço.");
                erro.status = 400;
                throw erro;
            }
        }

        if (existente) {
            idsMantidos.add(Number(existente.id));

            if (Number(existente.peca_id) === pecaId) {
                const diferenca = arredondarQuantidade(quantidade - Number(existente.quantidade));
                if (diferenca !== 0) {
                    // Peças compradas diretamente para a OS não são um estoque
                    // convencional. Se a quantidade aumentar, registrar a
                    // entrada virtual adicional antes do consumo correspondente.
                    // Assim 3,5 + 1 é possível mesmo que o saldo virtual seja zero.
                    if (diferenca > 0 && String(peca.nome).startsWith("[Compra direta] ")) {
                        await ajustarEstoque({
                            pecaId, delta: diferenca, usuarioId,
                            ordemServicoId: ordem.id, transaction,
                        });
                    }
                    await ajustarEstoque({
                        pecaId,
                        delta: -diferenca,
                        usuarioId,
                        ordemServicoId: ordem.id,
                        transaction,
                    });
                }
            } else {
                await ajustarEstoque({
                    pecaId: existente.peca_id,
                    delta: Number(existente.quantidade),
                    usuarioId,
                    ordemServicoId: ordem.id,
                    transaction,
                });
                await ajustarEstoque({
                    pecaId,
                    delta: -quantidade,
                    usuarioId,
                    ordemServicoId: ordem.id,
                    transaction,
                });
            }

            const alterou =
                Number(existente.peca_id) !== pecaId ||
                Number(existente.quantidade) !== quantidade ||
                Number(existente.valor_unitario) !== valorUnitario;

            await existente.update(
                {
                    peca_id: pecaId,
                    quantidade,
                    valor_unitario: valorUnitario,
                },
                { transaction }
            );

            if (alterou) {
                await registrarLogOS({
                    ordemServicoId: ordem.id,
                    usuarioId,
                    acao: `PEÇA ATUALIZADA NA OS: ${peca.nome} - ${mostrarQuantidade(quantidade)} un.`,
                    transaction,
                });
            }
        } else {
            await ajustarEstoque({
                pecaId,
                delta: -quantidade,
                usuarioId,
                ordemServicoId: ordem.id,
                transaction,
            });

            const novo = await PecaOS.create(
                {
                    ordem_servico_id: ordem.id,
                    peca_id: pecaId,
                    quantidade,
                    valor_unitario: valorUnitario,
                },
                { transaction }
            );

            idsMantidos.add(Number(novo.id));

            await registrarLogOS({
                ordemServicoId: ordem.id,
                usuarioId,
                acao: manualNovo
                    ? `PEÇA MANUAL / COMPRA DIRETA ADICIONADA À OS: ${peca.nome.replace("[Compra direta] ", "")} - ${mostrarQuantidade(quantidade)} un.`
                    : `PEÇA ADICIONADA À OS: ${peca.nome} - ${mostrarQuantidade(quantidade)} un.`,
                transaction,
            });
        }
    }

    for (const existente of existentes) {
        if (idsMantidos.has(Number(existente.id))) continue;

        const peca = await Pecas.findByPk(existente.peca_id, { transaction });

        await ajustarEstoque({
            pecaId: existente.peca_id,
            delta: Number(existente.quantidade),
            usuarioId,
            ordemServicoId: ordem.id,
            transaction,
        });

        await existente.destroy({ transaction });

        await registrarLogOS({
            ordemServicoId: ordem.id,
            usuarioId,
            acao: `PEÇA REMOVIDA DA OS: ${peca?.nome || `ID ${existente.peca_id}`} - ${mostrarQuantidade(existente.quantidade)} un.`,
            transaction,
        });
    }
}

async function sincronizarServicos({ ordem, itensDesejados, usuarioId, transaction }) {
    if (!Array.isArray(itensDesejados)) return;

    const existentes = await ServicoOS.findAll({
        where: { ordem_servico_id: ordem.id },
        transaction,
        lock: transaction.LOCK.UPDATE,
    });

    const porId = new Map(existentes.map((item) => [Number(item.id), item]));
    const idsMantidos = new Set();
    const servicosInformados = new Set();

    for (const bruto of itensDesejados) {
        const manualNovo = bruto.manual === true && !bruto.servico_id && !bruto.id;
        let servicoId;
        let servico;

        if (manualNovo) {
            const descricao = String(bruto.descricao_manual || "").trim();
            if (!descricao) {
                const erro = new Error("Descrição do serviço manual é obrigatória.");
                erro.status = 400;
                throw erro;
            }

            const valorManual = numeroNaoNegativo(bruto.valor_servico ?? 0, "Valor do serviço");
            servico = await Servico.create(
                { descricao: `[Avulso] ${descricao}`, valor_base: valorManual, tempo_estimado: null },
                { transaction }
            );
            servicoId = Number(servico.id);
        } else {
            servicoId = inteiroPositivo(bruto.servico_id, "Serviço");
            servico = await Servico.findByPk(servicoId, { transaction });

            if (!servico) {
                const erro = new Error(`Serviço de ID ${servicoId} não encontrado.`);
                erro.status = 404;
                throw erro;
            }
        }

        if (servicosInformados.has(servicoId)) {
            const erro = new Error("O mesmo serviço não pode aparecer duas vezes na ordem de serviço.");
            erro.status = 400;
            throw erro;
        }
        servicosInformados.add(servicoId);

        const valorServico = numeroNaoNegativo(
            bruto.valor_servico ?? servico.valor_base ?? 0,
            "Valor do serviço"
        );

        let existente = null;
        if (bruto.id) {
            existente = porId.get(Number(bruto.id));
            if (!existente) {
                const erro = new Error("Item de serviço informado não pertence a esta ordem de serviço.");
                erro.status = 400;
                throw erro;
            }
        }

        if (existente) {
            idsMantidos.add(Number(existente.id));

            const alterou =
                Number(existente.servico_id) !== servicoId ||
                Number(existente.valor_servico) !== valorServico;

            await existente.update(
                {
                    servico_id: servicoId,
                    valor_servico: valorServico,
                },
                { transaction }
            );

            if (alterou) {
                await registrarLogOS({
                    ordemServicoId: ordem.id,
                    usuarioId,
                    acao: `SERVIÇO ATUALIZADO NA OS: ${servico.descricao}.`,
                    transaction,
                });
            }
        } else {
            const novo = await ServicoOS.create(
                {
                    ordem_servico_id: ordem.id,
                    servico_id: servicoId,
                    valor_servico: valorServico,
                },
                { transaction }
            );

            idsMantidos.add(Number(novo.id));

            await registrarLogOS({
                ordemServicoId: ordem.id,
                usuarioId,
                acao: manualNovo
                    ? `SERVIÇO MANUAL / AVULSO ADICIONADO À OS: ${servico.descricao.replace("[Avulso] ", "")}.`
                    : `SERVIÇO ADICIONADO À OS: ${servico.descricao}.`,
                transaction,
            });
        }
    }

    for (const existente of existentes) {
        if (idsMantidos.has(Number(existente.id))) continue;

        const servico = await Servico.findByPk(existente.servico_id, { transaction });
        await existente.destroy({ transaction });

        await registrarLogOS({
            ordemServicoId: ordem.id,
            usuarioId,
            acao: `SERVIÇO REMOVIDO DA OS: ${servico?.descricao || `ID ${existente.servico_id}`}.`,
            transaction,
        });
    }
}

async function liberarEstoqueDaOrdem({ ordemServicoId, usuarioId = null, transaction }) {
    const itens = await PecaOS.findAll({
        where: { ordem_servico_id: ordemServicoId },
        transaction,
        lock: transaction.LOCK.UPDATE,
    });

    for (const item of itens) {
        await ajustarEstoque({
            pecaId: item.peca_id,
            delta: Number(item.quantidade),
            usuarioId,
            ordemServicoId,
            transaction,
        });
    }
}

async function recalcularValorTotal(ordemId, transaction) {
    const pecas = await PecaOS.findAll({ where: { ordem_servico_id: ordemId }, transaction });
    const servicos = await ServicoOS.findAll({ where: { ordem_servico_id: ordemId }, transaction });

    const totalPecas = pecas.reduce(
        (soma, item) => soma + Number(item.quantidade) * Number(item.valor_unitario),
        0
    );
    const totalServicos = servicos.reduce(
        (soma, item) => soma + Number(item.valor_servico),
        0
    );

    return Number((totalPecas + totalServicos).toFixed(2));
}

module.exports = {
    registrarLogOS,
    registrarMovimentacaoPeca,
    ajustarEstoque,
    sincronizarPecas,
    sincronizarServicos,
    liberarEstoqueDaOrdem,
    recalcularValorTotal,
};
