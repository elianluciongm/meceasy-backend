const { test }=require('node:test'); const assert=require('node:assert/strict'); const Module=require('node:module'); const path=require('node:path');
const arquivo=path.resolve(__dirname,'../src/controllers/pecas.controller.js');
function preparar(quantidade, vinculada=0) {
 const eventos=[]; const peca={id:8,nome:'Filtro',quantidade,async destroy(){eventos.push('destroy');}};
 const transaction={LOCK:{UPDATE:'UPDATE'}, finished:null, async commit(){this.finished='commit';eventos.push('commit');},async rollback(){this.finished='rollback';eventos.push('rollback');}};
 const deps={'sequelize':{Op:{notLike:Symbol('op')}},'../models':{sequelize:{async transaction(){return transaction;}}, Pecas:{async findByPk(_id,opts){assert.equal(opts.lock,'UPDATE');return peca;}},PecaOS:{async count(){return vinculada;}},LogPeca:{},Usuario:{},OrdemServico:{}},'../services/ordemServico.service':{registrarMovimentacaoPeca(){}},'../socket':{emitirDadosAlterados(){eventos.push('socket');}}};
 const load=Module._load;delete require.cache[arquivo];Module._load=function(id,parent,main){if(parent?.filename===arquivo&&Object.hasOwn(deps,id))return deps[id];return load.apply(this,arguments);};let ctrl;try{ctrl=require(arquivo);}finally{Module._load=load;}
 const res={code:200,status(c){this.code=c;return this;},json(data){this.data=data;return this;}};
 return {ctrl,res,eventos,req:{params:{id:'8'}}};
}
test('não exclui peça com unidades disponíveis',async()=>{const c=preparar(5);await c.ctrl.deletarPeca(c.req,c.res);assert.equal(c.res.code,409);assert.match(c.res.data.mensagem,/5 unidade/);assert.deepEqual(c.eventos,['rollback']);});
test('mesmo sem estoque, não exclui peça vinculada a OS',async()=>{const c=preparar(0,1);await c.ctrl.deletarPeca(c.req,c.res);assert.equal(c.res.code,409);assert.deepEqual(c.eventos,['rollback']);});
test('somente com estoque zero e sem vínculo remove peça',async()=>{const c=preparar(0);await c.ctrl.deletarPeca(c.req,c.res);assert.equal(c.res.code,200);assert.deepEqual(c.eventos,['destroy','commit','socket']);});
