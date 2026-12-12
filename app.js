import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import {supabaseConfig} from './config.js';
import {renderPilotHelp} from './ajuda.js';
const {url, publishableKey} = supabaseConfig;
const openingUrl = new URL(window.location.href);
const db = url && publishableKey ? createClient(url, publishableKey) : null;
const $=id=>document.getElementById(id), msg=t=>$('msg').textContent=t, el=(tag,text)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;return x}, money=n=>Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});let user,profile;
let sessionReloading = false;
const fasesPoedeiras = {cria:'Cria',recria:'Recria',pre_postura:'Pré-postura',postura:'Postura'};
const camposPoedeiras = ['fornecedor_aves','linhagem_aves','fase_alojamento','inicio_postura_previsto','observacoes_lote'];
const defs={galpoes:['Galpões','nome','comprimento:n','largura:n','capacidade:n'],lotes:['Lotes','galpao_id:n','identificacao','raca','quantidade_inicial:n','data_aquisicao:d','data_nascimento:d','custo_por_ave:n','linha','fornecedor_aves','linhagem_aves','fase_alojamento','inicio_postura_previsto:d','observacoes_lote'],producao:['Produção','lote_id:n','data:d','ovos_coletados:n','ovos_descartados:n','ovos_premium:n','racao_consumida_kg:n','observacoes'],mortalidade:['Mortalidade','lote_id:n','data:d','quantidade:n','motivo'],clientes:['Clientes','nome','documento','telefone','email','endereco','cidade','categoria'],produtos:['Produtos','nome','linha','ovos_por_embalagem:n','preco:n','preco_minimo:n'],vendas:['Vendas','cliente_id:n','produto_id:n','quantidade:n','preco_unitario:n','data_entrega:d','desconto_motivo'],estoque:['Estoque','produto_id:n','tipo','quantidade:n','observacoes'],racao:['Ração pronta','tipo_racao','movimentacao','quantidade_kg:n','custo_kg:n','galpao_id:n'],comissoes:['Comissões','venda_id:n','vendedor_id','percentual:n','valor:n'],despesas:['Despesas','categoria','descricao','valor:n','vencimento:d'],recebimentos:['Recebimentos','venda_id:n','valor:n','forma_pagamento','confirmado'],funcionarios:['Funcionários','nome','cargo','setor','tipo_vinculo','data_admissao:d','telefone','email','salario:n','encargos:n','beneficios:n','observacoes'],investimentos:['Investimentos','descricao','categoria','valor:n'],perfis:['Equipe e comissões','nome','perfil','comissao_percentual:n'],auditoria:['Auditoria']};
const access={comercial:['clientes','produtos','vendas','estoque','comissoes'],producao:['galpoes','lotes','producao','mortalidade','produtos','estoque'],logistica:['produtos','estoque'],financeiro:[],gerente:['vendas']};const writable={comercial:['clientes','vendas'],producao:['producao','mortalidade']};
async function start() {
  const { data } = await db.auth.getUser();
  user = data.user;
  if (!user) return;

  const result = await db.from('perfis').select('nome,perfil,ativo').eq('id', user.id).single();
  if (result.error || !result.data?.ativo) {
    // Não há painel a recarregar nesta aba após encerrar uma sessão recusada.
    user = null;
    profile = null;
    $('login').append($('msg'));
    msg(result.data?.ativo === false
      ? 'Acesso desativado. Fale com o administrador para reativar sua conta.'
      : 'Perfil não autorizado. Fale com o administrador.');
    await db.auth.signOut();
    return false;
  }

  profile = result.data;
  $('app').after($('msg'));
  msg('');
  $('login').hidden = true;
  $('app').hidden = false;
  $('logout').hidden = false;
  $('who').textContent = profile.nome + ' | ' + profile.perfil;
  const admin = profile.perfil === 'administrador';
  const modules = admin
    ? ['painel', 'dre', 'relatorios', 'configuracoes', 'simulador', ...Object.keys(defs).flatMap(key => key === 'racao' ? [key, 'fabrica_racao'] : key === 'recebimentos' ? ['receitas']
      : key === 'estoque' ? [key,'rastreabilidade'] : key === 'vendas' ? [key,'entregas'] : [key])]
    : access[profile.perfil] || [];
  const moduleLabels = {
    ajuda: 'Ajuda',
    painel: 'Visão geral',
    dre: 'DRE',
    relatorios: 'Relatórios',
    pagamentos: 'Pagamentos',
    receitas: 'Receitas',
    rastreabilidade: 'Rastreabilidade',
    entregas: 'Entregas e recorrências',
    configuracoes: 'Configurações administrativas',
    simulador: 'Simulador financeiro',
    fabrica_racao: 'Fábrica de ração'
  };
  $('nav').replaceChildren();
  for (const key of ['ajuda', ...modules]) {
    const label = profile.perfil === 'gerente' && key === 'vendas'
      ? 'Autorizações de desconto' : defs[key]?.[0] || moduleLabels[key];
    const button = el('button', label);
    button.dataset.module = key;
    button.onclick = () => show(key);
    $('nav').append(button);
  }
  await loadCompany();
  if (admin) show('painel');
  else $('view').textContent = 'Selecione um módulo.';
}

$('auth').onsubmit = async event => {
  event.preventDefault();
  if (!db) return;
  msg('');
  const form = event.target;
  const submit = form.querySelector('button');
  submit.disabled = true;
  try {
    const data = new FormData(form);
    const result = await db.auth.signInWithPassword({
      email: data.get('email'), password: data.get('password')
    });
    if (result.error) {
      msg(result.error.message);
      return;
    }
    form.reset();
    await start();
  } catch (error) {
    msg(error.message);
  } finally {
    submit.disabled = false;
  }
};
$('logout').onclick = async () => {
  const { error } = await db.auth.signOut();
  if (error) {
    msg('Não foi possível encerrar a sessão. Tente novamente.');
  } else if (!sessionReloading) {
    window.location.reload();
  }
};
const relatedFields = {
  galpao_id: ['galpoes', 'nome'],
  lote_id: ['lotes', 'identificacao'],
  cliente_id: ['clientes', 'nome'],
  produto_id: ['produtos', 'nome'],
  venda_id: ['vendas', 'id']
};

const labels = {
  galpao_id: 'Galpão', lote_id: 'Lote', cliente_id: 'Cliente', produto_id: 'Produto',
  venda_id: 'Venda', preco: 'Preço por embalagem (R$)', preco_minimo: 'Preço mínimo por embalagem (R$)',
  preco_unitario: 'Preço por embalagem (R$)', preco_tabela: 'Preço de tabela na venda',
  preco_minimo_aplicado: 'Preço mínimo na venda', desconto_motivo: 'Motivo do desconto',
  desconto_decisao: 'Decisão do desconto', desconto_autorizado_por: 'Responsável pela decisão',
  desconto_autorizado_em: 'Data da decisão', desconto_cargo: 'Cargo na decisão',
  ovos_por_embalagem: 'Ovos por embalagem', data_entrega: 'Data de entrega',
  ovos_premium: 'Ovos Caipira', ovos_coletados: 'Ovos coletados',
  ovos_descartados: 'Ovos descartados', quantidade_atual: 'Aves atuais',
  mortalidade_aprovada: 'Perdas aprovadas', quantidade_inicial: 'Aves iniciais',
  linha_movimentada: 'Linha movimentada', ovos_movimentados: 'Ovos movimentados',
  integrado_3_2: 'Integrado ao saldo', cancelado_em: 'Cancelado em', cancelado_por: 'Cancelado por',
  cancelamento_motivo: 'Motivo do cancelamento',
  vendedor_id: 'Vendedor', usuario_id: 'Registrado por', registrado_por: 'Registrado por',
  tipo_pessoa:'Tipo de pessoa', modalidade_compra:'Modalidade de compra', whatsapp:'WhatsApp',
  administrador_id: 'Administrador', tipo_racao:'Ração comprada', quantidade_kg:'Quantidade (kg)',
  forma_pagamento:'Forma de pagamento', entrega_prevista:'Entrega prevista', recebido_por:'Recebido por',
  custo_kg:'Custo por kg (R$)', movimentacao:'Movimentação', fornecedor:'Fornecedor'
};

const wholeFields = new Set([
  'capacidade', 'quantidade_inicial', 'ovos_por_embalagem', 'ovos_coletados',
  'ovos_descartados', 'ovos_premium', 'quantidade'
]);

const modulesWithPeople = new Set(['estoque', 'mortalidade', 'producao', 'clientes', 'comissoes', 'vendas', 'auditoria']);
const personFields = new Set(['usuario_id', 'cliente_id', 'vendedor_id', 'desconto_autorizado_por', 'registrado_por', 'administrador_id']);
const personRecords = new Set(['perfis', 'clientes', 'funcionarios']);

function fieldLabel(key, name) {
  if (key === 'lotes') {
    const loteLabels = {identificacao:'Identificação do lote',raca:'Raça',linha:'Linha de produção',
      data_aquisicao:'Data de entrada',data_nascimento:'Data de nascimento',custo_por_ave:'Custo por ave (R$)',
      fornecedor_aves:'Fornecedor / incubatório',linhagem_aves:'Linhagem',fase_alojamento:'Fase na entrada',
      inicio_postura_previsto:'Início de postura previsto',observacoes_lote:'Observações'};
    if (loteLabels[name]) return loteLabels[name];
  }
  if (key === 'comissoes') {
    const commissionLabels = {data_venda:'Data da venda',percentual:'Comissão aplicada (%)',valor:'Comissão total',
      valor_liberado:'Valor liberado',valor_pago:'Valor pago',data_pagamento:'Data do pagamento',status:'Situação'};
    if (commissionLabels[name]) return commissionLabels[name];
  }
  if (key==='recebimentos') {
    const receiptLabels = {data:'Data do recebimento',valor:'Valor da parcela',confirmado:'Situação'};
    if (receiptLabels[name]) return receiptLabels[name];
  }
  if (key === 'funcionarios') {
    const staffLabels = {tipo_vinculo:'Tipo de vínculo',data_admissao:'Admissão',email:'E-mail',
      salario:'Salário base (R$)',encargos:'Encargos (R$)',beneficios:'Benefícios (R$)',observacoes:'Observações'};
    if (staffLabels[name]) return staffLabels[name];
  }
  if (name === 'venda_id' && key === 'recebimentos') return 'Venda e cliente';
  if (name === 'produto_id' && key === 'estoque') return 'Embalagem de ovos';
  if (name === 'quantidade' && ['vendas', 'estoque'].includes(key)) return 'Quantidade de embalagens';
  if (name === 'quantidade' && key === 'mortalidade') return 'Aves perdidas';
  return labels[name] || name.replaceAll('_', ' ');
}

function lineLabel(value) {
  const key = String(value ?? '').trim().toLowerCase();
  if (['tradicional', 'reserva', 'cage free', 'reserva cage free'].includes(key)) return 'Reserva Cage Free';
  if (['premium', 'caipira'].includes(key)) return 'Caipira';
  return value ?? '';
}

function today() {
  return new Intl.DateTimeFormat('sv-SE', {timeZone: 'America/Sao_Paulo'}).format(new Date());
}

function addOption(select, value, label) {
  const option = el('option', label);
  option.value = String(value);
  select.append(option);
}

function moduleInput(key, name, type, options) {
  const choice = name === 'linha' ? [
    ['tradicional', 'Reserva Cage Free'], ['premium', 'Caipira']
  ] : name === 'fase_alojamento' ? [['','Selecione'],...Object.entries(fasesPoedeiras)] : name === 'tipo' && key === 'estoque' ? [
    ['entrada', 'Entrada'], ['saida', 'Saída'], ['perda', 'Perda']
  ] : name === 'confirmado' ? [
    ['false', 'Pendente'], ['true', 'Confirmado']
  ] : null;
  const input = el(options || choice ? 'select' : 'input');
  input.name = name;
  if (options) {
    addOption(input, '', 'Selecione');
    for (const item of options) {
      const label = item[relatedFields[name][1]];
      const display = key === 'estoque' && name === 'produto_id'
        ? `${label} · ${item.ovos_por_embalagem} ovos/unidade`
        : String(label ?? item.id);
      addOption(input, item.id, display);
    }
    input.required = true;
  } else if (choice) {
    for (const [value, label] of choice) addOption(input, value, label);
  } else {
    input.type = type === 'n' ? 'number' : type === 'd' ? 'date' : key === 'funcionarios' && name === 'email' ? 'email' : 'text';
    if (type === 'd' && key !== 'funcionarios' && name !== 'inicio_postura_previsto') input.value = today();
    if (type === 'n') {
      input.step = wholeFields.has(name) ? '1' : ['preco', 'preco_minimo', 'preco_unitario', 'valor', 'salario', 'encargos', 'beneficios'].includes(name) ? '0.01' : 'any';
      input.min = ['quantidade','ovos_por_embalagem','quantidade_inicial'].includes(name) ? '1' : '0';
    }
    input.required = ['nome', 'identificacao', 'quantidade', 'preco', 'preco_unitario', 'ovos_por_embalagem', 'ovos_coletados', 'quantidade_inicial'].includes(name)
      || (key === 'estoque' && name === 'observacoes');
  }
  return input;
}

async function referenceChoices(key, fields = defs[key].slice(1).map(spec => spec.split(':')[0])) {
  const specs = fields.filter(name => relatedFields[name]);
  const entries = await Promise.all(specs.map(async name => {
    const [table, label] = relatedFields[name];
    const receipts = key === 'recebimentos' && name === 'venda_id';
    const columns = name === 'produto_id' ? 'id,nome,linha,preco,preco_minimo,ovos_por_embalagem'
      : receipts ? 'id,data,valor_total,forma_pagamento,cliente:clientes!vendas_cliente_id_fkey(nome)' : label === 'id' ? 'id' : 'id,' + label;
    const result = [];
    for (let start = 0;; start += 500) {
      let query = db.from(table).select(columns);
      if (['lotes', 'clientes', 'produtos', 'galpoes'].includes(table)) query = query.eq('ativo', true);
      if (receipts) query = query.in('status',['aprovado','entregue']);
      const page = await (receipts ? query.order('id',{ascending:false}) : query.order(label).order('id')).range(start, start + 499);
      if (page.error) throw new Error(page.error.message);
      result.push(...page.data);
      if (page.data.length < 500) break;
    }
    return [name, result];
  }));
  return Object.fromEntries(entries);
}

function salePriceFeedback(form, products) {
  const product = products.find(row => String(row.id) === form.elements.produto_id.value);
  const hint = form.querySelector('.price-note');
  form.elements.desconto_motivo.required = false;
  if (!product) {
    hint.textContent = 'Selecione um produto para ver o preço de tabela e o mínimo.';
    return;
  }
  const official = Number(product.preco);
  const minimum = Number(product.preco_minimo ?? Math.max(0, official - 0.05 * product.ovos_por_embalagem));
  const offered = form.elements.preco_unitario.valueAsNumber;
  const exceptional = offered < minimum - 1e-8 || offered < official * 0.90 - 1e-8;
  form.elements.desconto_motivo.required = exceptional;
  hint.textContent = 'Tabela ' + money(official) + ' · mínimo ' + money(minimum) + ' por embalagem.'
    + (exceptional ? ' O valor proposto exige autorização antes da aprovação da venda.' : '');
}

function registerForm(key, options, poedeirasDetalhadas = false) {
  const form = el('form');
  form.className = 'grid';
  for (const spec of defs[key].slice(1)) {
    const [name, type] = spec.split(':');
    if (key === 'lotes' && camposPoedeiras.includes(name) && !poedeirasDetalhadas) continue;
    const label = el('label', fieldLabel(key, name));
    label.append(moduleInput(key, name, type, options[name]));
    form.append(label);
  }
  if (key === 'produtos') {
    let lastSuggestion = '';
    const suggestPrice = () => {
      const units = form.elements.ovos_por_embalagem.valueAsNumber;
      if (!(units > 0)) return;
      const price = form.elements.preco;
      const unitPrice = form.elements.linha.value === 'premium' ? 1.20 : 1;
      if (price.value === '' || Number(price.value) === Number(lastSuggestion)) {
        lastSuggestion = (units * unitPrice).toFixed(2);
        price.value = lastSuggestion;
      }
    };
    form.elements.linha.onchange = suggestPrice;
    form.elements.ovos_por_embalagem.oninput = suggestPrice;
  }
  if (key === 'estoque') {
    const hint = el('p');
    hint.className = 'note price-note';
    hint.setAttribute('role', 'status');
    const updateStockHint = () => {
      const pack = options.produto_id.find(row => String(row.id) === form.elements.produto_id.value);
      const units = form.elements.quantidade.valueAsNumber;
      if (!pack) {
        hint.textContent = 'Selecione a embalagem para calcular o total de ovos.';
      } else if (!Number.isInteger(units) || units < 1) {
        hint.textContent = `${lineLabel(pack.linha)} · ${pack.ovos_por_embalagem} ovos por embalagem`;
      } else {
        const eggs = units * pack.ovos_por_embalagem;
        hint.textContent = `${lineLabel(pack.linha)} · ${units.toLocaleString('pt-BR')} × ${pack.ovos_por_embalagem} = ${eggs.toLocaleString('pt-BR')} ovos`;
      }
    };
    form.elements.produto_id.addEventListener('change', updateStockHint);
    form.elements.quantidade.addEventListener('input', updateStockHint);
    form.append(hint);
    updateStockHint();
  }
  if (key === 'vendas') {
    salePaymentField(form,'forma_pagamento','Forma de pagamento',null,true);
    const hint = el('p');
    hint.className = 'note price-note';
    form.append(hint);
    form.elements.produto_id.onchange = () => {
      const selected = options.produto_id.find(row => String(row.id) === form.elements.produto_id.value);
      form.elements.preco_unitario.value = selected?.preco ?? '';
      salePriceFeedback(form, options.produto_id);
    };
    form.elements.preco_unitario.oninput = () => salePriceFeedback(form, options.produto_id);
    salePriceFeedback(form, options.produto_id);
  }
  const submit = el('button', key === 'lotes' ? 'Cadastrar lote de poedeiras' : 'Registrar');
  form.append(submit);
  form.onsubmit = async event => {
    event.preventDefault();
    const data = {};
    for (const [name, value] of new FormData(form)) {
      if (value === '') continue;
      const input = form.elements[name];
      data[name] = name === 'confirmado' ? value === 'true'
        : relatedFields[name] ? value : input.type === 'number' ? Number(value) : value;
    }
    if (key === 'vendas') {
      data.vendedor_id = user.id;
      data.status = 'pendente';
      data.pagamento = 'pendente';
    }
    if (key === 'producao' && (data.ovos_descartados || 0) + (data.ovos_premium || 0) > data.ovos_coletados) {
      msg('A soma de descartes e ovos Caipira não pode superar a coleta.');
      return;
    }
    submit.disabled = true;
    await completeAction(key, () => db.from(key).insert(data), 'Registro salvo.');
    submit.disabled = false;
  };
  return form;
}

async function completeAction(key, action, feedback) {
  msg('');
  try {
    const result = await action();
    if (result.error) {
      const accessDenied = result.error.code === '42501'
        || /row-level security policy/i.test(result.error.message);
      const message = accessDenied
        ? (key === 'estoque'
          ? 'A movimentação não foi salva. Entre como administrador e tente novamente.'
          : 'Seu perfil não tem permissão para concluir esta ação.')
        : result.error.message;
      throw new Error(message);
    }
    if (selectedModule === key) {
      await show(key);
      if (selectedModule === key) msg(feedback);
    }
  } catch (error) {
    msg(error.message);
  }
}

const reversibleModules = new Set([
  'vendas', 'recebimentos', 'comissoes', 'estoque', 'producao',
  'mortalidade', 'racao', 'despesas', 'investimentos'
]);

const deletableModules = new Set([
  ...reversibleModules, 'clientes', 'produtos', 'galpoes', 'lotes', 'funcionarios'
]);

async function deleteRecordDialog(key, id, name = '') {
  if (profile?.perfil !== 'administrador' || !deletableModules.has(key)) return;
  const lookup = await db.rpc('ninho_previa_teste', { p_modulo: key, p_id: id });
  if (selectedModule !== key) return;
  if (lookup.error) {
    msg(lookup.error.code === 'PGRST202' ? 'Aplique a atualização de exclusão administrativa no Supabase.' : lookup.error.message);
    return;
  }
  const { versao, efeitos } = lookup.data;
  const code = 'APAGAR ' + id;
  const dialog = el('dialog');
  const form = el('form');
  const label = el('label', 'Digite ' + code + ' para confirmar');
  const input = el('input');
  input.required = true;
  input.autocomplete = 'off';
  label.append(input);
  const confirmation = el('label');
  confirmation.className = 'reversal-confirmation';
  const check = el('input');
  check.type = 'checkbox';
  check.required = true;
  confirmation.append(check, 'Confirmei que este registro e os vínculos que serão apagados são inteiramente fictícios.');
  const close = el('button', 'Voltar');
  close.type = 'button';
  close.onclick = () => dialog.close();
  const submit = el('button', 'Excluir definitivamente');
  const error = el('p');
  error.className = 'editmsg';
  error.setAttribute('role', 'alert');
  form.append(confirmation, label, error, close, submit);
  dialog.append(el('h2', 'Excluir registro nº ' + id));
  if (name) dialog.append(el('p',name));
  dialog.append(el('p','A exclusão é permanente e deve ser usada somente para registros fictícios. Para lançamentos reais, use a opção de cancelamento correspondente.'));
  if (efeitos) {
    const impact = el('ul');
    const count = n => Number(n).toLocaleString('pt-BR');
    if (efeitos.caipira) impact.append(el('li', 'Estoque Caipira · ajuste de ' + count(efeitos.caipira) + ' ovos'));
    if (efeitos.cage_free) impact.append(el('li', 'Estoque Reserva Cage Free · ajuste de ' + count(efeitos.cage_free) + ' ovos'));
    if (efeitos.aves) impact.append(el('li', 'Plantel · ajuste de ' + count(efeitos.aves) + ' aves'));
    if (efeitos.recebimentos) impact.append(el('li', count(efeitos.recebimentos) + ' recebimentos vinculados'));
    if (efeitos.comissao) impact.append(el('li', 'Comissão de ' + money(efeitos.comissao)));
    if (efeitos.recebido) impact.append(el('li', 'Recebimentos confirmados de ' + money(efeitos.recebido)));
    if (efeitos.pago) impact.append(el('li', 'Pagamentos registrados de ' + money(efeitos.pago)));
    if (impact.childElementCount) dialog.append(impact);
  }
  dialog.append(form);
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    if (input.value.trim() !== code || !check.checked) {
      error.textContent = 'Confira o código e marque a confirmação.';
      return;
    }
    submit.disabled = close.disabled = true;
    try {
      const {error: failure} = await db.rpc('ninho_excluir_registro', {
        p_modulo: key, p_id: id, p_versao: versao, p_confirmacao: code, p_ficticio: check.checked
      });
      if (failure) throw new Error(failure.code === 'PGRST202'
        ? 'Aplique a atualização de exclusão administrativa no Supabase.' : failure.message);
      dialog.close();
      if (selectedModule !== key) return;
      await show(key);
      if (selectedModule === key) msg('Registro fictício excluído.');
    } catch (failure) {
      error.textContent = failure.message;
      submit.disabled = close.disabled = false;
    }
  };
}

async function launchReversal(key, row) {
  const lookup = await db.rpc('ninho_previa_estorno', { p_modulo: key, p_id: row.id });
  if (selectedModule !== key) return;
  if (lookup.error) {
    msg(lookup.error.code === 'PGRST202' ? 'Instale a atualização de estornos no Supabase.' : lookup.error.message);
    return;
  }
  const preview = lookup.data;
  const dialog = el('dialog');
  const form = el('form');
  const effects = el('ul');
  const count = value => Number(value).toLocaleString('pt-BR');
  for (const [label, value] of [['Caipira', preview.caipira], ['Reserva Cage Free', preview.cage_free]]) {
    if (Number(value)) effects.append(el('li', label + ' · ' + (value > 0 ? '+' : '') + count(value) + ' ovos no sistema'));
  }
  if (preview.aves > 0) effects.append(el('li', '+' + count(preview.aves) + ' aves no plantel registrado'));
  if (preview.recebimentos > 0) effects.append(el('li', count(preview.recebimentos) + ' recebimento(s) vinculado(s) serão cancelados'));
  if (preview.recebido > 0) effects.append(el('li', money(preview.recebido) + ' em recebimentos confirmados a estornar'));
  if (preview.pago > 0) effects.append(el('li', money(preview.pago) + ' em pagamentos registrados a estornar'));
  if (preview.comissao > 0 && key !== 'recebimentos') effects.append(el('li', 'Comissão vinculada de ' + money(preview.comissao) + ' será cancelada'));
  if (key === 'recebimentos' && preview.pago > 0) effects.append(el('li', 'Os pagamentos da comissão vinculada serão estornados, e a comissão será recalculada com as parcelas restantes.'));
  const reasonLabel = el('label', 'Motivo do cancelamento');
  const reason = el('input');
  reason.required = true;
  reason.maxLength = 500;
  reasonLabel.append(reason);
  const confirmation = el('label');
  const checked = el('input');
  checked.type = 'checkbox';
  checked.required = true;
  confirmation.className = 'reversal-confirmation';
  confirmation.append(checked, 'Conferi os efeitos. Quando aplicável, confirmei o saldo físico e os acertos de valores reais fora do ERP.');
  const close = el('button', 'Voltar');
  close.type = 'button';
  close.onclick = () => dialog.close();
  const submit = el('button', 'Confirmar estorno');
  const error = el('p');
  error.className = 'editmsg';
  error.setAttribute('role', 'alert');
  form.append(reasonLabel, confirmation, error, close, submit);
  dialog.append(el('h2', 'Cancelar lançamento nº ' + row.id), effects,
    el('p', 'O registro será preservado no histórico de cancelamentos.'), form);
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = close.disabled = true;
    error.textContent = '';
    try {
      const result = await db.rpc('ninho_estornar_lancamento', {
        p_modulo: key, p_id: row.id, p_motivo: reason.value.trim(),
        p_versao: preview.versao, p_conferido: checked.checked
      });
      if (result.error) throw new Error(result.error.message);
      dialog.close();
      if (selectedModule === key) {
        await show(key);
        if (selectedModule === key) msg('Lançamento cancelado. Estorno registrado no histórico.');
      }
    } catch (failure) {
      error.textContent = failure.message;
      submit.disabled = close.disabled = false;
    }
  };
}

function cancellationBadge(label = 'Cancelado') {
  const badge = el('span', String(label).toLowerCase() === 'cancelada' ? 'Cancelada' : 'Cancelado');
  badge.className = 'status-cancelado';
  return badge;
}

function movementStatus(movement) {
  if (!movement.cancelado_em) return el('td','Registrado');
  const cell = el('td');
  cell.append(cancellationBadge());
  if (movement.cancelamento_motivo) cell.append(' · ' + movement.cancelamento_motivo);
  return cell;
}

function reversalHistory(key) {
  const panel = el('details');
  const list = el('div');
  panel.append(el('summary', 'Últimos cancelamentos'), list);
  panel.addEventListener('toggle', async () => {
    if (!panel.open) return;
    list.textContent = 'Carregando…';
    const {data, error} = await db.from('ninho_estornos')
      .select('registro_id,motivo,registrado_em')
      .eq('modulo', key).order('registrado_em', {ascending: false}).limit(15);
    if (error) {
      list.textContent = 'Histórico de estornos indisponível.';
    } else if (!data.length) {
      list.textContent = 'Nenhum lançamento cancelado por este procedimento.';
    } else {
      list.replaceChildren(...data.map(row => {
        const item = el('p', 'Nº ' + row.registro_id + ' · ');
        item.append(cancellationBadge(), ' · '
          + new Date(row.registrado_em).toLocaleString('pt-BR') + ' · ' + row.motivo);
        const button = el('button', 'Excluir');
        button.onclick = () => deleteRecordDialog(key, row.registro_id);
        item.append(button);
        return item;
      }));
    }
  });
  return panel;
}

function cancelCatalogRecord(key, row) {
  const flock = key === 'lotes';
  const label = flock ? 'lote' : 'produto';
  const name = flock ? row.identificacao : row.nome;
  const procedure = flock ? 'ninho_cancelar_lote' : 'ninho_cancelar_produto';
  const explanation = flock
    ? 'O lote ficará no histórico e sairá do plantel e das opções de novos lançamentos.'
    : 'O produto ficará no histórico e sairá das opções de novas vendas e movimentações de estoque.';
  const dialog = el('dialog');
  const form = el('form');
  const reason = investmentField(form,'Motivo do cancelamento','motivo','text','',true);
  reason.maxLength = 300;
  reason.placeholder = 'Ex. ' + label + ' fictício de teste';
  const error = el('p');
  error.className = 'editmsg';
  error.setAttribute('role','alert');
  const back = el('button','Voltar');
  back.type = 'button';
  back.onclick = () => dialog.close();
  const submit = el('button','Confirmar cancelamento');
  form.append(error,back,submit);
  dialog.append(el('h2','Cancelar ' + label),el('p',name + ' · ' + label + ' nº ' + row.id),
    el('p',explanation),form);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.append(dialog);
  dialog.showModal();
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    if (!reason.value.trim()) {
      error.textContent = 'Informe o motivo do cancelamento.';
      return;
    }
    submit.disabled = back.disabled = true;
    try {
      const result = await db.rpc(procedure,{p_id:row.id,p_motivo:reason.value.trim()});
      if (result.error) throw new Error(result.error.message);
      dialog.close();
      if (selectedModule === key) {
        await show(key);
        if (selectedModule === key) msg(flock ? 'Lote cancelado.' : 'Produto cancelado.');
      }
    } catch (failure) {
      error.textContent = failure.message;
      submit.disabled = back.disabled = false;
    }
  };
}

const salePaymentMethods = ['Pix','Cartão de crédito','Cartão de débito','Boleto','Dinheiro','Transferência','Outro'];

function salePaymentField(form,name,label,value,required) {
  const field = investmentField(form,label,name,'select','',required);
  addOption(field,'',required ? 'Selecione' : 'Não definida');
  for (const method of salePaymentMethods) addOption(field,method,method);
  field.value = value || '';
  return field;
}

function salePaymentDialog(row) {
  const dialog = el('dialog');
  const form = el('form');
  const method = salePaymentField(form,'forma','Forma de pagamento',row.forma_pagamento,true);
  const save = el('button','Confirmar');
  const back = el('button','Voltar');
  back.type = 'button';
  back.onclick = () => dialog.close();
  const error = el('p');
  error.className = 'editmsg';
  form.append(error,back,save);
  dialog.append(el('h2','Forma de pagamento da venda nº '+row.id),form);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.append(dialog);
  dialog.showModal();
  form.onsubmit = async event => {
    event.preventDefault();
    if (save.disabled) return;
    save.disabled = true;
    const result = await db.rpc('ninho_definir_forma_venda',{p_id:row.id,p_forma:method.value});
    if (result.error) {
      error.textContent = result.error.message;
      save.disabled = false;
      return;
    }
    dialog.close();
    if (selectedModule === 'vendas') {
      await show('vendas');
      if (selectedModule === 'vendas') msg('Forma de pagamento registrada.');
    }
  };
}

function receiptSaleLabel(sale) {
  const parts = [sale.cliente?.nome || 'Cliente não informado', 'Venda nº ' + sale.id];
  if (sale.data) parts.push(investmentDate(sale.data));
  if (sale.valor_total != null) parts.push(money(sale.valor_total));
  if ('forma_pagamento' in sale) parts.push(sale.forma_pagamento || 'Forma não definida');
  return parts.join(' · ');
}

function receiptRegistration(options) {
  const form = el('form');
  form.className = 'grid';
  const sales = options.venda_id || [];
  const search = investmentField(form,'Buscar cliente ou nº da venda','busca_venda','search');
  search.placeholder = 'Ex. Mercado Central ou 3';
  const sale = investmentField(form,'Venda e cliente','venda','select','',true);
  const normalize = value => String(value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim();
  const renderSales = () => {
    const term = normalize(search.value).replace(/^#/, '');
    const selected = sale.value;
    const visible = !term ? sales : sales.filter(row =>
      String(row.id) === term || normalize(row.cliente?.nome).includes(term));
    sale.replaceChildren();
    addOption(sale,'',visible.length ? 'Selecione a venda pelo cliente' : 'Nenhuma venda encontrada');
    for (const row of visible) addOption(sale,row.id,receiptSaleLabel(row));
    sale.value = visible.some(row=>String(row.id)===selected) ? selected : '';
  };
  renderSales();
  const value = investmentField(form,'Valor desta parcela (R$)','valor','number','',true);
  value.min = '0.01';
  value.step = '0.01';
  const status = investmentField(form,'Situação','confirmar','select','',true);
  addOption(status,'false','Pendente');
  addOption(status,'true','Recebido');
  status.value = 'false';
  const date = investmentField(form,'Data do lançamento','data','date',today(),true);
  date.max = today();
  status.onchange = () => {
    date.parentElement.firstChild.textContent = status.value==='true' ? 'Data efetiva do recebimento' : 'Data do lançamento';
  };
  const destination = el('p');
  destination.className = 'note price-note';
  destination.setAttribute('role','status');
  const showMethod = () => {
    const selected = sales.find(row=>String(row.id)===sale.value);
    destination.textContent = selected?.forma_pagamento
      ? 'Forma da venda: '+selected.forma_pagamento+'.'
      : selected ? 'Defina a forma desta venda na aba Vendas antes de registrar.'
      : 'Os números são os códigos das vendas. Selecione uma venda aprovada ou entregue pelo nome do cliente.';
    if (selected) value.max = String(selected.valor_total);
    else value.removeAttribute('max');
  };
  sale.onchange = showMethod;
  search.oninput = () => {
    renderSales();
    showMethod();
  };
  showMethod();
  const error = el('p');
  error.className = 'editmsg price-note';
  const save = el('button','Registrar recebimento');
  form.append(destination,error,save);
  let pending = null;
  form.onsubmit = async event => {
    event.preventDefault();
    if (save.disabled) return;
    if (!pending) {
      const selected = sales.find(row=>String(row.id)===sale.value);
      if (!selected?.forma_pagamento) {
        error.textContent = 'Selecione uma venda com forma de pagamento definida.';
        return;
      }
      pending = {p_venda:selected.id,p_valor:value.value,p_confirmar:status.value==='true',
        p_data:date.value,p_operacao:crypto.randomUUID()};
    }
    error.textContent = '';
    save.disabled = true;
    try {
      const response = await db.rpc('ninho_registrar_receita_venda',pending);
      if (response.error) throw Object.assign(new Error(response.error.message),{code:response.error.code});
      if (selectedModule === 'recebimentos') {
        await show('recebimentos');
        if (selectedModule === 'recebimentos') msg('Recebimento registrado.');
      }
    } catch (failure) {
      if (!failure.code || /^PGRST00/.test(failure.code)) {
        error.textContent = 'Não foi possível confirmar. Use o mesmo botão para conferir a operação.';
        for (const field of form.querySelectorAll('input,select')) field.disabled = true;
      } else {
        pending = null;
        error.textContent = failure.message;
      }
      save.disabled = false;
    }
  };
  return form;
}

function confirmSaleReceipt(row) {
  const dialog = el('dialog');
  const form = el('form');
  const date = investmentField(form,'Data efetiva do recebimento','data','date',today(),true);
  date.max = today();
  const error = el('p');
  error.className = 'editmsg';
  const save = el('button','Confirmar recebimento');
  const back = el('button','Voltar');
  back.type = 'button';
  back.onclick = () => dialog.close();
  form.append(error,back,save);
  dialog.append(el('h2','Confirmar recebimento'),el('p',money(row.valor)+' · '+(row.forma_pagamento || 'Forma não informada')),form);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.append(dialog);
  dialog.showModal();
  form.onsubmit = async event => {
    event.preventDefault();
    if (save.disabled) return;
    save.disabled = true;
    const result = await db.rpc('ninho_confirmar_receita',{p_id:row.id,p_data:date.value});
    if (result.error) {
      save.disabled = false;
      error.textContent = result.error.message;
      return;
    }
    dialog.close();
    if (selectedModule === 'recebimentos') {
      await show('recebimentos');
      if (selectedModule === 'recebimentos') msg('Recebimento confirmado na data informada.');
    }
  };
}

function rowActions(key, row, container) {
  const admin = profile.perfil === 'administrador';
  const manager = profile.perfil === 'gerente';
  const add = (label, action) => {
    const button = el('button', label);
    button.onclick = async () => {
      button.disabled = true;
      try { await action(); } finally { button.disabled = false; }
    };
    container.append(button);
  };
  const update = (data, where) => {
    let query = db.from(key).update(data).eq('id', row.id);
    if (where) query = query.eq(...where);
    if (key === 'vendas' && data.status === 'aprovado') {
      query = query.eq('preco_unitario', row.preco_unitario).eq('quantidade', row.quantidade).eq('produto_id', row.produto_id);
    }
    return query.select('id').single();
  };
  const decide = async authorize => {
    const justification = window.prompt(authorize ? 'Justificativa da autorização' : 'Motivo da recusa');
    if (justification === null) return;
    await completeAction(key, () => db.rpc('ninho_decidir_desconto', {
      p_venda_id: row.id, p_autorizar: authorize, p_justificativa: justification
    }), 'Decisão registrada.');
  };

  if (key === 'vendas' && row.status === 'pendente') {
    const exceptional = row.preco_tabela !== null && (
      Number(row.preco_unitario) < Number(row.preco_minimo_aplicado) - 1e-8 ||
      Number(row.preco_unitario) < Number(row.preco_tabela) * 0.90 - 1e-8
    );
    const adminOnly = Number(row.preco_unitario) < Number(row.preco_tabela) * 0.90 - 1e-8;
    if (exceptional && !row.desconto_decisao && (admin || manager && !adminOnly)) {
      add('Autorizar desconto', () => decide(true));
      add('Recusar desconto', () => decide(false));
    }
    if (admin || canEditOwnOrder(row)) add('Editar condições', () => editRecord(key, row));
    if (admin && (!exceptional || row.desconto_decisao === 'autorizado')) {
      add('Aprovar venda', async () => {
        if (confirm('Aprovar a venda e baixar os ovos do estoque?')) {
          await completeAction(key, () => update({status: 'aprovado'}, ['status', 'pendente']), 'Venda aprovada. Estoque atualizado.');
        }
      });
    }
  }
  if (key === 'clientes' && 'tipo_pessoa' in row) add('Ver cadastro', () => viewClientDetails(row));
  if (!admin) return;
  if (deletableModules.has(key)) add('Excluir', () => deleteRecordDialog(key, row.id, row.nome || row.identificacao || row.descricao));
  if (key === 'producao' && row.aprovado && Number(row.racao_consumida_kg) > 0) {
    add('Custo da ração', () => collectionFeedCost(row));
  }
  if (key === 'vendas' && row.status !== 'cancelado') add('Forma de pagamento', () => salePaymentDialog(row));
  if (key === 'funcionarios') add('Lançar despesa', () => {
    targetEmployeeExpense = row.id;
    return show('despesas');
  });
  if (['lotes','produtos'].includes(key) && 'cancelado_em' in row) {
    if (row.cancelado_em) return;
    add(key === 'lotes' ? 'Cancelar lote' : 'Cancelar produto', () => cancelCatalogRecord(key, row));
  }
  if (key === 'vendas' && 'rastreio_obrigatorio' in row) {
    if (['aprovado','entregue'].includes(row.status)) add('Rastrear ovos',()=>saleTraceDialog(row));
    if (['pendente','aprovado'].includes(row.status) && !row.saida_para_entrega_em) {
      add('Agendar entrega',()=>saleDeliveryDialog(row,'agendar',()=>show(key)));
    }
    if (row.status === 'aprovado') {
      add('Registrar entrega',()=>saleDeliveryDialog(row,'entregar',()=>show(key)));
    }
  } else if (key === 'vendas' && row.status === 'aprovado') {
    add('Registrar entrega', async () => {
      if (confirm('Confirmar a entrega desta venda?')) {
        await completeAction(key, () => update({status: 'entregue', data_entrega: today()}, ['status', 'aprovado']), 'Entrega registrada.');
      }
    });
  }
  if (reversibleModules.has(key) && !['cancelado', 'cancelada'].includes(row.status)) {
    add(key === 'vendas' ? 'Cancelar venda' : 'Cancelar lançamento', () => launchReversal(key, row));
  }
  if (key === 'mortalidade' && (!row.aprovado || !row.motivo?.trim())) {
    add(row.motivo?.trim() ? 'Editar motivo' : 'Informar motivo', async () => {
      const reason = window.prompt('Motivo da mortalidade', row.motivo ?? '');
      if (reason === null) return;
      const motive = reason.trim();
      if (!motive) {
        msg('Informe o motivo antes de salvar.');
        return;
      }
      let query = db.from(key).update({motivo: motive})
        .eq('id', row.id).eq('aprovado', row.aprovado);
      query = row.motivo === null ? query.is('motivo', null) : query.eq('motivo', row.motivo);
      await completeAction(key, () => query.select('id').single(), 'Motivo registrado.');
    });
  }
  if (['mortalidade', 'producao'].includes(key) && !row.aprovado) {
    add('Aprovar lançamento', async () => {
      if (confirm('Aprovar este lançamento?')) {
        await completeAction(key, () => update({aprovado: true}, ['aprovado', false]), 'Lançamento aprovado.');
      }
    });
  }
  if (key === 'perfis') {
    if (row.ativo) add('Redefinir senha', () => resetTeamPassword(row));
    if (String(row.id) !== String(user.id)) {
      const label = row.ativo ? 'Desativar acesso' : 'Reativar acesso';
      add(label, async () => {
        if (!confirm(label + ' de ' + row.nome + '?')) return;
        await completeAction(key, () => update({ativo: !row.ativo}, ['ativo', row.ativo]),
          row.ativo ? 'Acesso desativado.' : 'Acesso reativado.');
      });
    }
  }
  if (key === 'recebimentos' && !row.confirmado) {
    add('Confirmar recebimento', () => confirmSaleReceipt(row));
  }
  if (key === 'comissoes' && ['prevista', 'liberada'].includes(row.status) &&
      Number(row.valor_liberado) > Number(row.valor_pago)) {
    add('Registrar pagamento', () => commissionPayment(row));
  }
  if (editableRecords.has(key)) add('Editar', () =>
    key === 'clientes' && 'tipo_pessoa' in row ? editDetailedClient(row) : editRecord(key, row));
}

async function collectionFeedCost(row) {
  const version = loadVersion;
  const response = await db.from('ninho_custos_racao_coleta').select('custo_kg')
    .eq('producao_id', row.id).maybeSingle();
  if (version !== loadVersion) return;
  if (response.error) {
    msg(['PGRST205','42P01'].includes(response.error.code)
      ? 'Aplique no Supabase a atualização Resultado por lote e galpão.'
      : response.error.message);
    return;
  }

  const dialog = el('dialog');
  const title = el('h2','Custo da ração da coleta nº '+row.id);
  const form = el('form');
  const status = el('p');
  status.className = 'editmsg';
  status.setAttribute('role','status');
  const field = investmentField(form,'Custo da ração consumida (R$/kg)','custo','number',response.data?.custo_kg ?? '');
  field.min = '0';
  field.max = '99999999.9999';
  field.step = '0.0001';
  const save = el('button','Salvar custo');
  const close = el('button','Fechar');
  close.type = 'button';
  close.onclick = () => dialog.close();
  form.append(save,close,status);
  dialog.append(title,el('p','Consumo registrado: '+kilos(row.racao_consumida_kg)),
    el('p','Use o custo por kg da ração efetivamente consumida. Para limpar o custo, deixe o campo vazio e salve.'),form);
  form.onsubmit = async event => {
    event.preventDefault();
    save.disabled = true;
    status.textContent = '';
    try {
      const result = await db.rpc('ninho_salvar_custo_racao_coleta',{
        p_coleta:row.id,p_custo_kg:field.value === '' ? null : field.valueAsNumber
      });
      if (result.error) throw new Error(result.error.message);
      dialog.close();
      if (version === loadVersion) msg('Custo de ração atualizado para esta coleta.');
    } catch (error) {
      status.textContent = error.message;
    } finally {
      save.disabled = false;
    }
  };
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
}

const commissionStatuses = {prevista:'Prevista',liberada:'Liberada',paga:'Paga',cancelada:'Cancelada'};
const commissionFilters = {mes:'',status:'',vendedor_id:''};

function commissionRateForm(team) {
  const section = el('section');
  section.append(el('h3','Cadastrar percentual por vendedor'));
  const sellers = team.filter(item=>item.ativo && item.perfil==='comercial');
  if (!sellers.length) {
    const addSeller = el('button','Abrir Equipe e comissões');
    addSeller.onclick = () => show('perfis');
    section.append(el('p','Cadastre um usuário com perfil Comercial para definir o percentual de comissão.'),addSeller);
    return section;
  }

  const form = el('form');
  form.className = 'grid';
  const chooser = investmentField(form,'Vendedor','vendedor','select','',true);
  addOption(chooser,'','Selecione o vendedor');
  for (const item of sellers) addOption(chooser,item.id,item.nome);
  const rate = investmentField(form,'Comissão sobre a venda (%)','percentual','number','',true);
  rate.min = '0';
  rate.max = '100';
  rate.step = '0.01';
  const save = el('button','Salvar percentual');
  const status = el('p');
  status.setAttribute('role','status');
  status.className = 'price-note';
  const selected = () => sellers.find(item=>String(item.id)===chooser.value);
  chooser.onchange = () => {
    const seller = selected();
    rate.value = seller ? String(seller.comissao_percentual) : '';
    rate.disabled = save.disabled = !seller;
    status.textContent = '';
  };
  chooser.onchange();
  form.append(save,status);
  form.onsubmit = async event => {
    event.preventDefault();
    const seller = selected();
    const value = rate.valueAsNumber;
    if (!seller || save.disabled) return;
    if (!Number.isFinite(value) || value<0 || value>100 || Math.round(value*100)/100!==value) {
      status.textContent = 'Informe um percentual de 0 a 100, com até duas casas decimais.';
      return;
    }
    chooser.disabled = rate.disabled = save.disabled = true;
    status.textContent = '';
    try {
      const response = await db.from('perfis').update({comissao_percentual:value})
        .eq('id',seller.id).eq('ativo',true).eq('perfil','comercial')
        .eq('comissao_percentual',seller.comissao_percentual).select('comissao_percentual').maybeSingle();
      if (response.error) throw new Error(response.error.message);
      if (!response.data) throw new Error('O cadastro do vendedor mudou. Reabra a aba para conferir o percentual atual.');
      seller.comissao_percentual = response.data.comissao_percentual;
      status.textContent = 'Percentual salvo para '+seller.nome+'.';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      chooser.disabled = rate.disabled = save.disabled = false;
    }
  };
  section.append(form);
  return section;
}

function commissionFilterForm(team, admin) {
  const form = el('form');
  form.className = 'grid client-filters';
  const month = investmentField(form,'Mês da venda','mes','month',commissionFilters.mes);
  month.max = today().slice(0,7);
  const status = investmentField(form,'Situação','status','select');
  addOption(status,'','Todas as situações');
  for (const [value,label] of Object.entries(commissionStatuses)) addOption(status,value,label);
  status.value = commissionFilters.status;
  if (admin) {
    const seller = investmentField(form,'Filtrar por vendedor','vendedor_id','select');
    addOption(seller,'','Todos os vendedores');
    for (const item of team) addOption(seller,item.id,item.nome+(item.ativo ? '' : ' · Inativo'));
    seller.value = commissionFilters.vendedor_id;
  }
  const clear = el('button','Limpar filtros');
  clear.type = 'button';
  clear.onclick = () => {
    Object.assign(commissionFilters,{mes:'',status:'',vendedor_id:''});
    show('comissoes');
  };
  form.append(el('button','Filtrar'),clear);
  form.onsubmit = event => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(form));
    Object.assign(commissionFilters,{...values,vendedor_id:values.vendedor_id || ''});
    show('comissoes');
  };
  return form;
}

function commissionSummary(rows) {
  const sums = {prevista:0,liberada:0,paga:0};
  for (const row of rows) {
    if (row.status==='cancelada') continue;
    const valor = Number(row.valor ?? 0), liberado = Number(row.valor_liberado ?? 0), pago = Number(row.valor_pago ?? 0);
    sums.prevista += Math.max(0,valor-liberado);
    sums.liberada += Math.max(0,liberado-pago);
    sums.paga += pago;
  }
  return financialCards([
    ['A liberar nesta página',money(sums.prevista)],
    ['Disponível para pagar nesta página',money(sums.liberada)],
    ['Pago nesta página',money(sums.paga)]
  ]);
}

function commissionPayment(row) {
  const dialog = el('dialog');
  const form = el('form');
  form.className = 'grid';
  const available = (Number(row.valor_liberado) - Number(row.valor_pago)).toFixed(2);
  const title = el('h2', 'Pagamento da comissão #' + row.id);
  const status = el('p');
  status.className = 'editmsg';
  status.setAttribute('role', 'status');
  const fields = [
    ['valor', 'Valor pago (R$)', 'number'],
    ['observacao', 'Observação', 'text']
  ];
  for (const [name, text, type] of fields) {
    const label = el('label', text);
    const input = el('input');
    input.name = name;
    input.type = type;
    input.required = name !== 'observacao';
    if (name === 'valor') {
      input.min = '0.01';
      input.max = available;
      input.step = '0.01';
      input.value = available;
    }
    label.append(input);
    form.append(label);
  }
  salePaymentField(form,'forma','Forma de pagamento',null,true);
  const submit = el('button', 'Salvar pagamento');
  const cancel = el('button', 'Cancelar');
  cancel.type = 'button';
  cancel.onclick = () => dialog.close();
  form.append(cancel, submit);
  dialog.append(title, el('p', 'Saldo liberado ' + money(available)), form, status);
  const operation = crypto.randomUUID();
  form.onsubmit = async event => {
    event.preventDefault();
    const data = new FormData(form);
    submit.disabled = true;
    status.textContent = '';
    try {
      const result = await db.rpc('registrar_pagamento_comissao', {
        p_comissao_id: row.id, p_valor: Number(data.get('valor')),
        p_forma_pagamento: data.get('forma'), p_chave_operacao: operation,
        p_observacao: data.get('observacao') || null
      });
      if (result.error) throw new Error(result.error.message);
      dialog.close();
      if (selectedModule === 'comissoes') {
        await show('comissoes');
        if (selectedModule === 'comissoes') msg('Pagamento registrado.');
      }
    } catch (error) {
      status.textContent = error.message;
      submit.disabled = false;
    }
  };
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
}

function recordColumns(key, row) {
  if (key==='recebimentos') return ['venda_id','data','forma_pagamento','valor','confirmado'];
  if (key==='comissoes') return ['venda_id','data_venda','vendedor_id','percentual','valor','valor_liberado',
    'valor_pago','status','data_pagamento'];
  return Object.keys(row).filter(column =>
    (column !== 'id' || !personRecords.has(key))
    && !['linha_estornavel', 'ovos_estornaveis', 'cancelado_por', 'chave_operacao', 'venda_relacionada', 'rastreio_obrigatorio', 'pedido_recorrente_id'].includes(column));

}

function personName(value, name) {
  if (value === null || value === undefined || value === '') return 'Não informado';
  return name || 'Nome indisponível';
}

function visibleValue(key, row, column, people) {
  const value = row[column];
  if (key === 'comissoes') {
    if (column==='status') return commissionStatuses[value] || '—';
    if (column==='data_venda') return investmentDate(row.venda_comissao?.data);
    if (column==='data_pagamento') return investmentDate(value);
  }
  if (key==='recebimentos' && column==='confirmado') return value ? 'Confirmado' : 'Pendente';
  if (key==='recebimentos' && column==='data') return investmentDate(value);
  if (key === 'recebimentos' && column === 'venda_id' && value != null) {
    return receiptSaleLabel(row.venda_relacionada || {id:value});
  }
  if (['lotes','produtos'].includes(key) && column === 'ativo' && row.cancelado_em) return 'Cancelado';
  if (key === 'clientes' && column === 'tipo_pessoa') return clientPersonTypes[value] || 'Não informado';
  if (key === 'clientes' && column === 'modalidade_compra') return clientPurchaseTypes[value] || 'Não informada';
  if (key === 'clientes' && column === 'frequencia_compra') return clientFrequencies[value] || '';
  const names = people.get(String(row.id));
  if (personFields.has(column)) {
    return personName(value, names?.registro?.[column]);
  }
  if (key === 'auditoria' && ['dados_anteriores', 'dados_novos'].includes(column)
    && value && typeof value === 'object' && !Array.isArray(value)) {
    const display = {};
    for (const [name, content] of Object.entries(value)) {
      const personId = name === 'id' && personRecords.has(row.tabela);
      if (personId && typeof value.nome === 'string' && value.nome.trim()) continue;
      const person = personId || personFields.has(name);
      const label = personId ? 'Nome' : person ? fieldLabel(key, name) : name;
      display[label] = person ? personName(content, names?.[column]?.[name]) : content;
    }
    return JSON.stringify(display);
  }
  return value;
}

function tableFor(key, rows, actions, people = new Map()) {
  const columns = key === 'clientes' && 'tipo_pessoa' in rows[0]
    ? ['nome','tipo_pessoa','modalidade_compra','categoria','whatsapp','telefone','cidade','ativo']
    : recordColumns(key, rows[0]);
  const wrap = el('div');
  wrap.className = 'scroll';
  const table = el('table');
  const header = el('tr');
  if (actions) header.append(el('th', 'Ações'));
  columns.forEach(column => header.append(el('th', fieldLabel(key, column))));
  table.append(header);
  for (const row of rows) {
    const tr = el('tr');
    if (actions) {
      const td = el('td');
      rowActions(key, row, td);
      tr.append(td);
    }
    for (const column of columns) {
      const value = visibleValue(key, row, column, people);
      const display = key==='recebimentos' && column==='valor' ? money(value)
        : key==='comissoes' && ['valor','valor_liberado','valor_pago'].includes(column) && value!=null ? money(value)
        : key==='comissoes' && column==='percentual' && value!=null ? Number(value).toLocaleString('pt-BR')+'%'
        : column === 'fase_alojamento' ? fasesPoedeiras[value] ?? ''
        : ['linha', 'linha_movimentada'].includes(column) ? lineLabel(value)
        : value === null ? '' : typeof value === 'object' ? JSON.stringify(value)
        : typeof value === 'boolean' ? (value ? 'Sim' : 'Não') : String(value ?? '');
      const cancelled = ['status', 'situacao', 'ativo'].includes(column)
        && typeof display === 'string' && /^cancelad[oa]$/i.test(display);
      const cell = el('td');
      if (cancelled) {
        cell.append(cancellationBadge(display));
      } else {
        const auditedCancellation = key === 'auditoria' && column === 'dados_novos' && (
          row.operacao === 'ESTORNO'
          || ['cancelado','cancelada'].includes(row.dados_novos?.status)
          || (row.dados_novos?.cancelado_em && row.dados_novos.cancelado_em !== row.dados_anteriores?.cancelado_em)
        );
        if (auditedCancellation) cell.append(cancellationBadge(row.dados_novos?.status), ' ');
        cell.append(display);
      }
      tr.append(cell);
    }
    table.append(tr);
  }
  wrap.append(table);
  return wrap;
}

function buildRowsCsv(key, rows, people) {
  const columns = recordColumns(key, rows[0]);
  const headers = columns.map(column => personFields.has(column) ? fieldLabel(key, column) : column);
  return [headers, ...rows.map(row => columns.map(column => visibleValue(key, row, column, people)))]
    .map(row => row.map(value => '"' + String(value ?? '').replace(/^[=+@-]/, "'$&").replaceAll('"', '""') + '"').join(';'))
    .join('\n');
}

function exportRows(key, rows, people) {
  const csv = buildRowsCsv(key, rows, people);
  const link = el('a');
  link.href = URL.createObjectURL(new Blob(['\ufeff', csv], {type: 'text/csv'}));
  link.download = key + '.csv';
  link.click();
  URL.revokeObjectURL(link.href);
}

const teamRoles = {
  comercial: 'Comercial',
  producao: 'Produção',
  logistica: 'Logística',
  financeiro: 'Financeiro',
  gerente: 'Gerência',
  administrador: 'Administrador'
};

function teamRegistration(result) {
  const section = el('section');
  section.append(el('h3', 'Cadastrar usuário'));
  const form = el('form');
  form.className = 'grid';

  const addField = (name, label, input) => {
    const wrapper = el('label', label);
    input.name = name;
    input.required = true;
    wrapper.append(input);
    form.append(wrapper);
    return wrapper;
  };

  const name = el('input');
  name.autocomplete = 'name';
  name.maxLength = 120;
  addField('nome', 'Nome completo', name);
  const email = el('input');
  email.type = 'email';
  email.maxLength = 254;
  addField('email', 'E-mail de acesso', email);

  const role = el('select');
  for (const [value, label] of Object.entries(teamRoles)) addOption(role, value, label);
  addField('perfil', 'Perfil de acesso', role);

  const rate = el('input');
  rate.type = 'number';
  rate.step = '0.01';
  rate.min = '0';
  rate.max = '100';
  rate.value = '3';
  const rateLabel = addField('comissao', 'Comissão (%)', rate);
  role.onchange = () => {
    rateLabel.hidden = role.value !== 'comercial';
    rate.disabled = rateLabel.hidden;
  };

  const delivery = el('select');
  addOption(delivery, 'link', 'Gerar link para compartilhar');
  addOption(delivery, 'email', 'Solicitar envio por e-mail');
  addField('entrega', 'Convite', delivery);
  const submit = el('button', 'Cadastrar e preparar convite');
  const feedback = el('p');
  feedback.setAttribute('role', 'status');
  form.append(submit);
  section.append(form, feedback);

  if (result) {
    if (result.status === 'link') {
      feedback.textContent = (result.action === 'redefinir' ? 'Link para redefinir a senha pronto.' : 'Convite pronto.')
        + ' Compartilhe somente com ' + result.email + '.';
      const link = el('input');
      link.type = 'text';
      link.readOnly = true;
      link.value = result.link;
      const label = el('label', 'Link para criar a senha');
      label.append(link);
      const copy = el('button', 'Copiar link de acesso');
      copy.type = 'button';
      copy.onclick = async () => {
        try {
          await navigator.clipboard.writeText(link.value);
          feedback.textContent = 'Link copiado. Envie para ' + result.email + '.';
        } catch {
          link.select();
          feedback.textContent = 'Pressione Ctrl + C para copiar o link selecionado.';
        }
      };
      const whatsapp = el('a', 'Abrir WhatsApp Web');
      whatsapp.href = 'https://web.whatsapp.com/';
      whatsapp.target = '_blank';
      whatsapp.rel = 'noopener noreferrer';
      const mail = el('a', 'Abrir e-mail com o link');
      const subject = result.action === 'redefinir' ? 'Redefina sua senha no Ninho dos Quatro' : 'Seu acesso ao Ninho dos Quatro';
      const message = 'Olá! Use este link para definir sua senha de acesso ao Ninho dos Quatro:\n\n' + result.link;
      mail.href = 'mailto:' + encodeURIComponent(result.email) + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(message);
      const share = el('p');
      share.append(whatsapp, document.createTextNode(' · '), mail);
      section.append(label, copy, share);
    } else if (result.status === 'email_solicitado') {
      feedback.textContent = 'Envio solicitado para ' + result.email + '. A pessoa pode abrir o e-mail para criar a senha.';
    } else {
      feedback.textContent = result.action === 'redefinir'
        ? 'Não foi possível gerar a redefinição. Use Redefinir senha para tentar novamente.'
        : 'Cadastro salvo. Confira os dados abaixo e tente gerar o link novamente.';
    }
  }

  if (result?.action === 'cadastrar' && result.status.endsWith('_indisponivel')) {
    name.value = result.request.nome;
    email.value = result.request.email;
    role.value = result.request.perfil;
    rate.value = result.request.comissao;
  }
  role.onchange();

  form.onsubmit = async event => {
    event.preventDefault();
    submit.disabled = true;
    feedback.textContent = 'Preparando convite…';
    const request = {
      acao: 'cadastrar',
      nome: name.value.trim(),
      email: email.value.trim(),
      perfil: role.value,
      comissao: rate.disabled ? 0 : rate.valueAsNumber,
      entrega: delivery.value
    };

    try {
      await submitTeamRequest(request);
    } catch (error) {
      feedback.textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  };
  return section;
}

async function submitTeamRequest(request) {
  const response = await db.functions.invoke('ninho-cadastrar-usuario', { body: request });
  if (response.error) {
    let details;
    try { details = await response.error.context?.json(); } catch { /* A resposta pode não conter JSON. */ }
    throw new Error(details?.error || 'O serviço de cadastro não respondeu. Confira se a função foi publicada.');
  }
  if (selectedModule === 'perfis') await show('perfis', 0, { ...response.data, request });
}

function resetTeamPassword(row) {
  const dialog = el('dialog');
  const form = el('form');
  form.className = 'grid';
  const label = el('label', 'Como entregar o link?');
  const delivery = el('select');
  addOption(delivery, 'link', 'Gerar link para compartilhar');
  addOption(delivery, 'email', 'Solicitar envio por e-mail');
  label.append(delivery);
  const submit = el('button', 'Preparar redefinição');
  const cancel = el('button', 'Cancelar');
  cancel.type = 'button';
  cancel.onclick = () => dialog.close();
  const status = el('p');
  status.setAttribute('role', 'status');
  form.append(label, cancel, submit);
  dialog.append(el('h2', 'Redefinir senha de ' + row.nome), form, status);
  form.onsubmit = async event => {
    event.preventDefault();
    submit.disabled = true;
    status.textContent = 'Preparando link…';
    try {
      await submitTeamRequest({ acao: 'redefinir', usuario_id: row.id, entrega: delivery.value });
      dialog.close();
    } catch (error) {
      status.textContent = error.message;
      submit.disabled = false;
    }
  };
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
}

async function activateTeamAccount(openingUrl) {
  const login = $('login');
  const title = el('h2', 'Crie sua senha de acesso');
  const back = el('a', 'Voltar ao login');
  back.href = openingUrl.pathname;
  login.replaceChildren(title, back);
  const fragment = new URLSearchParams(openingUrl.hash.slice(1));
  const tokenHash = fragment.get('token_hash');
  let session;
  if (tokenHash) {
    const result = await db.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' });
    if (!result.error) session = result.data.session;
  } else if (fragment.get('type') === 'recovery' && fragment.has('access_token')) {
    const result = await db.auth.getSession();
    if (!result.error && result.data.session?.access_token === fragment.get('access_token')) {
      session = result.data.session;
    }
  }

  history.replaceState(null, '', openingUrl.pathname + openingUrl.search);
  if (!session) {
    msg('O link expirou ou já foi usado. Peça um novo convite ao administrador.');
    return;
  }

  const form = el('form');
  const makePassword = label => {
    const wrapper = el('label', label);
    const input = el('input');
    input.type = 'password';
    input.autocomplete = 'new-password';
    input.minLength = 8;
    input.required = true;
    wrapper.append(input);
    form.append(wrapper);
    return input;
  };
  const password = makePassword('Senha nova');
  const repeat = makePassword('Confirme a senha');
  const save = el('button', 'Salvar senha');
  form.append(save);
  login.insertBefore(form, back);
  form.onsubmit = async event => {
    event.preventDefault();
    if (password.value !== repeat.value) {
      msg('As duas senhas precisam ser iguais.');
      return;
    }
    save.disabled = true;
    try {
      const { error } = await db.auth.updateUser({ password: password.value });
      if (error) throw new Error(error.message);
      form.reset();
      history.replaceState(null, '', openingUrl.pathname);
      const allowed = await start();
      if (allowed !== false && $('app').hidden) window.location.replace(openingUrl.pathname);
    } catch (error) {
      msg('Não foi possível salvar a senha. ' + error.message);
      save.disabled = false;
    }
  };
}

const editableRecords = new Set(['galpoes', 'lotes', 'clientes', 'produtos', 'funcionarios', 'perfis']);
let selectedModule, loadVersion = 0;
const pageSize = 100;

const investmentStatuses = {planejado: 'Planejado', parcial: 'Pago em parte', vencido: 'Vencido', quitado: 'Quitado'};
const investmentPriorities = {baixa:'Baixa',normal:'Normal',alta:'Alta'};
const investmentCategories = ['Compra do imóvel', 'Obras e galpões', 'Equipamentos', 'Aquisição de aves', 'Fábrica de ração', 'Energia e água', 'Veículos', 'Outros'];

function investmentField(form, label, name, type, value = '', required = false) {
  const wrapper = el('label', label);
  const field = el(type === 'select' ? 'select' : 'input');
  if (type !== 'select') field.type = type;
  field.name = name;
  field.value = value;
  field.required = required;
  wrapper.append(field);
  form.append(wrapper);
  return field;
}

function investmentDate(date) {
  return date ? date.split('-').reverse().join('/') : '—';
}

function investmentTable(columns) {
  const wrapper = el('div');
  wrapper.className = 'scroll investment-table';
  const table = el('table');
  const head = el('thead');
  const header = el('tr');
  for (const label of columns) {
    const heading = el('th', label);
    heading.scope = 'col';
    header.append(heading);
  }
  head.append(header);
  const body = el('tbody');
  table.append(head, body);
  wrapper.append(table);
  return {wrapper, body};
}

function newInvestmentForm(module = 'investimentos', expanded = false, item = null, refresh) {
  const section = el(item ? 'dialog' : 'details');
  section.className = 'investment-box';
  const form = el('form');
  form.className = 'grid';
  const description = investmentField(form,'Descrição','descricao','text',item?.descricao || '',true);
  description.placeholder = 'Ex. reforma do telhado do Galpão 1';
  description.maxLength = 150;
  const category = investmentField(form, 'Categoria', 'categoria', 'text',
    item?.categoria ?? (module === 'configuracoes' ? 'Compra do imóvel' : ''), true);
  category.maxLength = 100;
  category.setAttribute('list', 'investment-categories');
  const suggestions = el('datalist');
  suggestions.id = 'investment-categories';
  for (const item of investmentCategories) addOption(suggestions, item, item);
  const amount = investmentField(form,'Valor previsto (R$)','valor','number',item?.valor ?? '',true);
  amount.step = '0.01';
  amount.min = item?.valor === 0 ? '0' : '0.01';
  amount.max = '999999999999.99';
  investmentField(form,'Data do cadastro','data','date',item?.data || today(),true);
  investmentField(form,'Vencimento previsto','vencimento','date',item?.vencimento || '');
  if (expanded) {
    investmentField(form,'Projeto ou etapa','projeto','text',item?.projeto || '').maxLength = 120;
    investmentField(form,'Fornecedor ou contratado','fornecedor','text',item?.fornecedor || '').maxLength = 120;
    investmentField(form,'Nota, contrato ou referência','referencia_documento','text',item?.referencia_documento || '').maxLength = 120;
    const priority = investmentField(form,'Prioridade','prioridade','select');
    addOption(priority,'','Sem classificação');
    for (const [key,label] of Object.entries(investmentPriorities)) addOption(priority,key,label);
    priority.value = item?.prioridade ?? (item ? '' : 'normal');
    investmentField(form,'Observações','observacao','text',item?.observacao || '').maxLength = 500;
  }
  const submit = el('button',item ? 'Salvar alterações' : 'Salvar investimento');
  const error = el('p');
  error.className = 'editmsg price-note';
  error.setAttribute('role','status');
  if (item) {
    const back = el('button','Voltar');
    back.type = 'button';
    back.onclick = () => section.close();
    form.append(back);
  }
  form.append(suggestions,error,submit);
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    const fields = Object.fromEntries(new FormData(form));
    if (!fields.descricao.trim() || !fields.categoria.trim()) {
      error.textContent = 'Preencha a descrição e a categoria.';
      return;
    }
    const payload = {descricao:fields.descricao.trim(),categoria:fields.categoria.trim(),valor:fields.valor,
      data:fields.data,vencimento:fields.vencimento || null};
    if (expanded) for (const name of ['projeto','fornecedor','referencia_documento','prioridade','observacao']) {
      payload[name] = fields[name].trim() || null;
    }
    submit.disabled = true;
    error.textContent = '';
    try {
      const response = item ? await db.rpc('ninho_editar_investimento',{
        p_id:item.id,p_versao:item.versao,p_descricao:payload.descricao,p_categoria:payload.categoria,p_valor:payload.valor,
        p_data:payload.data,p_vencimento:payload.vencimento,p_projeto:payload.projeto,p_fornecedor:payload.fornecedor,
        p_referencia:payload.referencia_documento,p_prioridade:payload.prioridade,p_observacao:payload.observacao
      }) : await db.from('investimentos').insert(payload);
      if (response.error) throw new Error(response.error.message);
      if (item) section.close();
      if (refresh) await refresh(item ? 'Investimento atualizado.' : 'Investimento registrado.');
      else if (selectedModule===module) {
        await show(module);
        if (selectedModule===module) msg('Investimento registrado.');
      }
    } catch (failure) {
      error.textContent = failure.message;
    } finally {
      submit.disabled = false;
    }
  };
  section.append(item ? el('h2','Editar investimento') :
    el('summary',module === 'configuracoes' ? 'Lançar compra do imóvel ou investimento' : 'Novo investimento'),form);
  if (item) section.addEventListener('close',()=>section.remove(),{once:true});
  return section;
}

function investmentPayment(item, refresh) {
  const dialog = el('dialog');
  const form = el('form');
  form.className = 'grid';
  const value = investmentField(form, 'Valor pago (R$)', 'valor', 'number', '', true);
  value.min = '0.01';
  value.max = String(item.saldo);
  value.step = '0.01';
  value.value = value.max;
  const date = investmentField(form, 'Data do pagamento', 'data', 'date', today(), true);
  date.max = today();
  salePaymentField(form,'forma','Forma de pagamento',null,true);
  investmentField(form, 'Observação', 'observacao', 'text').maxLength = 300;
  const back = el('button', 'Voltar');
  back.type = 'button';
  back.onclick = () => dialog.close();
  const submit = el('button', 'Registrar pagamento');
  const error = el('p');
  error.setAttribute('role', 'alert');
  error.className = 'editmsg price-note';
  form.append(error, back, submit);
  dialog.append(el('h2', 'Registrar pagamento'), el('p', item.descricao + ' · Saldo ' + money(item.saldo)), form);
  dialog.addEventListener('close', () => dialog.remove(), {once:true});
  document.body.append(dialog);
  dialog.showModal();

  let operation = null;
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    const fields = Object.fromEntries(new FormData(form));
    operation ??= {p_id:item.id,p_valor:fields.valor,p_data:fields.data,p_forma:fields.forma,
      p_observacao:fields.observacao || null,p_operacao:crypto.randomUUID()};
    submit.disabled = back.disabled = true;
    error.textContent = '';
    try {
      const result = await db.rpc('ninho_registrar_pagamento_investimento', operation);
      if (result.error) throw Object.assign(new Error(result.error.message), {code:result.error.code});
      dialog.close();
      if (refresh) await refresh('Pagamento registrado.');
      else if (selectedModule === 'investimentos') {
        await show('investimentos');
        if (selectedModule === 'investimentos') msg('Pagamento registrado.');
      }
    } catch (failure) {
      if (failure.code && !/^PGRST00/.test(failure.code)) {
        operation = null;
        error.textContent = failure.message;
      } else {
        error.textContent = 'Não foi possível confirmar o resultado. Clique em Registrar pagamento para conferir a mesma operação.';
        for (const input of form.querySelectorAll('input,select')) input.disabled = true;
      }
      submit.disabled = back.disabled = false;
    }
  };
}

async function investmentPayments(item) {
  const result = await db.rpc('ninho_pagamentos_investimento', {p_id:item.id});
  if (selectedModule !== 'investimentos') return;
  if (result.error) return msg(result.error.message);
  const dialog = el('dialog');
  dialog.append(el('h2','Detalhes e pagamentos'),el('p',item.descricao));
  const details = el('dl');
  for (const [label,value] of [['Projeto',item.projeto],['Fornecedor',item.fornecedor],
    ['Nota, contrato ou referência',item.referencia_documento],['Observações',item.observacao],
    ['Previsto',money(item.valor)],['Pago',money(item.pago)],['Saldo',money(item.saldo)]]) {
    if (value) details.append(el('dt',label),el('dd',value));
  }
  dialog.append(details,el('h3','Histórico de pagamentos'));
  if (!result.data.length) {
    dialog.append(el('p', item.quitacao_legada
      ? 'Quitado em um lançamento anterior, sem parcelas discriminadas.'
      : 'Ainda não há pagamentos registrados.'));
  } else {
    const {wrapper, body} = investmentTable(['Data', 'Forma de pagamento', 'Valor pago', 'Observação']);
    for (const payment of result.data) {
      const row = el('tr');
      row.append(...[investmentDate(payment.data_pagamento), payment.forma_pagamento || '—',
        money(payment.valor), payment.observacao || '—'].map(value => el('td',value)));
      body.append(row);
    }
    dialog.append(wrapper);
  }
  const close = el('button', 'Fechar');
  close.onclick = () => dialog.close();
  dialog.append(close);
  dialog.addEventListener('close', () => dialog.remove(), {once:true});
  document.body.append(dialog);
  dialog.showModal();
}

async function investmentsView(view, version) {
  let page = 0;
  let params = {p_busca:'',p_situacao:'',p_prioridade:'',p_inicio:null,p_fim:null};
  const fetchPage = next => db.rpc('ninho_investimentos_detalhados',{...params,p_pagina:next});
  const initial = await fetchPage(0);
  if (version!==loadVersion) return true;
  if (initial.error?.code==='PGRST202') {
    view.append(el('p','Execute Instalar_Investimentos.sql no Supabase para liberar o painel e os dados completos.'));
    return false;
  }
  if (initial.error || !initial.data) {
    view.append(el('p',initial.error?.message || 'Não foi possível carregar os investimentos.'));
    return true;
  }

  const metrics = el('div');
  const filters = el('form');
  filters.className = 'grid client-filters';
  const search = investmentField(filters,'Buscar investimento','busca','search');
  search.placeholder = 'Descrição, projeto, fornecedor ou documento';
  search.maxLength = 120;
  const situation = investmentField(filters,'Situação','situacao','select');
  addOption(situation,'','Todas');
  for (const [key,label] of Object.entries(investmentStatuses)) addOption(situation,key,label);
  const priority = investmentField(filters,'Prioridade','prioridade','select');
  addOption(priority,'','Todas');
  for (const [key,label] of Object.entries(investmentPriorities)) addOption(priority,key,label);
  const from = investmentField(filters,'Cadastro a partir de','inicio','date');
  const until = investmentField(filters,'Cadastro até','fim','date');
  const clear = el('button','Limpar filtros');
  clear.type = 'button';
  clear.onclick = () => {filters.reset(); filters.requestSubmit();};
  filters.append(el('button','Filtrar'),clear);

  const records = el('div');
  records.setAttribute('aria-live','polite');
  let sequence = 0;
  const load = async (next, feedback = '') => {
    const token = ++sequence;
    records.setAttribute('aria-busy','true');
    try {
      const result = await fetchPage(next);
      if (version!==loadVersion || token!==sequence) return;
      if (result.error || !result.data) throw new Error(result.error?.message || 'Não foi possível consultar os investimentos.');
      if (next>0 && !result.data.registros.length) return load(next-1,feedback);
      page = next;
      render(result.data);
      if (feedback) msg(feedback);
    } catch (error) {
      if (version===loadVersion && token===sequence) msg(error.message);
    } finally {
      if (token===sequence) records.setAttribute('aria-busy','false');
    }
  };

  const registration = newInvestmentForm('investimentos',true,null,async feedback=>{
    registration.querySelector('form').reset();
    registration.open = false;
    await load(0,feedback);
  });
  registration.open = !initial.data.total_filtrado;
  const render = data => {
    const totals = data.resumo;
    metrics.replaceChildren(el('h3','Resumo dos investimentos'),financialCards([
      ['Valor previsto',money(totals.total)],['Pago',money(totals.pago)],['Saldo a pagar',money(totals.aberto)],
      ['Saldo vencido',money(totals.vencido),totals.vencido>0],['A vencer nos próximos 30 dias',money(totals.proximos)]
    ]));
    records.replaceChildren();
    if (!data.registros.length) {
      records.append(el('p','Nenhum investimento para os filtros selecionados.'));
      return;
    }

    const {wrapper,body} = investmentTable(['Investimento','Vencimento','Previsto','Pago','Saldo','Situação','Ações']);
    for (const item of data.registros) {
      const row = el('tr');
      const description = el('td');
      description.append(el('strong',item.descricao),el('span',[item.categoria,item.projeto,item.fornecedor].filter(Boolean).join(' · ')));
      const badge = el('span',investmentStatuses[item.situacao]);
      badge.className = 'investment-status investment-'+item.situacao;
      const statusCell = el('td');
      statusCell.append(badge);
      if (item.prioridade==='alta') statusCell.append(' · Prioridade alta');
      const actions = el('td');
      if (item.saldo>0) {
        const pay = el('button','Registrar pagamento');
        pay.onclick = () => investmentPayment(item,feedback=>load(page,feedback));
        actions.append(pay);
      }
      const history = el('button','Ver detalhes');
      history.onclick = () => investmentPayments(item);
      actions.append(history);
      const other = el('details');
      other.className = 'finance-row-actions';
      const edit = el('button','Editar');
      edit.onclick = () => {
        const dialog = newInvestmentForm('investimentos',true,item,feedback=>load(page,feedback));
        document.body.append(dialog);
        dialog.showModal();
      };
      other.append(el('summary','Mais ações'),edit);
      rowActions('investimentos',item,other);
      actions.append(other);
      row.append(description,...[investmentDate(item.vencimento),money(item.valor),money(item.pago),money(item.saldo)]
        .map(value=>el('td',value)),statusCell,actions);
      body.append(row);
    }
    records.append(wrapper);
    const summary = el('details');
    summary.className = 'investment-box';
    summary.append(el('summary','Totais por categoria'));
    operationTable(summary,['Categoria','Previsto','Pago','Saldo'],data.categorias.map(item=>[
      item.categoria,money(item.total),money(item.pago),money(item.saldo)
    ]));
    records.append(summary);
    const download = el('button','Exportar página CSV');
    download.onclick = () => exportRows('investimentos',data.registros.map(({quitacao_legada,versao,...item})=>item),new Map());
    records.append(download);
    if (page>0 || data.total_filtrado>20) {
      const previous = el('button','Anterior');
      previous.disabled = page===0;
      previous.onclick = () => load(page-1);
      const next = el('button','Próxima');
      next.disabled = (page+1)*20>=data.total_filtrado;
      next.onclick = () => load(page+1);
      records.append(previous,el('span','Página '+(page+1)),next);
    }
  };

  filters.onsubmit = event => {
    event.preventDefault();
    if (from.value && until.value && from.value>until.value) {
      msg('A data inicial precisa ser anterior ou igual à data final.');
      return;
    }
    params = {p_busca:search.value.trim(),p_situacao:situation.value,p_prioridade:priority.value,
      p_inicio:from.value || null,p_fim:until.value || null};
    load(0);
  };
  view.append(metrics,registration,el('h3','Consultar investimentos'),filters,records,reversalHistory('investimentos'));
  render(initial.data);
  return true;
}

function suppliesPanel(kind) {
  const vaccines = kind === 'vacina';
  const title = vaccines ? 'Vacinas' : 'Rótulos';
  const unit = vaccines ? 'doses' : 'rótulos';
  const panel = el('details');
  panel.className = 'investment-box';
  const content = el('div');
  const notice = el('p');
  notice.setAttribute('role', 'status');
  notice.hidden = true;
  panel.append(el('summary', title), notice, content);
  const tell = message => {
    notice.textContent = message;
    notice.hidden = !message;
  };
  const identify = item => vaccines ? item.nome + ' · lote ' + item.lote : lineLabel(item.linha) + ' · ' + item.nome;

  const load = async (selection, feedback = '') => {
    content.textContent = 'Carregando…';
    const result = await db.from('ninho_insumos').select('id,nome,linha,ovos_por_embalagem,lote,validade,saldo')
      .eq('tipo',kind).order(vaccines ? 'validade' : 'linha').order(vaccines ? 'nome' : 'ovos_por_embalagem').order('id');
    if (!panel.isConnected) return;
    content.replaceChildren();
    if (result.error) {
      tell(result.error.code === 'PGRST205'
        ? 'A atualização de rótulos e vacinas ainda precisa ser aplicada no Supabase.' : result.error.message);
      return;
    }
    tell(feedback);
    const items = result.data;
    if (vaccines) {
      const registration = el('details');
      const form = el('form');
      form.className = 'grid';
      investmentField(form,'Nome da vacina','nome','text','',true).maxLength = 120;
      investmentField(form,'Lote','lote','text','',true).maxLength = 80;
      investmentField(form,'Validade','validade','date','',true);
      const save = el('button','Cadastrar lote');
      form.append(save);
      form.onsubmit = async event => {
        event.preventDefault();
        if (save.disabled) return;
        const data = Object.fromEntries(new FormData(form));
        save.disabled = true;
        try {
          const response = await db.rpc('ninho_cadastrar_vacina', {
            p_nome:data.nome, p_lote:data.lote, p_validade:data.validade
          });
          if (response.error) throw new Error(response.error.message);
          await load(response.data,'Lote disponível. Registre a entrada para lançar as doses.');
        } catch (error) {
          tell(error.message);
        } finally {
          save.disabled = false;
        }
      };
      registration.append(el('summary','Novo lote de vacina'),form);
      content.append(registration);
    }

    if (!items.length) {
      content.append(el('p','Nenhum lote cadastrado.'));
      return;
    }
    const columns = vaccines ? ['Vacina e lote','Validade','Saldo em doses'] : ['Linha','Embalagem','Saldo em rótulos'];
    const balances = investmentTable(columns);
    for (const item of items) {
      const row = el('tr');
      const expiry = el('td', investmentDate(item.validade));
      if (vaccines && item.validade < today()) {
        const badge = el('span','Vencida');
        badge.className = 'investment-status investment-vencido';
        expiry.append(' ',badge);
      }
      row.append(...(vaccines ? [el('td',identify(item)), expiry] : [el('td',lineLabel(item.linha)), el('td',item.nome)]),
        el('td',Number(item.saldo).toLocaleString('pt-BR')));
      balances.body.append(row);
    }
    content.append(balances.wrapper);

    const form = el('form');
    form.className = 'grid';
    const itemField = investmentField(form,vaccines ? 'Vacina e lote' : 'Rótulo','insumo','select','',true);
    addOption(itemField,'','Selecione');
    for (const item of items) addOption(itemField,item.id,identify(item));
    itemField.value = String(selection ?? items[0].id);
    const type = investmentField(form,'Movimentação','tipo','select', '', true);
    const types = {entrada:'Entrada',saida:'Saída',perda:'Perda'};
    for (const [key,label] of Object.entries(types)) addOption(type,key,label);
    const amount = investmentField(form,`Quantidade (${unit})`,'quantidade','number','',true);
    amount.min = '1';
    amount.max = '2147483647';
    amount.step = '1';
    investmentField(form,'Motivo','motivo','text','',true).maxLength = 300;
    const submit = el('button','Registrar movimentação');
    form.append(submit);
    const history = el('div');
    history.setAttribute('aria-live','polite');
    content.append(el('h3','Movimentar ' + title.toLowerCase()),form,el('h3','Últimas movimentações do item'),history);

    let sequence = 0;
    const loadHistory = async () => {
      const id = itemField.value;
      const request = ++sequence;
      history.replaceChildren();
      if (!id) return;
      history.textContent = 'Carregando…';
      const response = await db.from('ninho_movimentos_insumos')
        .select('id,tipo,quantidade,motivo,criado_em,cancelado_em,cancelamento_motivo')
        .eq('insumo_id',id).order('id',{ascending:false}).limit(20);
      if (!history.isConnected || request !== sequence) return;
      history.replaceChildren();
      if (response.error) {
        history.textContent = response.error.message;
        return;
      }
      if (!response.data.length) {
        history.textContent = 'Nenhuma movimentação.';
        return;
      }
      const movements = investmentTable(['Data','Movimentação','Quantidade','Motivo','Situação','Ações']);
      for (const entry of response.data) {
        const row = el('tr');
        row.append(...[
          new Date(entry.criado_em).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}),
          types[entry.tipo],Number(entry.quantidade).toLocaleString('pt-BR'),entry.motivo
        ].map(value => el('td',value)),movementStatus(entry));
        const action = el('td');
        if (!entry.cancelado_em) {
          const cancel = el('button','Cancelar lançamento');
          cancel.onclick = async () => {
            const reason = window.prompt('Motivo do cancelamento');
            if (reason === null) return;
            cancel.disabled = true;
            try {
              const response = await db.rpc('ninho_cancelar_movimento_insumo',{p_id:entry.id,p_motivo:reason});
              if (response.error) throw new Error(response.error.message);
              await load(id,'Movimentação cancelada. Saldo atualizado.');
            } catch (error) {
              tell(error.message);
              cancel.disabled = false;
            }
          };
          action.append(cancel);
        }
        row.append(action);
        movements.body.append(row);
      }
      history.append(movements.wrapper);
    };
    itemField.onchange = loadHistory;
    let pending = null;
    form.onsubmit = async event => {
      event.preventDefault();
      if (submit.disabled) return;
      const data = Object.fromEntries(new FormData(form));
      pending ??= {p_id:data.insumo,p_tipo:data.tipo,p_quantidade:Number(data.quantidade),
        p_motivo:data.motivo,p_operacao:crypto.randomUUID()};
      submit.disabled = true;
      try {
        const response = await db.rpc('ninho_movimentar_insumo',pending);
        if (response.error) throw Object.assign(new Error(response.error.message),{code:response.error.code});
        await load(pending.p_id,'Movimentação registrada.');
      } catch (error) {
        if (error.code && !/^PGRST00/.test(error.code)) {
          pending = null;
          tell(error.message);
        } else {
          tell('Não foi possível confirmar o resultado. Clique novamente para conferir a mesma operação.');
          for (const field of form.querySelectorAll('input,select')) field.disabled = true;
        }
        submit.disabled = false;
      }
    };
    await loadHistory();
  };
  panel.addEventListener('toggle', () => {
    if (panel.open && !content.hasChildNodes()) load();
  });
  return panel;
}

const feedPhases = {
  inicial_1:'Inicial 1', inicial_2:'Inicial 2', crescimento:'Crescimento',
  desenvolvimento:'Desenvolvimento', pre_postura:'Pré-postura', postura:'Postura'
};

const recipeNumber = new Intl.NumberFormat('pt-BR',{maximumFractionDigits:3});

function distributeUnits(total, weights) {
  const base = weights.reduce((sum,weight)=>sum+weight,0n);
  const portions = weights.map((weight,index)=>{
    const raw = total*weight;
    return {index,units:raw/base,remainder:raw%base};
  });
  let leftover = total - portions.reduce((sum,item)=>sum+item.units,0n);
  for (const item of [...portions].sort((a,b)=>Number(b.remainder-a.remainder) || a.index-b.index)) {
    if (!leftover) break;
    item.units++;
    leftover--;
  }
  return portions.map(item=>Number(item.units));
}

function batchIngredients(ingredients, kg) {
  return distributeUnits(BigInt(Math.round(kg*1000)),
    ingredients.map(item=>BigInt(Math.round(Number(item.percentual)*1000)))).map(grams=>grams/1000);
}

function recipeAmounts(values, unit, kg) {
  if (values.some(n=>!Number.isFinite(n) || n<=0 || Math.round(n*1000)/1000!==n)) return null;
  const total = values.reduce((sum,n)=>sum+Math.round(n*1000),0);
  if (unit==='percentual') return total===100000 ? values : null;
  if (!(kg>0 && kg<=999999999.999) || total!==Math.round(kg*1000)) return null;
  const percentages = distributeUnits(100000n,values.map(n=>BigInt(Math.round(n*1000)))).map(n=>n/1000);
  const reproduced = batchIngredients(percentages.map(percentual=>({percentual})),kg);
  return percentages.every(n=>n>0) && reproduced.every((n,i)=>n===values[i]) ? percentages : null;
}

function recipeCalculator(recipe) {
  const section = el('section');
  const inputs = el('div');
  const batch = investmentField(inputs,'Peso do lote para calcular (kg)','peso','number',String(recipe.lote_kg),true);
  batch.min = '0.001';
  batch.max = '999999999.999';
  batch.step = '0.001';
  const table = investmentTable(['Ingrediente','% na receita','Gramas por kg','Kg no lote']);
  const summary = el('p');
  summary.setAttribute('role','status');
  const calculate = () => {
    table.body.replaceChildren();
    const kg = batch.valueAsNumber;
    table.wrapper.hidden = !Number.isFinite(kg) || kg<0.001 || kg>999999999.999
      || Math.round(kg*1000)/1000!==kg;
    if (table.wrapper.hidden) {
      summary.textContent = 'Informe um peso positivo com até três casas decimais.';
      return;
    }
    const weights = batchIngredients(recipe.ingredientes,kg);
    recipe.ingredientes.forEach((ingredient,index)=>{
      const row = el('tr');
      row.append(...[ingredient.nome,recipeNumber.format(ingredient.percentual)+'%',
        recipeNumber.format(Number(ingredient.percentual)*10),recipeNumber.format(weights[index])].map(value=>el('td',value)));
      table.body.append(row);
    });
    summary.textContent = 'Total do lote · '+kilos(kg);
  };
  batch.addEventListener('input',calculate);
  section.append(inputs,table.wrapper,summary);
  calculate();
  return section;
}

function recipeEditor(recipe, refresh, stock = []) {
  const dialog = el('dialog');
  const form = el('form');
  form.className = 'recipe-form';
  const main = el('fieldset');
  main.append(el('legend','Formulação'));
  investmentField(main,'Nome da receita','nome','text',recipe?.nome || '',true).maxLength = 120;
  const phase = investmentField(main,'Fase','fase','select','',true);
  addOption(phase,'','Selecione');
  for (const [value,label] of Object.entries(feedPhases)) addOption(phase,value,label);
  phase.value = recipe?.fase || '';
  const batch = investmentField(main,'Peso padrão do lote (kg)','lote_kg','number',recipe?.lote_kg || 100,true);
  batch.min = '0.001';
  batch.max = '999999999.999';
  batch.step = '0.001';
  investmentField(main,'Observações','observacao','text',recipe?.observacao || '').maxLength = 500;
  const unit = investmentField(main,'Informar cada ingrediente em','unidade','select');
  addOption(unit,'percentual','Percentual (%)');
  addOption(unit,'kg','Quilos no lote padrão (kg)');
  const ingredients = el('div');
  ingredients.className = 'recipe-ingredients';
  const ingredientList = el('datalist');
  ingredientList.id = 'ingredientes-da-receita';
  for (const item of stock) addOption(ingredientList,item.nome,item.nome);
  let previousUnit = unit.value;
  const add = el('button','Adicionar ingrediente');
  add.type = 'button';
  const feedback = el('p');
  feedback.setAttribute('role','status');
  const numberFields = () => [...ingredients.querySelectorAll('input[type=number]')];
  const update = () => {
    const fields = numberFields();
    const useKg = unit.value==='kg';
    const total = fields.reduce((sum,field)=>sum+Math.round((field.valueAsNumber || 0)*1000),0)/1000;
    const target = useKg ? (batch.valueAsNumber || 0) : 100;
    const valid = recipeAmounts(fields.map(field=>field.valueAsNumber),unit.value,batch.valueAsNumber);
    feedback.textContent = useKg ? 'Ingredientes: '+kilos(total)+' de '+kilos(target) :
      'Ingredientes: '+recipeNumber.format(total)+'% de 100%';
    if (valid && batch.validity.valid) feedback.textContent += ' · Lote padrão de '+kilos(batch.valueAsNumber)+'.';
    feedback.classList.toggle('negative',!valid);
    add.disabled = fields.length >= 100;
    for (const field of fields) {
      field.parentElement.firstChild.textContent = useKg ? 'Quantidade no lote (kg)' : 'Participação (%)';
      field.max = useKg ? batch.max : '100';
    }
  };
  const appendIngredient = (item = {}) => {
    const row = el('div');
    row.className = 'recipe-ingredient';
    const ingredient = investmentField(row,'Ingrediente','ingrediente','text',item.nome || '',true);
    ingredient.maxLength = 120;
    ingredient.setAttribute('list',ingredientList.id);
    const amount = investmentField(row,'Participação (%)','quantidade_composicao','number',item.percentual || '',true);
    amount.min = '0.001';
    amount.max = '100';
    amount.step = '0.001';
    amount.addEventListener('input',update);
    const remove = el('button','Remover');
    remove.type = 'button';
    remove.onclick = () => {
      row.remove();
      if (!ingredients.childElementCount) appendIngredient();
      update();
    };
    row.append(remove);
    ingredients.append(row);
    update();
    return row.querySelector('input');
  };
  add.onclick = () => appendIngredient().focus();
  batch.addEventListener('input',update);
  unit.onchange = () => {
    const fields = numberFields();
    if (fields.every(field=>!field.value)) {
      previousUnit = unit.value;
      update();
      return;
    }
    const percentages = recipeAmounts(fields.map(field=>field.valueAsNumber),previousUnit,batch.valueAsNumber);
    if (!percentages || !batch.validity.valid) {
      unit.value = previousUnit;
      feedback.textContent = 'Complete a soma dos ingredientes e o peso do lote para trocar a unidade.';
      return;
    }
    const amounts = unit.value==='kg' ? batchIngredients(percentages.map(percentual=>({percentual})),batch.valueAsNumber)
      : percentages;
    if (amounts.some(n=>n===0)) {
      unit.value = previousUnit;
      feedback.textContent = 'O peso deste lote é pequeno demais para converter todos os ingredientes em gramas.';
      return;
    }
    fields.forEach((field,index)=>{field.value=amounts[index];});
    previousUnit = unit.value;
    update();
  };
  for (const item of recipe?.ingredientes || [{},{}]) appendIngredient(item);

  const back = el('button','Voltar');
  back.type = 'button';
  back.onclick = () => dialog.close();
  const save = el('button',recipe ? 'Salvar nova versão' : 'Salvar receita');
  const error = el('p');
  error.className = 'editmsg';
  error.setAttribute('role','alert');
  form.append(main,el('h3','Ingredientes e quantidades'),ingredientList,ingredients,feedback,add,error,back,save);
  dialog.append(el('h2',recipe ? 'Editar receita' : 'Nova receita de ração'),form);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.append(dialog);
  dialog.showModal();

  let pending = null;
  form.onsubmit = async event => {
    event.preventDefault();
    if (save.disabled) return;
    if (!pending) {
      const data = new FormData(form);
      const names = data.getAll('ingrediente').map(name=>name.trim());
      const percentages = recipeAmounts(numberFields().map(field=>field.valueAsNumber),unit.value,batch.valueAsNumber);
      if (names.some(name=>!name) || !percentages) {
        error.textContent = unit.value==='kg'
          ? 'Informe os ingredientes e confira se a soma é igual ao peso do lote. As quantidades precisam ser representáveis com até três casas no percentual.'
          : 'Preencha os ingredientes e ajuste a soma para 100%.';
        return;
      }
      const itens = names.map((nome,index)=>({nome,percentual:percentages[index]}));
      pending = {p_id:recipe?.formulacao_id || null,p_versao:recipe?.versao || null,
        p_nome:data.get('nome').trim(),p_fase:data.get('fase'),p_lote_kg:data.get('lote_kg'),
        p_ingredientes:itens,p_observacao:data.get('observacao') || null,p_operacao:crypto.randomUUID()};
    }
    save.disabled = true;
    error.textContent = '';
    try {
      const response = await db.rpc('ninho_salvar_formulacao',pending);
      if (response.error) throw Object.assign(new Error(response.error.message),{code:response.error.code});
      dialog.close();
      await refresh('Receita salva.');
    } catch (failure) {
      if (failure.code && !/^PGRST00/.test(failure.code)) {
        pending = null;
        error.textContent = failure.message;
      } else {
        for (const input of form.querySelectorAll('input,select,button[type=button]')) input.disabled = true;
        back.disabled = false;
        error.textContent = 'Não foi possível confirmar o salvamento. Clique em salvar para conferir a mesma operação.';
      }
      save.disabled = false;
    }
  };
}

async function showRecipeVersions(recipe) {
  const result = await db.rpc('ninho_listar_formulacoes',{p_id:recipe.formulacao_id});
  if (selectedModule !== 'fabrica_racao') return;
  if (result.error) return msg(result.error.message);
  const dialog = el('dialog');
  dialog.append(el('h2','Versões da receita'));
  for (const version of result.data) {
    const item = el('details');
    item.className = 'investment-box';
    item.append(el('summary',`Versão ${version.versao} · ${version.nome} · ${feedPhases[version.fase]}`),
      recipeCalculator(version));
    if (version.observacao) item.append(el('p',version.observacao));
    dialog.append(item);
  }
  const close = el('button','Fechar');
  close.onclick = () => dialog.close();
  dialog.append(close);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.append(dialog);
  dialog.showModal();
}

async function feedRecipes(content, isCurrent, refresh) {
  const [result, ingredients] = await Promise.all([
    db.rpc('ninho_listar_formulacoes',{p_id:null}),db.rpc('ninho_dados_ingredientes_fabrica')
  ]);
  if (!isCurrent()) return;
  const stock = ingredients.data?.estoque ?? [];
  content.replaceChildren(el('h3','Formulações'));
  if (result.error) {
    content.append(el('p',result.error.code === 'PGRST202'
      ? 'Execute Instalar_Fabrica_Racao.sql no Supabase para cadastrar formulações.' : result.error.message));
    return;
  }
  const toolbar = el('div');
  toolbar.className = 'recipe-toolbar';
  const newRecipe = el('button','Nova receita');
  newRecipe.onclick = () => recipeEditor(null,refresh,stock);
  const filter = investmentField(toolbar,'Filtrar por fase','fase','select');
  addOption(filter,'','Todas as fases');
  for (const [value,label] of Object.entries(feedPhases)) addOption(filter,value,label);
  toolbar.append(newRecipe);
  const list = el('div');
  const render = () => {
    list.replaceChildren();
    const rows = result.data.filter(item=>!filter.value || item.fase===filter.value);
    if (!rows.length) {
      list.append(el('p','Nenhuma receita cadastrada para exibir.'));
      return;
    }
    for (const recipe of rows) {
      const detail = el('details');
      detail.className = 'investment-box';
      const edit = el('button','Editar receita');
      edit.onclick = () => recipeEditor(recipe,refresh,stock);
      const versions = el('button','Ver versões');
      versions.onclick = () => showRecipeVersions(recipe);
      detail.append(el('summary',recipe.nome +' · '+feedPhases[recipe.fase] +' · Versão '+recipe.versao),
        recipeCalculator(recipe),edit,versions);
      if (recipe.observacao) detail.append(el('p',recipe.observacao));
      list.append(detail);
    }
  };
  filter.onchange = render;
  content.append(toolbar,list);
  render();
}

function readyFeedPurchase(options) {
  const form = el('form');
  form.className = 'grid';
  investmentField(form,'Ração comprada','tipo_racao','text','',true).maxLength = 120;
  investmentField(form,'Fornecedor','fornecedor','text','',true).maxLength = 120;
  const date = investmentField(form,'Data da compra','data','date',today(),true);
  date.max = today();
  const kg = investmentField(form,'Quantidade (kg)','quantidade_kg','number','',true);
  kg.min = '0.001';
  kg.step = '0.001';
  const cost = investmentField(form,'Custo por kg (R$)','custo_kg','number','',true);
  cost.min = '0';
  cost.step = '0.01';
  const barn = investmentField(form,'Galpão de destino (opcional)','galpao_id','select');
  addOption(barn,'','Selecione');
  for (const item of options.galpao_id || []) addOption(barn,item.id,item.nome);
  const total = el('p');
  total.className = 'note price-note';
  total.setAttribute('role','status');
  const update = () => {
    total.textContent = Number.isFinite(kg.valueAsNumber) && Number.isFinite(cost.valueAsNumber)
      ? 'Total da compra · '+money(kg.valueAsNumber*cost.valueAsNumber) : '';
  };
  kg.addEventListener('input',update);
  cost.addEventListener('input',update);
  const submit = el('button','Registrar compra');
  form.append(total,submit);
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    const data = Object.fromEntries(new FormData(form));
    if (!data.tipo_racao.trim() || !data.fornecedor.trim()) {
      msg('Preencha a ração comprada e o fornecedor.');
      return;
    }
    submit.disabled = true;
    await completeAction('racao',()=>db.from('racao').insert({
      tipo_racao:data.tipo_racao.trim(),fornecedor:data.fornecedor.trim(),data:data.data,
      quantidade_kg:data.quantidade_kg,custo_kg:data.custo_kg,galpao_id:data.galpao_id || null,movimentacao:'entrada'
    }),'Compra de ração pronta registrada.');
    submit.disabled = false;
  };
  return form;
}

function operationInput(form,label,name,type,value='',required=false) {
  return investmentField(form,label,name,type,value,required);
}

function operationNumber(form,label,name,step='1',value='',required=true) {
  const input = operationInput(form,label,name,'number',value,required);
  input.step = step;
  input.min = step;
  return input;
}

function operationTable(container,headers,rows) {
  if (!rows.length) {
    container.append(el('p','Nenhum registro para exibir.'));
    return;
  }
  const {wrapper,body} = investmentTable(headers);
  for (const values of rows) {
    const row = el('tr');
    for (const value of values) {
      const cell = el('td');
      cell.append(typeof value === 'object' && value !== null ? value : String(value ?? '—'));
      row.append(cell);
    }
    body.append(row);
  }
  container.append(wrapper);
}

function operationForm(form,label,task) {
  const error = el('p');
  error.className = 'editmsg price-note';
  error.setAttribute('role','alert');
  const submit = el('button',label);
  form.append(error,submit);
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    error.textContent = '';
    try {
      await task(Object.fromEntries(new FormData(form)));
    } catch (failure) {
      error.textContent = failure.message;
    } finally {
      submit.disabled = false;
    }
  };
}

function operationDialog(title,body) {
  const dialog = el('dialog');
  const close = el('button','Fechar');
  close.type = 'button';
  close.onclick = () => dialog.close();
  dialog.append(el('h2',title),body,close);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

async function operationRpc(name,args = {}) {
  const {data,error} = await db.rpc(name,args);
  if (error) throw new Error(error.code === 'PGRST202' ? 'Aplique no Supabase a atualização da operação da granja.' : error.message);
  return data;
}

function flockTraceForm(coletas,refresh) {
  const form = el('form');
  form.className = 'grid';
  operationInput(form,'Código do lote de ovos','codigo','text','',true).maxLength = 60;
  const source = operationInput(form,'Coleta aprovada','coleta','select','',true);
  addOption(source,'','Selecione a coleta');
  for (const item of coletas) {
    if (item.premium<=0 && item.tradicional<=0) continue;
    addOption(source,item.id,item.lote+' · '+investmentDate(item.data)+' · coleta nº '+item.id);
  }
  const line = operationInput(form,'Linha de ovos','linha','select','',true);
  for (const key of ['premium','tradicional']) addOption(line,key,lineLabel(key));
  const quantity = operationNumber(form,'Ovos embalados','ovos');
  const date = operationInput(form,'Data da embalagem','embalagem','date',today(),true);
  date.max = today();
  operationInput(form,'Validade informada','validade','date');
  const hint = el('p');
  hint.className = 'note price-note';
  const update = () => {
    const item = coletas.find(row=>String(row.id)===source.value);
    if (!item) {
      hint.textContent = 'Escolha uma coleta aprovada para identificar o lote de origem.';
      quantity.removeAttribute('max');
      return;
    }
    quantity.max = String(item[line.value]);
    hint.textContent = lineLabel(line.value)+' · '+item[line.value]+' ovos disponíveis nesta coleta';
    date.min = item.data;
  };
  source.onchange = line.onchange = update;
  form.append(hint);
  update();
  operationForm(form,'Cadastrar lote de ovos',async data=>{
    await operationRpc('ninho_criar_lote_ovos',{p_codigo:data.codigo,p_producao:data.coleta,
      p_linha:data.linha,p_ovos:Number(data.ovos),p_embalagem:data.embalagem,p_validade:data.validade||null});
    await refresh();
    msg('Lote de ovos rastreável cadastrado.');
  });
  return form;
}

async function flockTraceView(view,version) {
  const content = el('section');
  const search = el('form');
  search.className = 'company-month';
  const code = operationInput(search,'Buscar código do lote de ovos','codigo','search');
  code.placeholder = 'Ex. OVO-001';
  const records = el('section');
  const collection = el('details');
  collection.className = 'investment-box';
  const collectionBody = el('div');
  collection.append(el('summary','Novo lote de ovos embalados'),collectionBody);
  content.append(collection,search,records);
  view.append(content);

  let sequence = 0;
  const refresh = async (query = '') => {
    const request = ++sequence;
    try {
      const data = await operationRpc('ninho_rastreabilidade',{p_codigo:query || null,p_venda:null});
      if (version!==loadVersion || request!==sequence) return;
      records.replaceChildren();
      collectionBody.replaceChildren(flockTraceForm(data.coletas,()=>refresh()));
      operationTable(records,['Código do lote','Lote de aves','Coleta','Linha','Ovos embalados','Saldo rastreável','Validade'],
        data.lotes.map(item=>[item.codigo,item.lote_aves,investmentDate(item.coleta),lineLabel(item.linha),item.ovos,item.saldo,
          investmentDate(item.validade)]));
      if (query) {
        records.append(el('h3','Vendas vinculadas ao lote '+query));
        operationTable(records,['Venda','Comprador','Ovos','Situação','Data da entrega'],
          data.compradores.map(item=>['Venda nº '+item.venda,item.comprador,item.ovos,
            item.status==='cancelado' ? cancellationBadge() : item.status,investmentDate(item.data_entrega)]));
      }
    } catch (error) {
      if (version===loadVersion && request===sequence) records.textContent = error.message;
    }
  };
  operationForm(search,'Buscar lote',()=>refresh(code.value.trim()));
  await refresh();
}

async function saleTraceDialog(sale) {
  const area = el('div');
  const dialog = operationDialog('Rastrear ovos · Venda nº '+sale.id,area);
  const mutable = sale.status==='aprovado' && !sale.saida_para_entrega_em;
  const filter = el('form');
  filter.className = 'company-month';
  const code = operationInput(filter,'Filtrar pelo código do lote','codigo','search');
  const result = el('div');
  area.append(filter,result);
  const load = async (query = '') => {
    const data = await operationRpc('ninho_rastreabilidade',{p_codigo:query||null,p_venda:sale.id});
    if (!dialog.open) return;
    result.replaceChildren();
    const linked = data.vinculos.reduce((total,row)=>total+Number(row.ovos),0);
    result.append(el('p',linked+' de '+(sale.ovos_movimentados ?? '—')+' ovos vinculados'));
    operationTable(result,['Lote de ovos','Ovos vinculados'],data.vinculos.map(row=>[row.codigo,row.ovos]));
    if (!mutable) return;
    const form = el('form');
    form.className = 'grid';
    const lots = operationInput(form,'Lote de ovos','lote','select','',true);
    addOption(lots,'','Selecione um lote');
    for (const row of data.lotes) {
      const existing = data.vinculos.find(v=>v.id===row.id);
      if (row.saldo>0 || existing) addOption(lots,row.id,row.codigo+' · '+row.lote_aves+' · saldo '+row.saldo);
    }
    const quantity = operationNumber(form,'Ovos para esta venda (0 remove vínculo)','ovos');
    quantity.min = '0';
    lots.onchange = () => {
      const existing = data.vinculos.find(row=>String(row.id)===lots.value);
      quantity.value = existing ? String(existing.ovos) : '';
    };
    operationForm(form,'Salvar vínculo',async fields=>{
      await operationRpc('ninho_vincular_lote_venda',{p_venda:sale.id,p_lote:fields.lote,p_ovos:Number(fields.ovos)});
      await load(query);
    });
    result.append(form);
  };
  operationForm(filter,'Buscar lote',()=>load(code.value.trim()));
  try { await load(); } catch (error) { result.textContent = error.message; }
}

function saleDeliveryDialog(sale,action,refresh) {
  const titles = {agendar:'Agendar entrega',sair:'Marcar saída para entrega',entregar:'Confirmar entrega'};
  const form = el('form');
  form.className = 'grid';
  if (action==='agendar') {
    const date = operationInput(form,'Data prevista','data','date',sale.entrega_prevista||sale.data_entrega||today(),true);
    date.min = today();
    operationInput(form,'Janela de entrega','janela','text',sale.janela_entrega||'').maxLength = 100;
    operationInput(form,'Responsável pela entrega','responsavel','text',sale.responsavel_entrega||'').maxLength = 120;
  }
  if (action==='entregar') operationInput(form,'Recebido por','recebido_por','text','',true).maxLength = 120;
  const body = el('div');
  body.append(el('p','Venda nº '+sale.id),form);
  const dialog = operationDialog(titles[action],body);
  operationForm(form,'Confirmar',async data=>{
    await operationRpc('ninho_acao_entrega',{p_venda:sale.id,p_acao:action,p_data:data.data||null,
      p_janela:data.janela||null,p_responsavel:data.responsavel||null,p_recebido_por:data.recebido_por||null});
    dialog.close();
    await refresh();
  });
}

function recurringOrderForm(clients,products,refresh) {
  const form = el('form');
  form.className = 'grid';
  const customer = operationInput(form,'Cliente','cliente','select','',true);
  addOption(customer,'','Selecione o cliente');
  for (const item of clients) addOption(customer,item.id,item.nome);
  const product = operationInput(form,'Produto','produto','select','',true);
  addOption(product,'','Selecione o produto');
  for (const item of products) addOption(product,item.id,item.nome);
  operationNumber(form,'Embalagens por pedido','quantidade');
  const price = operationNumber(form,'Preço por embalagem (R$)','preco','0.01');
  product.onchange = () => {
    const item = products.find(row=>String(row.id)===product.value);
    price.value = item ? String(item.preco) : '';
  };
  salePaymentField(form,'forma','Forma de pagamento',null,true);
  const start = operationInput(form,'Primeira entrega','primeira','date',today(),true);
  start.min = today();
  const frequency = operationInput(form,'Frequência','frequencia','select','',true);
  for (const [id,label] of [['semanal','Semanal'],['quinzenal','Quinzenal (a cada 14 dias)'],['mensal','Mensal']]) addOption(frequency,id,label);
  const key = crypto.randomUUID();
  operationForm(form,'Cadastrar pedido recorrente',async data=>{
    await operationRpc('ninho_salvar_pedido_recorrente',{p_cliente:data.cliente,p_produto:data.produto,
      p_quantidade:Number(data.quantidade),p_preco:data.preco,p_forma:data.forma,p_primeiro:data.primeira,
      p_frequencia:data.frequencia,p_chave:key});
    await refresh();
    msg('Pedido recorrente cadastrado.');
  });
  return form;
}

async function deliveryAgenda(view,version) {
  const dateLimit = new Date(today()+'T00:00:00Z');
  dateLimit.setUTCDate(dateLimit.getUTCDate()+7);
  const filters = el('form');
  filters.className = 'company-month';
  const start = operationInput(filters,'De','inicio','date',today(),true);
  const end = operationInput(filters,'Até','fim','date',dateLimit.toISOString().slice(0,10),true);
  const recurrence = el('details');
  recurrence.className = 'investment-box';
  const recurringContent = el('div');
  recurrence.append(el('summary','Pedidos recorrentes'),recurringContent);
  const agenda = el('section');
  view.append(recurrence,filters,agenda);
  let options;
  let sequence = 0;
  const refresh = async () => {
    const token = ++sequence;
    try {
      const [data,choices] = await Promise.all([
        operationRpc('ninho_agenda_entregas',{p_inicio:start.value,p_fim:end.value}),
        options ? Promise.resolve(options) : referenceChoices('vendas',['cliente_id','produto_id'])
      ]);
      if (version!==loadVersion || token!==sequence) return;
      options = choices;
      recurringContent.replaceChildren(recurringOrderForm(choices.cliente_id,choices.produto_id,refresh));
      const generateForm = el('form');
      generateForm.className = 'company-month';
      operationForm(generateForm,'Gerar pedidos até a data final',async()=>{
        const generated = await operationRpc('ninho_gerar_pedidos_recorrentes',{p_ate:end.value});
        await refresh();
        msg(generated.gerados+' pedido(s) pendente(s) gerado(s).'+
          (generated.limite ? ' Gere novamente para continuar.' : '')+
          generated.falhas.map(item=>' Recorrência nº '+item.id+' — '+item.erro).join(''));
      });
      recurringContent.append(generateForm);
      operationTable(recurringContent,['Cliente','Produto','Embalagens','Frequência','Próxima entrega','Situação','Ações'],
        data.recorrencias.map(item=>{
          const action = el('span');
          if (item.ativo) {
            const pause = el('button','Pausar');
            pause.onclick = async()=>{
              if (!window.confirm('Pausar os próximos pedidos deste cliente?')) return;
              try {
                await operationRpc('ninho_pausar_pedido_recorrente',{p_id:item.id});
                await refresh();
              } catch (error) { msg(error.message); }
            };
            action.append(pause);
          }
          return [item.cliente,item.produto,item.quantidade,item.frequencia,investmentDate(item.proxima_entrega),
            item.ativo ? 'Ativo' : 'Pausado',action];
        }));
      agenda.replaceChildren(el('h3','Agenda de entregas'));
      if (data.sem_data) {
        const missing = el('button',data.sem_data+' pedido(s) sem data · Abrir vendas');
        missing.onclick = ()=>show('vendas');
        agenda.append(missing);
      }
      if (data.entregas.length===300) agenda.append(el('p','A lista mostra até 300 pedidos. Reduza o intervalo para consultar os demais.'));
      operationTable(agenda,['Data prevista','Venda e cliente','Endereço','Janela e responsável','Produto','Situação','Ações'],
        data.entregas.map(item=>{
          const actions = el('div');
          const add = (label,fn)=>{
            const button = el('button',label);
            button.onclick = fn;
            actions.append(button);
          };
          if (item.status==='aprovado') {
            add('Rastrear ovos',()=>saleTraceDialog(item));
            if (!item.saida_para_entrega_em) add('Marcar saída',()=>saleDeliveryDialog(item,'sair',refresh));
            add('Confirmar entrega',()=>saleDeliveryDialog(item,'entregar',refresh));
          }
          if (!item.saida_para_entrega_em && item.status!=='entregue') add('Agendar',()=>saleDeliveryDialog(item,'agendar',refresh));
          const status = item.status==='entregue' ? 'Entregue'+(item.recebido_por ? ' · '+item.recebido_por : '')
            : item.saida_para_entrega_em ? 'Em rota' : item.status==='aprovado' ? 'Aprovado' : 'Pendente';
          return [investmentDate(item.dia),item.cliente+' · Venda nº '+item.id,item.endereco,
            [item.janela_entrega,item.responsavel_entrega].filter(Boolean).join(' · '),item.produto+' · '+item.quantidade+' emb.',
            status,actions];
        }));
    } catch (error) {
      if (version===loadVersion && token===sequence) agenda.textContent = error.message;
    }
  };
  operationForm(filters,'Consultar agenda',refresh);
  await refresh();
}

async function ingredientsView(content,isCurrent) {
  const body = el('section');
  content.replaceChildren(el('h3','Estoque e custo dos ingredientes'),body);
  const refresh = async () => {
    const response = await db.rpc('ninho_dados_ingredientes_fabrica');
    if (response.error || !response.data) throw new Error(response.error?.code==='PGRST202'
      ? 'Execute Instalar_Fabrica_Racao.sql no Supabase para liberar o estoque de ingredientes.'
      : response.error?.message || 'Não foi possível consultar os ingredientes.');
    if (!isCurrent()) return;
    const data = response.data;
    body.replaceChildren();
    const catalog = el('form');
    catalog.className = 'grid';
    const catalogName = operationInput(catalog,'Nome do ingrediente','nome','text','',true);
    catalogName.maxLength = 120;
    operationForm(catalog,'Cadastrar ingrediente',async values=>{
      await operationRpc('ninho_cadastrar_ingrediente_fabrica',{p_nome:values.nome});
      await refresh();
      msg('Ingrediente disponível para receitas e entradas.');
    });
    const form = el('form');
    form.className = 'grid';
    const name = operationInput(form,'Ingrediente','nome','text','',true);
    name.maxLength = 120;
    name.setAttribute('list','ninho-lista-ingredientes');
    const suggestions = el('datalist');
    suggestions.id = 'ninho-lista-ingredientes';
    for (const item of data.estoque) addOption(suggestions,item.nome,item.nome);
    operationNumber(form,'Quantidade recebida (kg)','kg','0.001');
    const cost = operationNumber(form,'Valor total da entrada (R$)','valor','0.01');
    cost.min = '0';
    const date = operationInput(form,'Data da entrada','data','date',today(),true);
    date.max = today();
    operationInput(form,'Fornecedor ou referência','ref','text').maxLength = 150;
    form.append(suggestions);
    const key = crypto.randomUUID();
    operationForm(form,'Registrar entrada',async values=>{
      await operationRpc('ninho_entrada_ingrediente',{p_nome:values.nome,p_kg:values.kg,
        p_valor:values.valor,p_data:values.data,p_ref:values.ref||null,p_chave:key});
      await refresh();
      msg('Entrada do ingrediente registrada.');
    });
    body.append(el('h3','Cadastro de ingredientes'),catalog,el('h3','Entrada de estoque'),form,
      el('h3','Saldo e custo médio'));
    operationTable(body,['Ingrediente','Saldo','Custo médio por kg','Valor em estoque'],data.estoque.map(item=>[
      item.nome,kilos(item.saldo_kg),item.custo_kg==null ? '—' : money(item.custo_kg),money(item.custo_saldo)
    ]));
    const filters = el('div');
    filters.className = 'recipe-toolbar';
    const byIngredient = operationInput(filters,'Ingrediente','ingrediente','select');
    addOption(byIngredient,'','Todos os ingredientes');
    for (const item of data.estoque) addOption(byIngredient,item.nome,item.nome);
    const byBatch = operationInput(filters,'Fabricação','fabricacao','select');
    addOption(byBatch,'','Todas as movimentações');
    for (const id of new Set(data.movimentos.map(item=>item.producao_racao_id).filter(id=>id!=null))) {
      addOption(byBatch,id,'Fabricação nº '+id);
    }
    const history = el('div');
    const renderHistory = () => {
      history.replaceChildren();
      const rows = data.movimentos.filter(item=>(!byIngredient.value || item.nome===byIngredient.value)
        && (!byBatch.value || String(item.producao_racao_id)===byBatch.value));
      operationTable(history,['Data','Ingrediente','Movimentação','Quantidade','Valor','Referência'],rows.map(item=>[
        investmentDate(item.data),item.nome,
        ({entrada:'Entrada',fabricacao:'Consumo na fabricação',devolucao:'Devolução ao estoque'})[item.tipo],
        (item.tipo==='fabricacao' ? '−' : '+')+kilos(item.quantidade_kg),money(item.custo),
        [item.referencia,item.producao_racao_id ? 'Fabricação nº '+item.producao_racao_id : ''].filter(Boolean).join(' · ')
      ]));
    };
    byIngredient.onchange = byBatch.onchange = renderHistory;
    body.append(el('h3','Movimentações por fabricação'),el('p','Filtros dos últimos 50 movimentos registrados.'),filters,history);
    renderHistory();
  };
  try { await refresh(); } catch (error) { if (isCurrent()) body.textContent = error.message; }
}

function recipeProductionFields(form,amount,manualPrice,data,updateManualTotal) {
  const choice = operationInput(form,'Receita a fabricar','receita','select');
  addOption(choice,'','Produção avulsa');
  for (const recipe of data.receitas) {
    addOption(choice,recipe.id,recipe.nome+' · '+feedPhases[recipe.fase]+' · versão '+recipe.versao);
  }
  const extra = operationNumber(form,'Outros custos do lote (R$, opcional)','extra','0.01','',false);
  extra.min = '0';
  const estimate = el('p');
  estimate.className = 'note price-note';
  estimate.setAttribute('role','status');
  const preview = el('div');
  preview.className = 'price-note';
  form.append(estimate,preview);
  const calculate = () => {
    preview.replaceChildren();
    const recipe = data.receitas.find(row=>String(row.id)===choice.value);
    manualPrice.disabled = Boolean(recipe);
    updateManualTotal();
    manualPrice.parentElement.hidden = Boolean(recipe);
    extra.disabled = !recipe;
    extra.parentElement.hidden = !recipe;
    if (!recipe) { estimate.textContent = ''; return; }
    const kg = amount.valueAsNumber;
    if (!Number.isFinite(kg) || kg<0.001 || kg>=1000000000 || Math.round(kg*1000)/1000!==kg) {
      estimate.textContent = 'Informe o peso para calcular os ingredientes.';
      return;
    }
    const weights = batchIngredients(recipe.ingredientes,kg);
    let total = 0;
    const missing = [];
    const rows = recipe.ingredientes.map((item,index)=>{
      const needed = weights[index];
      const current = data.estoque.find(row=>row.nome.toLowerCase()===item.nome.toLowerCase());
      const balance = Number(current?.saldo_kg ?? 0);
      const shortage = Math.max(0,Math.round((needed-balance)*1000)/1000);
      if (shortage>0) missing.push(item.nome+' ('+kilos(shortage)+')');
      else total += needed*Number(current?.custo_kg ?? 0);
      return [item.nome,kilos(needed),kilos(balance),shortage ? kilos(shortage) : '—'];
    });
    operationTable(preview,['Ingrediente','Baixa prevista','Saldo atual','Falta'],rows);
    estimate.textContent = missing.length
      ? 'Estoque insuficiente para '+missing.join(', ')+'.'
      : 'Custo estimado do lote · '+money(total+(extra.valueAsNumber || 0));
  };
  choice.onchange = extra.oninput = calculate;
  amount.addEventListener('input',calculate);
  calculate();
  return choice;
}

const factoryModes = {
  producao: {label:'Produção', movement:'Registrar produção', receipt:'Produção registrada.'},
  venda: {label:'Vendas', movement:'Registrar venda de ração', receipt:'Venda de ração registrada.'},
  consumo: {label:'Consumo próprio', movement:'Registrar consumo', receipt:'Consumo próprio registrado.'}
};

function kilos(value) {
  return Number(value).toLocaleString('pt-BR',{maximumFractionDigits:3}) + ' kg';
}

function feedFactoryForm(type, feeds, clients, refresh, ingredientData) {
  const mode = factoryModes[type];
  const form = el('form');
  form.className = 'grid';
  const feed = investmentField(form,'Ração fabricada','racao','select','',true);
  addOption(feed,'','Selecione');
  for (const item of feeds) addOption(feed,item.id,item.nome + ' · ' + kilos(item.saldo_kg) + ' em estoque');
  if (feeds.length === 1) feed.value = String(feeds[0].id);
  const date = investmentField(form,'Data','data','date',today(),true);
  date.max = today();
  const amount = investmentField(form,'Quantidade (kg)','kg','number','',true);
  amount.min = '0.001';
  amount.step = '0.001';
  let price;
  if (type === 'venda' || type === 'producao') {
    price = investmentField(form,type === 'venda' ? 'Preço por kg (R$)' : 'Custo por kg (R$, opcional)',
      'valor_kg','number','',type === 'venda');
    price.min = type === 'venda' ? '0.0001' : '0';
    price.step = '0.0001';
  }
  if (type === 'venda') {
    const customers = investmentField(form,'Cliente','cliente','select','',true);
    addOption(customers,'','Selecione um cliente');
    for (const item of clients) addOption(customers,item.id,item.nome);
    salePaymentField(form,'forma','Forma de pagamento',null,true);
    const payment = investmentField(form,'Situação do pagamento','situacao_pagamento','select');
    addOption(payment,'pendente','A receber');
    addOption(payment,'recebido','Recebido');
    const due = investmentField(form,'Vencimento','vencimento','date');
    const received = investmentField(form,'Data do recebimento','recebido_em','date',today());
    received.max = today();
    const syncPayment = () => {
      const paid = payment.value==='recebido';
      due.parentElement.hidden = due.disabled = paid;
      received.parentElement.hidden = received.disabled = !paid;
      received.required = paid;
      received.min = date.value;
      due.min = date.value;
    };
    payment.onchange = date.onchange = syncPayment;
    syncPayment();
  }
  if (type === 'consumo') {
    const destination = investmentField(form,'Destino do consumo','destino','text','',true);
    destination.placeholder = 'Ex. Galpão 1';
    destination.maxLength = 120;
  }
  investmentField(form,'Observação','observacao','text').maxLength = 300;
  const total = el('p');
  total.className = 'note price-note';
  total.setAttribute('role','status');
  const updateManualTotal = () => {
    total.textContent = price && !price.disabled && Number.isFinite(amount.valueAsNumber) && Number.isFinite(price.valueAsNumber)
      ? (type === 'venda' ? 'Total da venda' : 'Custo total') + ' · ' + money(amount.valueAsNumber * price.valueAsNumber) : '';
  };
  if (price) {
    amount.addEventListener('input',updateManualTotal);
    price.addEventListener('input',updateManualTotal);
    form.append(total);
  }
  if (type==='producao' && ingredientData) recipeProductionFields(form,amount,price,ingredientData,updateManualTotal);
  const error = el('p');
  error.className = 'editmsg price-note';
  error.setAttribute('role','alert');
  const save = el('button',mode.movement);
  if (type === 'venda' && !clients.length) {
    save.disabled = true;
    error.textContent = 'Cadastre um cliente ativo em Clientes para vender ração.';
  }
  form.append(error,save);
  let pending = null;
  form.onsubmit = async event => {
    event.preventDefault();
    if (save.disabled) return;
    const data = Object.fromEntries(new FormData(form));
    if (!pending) {
      pending = type==='venda' ? {procedure:'ninho_vender_racao',args:{
        p_racao:data.racao,p_data:data.data,p_kg:data.kg,p_preco:data.valor_kg,p_cliente:data.cliente,
        p_forma:data.forma,p_vencimento:data.vencimento||null,p_recebido_em:data.recebido_em||null,
        p_obs:data.observacao||null,p_chave:crypto.randomUUID()
      }} : data.receita
        ? {procedure:'ninho_fabricar_com_receita',args:{
            p_racao:data.racao,p_versao:data.receita,p_data:data.data,p_kg:data.kg,
            p_extra:data.extra||'0',p_obs:data.observacao||null,p_chave:crypto.randomUUID()}}
        : {procedure:'ninho_movimentar_fabrica',args:{
            p_id:data.racao,p_tipo:type,p_data:data.data,p_kg:data.kg,
            p_valor_kg:data.valor_kg||null,p_cliente:data.cliente||null,
            p_destino:data.destino||null,p_observacao:data.observacao||null,p_operacao:crypto.randomUUID()}};
    }
    save.disabled = true;
    error.textContent = '';
    try {
      const result = await db.rpc(pending.procedure,pending.args);
      if (result.error) throw Object.assign(new Error(result.error.message),{code:result.error.code});
      await refresh(mode.receipt);
    } catch (failure) {
      if (failure.code && !/^PGRST00/.test(failure.code)) {
        pending = null;
        error.textContent = failure.message;
      } else {
        for (const field of form.querySelectorAll('input,select')) field.disabled = true;
        error.textContent = 'Não foi possível confirmar o resultado. Clique novamente para conferir a mesma operação.';
      }
      save.disabled = false;
    }
  };
  return form;
}

async function feedFactory(view, version) {
  const cards = el('div');
  cards.className = 'metrics';
  const stock = el('div');
  const catalog = el('details');
  catalog.className = 'investment-box';
  const catalogForm = el('form');
  catalogForm.className = 'grid';
  const name = investmentField(catalogForm,'Nome da ração','nome','text','',true);
  name.placeholder = 'Ex. Ração de postura';
  name.maxLength = 120;
  const create = el('button','Cadastrar ração');
  catalogForm.append(create);
  catalog.append(el('summary','Novo tipo de ração'),catalogForm);

  const navigation = el('div');
  navigation.className = 'factory-navigation';
  navigation.setAttribute('aria-label','Movimentações da fábrica');
  const content = el('div');
  content.setAttribute('aria-live','polite');
  const stockHeading = el('h3','Saldo por tipo de ração');
  view.append(cards, stockHeading, stock, catalog, navigation, content);

  let type = 'producao';
  let page = 0;
  let sequence = 0;
  for (const [key,mode] of Object.entries({...factoryModes, formulacoes:{label:'Formulações'}, ingredientes:{label:'Ingredientes'}})) {
    const button = el('button',mode.label);
    button.dataset.mode = key;
    button.onclick = () => {
      type = key;
      page = 0;
      load();
    };
    navigation.append(button);
  }

  const load = async (feedback = '') => {
    const current = ++sequence;
    const mode = type;
    for (const button of navigation.children) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
    content.setAttribute('aria-busy','true');
    const ownPanel = mode === 'formulacoes' || mode === 'ingredientes';
    for (const element of [cards,stockHeading,stock,catalog]) element.hidden = ownPanel;
    if (mode === 'ingredientes') {
      await ingredientsView(content,()=>version===loadVersion && current===sequence);
      if (version===loadVersion && current===sequence) content.setAttribute('aria-busy','false');
      return;
    }
    if (mode === 'formulacoes') {
      await feedRecipes(content,()=>version === loadVersion && current === sequence,load);
      if (version === loadVersion && current === sequence) {
        content.setAttribute('aria-busy','false');
        if (feedback) msg(feedback);
      }
      return;
    }
    const result = await db.rpc('ninho_painel_fabrica',{p_tipo:mode,p_pagina:page});
    if (version !== loadVersion || current !== sequence) return;
    content.setAttribute('aria-busy','false');
    if (result.error || !result.data) {
      msg(result.error?.code === 'PGRST202' ? 'Aplique a atualização da fábrica de ração no Supabase.'
        : result.error?.message || 'Não foi possível abrir a fábrica de ração.');
      return;
    }
    const {resumo, racoes, registros} = result.data;
    if (page > 0 && !registros.length) {
      page--;
      await load(feedback);
      return;
    }
    cards.replaceChildren();
    for (const [label,value] of [
      ['Ração produzida',kilos(resumo.produzido)],['Ração vendida',kilos(resumo.vendido)],
      ['Consumo próprio',kilos(resumo.consumo)],['Total das vendas de ração',money(resumo.vendas_total)]
    ]) {
      const item = el('div',label);
      item.className = 'metric';
      item.append(el('h3',value));
      cards.append(item);
    }
    stock.replaceChildren();
    if (racoes.length) {
      const balance = investmentTable(['Ração','Saldo disponível']);
      for (const feed of racoes) {
        const row = el('tr');
        row.append(el('td',feed.nome),el('td',kilos(feed.saldo_kg)));
        balance.body.append(row);
      }
      stock.append(balance.wrapper);
    } else {
      stock.append(el('p','Cadastre um tipo de ração para registrar a produção.'));
      catalog.open = true;
    }
    let clients = [];
    if (mode === 'venda' && racoes.length) {
      try {
        clients = (await referenceChoices('vendas',['cliente_id'])).cliente_id;
      } catch (error) {
        if (version === loadVersion && current === sequence) msg(error.message);
        return;
      }
    }
    const ingredients = mode === 'producao' && racoes.length ? await db.rpc('ninho_dados_ingredientes_fabrica') : null;
    if (version !== loadVersion || current !== sequence) return;
    content.replaceChildren(el('h3',factoryModes[mode].label));
    if (ingredients?.error && ingredients.error.code!=='PGRST202') content.append(el('p',ingredients.error.message));
    if (racoes.length) {
      content.append(el('h3',mode==='producao' ? 'Registrar fabricação' : mode==='venda' ? 'Registrar venda de ração' : 'Registrar consumo'),
        feedFactoryForm(mode,racoes,clients,load,ingredients?.data));
    } else {
      content.append(el('p','Cadastre o tipo de ração acima para abrir o formulário de '+factoryModes[mode].label.toLowerCase()+'.'));
    }
    if (!registros.length) {
      content.append(el('p','Nenhum lançamento nesta área.'));
    } else {
      const table = investmentTable(['Data','Ração','Quantidade',...(
        mode === 'venda' ? ['Cliente','Preço/kg','Total da venda','Forma de pagamento','Recebimento'] :
          mode === 'consumo' ? ['Destino'] : ['Lote da fábrica','Formulação','Custo total']),
        'Observação','Situação','Ações']);
      for (const item of registros.slice(0,20)) {
        const row = el('tr');
        const cells = [investmentDate(item.data),item.racao,kilos(item.quantidade_kg)];
        if (mode === 'venda') cells.push(item.cliente || '—',money(item.valor_kg),money(item.valor_total),
          item.forma_pagamento || 'Não informada',item.recebido_em ? 'Recebido em '+investmentDate(item.recebido_em) :
            item.vencimento ? 'A receber · '+investmentDate(item.vencimento) : item.forma_pagamento ? 'A receber' : '—');
        if (mode === 'consumo') cells.push(item.destino);
        if (mode === 'producao') cells.push('Nº '+item.id,item.formula ? item.formula+' · v'+item.formula_versao : 'Avulsa',
          item.valor_total === null ? '—' : money(item.valor_total));
        cells.push(item.observacao || '—');
        row.append(...cells.map(value=>el('td',value)),movementStatus(item));
        const action = el('td');
        if (mode==='producao' && item.formula) {
          const stockDetails = el('button','Movimentos do lote');
          stockDetails.onclick = async () => {
            try {
              const moves = await operationRpc('ninho_estoque_lote_fabrica',{p_id:item.id});
              if (version !== loadVersion || current !== sequence) return;
              const detail = el('div');
              operationTable(detail,['Data','Ingrediente','Movimentação','Quantidade','Custo'],moves.map(move=>[
                investmentDate(move.data),move.nome,move.tipo==='fabricacao' ? 'Baixa na fabricação' : 'Devolução ao estoque',
                (move.tipo==='fabricacao' ? '−' : '+')+kilos(move.quantidade_kg),money(move.custo)
              ]));
              operationDialog('Movimentos de estoque · Fabricação nº '+item.id,detail);
            } catch (error) {
              msg(error.message);
            }
          };
          action.append(stockDetails);
        }
        if (!item.cancelado_em) {
          if (mode==='venda' && item.forma_pagamento && !item.recebido_em) {
            const receive = el('button','Confirmar recebimento');
            receive.onclick = async () => {
              const date = today();
              if (!window.confirm('Confirmar recebimento de '+money(item.valor_total)+' em '+investmentDate(date)+'?')) return;
              receive.disabled = true;
              try {
                await operationRpc('ninho_confirmar_recebimento_racao',{p_id:item.id,p_data:date});
                await load('Recebimento da ração confirmado.');
              } catch (error) {
                msg(error.message);
                receive.disabled = false;
              }
            };
            action.append(receive);
          }
          const cancel = el('button','Cancelar lançamento');
          cancel.onclick = async () => {
            const reason = window.prompt('Motivo do cancelamento');
            if (reason === null) return;
            cancel.disabled = true;
            try {
              const response = await db.rpc('ninho_cancelar_movimento_fabrica',{p_id:item.id,p_motivo:reason});
              if (response.error) throw new Error(response.error.message);
              await load('Lançamento cancelado. Saldo atualizado.');
            } catch (error) {
              msg(error.message);
              cancel.disabled = false;
            }
          };
          action.append(cancel);
        }
        row.append(action);
        table.body.append(row);
      }
      content.append(table.wrapper);
      if (page > 0 || registros.length > 20) {
        const previous = el('button','Anterior');
        previous.disabled = page === 0;
        previous.onclick = () => { page--; load(); };
        const next = el('button','Próxima');
        next.disabled = registros.length <= 20;
        next.onclick = () => { page++; load(); };
        content.append(previous,el('span','Página ' + (page+1)),next);
      }
    }
    if (feedback) msg(feedback);
  };

  catalogForm.onsubmit = async event => {
    event.preventDefault();
    if (create.disabled) return;
    create.disabled = true;
    try {
      const result = await db.rpc('ninho_cadastrar_racao_fabrica',{p_nome:name.value});
      if (result.error) throw new Error(result.error.message);
      catalogForm.reset();
      catalog.open = false;
      await load('Ração disponível para movimentação.');
    } catch (error) {
      msg(error.message);
    } finally {
      create.disabled = false;
    }
  };
  await load();
}

const clientPersonTypes = {fisica:'Pessoa física',juridica:'Pessoa jurídica'};
const clientPurchaseTypes = {avulsa:'Compra avulsa',recorrente:'Compra recorrente',assinatura:'Assinatura'};
const clientFrequencies = {semanal:'Semanal',quinzenal:'Quinzenal',mensal:'Mensal',outra:'Outra'};
const clientStates = Object.fromEntries('AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'
  .split(' ').map(state=>[state,state]));

const clientCompanyFields = ['nome_fantasia','segmento_empresa','inscricao_estadual','inscricao_municipal',
  'contato_financeiro_cliente','email_faturamento'];
const clientExtraFields = ['nome_preferido','segmento_empresa','inscricao_estadual','inscricao_municipal',
  'contato_financeiro_cliente','email_faturamento','referencia_entrega'];
const clientSegments = {mercado:'Mercado / supermercado',mercearia:'Mercearia',sacolao:'Sacolão / hortifruti',
  padaria:'Padaria',restaurante:'Restaurante',distribuidor:'Distribuidor',outro:'Outro'};

const clientGroups = [
  ['Identificação', [
    ['tipo_pessoa','Tipo de pessoa',clientPersonTypes], ['nome','Nome completo / razão social'],
    ['documento','Documento'], ['nome_preferido','Como prefere ser chamado'],
    ['nome_fantasia','Nome fantasia'], ['categoria','Categoria']
  ]],
  ['Dados da empresa e faturamento', [
    ['segmento_empresa','Segmento da empresa',clientSegments],
    ['inscricao_estadual','Inscrição estadual (ou Isento)'],
    ['inscricao_municipal','Inscrição municipal'],
    ['contato_financeiro_cliente','Contato financeiro'],
    ['email_faturamento','E-mail para faturamento','email']
  ]],
  ['Contato', [
    ['responsavel_contato','Pessoa de contato'], ['telefone','Telefone','tel'],
    ['whatsapp','WhatsApp','tel'], ['email','E-mail','email']
  ]],
  ['Endereço e entrega', [
    ['cep','CEP'], ['endereco','Endereço'], ['numero','Número'],
    ['complemento','Complemento'], ['bairro','Bairro'], ['cidade','Cidade'],
    ['uf','UF',clientStates], ['referencia_entrega','Ponto de referência'],
    ['preferencia_entrega','Dias e horários de entrega']
  ]],
  ['Perfil de compra', [
    ['modalidade_compra','Modalidade de compra',clientPurchaseTypes],
    ['frequencia_compra','Frequência prevista',clientFrequencies],
    ['inicio_assinatura','Início da assinatura','date'], ['observacoes','Observações','textarea']
  ]]
];

const clientFilters = {nome:'',tipo_pessoa:'',modalidade_compra:''};

function clientFilterForm() {
  const form = el('form');
  form.className = 'grid client-filters';
  const search = investmentField(form,'Buscar por nome','nome','search',clientFilters.nome);
  search.maxLength = 120;
  for (const [key,label,options] of [
    ['tipo_pessoa','Tipo de pessoa',clientPersonTypes],
    ['modalidade_compra','Modalidade de compra',clientPurchaseTypes]
  ]) {
    const select = investmentField(form,label,key,'select');
    addOption(select,'','Todas');
    for (const [value,text] of Object.entries(options)) addOption(select,value,text);
    select.value = clientFilters[key];
  }
  const clear = el('button','Limpar');
  clear.type = 'button';
  clear.onclick = () => {
    Object.assign(clientFilters,{nome:'',tipo_pessoa:'',modalidade_compra:''});
    show('clientes');
  };
  form.append(el('button','Filtrar'),clear);
  form.onsubmit = event => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(form));
    Object.assign(clientFilters,values,{nome:values.nome.trim()});
    show('clientes');
  };
  return form;
}

function detailedClientForm(row, onSave, expanded = row && 'segmento_empresa' in row) {
  const form = el('form');
  form.className = 'grid client-form';
  const controls = {};
  const labels = {};
  const maxLengths = {nome_fantasia:120,responsavel_contato:120,whatsapp:40,numero:30,
    bairro:100,complemento:120,cep:20,preferencia_entrega:160,observacoes:1000,
    nome_preferido:120,inscricao_estadual:40,inscricao_municipal:40,contato_financeiro_cliente:120,
    email_faturamento:254,referencia_entrega:160};
  let companyGroup;

  for (const [title,fields] of clientGroups) {
    const available = fields.filter(([name])=>expanded || !clientExtraFields.includes(name));
    if (!available.length) continue;
    const group = el('fieldset');
    group.append(el('legend',title));
    if (available[0][0]==='segmento_empresa') companyGroup = group;
    for (const [name,text,type = 'text'] of available) {
      const label = el('label');
      const caption = el('span',text);
      const control = el(typeof type === 'object' ? 'select' : type === 'textarea' ? 'textarea' : 'input');
      control.name = name;
      control.required = ['tipo_pessoa','nome','modalidade_compra'].includes(name);
      if (typeof type === 'object') {
        addOption(control,'','Selecione');
        for (const [value,description] of Object.entries(type)) addOption(control,value,description);
      } else if (type !== 'textarea') {
        control.type = type;
      }
      control.value = row?.[name] ?? '';
      if (name in maxLengths) control.maxLength = maxLengths[name];
      if (name==='preferencia_entrega') control.placeholder='Ex. terças e quintas, das 8h às 11h';
      if (name==='referencia_entrega') control.placeholder='Ex. entrada de cargas pela lateral';
      if (name==='cep') control.inputMode = 'numeric';
      label.append(caption,control);
      group.append(label);
      controls[name] = control;
      labels[name] = {label,caption};
    }
    form.append(group);
  }
  const visible = (name, show) => {
    labels[name].label.hidden = !show;
    controls[name].disabled = !show;
  };
  const sync = () => {
    const company = controls.tipo_pessoa.value==='juridica';
    const purchase = controls.modalidade_compra.value;
    labels.nome.caption.textContent = company ? 'Razão social' : controls.tipo_pessoa.value==='fisica' ? 'Nome completo' : 'Nome completo / razão social';
    labels.documento.caption.textContent = company ? 'CNPJ' : controls.tipo_pessoa.value==='fisica' ? 'CPF' : 'Documento';
    for (const field of clientCompanyFields) if (controls[field]) visible(field,company);
    if (companyGroup) companyGroup.hidden = !company;
    if (controls.nome_preferido) visible('nome_preferido',controls.tipo_pessoa.value==='fisica');
    controls.documento.inputMode = company ? 'text' : 'numeric';
    visible('frequencia_compra',['recorrente','assinatura'].includes(purchase));
    visible('inicio_assinatura',purchase==='assinatura');
  };
  controls.tipo_pessoa.onchange = sync;
  controls.modalidade_compra.onchange = sync;
  sync();

  const submit = el('button',row ? 'Salvar alterações' : 'Cadastrar cliente');
  const status = el('p');
  status.className = 'editmsg price-note';
  status.setAttribute('role','alert');
  form.append(submit,status);
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    const data = {};
    for (const [name,control] of Object.entries(controls)) {
      data[name] = control.disabled ? null : control.value.trim() || null;
    }
    if (!data.nome || !data.tipo_pessoa || !data.modalidade_compra) {
      status.textContent = 'Informe o nome, o tipo de pessoa e a modalidade de compra.';
      return;
    }
    submit.disabled = true;
    status.textContent = '';
    try {
      const response = row
        ? await db.from('clientes').update(data).eq('id',row.id).select('id').single()
        : await db.from('clientes').insert(data);
      if (response.error) throw new Error(response.error.message);
      await onSave();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  };
  return form;
}

function newClientPanel(expanded, open) {
  const panel = el('details');
  panel.className = 'investment-box';
  panel.open = open;
  panel.append(el('summary','Novo cliente'),detailedClientForm(null,async()=>{
    if (selectedModule === 'clientes') {
      await show('clientes');
      if (selectedModule === 'clientes') msg('Cliente cadastrado.');
    }
  },expanded));
  return panel;
}

function editDetailedClient(row) {
  const dialog = el('dialog');
  const close = el('button','Voltar');
  close.onclick = () => dialog.close();
  dialog.append(el('h2','Editar cliente'),detailedClientForm(row,async()=>{
    dialog.close();
    if (selectedModule === 'clientes') {
      await show('clientes');
      if (selectedModule === 'clientes') msg('Cadastro atualizado.');
    }
  }),close);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.append(dialog);
  dialog.showModal();
}

function viewClientDetails(row) {
  const dialog = el('dialog');
  dialog.append(el('h2',row.nome));
  for (const [title,fields] of clientGroups) {
    const list = el('dl');
    for (const [name,label,type] of fields) {
      if (name === 'nome' || !row[name]) continue;
      if (clientCompanyFields.includes(name) && row.tipo_pessoa==='fisica') continue;
      if (name==='nome_preferido' && row.tipo_pessoa==='juridica') continue;
      const labelToUse = name==='documento'
        ? (row.tipo_pessoa==='juridica' ? 'CNPJ' : row.tipo_pessoa==='fisica' ? 'CPF' : label) : label;
      const value = typeof type==='object' ? type[row[name]] : type==='date' ? investmentDate(row[name]) : row[name];
      list.append(el('dt',labelToUse),el('dd',value));
    }
    if (list.childElementCount) dialog.append(el('h3',title),list);
  }
  const close = el('button','Fechar');
  close.onclick = () => dialog.close();
  dialog.append(close);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.append(dialog);
  dialog.showModal();
}

const corteTipos = {
  mortalidade:'Mortalidade', pesagem:'Pesagem', racao:'Consumo de ração', vacina:'Vacinação',
  custo:'Custo do lote', saida:'Saída sem venda', venda:'Venda'
};
const corteSexos = {misto:'Misto',femeas:'Fêmeas',machos:'Machos'};
const corteFormas = {pix:'Pix',dinheiro:'Dinheiro',cartao:'Cartão',boleto:'Boleto',transferencia:'Transferência',outro:'Outro'};
const corteNumero = value => Number(value).toLocaleString('pt-BR',{maximumFractionDigits:3});

function corteSelect(form,label,name,options,prompt='Selecione') {
  const select = operationInput(form,label,name,'select','',true);
  addOption(select,'',prompt);
  for (const [value,text] of options) addOption(select,value,text);
  return select;
}

function corteDialog(title,label,action,newFields,refresh,build,procedure='ninho_corte_registrar') {
  const form = el('form');
  form.className = 'formgrid';
  build(form);
  const dialog = operationDialog(title,form);
  const chave = crypto.randomUUID();
  operationForm(form,label,async fields => {
    const payload = Object.fromEntries(Object.entries(fields).map(([key,value]) => [key,value.trim() || null]));
    const result = await db.rpc(procedure,{p_acao:action,p_dados:{...payload,...newFields,chave}});
    if (result.error) throw result.error;
    dialog.close();
    refresh(action === 'lote' ? result.data : newFields.lote_id);
  });
}

function corteCadastro(form,galpoes,lote) {
  const data = lote ?? {};
  operationInput(form,'Identificação do lote','identificacao','text',data.identificacao ?? '',true).maxLength = 100;
  operationInput(form,'Raça ou cruzamento','raca','text',data.raca ?? '');
  operationInput(form,'Linhagem comercial','linhagem','text',data.linhagem ?? '');
  const sexo = corteSelect(form,'Composição','sexo_lote',Object.entries(corteSexos),'Não informada');
  sexo.required = false;
  sexo.value = data.sexo_lote ?? '';
  operationInput(form,'Sistema de criação','sistema_criacao','text',data.sistema_criacao ?? '');
  operationInput(form,'Fornecedor / incubatório','fornecedor','text',data.fornecedor ?? '');
  if (!lote) {
    corteSelect(form,'Galpão','galpao_id',galpoes.map(g => [g.id,g.nome]));
    operationInput(form,'Data da entrada','data_entrada','date',today(),true).max = today();
    operationNumber(form,'Aves alojadas','aves_iniciais');
    operationNumber(form,'Custo por pintinho (R$)','custo_unitario','0.0001','',false).min = '0';
  }
  operationInput(form,'Data de nascimento','data_nascimento','date',data.data_nascimento ?? '').max = lote?.data_entrada ?? today();
  const saida = operationInput(form,'Saída prevista','saida_prevista','date',data.saida_prevista ?? '');
  if (lote) saida.min = lote.data_entrada;
  operationInput(form,'Observações','observacao','text',data.observacao ?? '');
}

function corteCamposVenda(form, clientes) {
  const kg = operationNumber(form,'Peso total (kg)','kg','0.001','',false);
  corteSelect(form,'Cliente','cliente_id',clientes.map(c => [c.id,c.nome]));
  const unit = corteSelect(form,'Cobrança','unidade',[['ave','Por ave'],['kg','Por kg']]);
  const price = operationNumber(form,'Preço por ave ou kg (R$)','preco_unitario','0.0001');
  corteSelect(form,'Forma de pagamento','forma_pagamento',Object.entries(corteFormas));
  operationInput(form,'Vencimento combinado','vencimento','date');
  const total = el('p','Total da venda: —');
  total.setAttribute('aria-live','polite');
  const updateTotal = () => {
    kg.required = unit.value === 'kg';
    const quantity = unit.value === 'kg' ? kg.value : form.elements.aves.value;
    total.textContent = 'Total da venda: ' + (unit.value && Number(quantity) > 0 && Number(price.value) > 0
      ? money(Number(quantity) * Number(price.value)) : '—');
  };
  form.addEventListener('input',updateTotal);
  unit.onchange = updateTotal;
  form.append(total);
  if (!clientes.length) form.append(el('p','Cadastre um cliente ativo para registrar a venda.'));
}

async function corteView(view,version) {
  const controls = el('section');
  const filter = el('div');
  filter.className = 'formgrid';
  const panel = el('section');
  const notice = el('p','Carregando lotes…');
  notice.setAttribute('role','status');
  const select = corteSelect(filter,'Lote de corte','lote',[],'Selecione o lote');
  select.required = false;
  view.append(notice,controls,panel);
  let request = 0;
  let currentLot = '';
  const hoje = today();
  const load = async (id=currentLot,page=0) => {
    const token = ++request;
    notice.textContent = 'Carregando lotes…';
    panel.setAttribute('aria-busy','true');
    const {data,error} = await db.rpc('ninho_corte_painel',{p_lote:id || null,p_pagina:page});
    if (version !== loadVersion || token !== request) return;
    panel.removeAttribute('aria-busy');
    if (error) {
      notice.textContent = ['PGRST202','42883'].includes(error.code)
        ? 'Execute Instalar_Lotes_e_Rebanho.sql no Supabase para ativar o módulo.' : error.message;
      return;
    }

    notice.textContent = '';
    const {lotes,galpoes,clientes,movimentos} = data;
    const lote = lotes.find(item => String(item.id) === String(id));
    currentLot = lote?.id ?? '';
    select.replaceChildren();
    addOption(select,'','Selecione o lote');
    for (const item of lotes) {
      addOption(select,item.id,item.identificacao + ' · ' + item.galpao + (item.encerrado_em ? ' · Encerrado' : ''));
    }
    select.value = String(currentLot);
    const create = el('button','Cadastrar lote');
    create.disabled = !galpoes.length;
    create.onclick = () => corteDialog('Novo lote de frangos de corte','Salvar lote','lote',{},load,
      form => corteCadastro(form,galpoes));
    controls.replaceChildren(create,filter);
    if (!galpoes.length) controls.append(el('p','Cadastre ou ative um galpão para registrar o primeiro lote.'));
    panel.replaceChildren();
    if (!lote) {
      panel.append(el('h3','Lotes de frangos de corte'));
      operationTable(panel,['Lote','Galpão','Raça / linhagem','Entrada','Saída prevista','Aves no lote','Situação'],
        lotes.map(item => {
          const open = el('button',item.identificacao);
          open.onclick = () => load(item.id);
          return [open,item.galpao,[item.raca,item.linhagem].filter(Boolean).join(' / ') || '—',investmentDate(item.data_entrada),investmentDate(item.saida_prevista),
            corteNumero(item.saldo),item.encerrado_em ? 'Encerrado' : 'Em andamento'];
        }));
      return;
    }

    const perdas = 100 * Number(lote.perdas) / Number(lote.aves_iniciais);
    const resultado = Number(lote.vendas) - Number(lote.custos);
    panel.append(el('h3',lote.identificacao + ' · ' + lote.galpao));
    const dadosLote = [
      ['Entrada',investmentDate(lote.data_entrada)],['Nascimento',investmentDate(lote.data_nascimento)],
      ['Saída prevista',investmentDate(lote.saida_prevista)],['Raça',lote.raca],['Linhagem',lote.linhagem],
      ['Composição',corteSexos[lote.sexo_lote]],['Sistema de criação',lote.sistema_criacao],
      ['Fornecedor',lote.fornecedor],['Situação',lote.encerrado_em ? 'Encerrado' : 'Em andamento'],
      ['Observações',lote.observacao]
    ];
    const details = el('p',dadosLote.filter(([,value]) => value && value !== '—').map(([label,value]) => label + ' · ' + value).join(' | '));
    panel.append(details,financialCards([
      ['Aves alojadas',corteNumero(lote.aves_iniciais)],['Aves no lote',corteNumero(lote.saldo)],
      ['Mortalidade acumulada',corteNumero(lote.perdas) + ' (' + perdas.toLocaleString('pt-BR',{maximumFractionDigits:2}) + '%)'],
      ['Aves com saída',corteNumero(lote.saidas)],['Ração consumida',corteNumero(lote.racao) + ' kg'],
      ['Peso médio' + (lote.data_pesagem ? ' em ' + investmentDate(lote.data_pesagem) : ''),lote.peso_medio == null ? '—' : corteNumero(lote.peso_medio) + ' kg'],
      ['Vendas registradas',money(lote.vendas)],['Custos lançados',money(lote.custos)],
      ['Resultado sobre os lançamentos',money(resultado),resultado < 0]
    ]));
    const lotId = {lote_id:lote.id};
    const actions = el('div');
    actions.className = 'table-actions';
    if (lote.versao) {
      const edit = el('button','Editar lote');
      edit.onclick = () => corteDialog('Editar lote de corte','Salvar lote','editar',{...lotId,versao:lote.versao},load,
        form => corteCadastro(form,galpoes,lote));
      actions.append(edit);
    }
    if (!lote.encerrado_em) {
      for (const [tipo,label] of Object.entries(corteTipos)) {
        const button = el('button',label);
        button.onclick = () => corteDialog(label,'Registrar','movimento',{...lotId,tipo},load,form => {
          const date = operationInput(form,'Data','data','date',hoje,true);
          date.min = lote.data_entrada;
          date.max = hoje;
          if (['mortalidade','saida','venda','pesagem','vacina'].includes(tipo)) {
            operationNumber(form,({pesagem:'Aves da amostra',vacina:'Aves vacinadas',mortalidade:'Aves perdidas'})[tipo] || 'Quantidade de aves','aves');
          }
          if (tipo === 'pesagem') operationNumber(form,'Peso médio por ave (kg)','kg','0.001');
          if (tipo === 'racao') {
            operationInput(form,'Tipo ou identificação da ração','descricao','text','',true);
            operationNumber(form,'Ração consumida (kg)','kg','0.001');
            operationNumber(form,'Custo da ração consumida (R$)','valor','0.01','',false).min = '0';
          }
          if (tipo === 'vacina') operationInput(form,'Vacina e lote da vacina','descricao','text','',true);
          if (tipo === 'mortalidade') operationInput(form,'Motivo ou ocorrência observada','descricao','text','',true);
          if (tipo === 'custo') {
            operationInput(form,'Descrição do custo','descricao','text','',true);
            operationNumber(form,'Valor (R$)','valor','0.01');
          }
          if (tipo === 'saida') operationInput(form,'Destino das aves','descricao','text','',true);
          if (tipo === 'saida') operationNumber(form,'Peso total (kg)','kg','0.001','',false);
          if (tipo === 'venda') corteCamposVenda(form,clientes);
          operationInput(form,'Observações','observacao','text');
        });
        actions.append(button);
      }
    }
    const stage = lote.encerrado_em ? 'Reabrir lote' : 'Encerrar lote';
    const stageButton = el('button',stage);
    stageButton.disabled = !lote.encerrado_em && Number(lote.saldo) > 0;
    stageButton.onclick = () => corteDialog(stage,'Confirmar',lote.encerrado_em ? 'reabrir' : 'encerrar',lotId,load,
      form => form.append(el('p',lote.encerrado_em ? 'O lote voltará a aceitar lançamentos.' : 'O histórico ficará disponível para consulta.')));
    actions.append(stageButton);
    panel.append(actions);
    if (stageButton.disabled) panel.append(el('p','Para encerrar o lote, registre a saída das aves restantes.'));
    panel.append(el('h3','Histórico do lote'));
    operationTable(panel,['Data','Movimento','Descrição / cliente','Aves','Peso / consumo','Valor','Pagamento combinado','Observações','Situação'],
      movimentos.slice(0,25).map(item => {
        const status = el('div');
        if (item.cancelado_em) {
          status.append(cancellationBadge(),el('p',item.motivo_cancelamento));
        } else if (!lote.encerrado_em) {
          const cancel = el('button','Cancelar');
          cancel.onclick = () => corteDialog('Cancelar lançamento','Confirmar cancelamento','cancelar',{...lotId,movimento_id:item.id},load,
            form => operationInput(form,'Motivo','motivo','text','',true));
          status.append(cancel);
        } else status.textContent = 'Registrado';
        return [investmentDate(item.data),corteTipos[item.tipo],item.cliente || item.descricao,item.aves,
          item.kg == null ? '—' : corteNumero(item.kg) + ' kg' + (item.tipo === 'pesagem' ? ' por ave' : ''),
          ['venda','custo','racao'].includes(item.tipo) ? money(item.valor) : '—',
          item.forma_pagamento ? corteFormas[item.forma_pagamento] + (item.vencimento ? ' · ' + investmentDate(item.vencimento) : '') : '—',
          item.observacao,status];
      }));
    if (page > 0 || movimentos.length > 25) {
      const pages = el('div');
      pages.className = 'table-actions';
      const previous = el('button','Anterior');
      previous.disabled = page === 0;
      previous.onclick = () => load(lote.id,page-1);
      const next = el('button','Próxima');
      next.disabled = movimentos.length <= 25;
      next.onclick = () => load(lote.id,page+1);
      pages.append(previous,next);
      panel.append(pages);
    }
  };
  select.onchange = () => load(select.value);
  await load();
}

const leiteSituacoes = {novilha:'Novilha',lactacao:'Em lactação',seca:'Vaca seca',fora_rebanho:'Fora do rebanho'};
const leiteTipos = {ordenha:'Ordenha',vacinacao:'Vacinação',sanidade:'Sanidade',reproducao:'Reprodução',pesagem:'Pesagem',alimentacao:'Alimentação'};
const leiteTurnos = {manha:'Manhã',tarde:'Tarde',noite:'Noite',dia:'Total do dia'};

function lotesNavigation(active, admin) {
  const bar = el('div');
  bar.className = 'factory-navigation';
  bar.setAttribute('aria-label','Atividade do lote');
  for (const [key,label] of [['lotes','Galinhas poedeiras'],['frangos_corte','Frangos de corte'],['vacas_leiteiras','Vacas leiteiras'],['codornas','Codornas']]) {
    if (!admin && key !== 'lotes') continue;
    const button = el('button',label);
    button.setAttribute('aria-current',key === active ? 'page' : 'false');
    button.setAttribute('aria-pressed',String(key === active));
    button.onclick = () => show(key);
    bar.append(button);
  }
  return bar;
}

function leiteDialog(title,action,target,refresh,build) {
  const form = el('form');
  form.className = 'grid';
  build(form);
  const dialog = operationDialog(title,form);
  const chave = crypto.randomUUID();
  operationForm(form,action === 'cancelar' ? 'Confirmar cancelamento' : 'Salvar',async fields => {
    const payload = Object.fromEntries(Object.entries(fields).map(([key,value]) => [key,value.trim() || null]));
    const result = await db.rpc('ninho_leite_registrar',{p_acao:action,p_dados:{...payload,...target,chave}});
    if (result.error) throw result.error;
    dialog.close();
    refresh(action === 'animal' ? result.data : target.animal_id);
  });
}

function leiteCadastro(form,animal={}) {
  const textFields = [
    ['Brinco ou identificação','brinco',true],['Nome do animal','nome'],['Raça ou cruzamento','raca',true],
    ['Lote de manejo','lote_manejo'],['Local, piquete ou instalação','local_manejo'],['Origem / fornecedor','origem']
  ];
  for (const [label,key,required] of textFields) {
    operationInput(form,label,key,'text',animal[key] ?? '',required).maxLength = 100;
  }
  operationInput(form,'Data de nascimento','nascimento','date',animal.nascimento ?? '').max = today();
  operationInput(form,'Data de entrada','entrada','date',animal.entrada ?? today(),true).max = today();
  corteSelect(form,'Situação','status',Object.entries(leiteSituacoes)).value = animal.status ?? '';
  operationNumber(form,'Peso na entrada (kg)','peso_entrada_kg','0.001',animal.peso_entrada_kg ?? '',false);
  operationNumber(form,'Valor de aquisição (R$)','valor_aquisicao','0.01',animal.valor_aquisicao ?? '',false).min = '0';
  operationInput(form,'Observações','observacoes','text',animal.observacoes ?? '');
}

function leiteRegistro(form,animal,tipo) {
  const date = operationInput(form,'Data do registro','data','date',today(),true);
  date.min = animal.entrada;
  date.max = today();
  if (tipo === 'ordenha') corteSelect(form,'Turno','turno',Object.entries(leiteTurnos));
  const unidade = {ordenha:'Litros ordenhados',pesagem:'Peso (kg)',alimentacao:'Quantidade fornecida (kg)'}[tipo];
  if (unidade) operationNumber(form,unidade,'valor','0.001');
  const descricao = {vacinacao:'Vacina aplicada',sanidade:'Ocorrência ou atendimento',alimentacao:'Alimento fornecido'};
  if (descricao[tipo]) operationInput(form,descricao[tipo],'descricao','text','',true);
  if (tipo === 'reproducao') corteSelect(form,'Evento','descricao',[
    'Cio','Cobertura','Inseminação','Diagnóstico de gestação','Parto','Secagem','Outro'
  ].map(label => [label,label]));
  if (tipo === 'vacinacao') operationInput(form,'Lote da vacina','detalhe','text','',true);
  if (tipo === 'reproducao') operationInput(form,'Detalhes do evento','detalhe','text');
  if (['vacinacao','sanidade','reproducao'].includes(tipo)) {
    operationInput(form,'Responsável pelo registro ou atendimento','responsavel','text');
    const retorno = operationInput(form,tipo === 'vacinacao' ? 'Próxima dose prevista' : 'Retorno previsto','retorno','date');
    retorno.min = date.value;
    date.onchange = () => { retorno.min = date.value; };
  }
  operationInput(form,'Observações','observacoes','text');
}

async function leiteView(view,version) {
  const filter = el('div');
  filter.className = 'grid';
  const select = corteSelect(filter,'Animal','animal',[],'Ver todo o rebanho');
  select.required = false;
  const create = el('button','Cadastrar animal');
  filter.append(create);
  const notice = el('p','Carregando rebanho…');
  notice.setAttribute('role','status');
  const panel = el('section');
  view.append(notice,filter,panel);
  let sequence = 0;
  const load = async (id='',page=0) => {
    const token = ++sequence;
    notice.textContent = 'Carregando rebanho…';
    const result = await db.rpc('ninho_leite_painel',{p_animal:id || null,p_pagina:page});
    if (token !== sequence || version !== loadVersion) return;
    if (result.error) {
      notice.textContent = ['PGRST202','42883'].includes(result.error.code)
        ? 'Execute Instalar_Lotes_e_Rebanho.sql no Supabase para ativar o módulo.' : result.error.message;
      return;
    }
    const {animais,historico,proximos,resumo} = result.data;
    const animal = animais.find(item => String(item.id) === String(id));
    const label = item => [item.brinco,item.nome].filter(Boolean).join(' · ');
    notice.textContent = '';
    select.replaceChildren();
    addOption(select,'','Ver todo o rebanho');
    for (const item of animais) addOption(select,item.id,label(item));
    select.value = animal ? String(animal.id) : '';
    panel.replaceChildren();
    const metrics = [
      ['Leite de hoje',corteNumero(resumo.litros_hoje)+' L'],
      ['Leite no mês',corteNumero(resumo.litros_mes)+' L']
    ];
    if (!animal) metrics.unshift(
      ['Animais no rebanho',corteNumero(animais.filter(item => item.status !== 'fora_rebanho').length)],
      ['Vacas em lactação',corteNumero(animais.filter(item => item.status === 'lactacao').length)]
    );
    if (animal) panel.append(el('h3',label(animal)));
    panel.append(financialCards(metrics));
    if (proximos.length) {
      panel.append(el('h3','Acompanhamentos nos próximos 30 dias'));
      operationTable(panel,['Data prevista','Animal','Atividade','Descrição'],proximos.map(item =>
        [investmentDate(item.retorno),label(item),leiteTipos[item.tipo],item.descricao]));
    }
    if (!animal) {
      panel.append(el('h3','Rebanho leiteiro'));
      operationTable(panel,['Identificação','Raça','Lote de manejo','Local','Situação'],animais.map(item => {
        const open = el('button',label(item));
        open.onclick = () => load(item.id);
        return [open,item.raca,item.lote_manejo,item.local_manejo,leiteSituacoes[item.status]];
      }));
      return;
    }

    operationTable(panel,['Raça','Lote de manejo','Local','Origem','Nascimento','Entrada','Situação','Peso na entrada','Aquisição','Observações'],[[
      animal.raca,animal.lote_manejo,animal.local_manejo,animal.origem,investmentDate(animal.nascimento),investmentDate(animal.entrada),
      leiteSituacoes[animal.status],animal.peso_entrada_kg == null ? '—' : corteNumero(animal.peso_entrada_kg)+' kg',
      animal.valor_aquisicao == null ? '—' : money(animal.valor_aquisicao),animal.observacoes
    ]]);
    const target = {animal_id:animal.id};
    const actions = el('div');
    actions.className = 'table-actions';
    const edit = el('button','Editar cadastro');
    edit.onclick = () => leiteDialog('Editar cadastro','editar',{...target,versao:animal.atualizado_em},load,form => leiteCadastro(form,animal));
    actions.append(edit);
    if (animal.status !== 'fora_rebanho') {
      for (const [tipo,title] of Object.entries(leiteTipos)) {
        const button = el('button',title);
        button.onclick = () => leiteDialog(title,'registro',{...target,tipo},load,form => leiteRegistro(form,animal,tipo));
        actions.append(button);
      }
    }
    panel.append(actions,el('h3','Histórico individual'));
    operationTable(panel,['Data','Registro','Descrição','Detalhe','Quantidade','Responsável','Data prevista','Observações','Situação'],
      historico.slice(0,25).map(item => {
        const status = el('div');
        if (item.cancelado_em) status.append(cancellationBadge(),el('p',item.motivo_cancelamento));
        else {
          const cancel = el('button','Cancelar');
          cancel.onclick = () => leiteDialog('Cancelar registro','cancelar',{...target,registro_id:item.id},load,
            form => operationInput(form,'Motivo','motivo','text','',true));
          status.append(cancel);
        }
        return [investmentDate(item.data),leiteTipos[item.tipo],item.descricao,item.detalhe ?? leiteTurnos[item.turno],
          item.valor == null ? '—' : corteNumero(item.valor)+(item.tipo === 'ordenha' ? ' L' : ' kg'),
          item.responsavel,investmentDate(item.retorno),item.observacoes,status];
      }));
    if (page > 0 || historico.length > 25) {
      const pages = el('div');
      pages.className = 'table-actions';
      const previous = el('button','Anterior');
      const next = el('button','Próxima');
      previous.disabled = page === 0;
      next.disabled = historico.length <= 25;
      previous.onclick = () => load(animal.id,page-1);
      next.onclick = () => load(animal.id,page+1);
      pages.append(previous,next);
      panel.append(pages);
    }
  };
  create.onclick = () => leiteDialog('Novo animal leiteiro','animal',{},load,leiteCadastro);
  select.onchange = () => load(select.value);
  await load();
}

const codornaTipos = {coleta:'Coleta de ovos',venda:'Venda de ovos',descarte:'Perda no estoque',mortalidade:'Mortalidade',racao:'Consumo de ração'};

function codornaRegistro(form,lote,tipo,clientes) {
  const date = operationInput(form,'Data do lançamento','data','date',today(),true);
  date.min = lote.entrada;
  date.max = today();
  if (tipo === 'venda') {
    corteSelect(form,'Cliente','cliente_id',clientes.map(c => [c.id,c.nome]));
    const pacotes = operationNumber(form,'Quantidade de embalagens','embalagens');
    const unidades = operationNumber(form,'Ovos por embalagem (1 para venda avulsa)','ovos_embalagem','1','1');
    const preco = operationNumber(form,'Preço por embalagem ou unidade (R$)','preco','0.0001');
    corteSelect(form,'Forma de pagamento','forma',Object.entries(corteFormas));
    operationInput(form,'Vencimento combinado','vencimento','date');
    const resumo = el('p','Total da venda: —');
    resumo.setAttribute('aria-live','polite');
    form.addEventListener('input',() => {
      const totalOvos = Number(pacotes.value)*Number(unidades.value);
      resumo.textContent = totalOvos > 0 ? corteNumero(totalOvos)+' ovos · '+money(Number(pacotes.value)*Number(preco.value)) : 'Total da venda: —';
    });
    form.append(resumo);
  } else if (tipo === 'racao') {
    operationNumber(form,'Ração consumida (kg)','racao_kg','0.001');
    operationNumber(form,'Custo da ração consumida (R$)','valor','0.01','',false).min = '0';
  } else {
    const label = {coleta:'Ovos coletados',descarte:'Ovos retirados do estoque',mortalidade:'Aves perdidas'}[tipo];
    operationNumber(form,label,'quantidade');
    if (tipo === 'coleta') operationNumber(form,'Ovos descartados na coleta','ovos_descartados','1','0').min = '0';
  }
  operationInput(form,tipo === 'descarte' || tipo === 'mortalidade' ? 'Motivo / observações' : 'Observações','observacoes','text');
}

async function codornaView(view,version) {
  const control = el('div');
  control.className = 'grid';
  const select = corteSelect(control,'Lote de codornas','lote',[],'Todos os lotes');
  select.required = false;
  const create = el('button','Cadastrar lote de codornas');
  create.disabled = true;
  control.append(create);
  const message = el('p','Carregando lotes de codornas…');
  message.setAttribute('role','status');
  const panel = el('section');
  view.append(message,control,panel);
  let sequence = 0;
  const dialog = (title,action,target,build) => corteDialog(title,action === 'cancelar' ? 'Confirmar cancelamento' : 'Salvar',
    action,target,load,build,'ninho_codorna_registrar');
  const load = async (id='',page=0) => {
    const token = ++sequence;
    message.textContent = 'Carregando lotes de codornas…';
    const {data,error} = await db.rpc('ninho_codorna_painel',{p_lote:id || null,p_pagina:page});
    if (token !== sequence || version !== loadVersion) return;
    if (error) {
      message.textContent = ['PGRST202','42883'].includes(error.code)
        ? 'Execute a atualização de Lotes e Rebanho no Supabase para ativar Codornas.' : error.message;
      return;
    }

    const {lotes,registros,galpoes,clientes} = data;
    const lote = lotes.find(item => String(item.id) === String(id));
    message.textContent = '';
    select.replaceChildren();
    addOption(select,'','Todos os lotes');
    for (const item of lotes) addOption(select,item.id,item.identificacao+' · '+item.galpao);
    select.value = lote ? String(lote.id) : '';
    create.disabled = !galpoes.length;
    create.onclick = () => dialog('Novo lote de codornas','lote',{},form => {
      operationInput(form,'Identificação do lote','identificacao','text','',true).maxLength = 100;
      operationInput(form,'Raça ou linhagem','raca','text','',true);
      corteSelect(form,'Galpão','galpao_id',galpoes.map(g => [g.id,g.nome]));
      operationInput(form,'Fornecedor / incubatório','fornecedor','text');
      operationInput(form,'Data de entrada','entrada','date',today(),true).max = today();
      operationInput(form,'Data de nascimento','nascimento','date').max = today();
      operationNumber(form,'Codornas alojadas','aves');
      operationNumber(form,'Custo por ave (R$)','custo_unitario','0.0001','',false).min = '0';
      operationInput(form,'Observações','observacoes','text');
    });
    panel.replaceChildren();
    if (!galpoes.length) panel.append(el('p','Cadastre ou ative um galpão para registrar um lote.'));
    if (!lote) {
      panel.append(el('h3','Lotes de codornas'));
      operationTable(panel,['Lote','Raça ou linhagem','Galpão','Entrada','Aves','Estoque de ovos'],lotes.map(item => {
        const open = el('button',item.identificacao);
        open.onclick = () => load(item.id);
        return [open,item.raca,item.galpao,investmentDate(item.entrada),corteNumero(item.aves_atuais),corteNumero(item.estoque)];
      }));
      return;
    }

    panel.append(el('h3',lote.identificacao+' · '+lote.raca+' · '+lote.galpao));
    const ficha = [investmentDate(lote.entrada),lote.fornecedor,lote.observacoes].filter(Boolean);
    panel.append(el('p',ficha.join(' · ')),financialCards([
      ['Aves no lote',corteNumero(lote.aves_atuais)],['Ovos aptos coletados',corteNumero(lote.ovos_aptos)],
      ['Ovos disponíveis',corteNumero(lote.estoque)],['Ovos vendidos',corteNumero(lote.ovos_vendidos)],
      ['Vendas registradas',money(lote.vendas)],['Ração consumida',corteNumero(lote.racao)+' kg'],
      ['Custo das aves e ração lançada',money(lote.custo_registrado)]
    ]));
    const actions = el('div');
    actions.className = 'table-actions';
    for (const [tipo,label] of Object.entries(codornaTipos)) {
      const button = el('button',label);
      button.disabled = tipo === 'venda' && !clientes.length;
      button.onclick = () => dialog(label,'registro',{lote_id:lote.id,tipo},form => codornaRegistro(form,lote,tipo,clientes));
      actions.append(button);
    }
    panel.append(actions);
    if (!clientes.length) panel.append(el('p','Cadastre um cliente ativo para lançar vendas.'));
    panel.append(el('h3','Histórico de produção e vendas'));
    operationTable(panel,['Data','Lançamento','Detalhe','Cliente','Valor','Pagamento combinado','Observações','Situação'],registros.slice(0,25).map(item => {
      const status = el('div');
      if (item.cancelado_em) status.append(cancellationBadge(),el('p',item.motivo_cancelamento));
      else {
        const cancel = el('button','Cancelar');
        cancel.onclick = () => dialog('Cancelar lançamento de codornas','cancelar',{lote_id:lote.id,registro_id:item.id},
          form => operationInput(form,'Motivo','motivo','text','',true));
        status.append(cancel);
      }
      const detalhe = {
        coleta:corteNumero(item.quantidade)+' ovos coletados · '+corteNumero(item.ovos_descartados)+' descartados',
        venda:corteNumero(item.embalagens)+' × '+corteNumero(item.ovos_embalagem)+' · '+corteNumero(item.quantidade)+' ovos',
        descarte:corteNumero(item.quantidade)+' ovos',mortalidade:corteNumero(item.quantidade)+' aves',
        racao:corteNumero(item.racao_kg)+' kg'
      };
      return [investmentDate(item.data),codornaTipos[item.tipo],detalhe[item.tipo],item.cliente,
        item.valor == null ? '—' : money(item.valor),item.forma ? corteFormas[item.forma]+(item.vencimento ? ' · '+investmentDate(item.vencimento) : '') : '—',
        item.observacoes,status];
    }));
    if (page > 0 || registros.length > 25) {
      const pages = el('div');
      pages.className = 'table-actions';
      const previous = el('button','Anterior');
      const next = el('button','Próxima');
      previous.disabled = page === 0;
      next.disabled = registros.length <= 25;
      previous.onclick = () => load(lote.id,page-1);
      next.onclick = () => load(lote.id,page+1);
      pages.append(previous,next);
      panel.append(pages);
    }
  };
  select.onchange = () => load(select.value);
  await load();
}

const vendasAtividades = {
  vendas_corte: {titulo:'Frango de corte', painel:'ninho_corte_painel', registrar:'ninho_corte_registrar', acao:'movimento', cadastro:'frangos_corte'},
  vendas_codorna: {titulo:'Ovos de codorna', painel:'ninho_codorna_painel', registrar:'ninho_codorna_registrar', acao:'registro', cadastro:'codornas'}
};

function vendasAtividadesMenu(active) {
  const menu = el('div');
  menu.className = 'factory-navigation';
  menu.setAttribute('aria-label','Tipo de venda');
  for (const [key,label] of [['vendas','Ovos de galinha'],...Object.entries(vendasAtividades).map(([key,item]) => [key,item.titulo])]) {
    const button = el('button',label);
    button.setAttribute('aria-pressed',String(key === active));
    button.onclick = () => show(key);
    menu.append(button);
  }
  return menu;
}

async function vendaAtividadeView(view,key,version) {
  const config = vendasAtividades[key];
  const corte = key === 'vendas_corte';
  const section = el('section');
  const feedback = el('p');
  feedback.setAttribute('role','status');
  view.append(el('h3','Nova venda de '+config.titulo.toLowerCase()),feedback,section);

  const load = async (selecionado='',confirmada=false) => {
    if (version !== loadVersion) return;
    const loading = el('p','Consultando o saldo dos lotes…');
    section.replaceChildren(loading);
    if (confirmada) feedback.textContent = 'Venda registrada. Atualizando o saldo do lote.';
    const result = await db.rpc(config.painel,{p_lote:null,p_pagina:0});
    if (version !== loadVersion) return;
    if (result.error) {
      loading.textContent = ['42883','PGRST202'].includes(result.error.code)
        ? 'Execute Instalar_Lotes_e_Rebanho.sql no Supabase para liberar esta opção de venda.' : result.error.message;
      return;
    }
    section.replaceChildren();
    if (confirmada) feedback.textContent = 'Venda registrada. Saldo do lote atualizado.';
    const {clientes,lotes} = result.data;
    const disponiveis = lotes.filter(lote => corte ? !lote.encerrado_em && Number(lote.saldo) > 0 : Number(lote.estoque) > 0);
    const unit = corte ? ' aves' : ' ovos';
    const manage = el('button',corte ? 'Abrir lotes de frangos de corte' : 'Abrir lotes de codornas');
    manage.onclick = () => show(config.cadastro);
    if (!clientes.length || !disponiveis.length) {
      if (!clientes.length) section.append(el('p','Cadastre um cliente ativo para registrar a venda.'));
      if (!disponiveis.length) section.append(el('p',corte
        ? 'Cadastre um lote ativo com aves disponíveis.'
        : 'Registre a coleta de ovos em um lote de codornas para liberar a venda.'));
      section.append(manage);
      return;
    }

    const form = el('form');
    form.className = 'grid';
    const lotesPorId = new Map(disponiveis.map(lote => [String(lote.id),lote]));
    const select = corteSelect(form,'Lote de origem','lote_id',disponiveis.map(lote => [
      lote.id,lote.identificacao+' · '+corteNumero(corte ? lote.saldo : lote.estoque)+unit
    ]));
    if (lotesPorId.has(String(selecionado))) select.value = String(selecionado);
    else if (disponiveis.length === 1) select.value = String(disponiveis[0].id);
    const saldo = el('p');
    saldo.setAttribute('aria-live','polite');
    form.append(saldo);
    if (corte) {
      const date = operationInput(form,'Data da venda','data','date',today(),true);
      date.max = today();
      operationNumber(form,'Quantidade de aves','aves');
      corteCamposVenda(form,clientes);
      operationInput(form,'Observações','observacao','text');
    } else {
      codornaRegistro(form,{entrada:''},'venda',clientes);
    }
    const atualizarLote = () => {
      const lote = lotesPorId.get(select.value);
      saldo.textContent = lote ? 'Saldo disponível: '+corteNumero(corte ? lote.saldo : lote.estoque)+unit : '';
      form.elements.data.min = lote ? (corte ? lote.data_entrada : lote.entrada) : '';
      if (corte) form.elements.aves.max = lote?.saldo ?? '';
    };
    select.onchange = atualizarLote;
    atualizarLote();

    let ultimaTentativa;
    operationForm(form,'Registrar venda',async fields => {
      const lote = lotesPorId.get(fields.lote_id);
      if (!lote) throw new Error('Selecione o lote de origem.');
      if (!corte && Number(fields.embalagens)*Number(fields.ovos_embalagem) > Number(lote.estoque)) {
        throw new Error('A quantidade de ovos supera o saldo do lote.');
      }
      feedback.textContent = '';
      const payload = Object.fromEntries(Object.entries(fields).map(([name,value]) => [name,value.trim() || null]));
      const assinatura = JSON.stringify(payload);
      if (ultimaTentativa?.assinatura !== assinatura) ultimaTentativa = {assinatura,chave:crypto.randomUUID()};
      const saved = await db.rpc(config.registrar,{p_acao:config.acao,p_dados:{...payload,tipo:'venda',chave:ultimaTentativa.chave}});
      if (saved.error) throw saved.error;
      await load(lote.id,true);
    });
    section.append(form,manage);
  };

  await load();
}

async function show(key, page = 0, teamResult) {
  if (key==='receitas') key = 'recebimentos';
  const activityLote = ['lotes','frangos_corte','vacas_leiteiras','codornas'].includes(key);
  const activityVenda = Object.hasOwn(vendasAtividades,key);
  const activeKey = activityLote ? 'lotes' : activityVenda ? 'vendas' : ['recebimentos','receitas_relatorio','receitas_aves'].includes(key) ? 'receitas'
    : ['pagamentos','despesas_relatorio'].includes(key) ? 'despesas' : key;
  selectedModule = key;
  const version = ++loadVersion;
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('active', b.dataset.module === activeKey));
  msg('');
  const view = $('view');
  const headings = {ajuda: 'Ajuda', painel: 'Visão geral', dre: 'DRE gerencial', relatorios: 'Relatórios', pagamentos: 'Pagamentos', receitas: 'Receitas recebidas', rastreabilidade: 'Rastreabilidade de ovos', entregas: 'Entregas e recorrências', simulador: 'Simulador financeiro', configuracoes: 'Configurações administrativas', fabrica_racao: 'Fábrica de ração'};
  const manager = profile.perfil === 'gerente';
  view.replaceChildren(el('h2',activeKey==='receitas' ? 'Receitas' : activeKey==='despesas' ? 'Despesas' : manager && key === 'vendas' ? 'Autorizações de desconto' : activityVenda ? 'Vendas' : defs[key]?.[0] || headings[key]));
  if (key === 'ajuda') return renderPilotHelp(view);
  if (key === 'configuracoes') return settings(view);
  if (key === 'simulador') return simulator(view);
  if (key === 'relatorios') {
    if (profile.perfil === 'administrador') return companyReports(view,version);
    return;
  }
  if (key === 'painel' || key === 'dre') {
    if (profile.perfil === 'administrador') return companyFinance(view,key,version);
    return;
  }
  const admin = profile.perfil === 'administrador';
  if (!admin && !(access[profile.perfil] || []).includes(key)) return;
  if (admin && (key === 'vendas' || activityVenda)) view.append(vendasAtividadesMenu(key));
  if (activityVenda) return vendaAtividadeView(view,key,version);
  if (activityLote) view.append(lotesNavigation(key,admin));
  if (key === 'vacas_leiteiras') return leiteView(view,version);
  if (key === 'codornas') return codornaView(view,version);
  if (key === 'lotes') view.append(el('h3','Lotes de galinhas poedeiras'));
  if (key === 'fabrica_racao' && admin) {
    try {
      await feedFactory(view, version);
    } catch (error) {
      if (version === loadVersion) msg(error.message);
    }
    return;
  }
  if (key === 'frangos_corte' && admin) return corteView(view,version);
  if (key === 'rastreabilidade' && admin) return flockTraceView(view,version);
  if (key === 'entregas' && admin) return deliveryAgenda(view,version);
  if (admin && key === 'receitas_aves') {
    view.append(financeNavigation(key));
    return receitasAvesView(view,version);
  }
  if (admin && ['pagamentos','despesas_relatorio','receitas_relatorio'].includes(key)) {
    view.append(financeNavigation(key));
    return paymentsView(view,version,{pagamentos:'pagamentos',despesas_relatorio:'despesas',receitas_relatorio:'receitas'}[key]);
  }
  if (key === 'despesas' && admin) {
    view.append(financeNavigation(key));
    const costs = companyCostsPanel(true);
    view.append(costs.section);
    await costs.load();
    return;
  }
  if (key === 'investimentos' && admin) {
    try {
      if (await investmentsView(view, version)) return;
    } catch (error) {
      if (version === loadVersion) msg(error.message);
      return;
    }
  }
  if (key === 'perfis' && admin) view.append(teamRegistration(teamResult));
  const canRegister = !['auditoria', 'perfis', 'comissoes'].includes(key) && (admin || (writable[profile.perfil] || []).includes(key));
  const placeholder = el('p', 'Carregando registros…');
  if (key==='recebimentos' && admin) {
    const forecast = el('section');
    forecast.className = 'finance-forecast';
    view.append(financeNavigation(key),forecast);
    void revenueForecast(forecast,version);
  }
  view.append(placeholder);

  try {
    const commissionMonth = key==='comissoes' ? commissionFilters.mes : '';
    const columns = key === 'recebimentos'
      ? '*,venda_relacionada:vendas!recebimentos_venda_id_fkey(id,data,valor_total,cliente:clientes!vendas_cliente_id_fkey(nome))'
      : key === 'comissoes' ? '*,venda_comissao:vendas!comissoes_venda_id_fkey'+(commissionMonth ? '!inner' : '')+'(data)' : '*';
    let data = db.from(key).select(columns).order('id', {ascending: false})
      .range(page * pageSize, (page + 1) * pageSize);
    if (key==='comissoes') {
      if (commissionFilters.status) data = data.eq('status',commissionFilters.status);
      if (admin && commissionFilters.vendedor_id) data = data.eq('vendedor_id',commissionFilters.vendedor_id);
      if (commissionMonth) {
        const first = commissionMonth+'-01';
        const next = new Date(first+'T12:00:00Z');
        next.setUTCMonth(next.getUTCMonth()+1);
        data = data.gte('venda_comissao.data',first).lt('venda_comissao.data',next.toISOString().slice(0,10));
      }
    }
    const commissionsTeam = key==='comissoes' && admin ? db.from('perfis')
      .select('id,nome,perfil,ativo,comissao_percentual').order('nome') : null;
    const clientSchema = key === 'clientes' ? db.from('clientes').select('tipo_pessoa').limit(0) : null;
    if (clientSchema) {
      if (clientFilters.nome) data = data.ilike('nome', '%' + clientFilters.nome + '%');
      for (const field of ['tipo_pessoa','modalidade_compra']) {
        if (clientFilters[field]) data = data.eq(field,clientFilters[field]);
      }
    }
    const stock = key === 'estoque' || key === 'vendas' && !manager
      ? db.from('estoque_ovos').select('linha,quantidade').order('linha') : null;
    const plantel = ['mortalidade', 'lotes'].includes(key)
      ? db.from('ninho_plantel_atual').select('*').order('identificacao') : null;
    const expandedClientSchema = clientSchema && canRegister
      ? db.from('clientes').select(clientExtraFields.join(',')).limit(0) : null;
    let choicesError;
    const choices = canRegister ? referenceChoices(key).catch(error=>{
      if (key!=='recebimentos') throw error;
      choicesError = error;
      return {};
    }) : {};
    const poedeirasSchema = key === 'lotes' && canRegister ? db.from('lotes').select(camposPoedeiras.join(',')).limit(0) : null;
    const [result, options, stockResult, plantelResult, clientSchemaResult, expandedClientResult, commissionTeam, poedeirasResult] = await Promise.all([
      data, choices, stock, plantel, clientSchema, expandedClientSchema, commissionsTeam, poedeirasSchema
    ]);
    if (version !== loadVersion) return;
    const failed = [result, stockResult, plantelResult].find(response => response?.error);
    if (failed) throw new Error(failed.error.message);
    const rows = result.data.slice(0, pageSize);
    const people = new Map();
    if (modulesWithPeople.has(key) && rows.length) {
      const lookup = await db.rpc('ninho_nomes_do_modulo', {
        p_modulo: key, p_ids: rows.map(row => row.id)
      });
      if (version !== loadVersion) return;
      if (lookup.error) {
        msg('Não foi possível carregar os nomes vinculados aos registros.');
      } else {
        for (const entry of lookup.data) {
          const id = String(entry.lancamento_id);
          if (!people.has(id)) people.set(id, {});
          const record = people.get(id);
          record[entry.origem] ??= {};
          record[entry.origem][entry.campo] = entry.nome;
        }
      }
    }
    placeholder.remove();
    if (stockResult) {
      const cards = el('div');
      cards.className = 'metrics';
      for (const item of stockResult.data) {
        const card = el('div', lineLabel(item.linha));
        card.className = 'metric';
        card.append(el('h3', Number(item.quantidade).toLocaleString('pt-BR') + ' ovos'));
        cards.append(card);
      }
      view.append(cards);
    }
    if (key === 'estoque') {
      if (admin) view.append(suppliesPanel('rotulo'), suppliesPanel('vacina'));
      view.append(el('h3','Movimentações de ovos'),
        el('p', 'Movimentações manuais em embalagens. Produção aprovada e vendas aprovadas também atualizam o saldo de ovos.'));
    }
    if (key === 'produtos') view.append(el('p', 'Preço por embalagem. Referências por ovo: Caipira R$ 1,20 (mínimo R$ 1,15) e Reserva Cage Free R$ 1,00 (mínimo R$ 0,95).'));
    if (plantelResult?.data.length) {
      view.append(el('h3', 'Plantel por lote'), tableFor('plantel', plantelResult.data, false));
    }
    const detailedClients = key === 'clientes' && !clientSchemaResult?.error;
    if (detailedClients) {
      const expanded = expandedClientResult != null && !expandedClientResult.error;
      if (canRegister) {
        if (!expanded && admin) view.append(el('p','Aplique a atualização de Clientes PF/PJ no Supabase para liberar os dados de faturamento e entrega.'));
        view.append(newClientPanel(expanded,!rows.length && !Object.values(clientFilters).some(Boolean)));
      }
      view.append(el('h3','Buscar clientes'),clientFilterForm());
    } else if (canRegister) {
      if (key === 'clientes') view.append(el('p','A atualização do cadastro de clientes ainda precisa ser aplicada no Supabase.'));
      if (key==='recebimentos') {
        const registration = el('details');
        registration.className = 'investment-box';
        registration.open = true;
        registration.append(el('summary','Registrar recebimento de venda'));
        if (choicesError) registration.append(el('p',choicesError.message.includes('forma_pagamento')
          ? 'Execute Reparar_Base_Financeira_Se_Necessario.sql no Supabase para liberar a seleção de vendas.'
          : 'Não foi possível carregar as vendas: '+choicesError.message));
        else if (!options.venda_id?.length) registration.append(el('p','As vendas aprovadas ou entregues ficam disponíveis para registrar parcelas aqui.'));
        else registration.append(receiptRegistration(options));
        view.append(registration,el('h3','Recebimentos lançados'));
      } else view.append(key === 'racao' ? readyFeedPurchase(options) : registerForm(key, options, poedeirasResult != null && !poedeirasResult.error));
    }
    if (key==='comissoes') {
      const team = commissionTeam?.data ?? [];
      if (admin) view.append(commissionTeam?.error ? el('p','Não foi possível consultar os vendedores: '+commissionTeam.error.message)
        : commissionRateForm(team));
      view.append(el('p','O ERP calcula a comissão na aprovação da venda de um usuário Comercial e libera o valor proporcionalmente aos recebimentos confirmados. Alterações no percentual valem para novas aprovações.'),
        el('h3','Consultar comissões'),commissionFilterForm(team,admin),commissionSummary(rows));
    }
    if (rows.length) {
      view.append(tableFor(key, rows, detailedClients || (key === 'vendas' && (manager || profile.perfil === 'comercial')) ||
        (admin && (editableRecords.has(key) || reversibleModules.has(key))),
        people));
      const exportButton = el('button', 'Exportar página CSV');
      exportButton.onclick = () => exportRows(key, rows, people);
      view.append(exportButton);
    } else view.append(el('p',key==='comissoes' ?
      'Nenhuma comissão encontrada. Confira o vendedor da venda e se ela já foi aprovada.' :
      key==='recebimentos' ? 'Nenhum recebimento lançado.' : 'Nenhum registro.'));
    if (admin && reversibleModules.has(key)) view.append(reversalHistory(key));
    if (page > 0 || result.data.length > pageSize) {
      const previous = el('button', 'Anterior');
      const next = el('button', 'Próxima');
      previous.disabled = page === 0;
      next.disabled = result.data.length <= pageSize;
      previous.onclick = () => show(key, page - 1);
      next.onclick = () => show(key, page + 1);
      view.append(previous, el('span', 'Página ' + (page + 1)), next);
    }
  } catch (error) {
    if (version !== loadVersion) return;
    if (key==='recebimentos') placeholder.textContent = 'Não foi possível carregar os recebimentos: '+error.message;
    else placeholder.remove();
    msg(error.message);
  }
}

const costTypes = {
  fixa:'Fixo', variavel:'Variável', depreciacao:'Depreciação', financeira:'Despesa financeira',
  tributo_vendas:'Tributo sobre vendas', tributo_resultado:'Tributo sobre o resultado'
};
const costCategories = [
  'Aluguel','Internet','Energia elétrica','Água','Limpeza','Gasolina e combustível','Folha e encargos',
  'Ração consumida','Insumos', 'Embalagens e rótulos','Vacinas e sanidade','Fretes','Manutenção',
  'Contabilidade','Seguros','Taxas bancárias','Juros','Tributos','Depreciação','Outros'
];
let financeMonth = today().slice(0,7);
let selectedCompanyReport = 'vendas';

function financialCards(entries) {
  const cards = el('div');
  cards.className = 'metrics';
  for (const [title,value,negative] of entries) {
    const cell = el('div',title);
    cell.className = 'metric';
    if (negative) cell.classList.add('negative');
    cell.append(el('h3',value));
    cards.append(cell);
  }
  return cards;
}

function dreRows(d) {
  return [
    ['Receita de ovos entregues',d.vendas_ovos], ['Receita de vendas de ração',d.vendas_racao],
    ['Receita de frango de corte',d.vendas_corte ?? 0], ['Receita de ovos de codorna',d.vendas_codorna ?? 0],
    ['Receita bruta',d.receita,true], ['(-) Tributos sobre vendas',-d.tributos_vendas],
    ['Receita líquida',d.receita-d.tributos_vendas,true],
    ['(-) Custos e despesas variáveis',-d.variaveis], ['(-) Comissões das vendas do período',-d.comissoes],
    ['Margem de contribuição',d.contribuicao,true], ['(-) Custos e despesas fixos',-d.fixos],
    ['(-) Depreciação',-d.depreciacao], ['(-) Despesas financeiras',-d.financeiras],
    ['(-) Custos sem classificação',-d.outros], ['(-) Tributos sobre o resultado',-d.tributos_resultado],
    ['Resultado líquido gerencial',d.resultado,true]
  ];
}

function renderDre(data) {
  const table = investmentTable(['Demonstrativo','Valor']);
  table.wrapper.classList.add('company-financial-table');
  for (const [label,value,total] of dreRows(data ?? {})) {
    const row = el('tr');
    if (total) row.className = 'financial-subtotal';
    const amount = el('td',data ? money(value) : '—');
    if (data && value < 0) amount.classList.add('negative');
    row.append(el('td',label),amount);
    table.body.append(row);
  }
  return table.wrapper;
}

function financialReview(data) {
  const review = el('div');
  if (data.sem_classificacao || data.sem_data) {
    review.append(el('p',`${data.sem_classificacao} custo(s) do período sem classificação e ${data.sem_data} sem data. Revise em Configurações administrativas.`));
  }
  if (!data.lancamentos) review.append(el('p','Ainda não há despesas lançadas neste período.'));
  review.append(el('p','O resultado usa as receitas e os custos lançados no período. Registre também o consumo de ração e insumos, os tributos e os demais custos aplicáveis.'));
  return review;
}

function overviewBars(title, entries, format) {
  const graph = el('section');
  graph.className = 'overview-bars';
  graph.append(el('h4',title));

  const values = entries.map(([,value])=>value).filter(value=>value != null);
  const minimum = Math.min(0,...values);
  const maximum = Math.max(0,...values);
  const range = maximum-minimum || 1;
  const origin = 100*(-minimum/range);

  for (const [label,value,tone] of entries) {
    const row = el('div');
    row.className = 'overview-bar-row';
    row.append(el('span',label),el('strong',value == null ? '—' : format(value)));
    const track = el('div');
    track.className = 'overview-bar-track';
    track.setAttribute('aria-hidden','true');
    if (value != null) {
      const fill = el('span');
      fill.className = 'overview-bar-fill '+(value<0 ? 'overview-loss' : tone);
      fill.style.left = (origin+Math.min(0,100*value/range))+'%';
      fill.style.width = 100*Math.abs(value)/range+'%';
      track.append(fill);
      if (minimum<0 && maximum>0) {
        const zero = el('span');
        zero.className = 'overview-bar-zero';
        zero.style.left = origin+'%';
        track.append(zero);
      }
    }
    row.append(track);
    graph.append(row);
  }
  return graph;
}

function overviewLines(lines) {
  const section = el('section');
  section.append(el('h3','Caipira × Reserva Cage Free'));
  if (!lines) {
    section.append(el('p','Comparação por linha indisponível.'));
    return section;
  }
  if (!lines.length) {
    section.append(el('p','Nenhuma venda de ovos entregue no mês selecionado.'));
    return section;
  }
  const compared = ['premium','tradicional'].map(linha=>{
    const row = lines.find(item=>item.linha===linha);
    const complete = row?.margem_racao != null && Number(row.receita_sem_lote)===0;
    return {linha,receita:Number(row?.receita_total ?? 0),complete,
      margem:complete ? Number(row.margem_racao) : null, hasSales:Boolean(row)};
  });
  const table = investmentTable(['Linha','Vendas entregues','Margem após ração']);
  const bothComplete = compared.every(item=>item.complete);
  const leader = bothComplete && compared[0].margem !== compared[1].margem
    ? compared.reduce((best,item)=>item.margem>best.margem ? item : best).linha : null;
  for (const item of compared) {
    const row = el('tr');
    const result = item.complete ? money(item.margem)
      : item.hasSales ? 'Dados incompletos' : 'Sem vendas';
    row.append(el('th',lineLabel(item.linha)),el('td',money(item.receita)),el('td',result));
    row.firstChild.scope = 'row';
    if (leader === item.linha) {
      row.className = 'overview-line-leader';
      row.lastChild.append(el('strong',' · Maior margem'));
    }
    table.body.append(row);
  }
  section.append(table.wrapper);
  if (bothComplete && leader === null) section.append(el('p','As duas linhas tiveram a mesma margem após ração.'));
  section.append(el('p','A margem por linha desconta a ração dos ovos vendidos. A comparação exige vendas rastreadas e custos de ração registrados nas duas linhas.'));
  return section;
}

function equilibriumOverview(section, data) {
  const format = value => value == null ? '—' : money(value);
  const target = data?.equilibrio == null ? null : Number(data.equilibrio);
  const difference = target == null ? null : Math.round((Number(data.receita)-target)*100)/100;
  const result = data?.resultado == null ? null : Number(data.resultado);
  const margin = Number(data?.receita)>0 ? (Number(data.contribuicao)/Number(data.receita)).toLocaleString('pt-BR',
    {style:'percent',maximumFractionDigits:2}) : '—';
  const indicators = financialCards([
    ['Faturamento para atingir o equilíbrio',format(target)],
    [difference == null ? 'Diferença para o equilíbrio' :
      difference>0 ? 'Já vendeu acima do equilíbrio' : difference<0 ? 'Quanto falta vender' : 'Ponto de equilíbrio atingido',
      format(difference == null ? null : Math.abs(difference)),difference<0],
    [result<0 ? 'Prejuízo líquido do mês' : 'Lucro líquido do mês',format(result),result<0]
  ]);
  if (difference != null && difference >= 0) indicators.children[1].classList.add('financial-positive');
  if (result>0) indicators.children[2].classList.add('financial-positive');
  const explanation = el('p',!data ? 'Os valores aparecem quando os dados financeiros do período estão disponíveis.' : target == null ?
    'Para calcular o ponto de equilíbrio, registre vendas com margem de contribuição positiva e classifique os custos do mês.' :
    'Custos do mês a cobrir: '+money(data.custos_base_mes)+' · Margem de contribuição: '+margin+'.');
  explanation.className = 'note';
  section.replaceChildren(el('h3','Ponto de equilíbrio da empresa'),indicators,explanation);
}

function monthlyOverview(cards, breakdown, data, flock) {
  const formatMoney = value => value == null ? '—' : money(value);
  const expenses = data ? Number(data.despesas)+Number(data.comissoes) : null;
  const result = data ? Number(data.resultado) : null;
  const quantity = value => value == null ? '—' : reportNumbers.format(value);
  cards.replaceChildren(financialCards([
    ['Receita do período',formatMoney(data?.receita)],
    ['Custos e despesas',formatMoney(expenses)],
    ['Resultado líquido gerencial',formatMoney(result),result<0],
    ['Ovos produzidos',quantity(data?.ovos_produzidos ?? flock?.ovos)],
    ['Ovos em estoque hoje',quantity(data?.ovos_em_estoque)],
    ['Pedidos de ovos a entregar',formatMoney(data?.pedidos_a_entregar)]
  ]));

  if (!data && !flock) {
    breakdown.replaceChildren();
    return;
  }
  const graphics = el('div');
  graphics.className = 'overview-graphs';
  if (data) graphics.append(overviewBars('Financeiro do mês · R$',[
    ['Receita total da empresa',Number(data.receita),'overview-revenue'],
    ['Vendas de ovos entregues',Number(data.vendas_ovos),'overview-sales'],
    ['Custos e despesas',expenses,'overview-expense'],
    [result<0 ? 'Prejuízo gerencial' : 'Lucro gerencial',result,'overview-result']
  ],money));
  if (flock) graphics.append(overviewBars('Produção e entregas · ovos',[
    ['Coletados no mês',flock.ovos,'overview-revenue'],
    ['Aptos no mês',flock.aptos,'overview-result'],
    ['Entregues com rastreio no mês',flock.vendidos,'overview-sales']
  ],quantity));
  breakdown.replaceChildren(graphics,overviewLines(flock?.linhas));
}

async function overviewFlock(output, reference, current, update) {
  try {
    const params = {p_mes:reference+'-01'};
    const response = await db.rpc('ninho_resultados_lotes',params);
    if (!current()) return;

    if (response.error?.code === 'PGRST202') {
      const fallback = await db.rpc('ninho_relatorio_operacional',{...params,p_tipo:'producao'});
      if (!current()) return;
      if (fallback.data && !fallback.error) {
        const totals = fallback.data.resumo;
        update({ovos:Number(totals.ovos),aptos:Number(totals.ovos)-Number(totals.descartados),vendidos:null,linhas:null});
        output.replaceChildren(financialCards([
          ['Ovos coletados',reportNumbers.format(totals.ovos)],
          ['Ovos descartados',reportNumbers.format(totals.descartados)],
          ['Ração registrada',kilos(totals.racao)],
          ['Aves perdidas',reportNumbers.format(totals.perdas)]
        ]),el('p','Aplique a atualização Resultado por lote e galpão no Supabase para ver os dados por galpão.'));
        return;
      }
      throw new Error('Aplique a atualização Resultado por lote e galpão no Supabase para exibir o resumo.');
    }
    if (response.error || !response.data) {
      throw new Error(response.error?.message || 'Não foi possível consultar a produção do mês.');
    }

    const {galpoes,lotes,linhas} = response.data;
    const total = field => galpoes.reduce((sum,item) => sum+Number(item[field] ?? 0),0);
    update({ovos:total('ovos'),aptos:total('aptos'),vendidos:total('vendidos'),linhas});
    if (!galpoes.length) {
      output.textContent = 'Ainda não há coletas aprovadas, mortalidade aprovada ou vendas rastreadas neste mês.';
      return;
    }
    const count = value => reportNumbers.format(value);
    output.replaceChildren(financialCards([
      ['Ovos coletados',count(total('ovos'))],
      ['Ovos aptos',count(total('aptos'))],
      ['Ração registrada',galpoes.some(item=>item.kg != null) ? kilos(total('kg')) : '—'],
      ['Aves perdidas',count(total('perdas'))],
      ['Lotes com coleta aprovada',count(lotes.filter(item=>item.dias>0).length)]
    ]));
    const table = investmentTable(['Galpão','Ovos aptos','Postura','Aves perdidas','Custo de ração por dúzia']);
    for (const group of galpoes) {
      const row = el('tr');
      for (const value of [group.galpao,count(group.aptos),
        group.postura == null ? '—' : count(group.postura)+'%',
        count(group.perdas),group.custo_duzia == null ? '—' : money(group.custo_duzia)]) {
        row.append(el('td',value));
      }
      table.body.append(row);
    }
    output.append(table.wrapper);
  } catch (error) {
    if (current()) output.textContent = error.message;
  }
}

async function companyFinance(view, mode, version) {
  const form = el('form');
  form.className = 'company-month';
  const month = investmentField(form,'Mês de referência','mes','month',financeMonth,true);
  month.max = today().slice(0,7);
  const output = el('section');
  output.setAttribute('aria-live','polite');
  const apply = el('button','Consultar mês');
  form.append(apply);
  view.append(form);
  const periodLabel = el('p');
  const cards = el('section');
  const breakEven = el('section');
  const graphs = el('section');
  const flock = el('div');
  flock.setAttribute('aria-live','polite');
  if (mode === 'painel') {
    cards.className = 'overview-summary';
    cards.setAttribute('aria-label','Indicadores do mês');
    const lotResults = el('button','Ver resultado por lote e galpão');
    lotResults.onclick = () => {
      selectedCompanyReport = 'lotes';
      show('relatorios');
    };
    breakEven.className = 'company-equilibrium';
    view.append(periodLabel,breakEven,cards,graphs,output,el('h3','Produção e galpões'),flock,lotResults);
  } else {
    view.append(output);
  }
  let sequence = 0;
  const openCosts = el('button','Lançar custos da empresa');
  openCosts.onclick = async () => {
    await show('configuracoes');
    document.getElementById('custos-empresa')?.scrollIntoView();
  };

  const showDre = (data, period, status = '') => {
    const format = value => data ? money(value) : '—';
    output.replaceChildren(el('p',period),financialCards([
      ['Receita bruta',format(data?.receita)],
      ['Receita líquida',format(Number(data?.receita)-Number(data?.tributos_vendas))],
      ['Custos e despesas',format(Number(data?.despesas)+Number(data?.comissoes))],
      ['Margem de contribuição',format(data?.contribuicao),data?.contribuicao<0],
      ['Resultado líquido gerencial',format(data?.resultado),data?.resultado<0]
    ]));
    if (status) output.append(el('p',status));
    output.append(el('h3','Demonstrativo completo'),renderDre(data));
    if (!data) return;
    const print = el('button','Imprimir / salvar PDF');
    print.onclick = () => window.print();
    output.append(financialReview(data),print,openCosts);
  };

  const loadFinance = async (reference,current,update,requestedPeriod) => {
    const reportError = message => {
      if (mode === 'dre') showDre(null,requestedPeriod,message);
      else output.textContent = message;
    };
    let response;
    try {
      await ensureCurrentRecurringCosts();
      if (!current()) return;
      response = await db.rpc('ninho_painel_empresa',{p_mes:reference+'-01'});
    } catch (error) {
      if (current()) reportError(error.message);
      return;
    }
    if (!current()) return;
    if (response.error?.code === 'PGRST202') {
      reportError('Aplique a atualização do painel e do DRE no Supabase.');
      return;
    }
    if (response.error || !response.data) {
      reportError(response.error?.message || 'Não foi possível consultar este período.');
      return;
    }
    const data = response.data;
    const period = 'Dados de ' + investmentDate(data.mes) + ' a ' + investmentDate(data.ate);
    if (mode === 'dre') {
      showDre(data,period);
      return;
    }

    output.replaceChildren();
    periodLabel.textContent = period;
    update(data);
    equilibriumOverview(breakEven,data);
    output.append(el('h3','Fluxo de caixa registrado'),financialCards([
      ['Recebimentos confirmados',money(data.entradas)],
      ['Despesas e comissões pagas',money(Number(data.despesas_pagas)+Number(data.comissoes_pagas))],
      ['Investimentos registrados',money(data.investimentos_registrados)],
      ['Investimentos pagos',money(data.investimentos_pagos)],
      ['Saldo de caixa do período',money(data.caixa),data.caixa<0]
    ]),el('p','O resultado inclui as vendas registradas de frango de corte, ovos de codorna e ração. O caixa mostra os recebimentos confirmados e as devoluções registradas. A compra do imóvel aparece em investimentos.'));
    if (data.categorias.length) {
      const categories = investmentTable(['Categoria de custo','Total do período']);
      categories.wrapper.classList.add('company-financial-table');
      for (const entry of data.categorias) {
        const row = el('tr');
        row.append(el('td',entry.categoria),el('td',money(entry.total)));
        categories.body.append(row);
      }
      output.append(el('h3','Custos por categoria'),categories.wrapper);
    }
    const dre = el('button','Abrir DRE do mês');
    dre.onclick = () => show('dre');
    output.append(financialReview(data),dre,openCosts);
  };
  const load = async () => {
    const token = ++sequence;
    const reference = month.value;
    const current = () => version === loadVersion && token === sequence;
    const firstDay = reference+'-01';
    const endDate = new Date(firstDay+'T12:00:00Z');
    endDate.setUTCMonth(endDate.getUTCMonth()+1,0);
    const lastDay = endDate.toISOString().slice(0,10);
    const until = lastDay<today() ? lastDay : today();
    const period = 'Dados de '+investmentDate(firstDay)+' a '+investmentDate(until);
    if (mode === 'dre') {
      showDre(null,period,'Carregando dados financeiros…');
      return loadFinance(reference,current,null,period);
    }

    output.textContent = 'Carregando dados financeiros…';
    periodLabel.textContent = period;
    equilibriumOverview(breakEven,null);
    let financeData = null;
    let flockData = null;
    const render = () => monthlyOverview(cards,graphs,financeData,flockData);
    const finance = loadFinance(reference,current,data => {
      financeData = data;
      render();
    },period);
    render();
    flock.textContent = 'Carregando dados de produção…';
    await Promise.all([overviewFlock(flock,reference,current,data => {
      flockData = data;
      render();
    }),finance]);
  };
  form.onsubmit = event => {
    event.preventDefault();
    financeMonth = month.value;
    load();
  };
  await load();
}

function costTypeSelect(form,value) {
  const field = investmentField(form,'Classificação do custo','natureza_financeira','select','',true);
  addOption(field,'','Selecione');
  for (const [key,label] of Object.entries(costTypes)) addOption(field,key,label);
  field.value = value || '';
  return field;
}

function costRegistration(onSave, advanced = false) {
  const details = el('details');
  details.className = 'investment-box';
  const form = el('form');
  form.className = 'grid';
  investmentField(form,'Descrição','descricao','text','',true).maxLength = 150;
  const category = investmentField(form,'Categoria','categoria','text','',true);
  category.setAttribute('list','company-cost-categories');
  category.maxLength = 100;
  const options = el('datalist');
  options.id = 'company-cost-categories';
  for (const item of costCategories) addOption(options,item,item);
  costTypeSelect(form);
  investmentField(form,'Fornecedor','fornecedor','text').maxLength = 120;
  if (advanced) {
    investmentField(form,'Nota, recibo ou referência','referencia_documento','text').maxLength = 120;
    const employee = investmentField(form,'Funcionário vinculado (opcional)','funcionario_id','select');
    addOption(employee,'','Sem vínculo');
  }
  const amount = investmentField(form,'Valor (R$)','valor','number','',true);
  amount.min = '0.01';
  amount.max = '999999999999.99';
  amount.step = '0.01';
  investmentField(form,'Competência','data_competencia','date',today(),true);
  investmentField(form,'Vencimento','vencimento','date');
  investmentField(form,'Observação','observacao','text').maxLength = 300;
  const save = el('button',advanced ? 'Registrar despesa' : 'Registrar custo');
  const status = el('p');
  status.className = 'editmsg price-note';
  status.setAttribute('role','alert');
  form.append(options,status,save);
  details.append(el('summary',advanced ? 'Nova despesa' : 'Novo custo da empresa'),form);
  form.onsubmit = async event => {
    event.preventDefault();
    if (save.disabled) return;
    const data = Object.fromEntries(new FormData(form));
    for (const key of ['descricao','categoria','fornecedor','observacao']) data[key] = data[key].trim() || null;
    data.vencimento ||= null;
    if (advanced) {
      data.funcionario_id ||= null;
      data.referencia_documento = data.referencia_documento.trim() || null;
    }
    data.data = data.data_competencia;
    if (!data.categoria || !data.descricao) {
      status.textContent = 'Informe a descrição e a categoria.';
      return;
    }
    save.disabled = true;
    try {
      const response = await db.from('despesas').insert(data);
      if (response.error) throw new Error(response.error.message);
      form.reset();
      await onSave(data.data_competencia.slice(0,7));
    } catch (error) {
      status.textContent = error.message;
    } finally {
      save.disabled = false;
    }
  };
  return details;
}

function costActionDialog(item, payment, refresh) {
  const dialog = el('dialog');
  const form = el('form');
  form.className = 'grid';
  if (payment) {
    const value = investmentField(form,'Valor pago (R$)','valor','number','',true);
    value.min = '0.01';
    value.max = (Math.round(Number(item.valor)*100)-Math.round(Number(item.valor_pago)*100))/100;
    value.step = '0.01';
    value.value = value.max;
    const date = investmentField(form,'Data do pagamento','data','date',today(),true);
    date.max = today();
    const method = investmentField(form,'Forma de pagamento','forma','select','',true);
    for (const choice of ['',...salePaymentMethods]) addOption(method,choice,choice || 'Selecione');
    method.value = item.forma_pagamento_prevista || '';
  } else {
    costTypeSelect(form,item.natureza_financeira);
    investmentField(form,'Competência','data_competencia','date',item.competencia || today(),true);
  }
  const back = el('button','Voltar');
  back.type = 'button';
  back.onclick = () => dialog.close();
  const save = el('button',payment ? 'Confirmar pagamento' : 'Salvar classificação');
  const status = el('p');
  status.className = 'editmsg price-note';
  status.setAttribute('role','alert');
  form.append(status,back,save);
  dialog.append(el('h2',payment ? 'Registrar pagamento' : 'Classificar custo'),el('p',item.descricao),form);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.append(dialog);
  dialog.showModal();
  let pending = null;
  form.onsubmit = async event => {
    event.preventDefault();
    if (save.disabled) return;
    const data = Object.fromEntries(new FormData(form));
    if (payment) pending ??= {p_id:item.id,p_valor:data.valor,p_data:data.data,p_forma:data.forma,p_operacao:crypto.randomUUID()};
    save.disabled = back.disabled = true;
    status.textContent = '';
    try {
      const result = payment ? await db.rpc('ninho_pagar_custo_empresa',pending) : await db.from('despesas')
        .update(data).eq('id',item.id).select('id').single();
      if (result.error) throw Object.assign(new Error(result.error.message),{code:result.error.code});
      dialog.close();
      await refresh(payment ? 'Pagamento registrado.' : 'Classificação atualizada.');
    } catch (error) {
      if (payment && (!error.code || /^PGRST00/.test(error.code))) {
        status.textContent = 'Não foi possível confirmar. Use o mesmo botão para conferir a operação.';
        for (const field of form.querySelectorAll('input,select')) field.disabled = true;
      } else {
        status.textContent = error.message;
        pending = null;
      }
      save.disabled = back.disabled = false;
    }
  };
}

const generatedRecurringMonths = new Set();

async function ensureCurrentRecurringCosts() {
  const current = today().slice(0,7);
  if (generatedRecurringMonths.has(current)) return;
  const result = await db.rpc('ninho_gerar_despesas_recorrentes',{p_mes:current+'-01'});
  if (!result.error) generatedRecurringMonths.add(current);
}

function recurringCostsPanel(getMonth,refresh) {
  const panel = el('details');
  panel.className = 'investment-box';
  const form = el('form');
  form.className = 'grid';
  investmentField(form,'Descrição','descricao','text','',true).maxLength = 150;
  const category = investmentField(form,'Categoria','categoria','text','',true);
  category.setAttribute('list','company-cost-categories');
  category.maxLength = 100;
  investmentField(form,'Fornecedor','fornecedor','text').maxLength = 120;
  const amount = investmentField(form,'Valor mensal (R$)','valor','number','',true);
  amount.min = '0.01'; amount.step = '0.01';
  const classification = costTypeSelect(form,'fixa');
  [...classification.options].find(option=>option.value==='depreciacao')?.remove();
  const due = investmentField(form,'Dia do vencimento','dia','number','',true);
  due.min = '1'; due.max = '31'; due.step = '1';
  investmentField(form,'Primeiro mês','inicio','month',today().slice(0,7),true);
  investmentField(form,'Último mês (opcional)','fim','month');
  salePaymentField(form,'forma','Forma prevista',null,false);
  const save = el('button','Cadastrar recorrência');
  const run = el('button','Gerar despesas no mês selecionado');
  run.type = 'button';
  const history = el('div');
  const note = el('p');
  note.setAttribute('role','status');
  panel.append(el('summary','Despesas recorrentes mensais'),form,run,note,history);
  const reminder = el('p','Se a despesa deste mês já foi registrada manualmente, escolha o próximo mês como início.');
  reminder.className = 'note price-note';
  form.append(reminder,save);

  const load = async () => {
    const result = await db.from('ninho_despesas_recorrentes')
      .select('id,descricao,valor,dia_vencimento,inicio,fim,forma_prevista,ativo').order('ativo',{ascending:false}).order('id',{ascending:false});
    if (!panel.isConnected) return;
    history.replaceChildren();
    if (result.error) {
      history.textContent = 'Não foi possível carregar as recorrências.';
      return;
    }
    if (!result.data.length) {
      history.textContent = 'Nenhuma despesa mensal cadastrada.';
      return;
    }
    const table = investmentTable(['Despesa','Valor mensal','Dia','Início','Fim','Forma prevista','Situação','Ações']);
    for (const item of result.data) {
      const row = el('tr');
      row.append(...[item.descricao,money(item.valor),item.dia_vencimento,investmentDate(item.inicio),
        investmentDate(item.fim),item.forma_prevista || '—',item.ativo ? 'Ativa' : 'Pausada'].map(value=>el('td',value)));
      const actions = el('td');
      if (item.ativo) {
        const pause = el('button','Pausar recorrência');
        pause.onclick = async () => {
          if (!window.confirm('Pausar a geração de novas contas para '+item.descricao+'?')) return;
          const response = await db.rpc('ninho_pausar_recorrencia',{p_id:item.id});
          if (response.error) note.textContent = response.error.message;
          else await load();
        };
        actions.append(pause);
      }
      row.append(actions);
      table.body.append(row);
    }
    history.append(table.wrapper);
  };
  const generate = async () => {
    const month = getMonth();
    if (!month) return;
    run.disabled = true;
    const result = await db.rpc('ninho_gerar_despesas_recorrentes',{p_mes:month+'-01'});
    run.disabled = false;
    if (result.error) note.textContent = result.error.message;
    else {
      note.textContent = result.data ? result.data+' despesa(s) gerada(s).' : 'Nenhuma despesa nova para esse mês.';
      await refresh();
    }
  };
  run.onclick = generate;
  form.onsubmit = async event => {
    event.preventDefault();
    if (save.disabled) return;
    save.disabled = true;
    const data = Object.fromEntries(new FormData(form));
    const result = await db.rpc('ninho_cadastrar_recorrencia',{
      p_descricao:data.descricao,p_categoria:data.categoria,p_fornecedor:data.fornecedor || null,
      p_valor:data.valor,p_natureza:data.natureza_financeira,p_dia:Number(data.dia),p_inicio:data.inicio+'-01',
      p_fim:data.fim ? data.fim+'-01' : null,p_forma:data.forma || null
    });
    save.disabled = false;
    if (result.error) note.textContent = result.error.message;
    else {
      form.reset();
      await load();
      await generate();
    }
  };
  panel.addEventListener('toggle',()=>{if(panel.open) load();});
  return panel;
}

function companyCostsPanel(advanced = false) {
  const section = el('section');
  section.id = 'custos-empresa';
  section.className = 'company-costs';
  const initialEmployee = advanced ? targetEmployeeExpense : null;
  if (advanced) targetEmployeeExpense = null;
  let employeeOptionsLoaded = false;
  const monthForm = el('form');
  monthForm.className = 'company-month';
  const month = investmentField(monthForm,'Competência dos custos','mes','month',financeMonth,true);
  monthForm.append(el('button','Filtrar mês'));
  const result = el('div');
  result.setAttribute('aria-live','polite');
  let page = 0;
  let sequence = 0;
  const load = async (feedback = '') => {
    const id = ++sequence;
    result.textContent = 'Carregando custos…';
    await ensureCurrentRecurringCosts();
    const response = await db.rpc('ninho_listar_custos_empresa',{p_mes:month.value+'-01',p_pagina:page});
    if (!section.isConnected || id !== sequence) return;
    result.replaceChildren();
    if (response.error || !response.data) {
      result.textContent = response.error?.code === 'PGRST202'
        ? 'Execute Reparar_Base_Financeira_Se_Necessario.sql no Supabase para exibir as despesas.' : response.error?.message || 'Não foi possível carregar os custos.';
      return;
    }
    if (advanced && !employeeOptionsLoaded) {
      employeeOptionsLoaded = true;
      const select = registration.querySelector('[name=funcionario_id]');
      const {data:employees,error} = await db.from('funcionarios').select('id,nome,ativo').order('nome');
      if (!section.isConnected || id !== sequence) {
        employeeOptionsLoaded = false;
        return;
      }
      if (error) {
        employeeOptionsLoaded = false;
        result.append(el('p','Não foi possível carregar os funcionários para vincular à despesa.'));
      } else {
        for (const employee of employees) addOption(select,employee.id,employee.nome+(employee.ativo ? '' : ' (inativo)'));
        if (initialEmployee) select.value = String(initialEmployee);
      }
    }
    if (feedback) result.append(el('p',feedback));
    const {registros,sem_classificacao} = response.data;
    if (!registros.length && page>0) {
      page--;
      await load(feedback);
      return;
    }
    if (sem_classificacao) result.append(el('p','Há custos sem classificação ou data. Revise-os para completar o ponto de equilíbrio.'));
    if (!registros.length) {
      result.append(el('p','Nenhum custo registrado nesta competência.'));
      return;
    }
    const table = investmentTable(['Custo','Classificação','Competência','Vencimento','Valor','Pago',
      ...(advanced ? ['Saldo','Situação'] : []),'Ações']);
    for (const item of registros.slice(0,20)) {
      const row = el('tr');
      row.append(...[item.descricao+' · '+item.categoria+(item.recorrencia_id ? ' · Recorrente' : ''),costTypes[item.natureza_financeira] || 'Sem classificação',
        investmentDate(item.competencia),investmentDate(item.vencimento),money(item.valor),money(item.valor_pago)]
        .map(text=>el('td',text)));
      const actions = el('td');
      const extraActions = el('details');
      extraActions.className = 'finance-row-actions';
      extraActions.append(el('summary','Mais ações'));
      if (advanced) {
        const balance = Math.max(0,Number(item.valor)-Number(item.valor_pago));
        const situation = item.natureza_financeira==='depreciacao' ? 'Sem pagamento'
          : balance===0 ? 'Pago' : item.vencimento && item.vencimento<today() ? 'Vencido'
          : Number(item.valor_pago)>0 ? 'Parcial' : 'A pagar';
        const statusCell = el('td');
        const badge = el('span',situation);
        badge.className = 'investment-status '+({Pago:'investment-quitado',Vencido:'investment-vencido',Parcial:'investment-parcial'}[situation] || '');
        statusCell.append(badge);
        row.append(el('td',item.natureza_financeira==='depreciacao' ? '—' : money(balance)),statusCell);
        const details = el('button','Ver detalhes');
        details.onclick = () => expensePaymentHistory(item);
        extraActions.append(details);
        const cancel = el('button','Cancelar lançamento');
        cancel.onclick = () => launchReversal('despesas',item);
        extraActions.append(cancel);
        const remove = el('button','Excluir');
        remove.onclick = () => deleteRecordDialog('despesas',item.id,item.descricao);
        extraActions.append(remove);
      }
      const classify = el('button','Classificar');
      classify.onclick = () => costActionDialog(item,false,load);
      (advanced ? extraActions : actions).append(classify);
      if (item.natureza_financeira!=='depreciacao' && Number(item.valor)>Number(item.valor_pago)) {
        const pay = el('button','Registrar pagamento');
        pay.onclick = () => costActionDialog(item,true,load);
        actions.append(pay);
      }
      if (advanced) actions.append(extraActions);
      row.append(actions);
      table.body.append(row);
    }
    result.append(table.wrapper);
    if (advanced) {
      const download = el('button','Exportar página CSV');
      download.onclick = () => exportRows('despesas',registros.slice(0,20),new Map());
      result.append(download);
    }
    if (page>0 || registros.length>20) {
      const previous = el('button','Anterior');
      previous.disabled = page===0;
      previous.onclick = ()=>{ page--; load(); };
      const next = el('button','Próxima');
      next.disabled = registros.length<=20;
      next.onclick = ()=>{ page++; load(); };
      result.append(previous,el('span','Página '+(page+1)),next);
    }
  };
  monthForm.onsubmit = event => {
    event.preventDefault();
    page = 0;
    load();
  };
  const registration = costRegistration(async savedMonth=>{
    month.value = savedMonth;
    page = 0;
    await load(advanced ? 'Despesa registrada.' : 'Custo registrado.');
  },advanced);
  if (initialEmployee) registration.open = true;
  section.append(registration,recurringCostsPanel(()=>month.value,load),
    el('h3',advanced ? 'Despesas por competência' : 'Custos reais da empresa'),monthForm,result);
  if (advanced) section.append(reversalHistory('despesas'));
  else section.append(newInvestmentForm('configuracoes'));
  return {section,load};
}

const paymentSources = {despesas:'Despesas gerais',funcionarios:'Funcionários',investimentos:'Investimentos',comissoes:'Comissões'};
let targetEmployeeExpense = null;
let paymentReportMode = 'analitico';

function expensePaymentHistory(item) {
  return db.rpc('ninho_historico_pagamentos_despesa',{p_id:item.id}).then(result=>{
    if (!['despesas','configuracoes'].includes(selectedModule)) return;
    if (result.error) return msg(result.error.message);
    const dialog = el('dialog');
    dialog.append(el('h2','Detalhes da despesa'),el('p',item.descricao));
    const details = [
      ['Favorecido',item.funcionario || item.fornecedor],['Documento',item.referencia_documento],
      ['Observação',item.observacao],['Competência',investmentDate(item.competencia)],
      ['Valor da despesa',money(item.valor)],['Valor pago',money(item.valor_pago)],
      ['Saldo a pagar',money(Math.max(0,Number(item.valor)-Number(item.valor_pago)))]
    ];
    const list = el('dl');
    for (const [label,value] of details) {
      if (value) list.append(el('dt',label),el('dd',value));
    }
    dialog.append(list,el('h3','Pagamentos registrados'));
    if (result.data.length) {
      const table = investmentTable(['Data','Valor','Forma de pagamento']);
      for (const entry of result.data) {
        const row = el('tr');
        row.append(el('td',investmentDate(entry.data_pagamento)),el('td',money(entry.valor)),
          el('td',entry.forma_pagamento || '—'));
        table.body.append(row);
      }
      dialog.append(table.wrapper);
    } else {
      dialog.append(el('p','Nenhum pagamento com data registrada.'));
    }
    const close = el('button','Fechar');
    close.onclick = () => dialog.close();
    dialog.append(close);
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    document.body.append(dialog);
    dialog.showModal();
  });
}

function financeNavigation(key) {
  const groups = ['recebimentos','receitas_relatorio','receitas_aves'].includes(key)
    ? [['recebimentos','Vendas e recebimentos'],['receitas_aves','Frango e ovos de codorna'],['receitas_relatorio','Receitas confirmadas por mês']]
    : [['despesas','Lançar e pagar despesas'],['pagamentos','Pagamentos realizados'],['despesas_relatorio','Relatório de despesas']];
  const bar = el('div');
  bar.className = 'factory-navigation';
  bar.setAttribute('aria-label','Seções do financeiro');
  for (const [mode,label] of groups) {
    const button = el('button',label);
    button.setAttribute('aria-pressed',String(mode===key));
    button.onclick = () => show(mode);
    bar.append(button);
  }
  return bar;
}

const receitaAvesProduto = {corte:'Frango de corte',codorna:'Ovos de codorna'};

function dialogReceitaAves(item,parcela,refresh) {
  const venda = !parcela;
  const form = el('form');
  form.className = 'grid';
  const saldo = Math.max(0,Math.round((Number(item.valor)-Number(item.recebido))*100)/100);
  form.append(el('p',receitaAvesProduto[item.origem]+' · '+(item.cliente || 'Cliente não informado')+' · '+(corteFormas[item.forma] || 'Forma não informada')));
  const date = operationInput(form,venda ? 'Data do recebimento' : 'Data da devolução','data','date',today(),true);
  date.min = parcela?.data ?? item.data;
  date.max = today();
  if (venda) {
    const valor = operationNumber(form,'Valor recebido (R$)','valor','0.01',saldo.toFixed(2));
    valor.max = saldo.toFixed(2);
  } else {
    form.append(el('p','Valor devolvido: '+money(parcela.valor)));
    operationInput(form,'Motivo da devolução','motivo','text','',true);
  }
  const dialog = operationDialog(venda ? 'Confirmar recebimento' : 'Registrar devolução',form);
  let tentativa;
  operationForm(form,venda ? 'Confirmar recebimento' : 'Confirmar devolução',async fields => {
    const dados = {...fields,parcela:parcela?.id ?? null};
    const assinatura = JSON.stringify(dados);
    if (tentativa?.assinatura !== assinatura) tentativa = {assinatura,chave:crypto.randomUUID()};
    const result = await db.rpc('ninho_movimentar_receita_aves',{
      p_origem:item.origem,p_venda:item.venda_id,p_acao:venda ? 'receber' : 'estornar',
      p_dados:{...dados,chave:tentativa.chave}
    });
    if (result.error) throw result.error;
    dialog.close();
    await refresh();
  });
}

async function receitasAvesView(view,version) {
  const section = el('section');
  view.append(el('h3','Vendas de frango e ovos de codorna'),section);
  let page = 0;
  let sequence = 0;
  const load = async () => {
    if (version !== loadVersion) return;
    const token = ++sequence;
    section.textContent = 'Consultando vendas e recebimentos…';
    const {data,error} = await db.rpc('ninho_financeiro_aves',{p_pagina:page});
    if (version !== loadVersion || token !== sequence) return;
    if (error || !data) {
      section.textContent = error?.code === 'PGRST202'
        ? 'Execute Integrar_Receitas_e_DRE_Aves.sql no Supabase para ativar estas receitas.'
        : error?.message || 'Receitas indisponíveis para este perfil.';
      return;
    }

    section.replaceChildren();
    operationTable(section,['Venda','Data','Cliente','Lote','Valor','Recebido','Saldo a receber','Pagamento','Ações'],data.slice(0,25).map(item => {
      const actions = el('div');
      actions.className = 'table-actions';
      const saldo = item.cancelado_em ? 0 : Math.max(0,Math.round((Number(item.valor)-Number(item.recebido))*100)/100);
      if (item.cancelado_em) actions.append(cancellationBadge());
      if (saldo > 0) {
        const receive = el('button','Confirmar recebimento');
        receive.onclick = () => dialogReceitaAves(item,null,load);
        actions.append(receive);
      }
      if (item.parcelas.length) {
        const history = el('button','Recebimentos e devoluções');
        history.onclick = () => {
          const details = el('section');
          const dialog = operationDialog('Recebimentos e devoluções',details);
          operationTable(details,['Data','Valor','Situação','Ação'],item.parcelas.map(parcela => {
            const action = el('div');
            if (!parcela.estornado_em) {
              const refund = el('button','Registrar devolução');
              refund.onclick = () => {
                dialog.close();
                dialogReceitaAves(item,parcela,load);
              };
              action.append(refund);
            }
            return [investmentDate(parcela.data),money(parcela.valor),parcela.estornado_em
              ? 'Devolvido em '+investmentDate(parcela.estornado_em)+' · '+parcela.motivo : 'Confirmado',action];
          }));
        };
        actions.append(history);
      }
      return [receitaAvesProduto[item.origem]+' nº '+item.venda_id,investmentDate(item.data),item.cliente,item.lote,
        money(item.valor),money(item.recebido),money(saldo),corteFormas[item.forma],actions];
    }));
    if (page > 0 || data.length > 25) {
      const previous = el('button','Anterior');
      previous.disabled = page === 0;
      previous.onclick = () => {page--; void load();};
      const next = el('button','Próxima');
      next.disabled = data.length <= 25;
      next.onclick = () => {page++; void load();};
      section.append(previous,next);
    }
  };
  await load();
}

let revenueHorizon = '30';

async function revenueForecast(section, version) {
  const filter = el('div');
  filter.className = 'company-month';
  const horizon = investmentField(filter,'Horizonte da previsão','dias','select');
  for (const days of [30,60,90]) addOption(horizon,days,days+' dias');
  horizon.value = revenueHorizon;
  const content = el('div');
  content.setAttribute('aria-live','polite');
  section.append(el('h3','Vendas a receber e previsão'),filter,content);
  let sequence = 0;
  const load = async () => {
    const token = ++sequence;
    content.textContent = 'Consultando vendas e recorrências…';
    try {
      const response = await db.rpc('ninho_previsao_receitas',{p_dias:Number(horizon.value)});
      if (version!==loadVersion || token!==sequence) return;
      if (response.error || !response.data) throw new Error(response.error?.code==='PGRST202'
        ? 'Execute Atualizar_Previsao_Receitas.sql no Supabase para exibir as vendas e a previsão.'
        : response.error?.message || 'Não foi possível carregar a previsão.');
      const {vendas,recorrencias,ate,agenda_disponivel:hasSchedule} = response.data;
      content.replaceChildren(financialCards([
        ['Vendas a receber no horizonte',money(vendas.total)],
        ['Recorrências ainda sem venda',hasSchedule ? money(recorrencias.total) : '—'],
        ['Previsão até '+investmentDate(ate),hasSchedule ? money(Number(vendas.total)+Number(recorrencias.total)) : '—']
      ]));
      content.append(el('p','As vendas incluem os saldos em atraso e '+vendas.sem_data+' sem data prevista. Confirme a entrada do dinheiro para aparecer em Receitas confirmadas.'));
      const openSales = el('details');
      openSales.className = 'investment-box';
      openSales.open = true;
      openSales.append(el('summary','Vendas com saldo a receber ('+vendas.quantidade+')'));
      const names = {pendente:'Aguardando aprovação',aprovado:'Aprovada',entregue:'Entregue'};
      operationTable(openSales,['Venda e cliente','Situação','Data prevista','Venda','Recebido','Parcelas pendentes','Saldo a receber'],vendas.registros.map(item=>[
        (receitaAvesProduto[item.origem] || 'Ovos de galinha')+' nº '+item.id+' · '+(item.cliente || 'Cliente não informado'),
        receitaAvesProduto[item.origem] ? 'Registrada' : names[item.status],
        item.previsao ? investmentDate(item.previsao) : 'Sem data',money(item.valor_total),money(item.recebido),money(item.pendente),money(item.saldo)
      ]));
      if (vendas.quantidade>30) openSales.append(el('p','Exibindo os primeiros 30 saldos. O cartão inclui todos no horizonte.'));
      content.append(openSales);
      const scheduled = el('details');
      scheduled.className = 'investment-box';
      scheduled.append(el('summary','Entregas recorrentes previstas'+(hasSchedule ? ' ('+recorrencias.quantidade+')' : '')));
      if (hasSchedule) {
        operationTable(scheduled,['Data prevista','Cliente','Produto','Valor estimado'],recorrencias.registros.map(item=>[
          investmentDate(item.data),item.cliente,item.produto,money(item.valor)
        ]));
        if (recorrencias.quantidade>30) scheduled.append(el('p','Exibindo as primeiras 30 entregas. O cartão inclui todas no horizonte.'));
      } else scheduled.append(el('p','A atualização de Rastreabilidade e Entregas libera a projeção de recorrências.'));
      content.append(scheduled);
    } catch (error) {
      if (version===loadVersion && token===sequence) content.textContent = error.message;
    }
  };
  horizon.onchange = () => {
    revenueHorizon = horizon.value;
    void load();
  };
  await load();
}

function paymentSections(data, mode, basis = 'pagamentos') {
  if (basis==='receitas') {
    if (mode==='consolidado') return [{
      title:'Receitas recebidas por forma de pagamento',
      columns:['Forma de pagamento','Recebimentos','Total (R$)'],moneyColumns:[2],
      values:data.formas.map(item=>[item.forma,item.quantidade,item.total])
    }];
    return [{
      title:'Receitas confirmadas',columns:['Data efetiva','Venda','Cliente','Produto','Forma de pagamento','Valor (R$)'],
      moneyColumns:[5],values:data.registros.map(item=>[
        investmentDate(item.data),(item.estorno ? 'Devolução da venda nº ' : 'Venda nº ')+item.venda_id,item.cliente,item.produto,item.forma,item.valor
      ])
    }];
  }
  if (basis==='despesas') {
    if (mode==='consolidado') return [{
      title:'Despesas por origem e categoria',columns:['Origem','Categoria','Lançamentos','Total (R$)','Pago (R$)','A pagar (R$)'],
      moneyColumns:[3,4,5],values:data.categorias.map(item=>[
        paymentSources[item.origem],item.categoria,item.quantidade,item.total,item.pago,item.saldo
      ])
    }];
    return [{
      title:'Despesas do período',columns:['Competência','Vencimento','Origem','Categoria','Descrição','Favorecido',
        'Documento','Recorrente','Situação','Valor (R$)','Pago (R$)','A pagar (R$)'],
      moneyColumns:[9,10,11],values:data.registros.map(item=>[
        investmentDate(item.competencia),investmentDate(item.vencimento),paymentSources[item.pessoal ? 'funcionarios' : 'despesas'],
        item.categoria,item.descricao,item.favorecido,item.referencia_documento,item.recorrente ? 'Sim' : '—',item.situacao,item.valor,item.pago,item.saldo
      ])
    }];
  }
  if (mode==='consolidado') return [
    {title:'Totais por origem e categoria',columns:['Origem','Categoria','Pagamentos','Total (R$)'],moneyColumns:[3],
      values:data.categorias.map(item=>[paymentSources[item.origem],item.categoria,item.quantidade,item.total])}
  ];
  return [
    {title:'Pagamentos do período',columns:['Pagamento','Competência','Origem','Categoria','Descrição','Favorecido','Documento','Recorrente','Forma','Valor (R$)'],
      moneyColumns:[9], values:data.registros.map(item=>[
        investmentDate(item.data_pagamento),investmentDate(item.competencia),paymentSources[item.pessoal ? 'funcionarios' : item.origem],
        item.categoria,item.descricao,item.favorecido,item.referencia_documento,item.recorrente ? 'Sim' : '—',item.forma_pagamento,item.valor
      ])}
  ];
}

async function paymentsView(view, version, initialBasis) {
  const filter = el('form');
  filter.className = 'company-month';
  const basis = initialBasis || 'pagamentos';
  const month = investmentField(filter,'Mês de referência','mes','month',financeMonth,true);
  month.max = today().slice(0,7);
  const origin = investmentField(filter,'Origem','origem','select');
  addOption(origin,'','Todas');
  for (const [key,label] of Object.entries(paymentSources)) addOption(origin,key,label);
  origin.disabled = basis==='receitas';
  origin.parentElement.hidden = origin.disabled;
  for (const option of origin.options) {
    option.disabled = basis==='despesas' && ['investimentos','comissoes'].includes(option.value);
  }
  const mode = investmentField(filter,'Visualização','modo','select');
  addOption(mode,'analitico','Relatório analítico');
  addOption(mode,'consolidado','Relatório consolidado');
  mode.value = paymentReportMode;
  filter.append(el('button','Consultar relatório'));
  const area = el('section');
  area.setAttribute('aria-live','polite');
  view.append(filter,area);
  let page = 0;
  let sequence = 0;
  let selected = {month:month.value, origin:origin.value, mode:mode.value, basis};
  const load = async () => {
    const token = ++sequence;
    const current = selected;
    const isReceipts = current.basis==='receitas';
    const request = {p_mes:current.month+'-01',p_pagina:page};
    if (!isReceipts) request.p_origem = current.origin;
    area.textContent = 'Carregando relatório…';
    const isExpenses = current.basis==='despesas';
    if (isExpenses) await ensureCurrentRecurringCosts();
    const procedure = isReceipts ? 'ninho_relatorio_receitas' : isExpenses ? 'ninho_relatorio_despesas' : 'ninho_relatorio_pagamentos';
    const response = await db.rpc(procedure,request);
    if (version!==loadVersion || token!==sequence) return;
    area.replaceChildren();
    if (response.error || !response.data) {
      area.append(el('p',response.error?.code === 'PGRST202'
        ? 'Execute Reparar_Base_Financeira_Se_Necessario.sql no Supabase para liberar este relatório.' : response.error?.message || 'Não foi possível carregar os pagamentos.'));
      return;
    }
    const data = response.data;
    const period = (isReceipts ? 'Receitas recebidas de ' : isExpenses ? 'Despesas de ' : 'Pagamentos de ')+investmentDate(data.mes)+' a '+investmentDate(data.ate);
    area.append(el('h3',current.mode==='analitico' ? 'Relatório analítico' : 'Relatório consolidado'),
      el('p',period),financialCards([
        [isReceipts ? 'Total recebido após devoluções' : isExpenses ? 'Total das despesas' : 'Total pago',money(data.total)],
        ...(isExpenses ? [['Pago até o fim do período',money(data.pago)],['Saldo a pagar',money(data.saldo)]] : []),
        [isReceipts ? 'Movimentações confirmadas' : isExpenses ? 'Despesas registradas' : 'Pagamentos registrados',reportNumbers.format(data.quantidade)]
      ]));
    const sections = paymentSections({...data,registros:data.registros.slice(0,30)},current.mode,current.basis);
    for (const section of sections) {
      if (current.mode==='consolidado') area.append(el('h3',section.title));
      const table = investmentTable(section.columns);
      for (const values of section.values) {
        const row = el('tr');
        values.forEach((value,index)=>row.append(el('td',value == null ? '—'
          : section.moneyColumns.includes(index) ? money(value)
          : typeof value === 'number' ? reportNumbers.format(value) : value)));
        table.body.append(row);
      }
      area.append(section.values.length ? table.wrapper : el('p','Nenhum lançamento no período selecionado.'));
    }
    if (current.mode==='analitico' && (page>0 || data.registros.length>30)) {
      const prev = el('button','Anterior');
      prev.disabled = page===0;
      prev.onclick = ()=>{page--; load();};
      const next = el('button','Próxima');
      next.disabled = data.registros.length<=30;
      next.onclick = ()=>{page++; load();};
      area.append(prev,el('span','Página '+(page+1)),next);
    }
    const csv = el('button','Exportar relatório CSV');
    csv.disabled = data.quantidade===0;
    csv.onclick = async () => {
      csv.disabled = true;
      try {
        const exportResponse = current.mode==='analitico'
          ? await db.rpc(procedure,{...request,p_pagina:-1}) : response;
        if (exportResponse.error || !exportResponse.data) throw new Error(exportResponse.error?.message || 'O relatório não está disponível.');
        if (!csv.isConnected) return;
        const file = new Blob(['\ufeff',reportCsv(paymentSections(exportResponse.data,current.mode,current.basis),period)],{type:'text/csv;charset=utf-8'});
        const link = el('a');
        link.href = URL.createObjectURL(file);
        link.download = current.basis+'-'+current.mode+'-'+current.month+'.csv';
        link.click();
        URL.revokeObjectURL(link.href);
      } catch (error) {
        if (version===loadVersion) msg(error.message);
      } finally {
        csv.disabled = false;
      }
    };
    const print = el('button','Imprimir / salvar PDF');
    print.onclick = () => window.print();
    area.append(csv,print);
  };
  filter.onsubmit = event => {
    event.preventDefault();
    selected = {month:month.value,origin:origin.value,mode:mode.value,basis};
    financeMonth = selected.month;
    paymentReportMode = selected.mode;
    page = 0;
    load();
  };
  await load();
}

const reportTypes = {
  vendas:'Vendas de ovos',
  producao:'Produção e mortalidade',
  lotes:'Resultado por lote e galpão',
  estoque:'Estoque e plantel',
  financeiro:'Financeiro e DRE'
};
const reportNumbers = new Intl.NumberFormat('pt-BR',{maximumFractionDigits:3});
const reportDecimals = new Intl.NumberFormat('pt-BR',{useGrouping:false,maximumFractionDigits:3});

function reportSections(type,data) {
  if (type === 'lotes') {
    const columns = ['Dias com coleta','Ovos coletados','Ovos aptos','Postura (%)','Aves perdidas',
      'Ração registrada (kg)','Ração por dúzia (kg)','Custo da ração (R$)','Custo de ração por dúzia (R$)',
      'Dias sem custo de ração','Ovos vendidos rastreados','Receita rastreada (R$)','Margem após ração (R$)'];
    const detail = item => [item.dias,item.ovos,item.aptos,item.postura,item.perdas,item.kg,item.kg_duzia,
      item.custo_racao,item.custo_duzia,item.dias_sem_custo,item.vendidos,item.receita,item.margem_racao];
    return [{
      title:'Resultado por lote',
      columns:['Lote','Galpão',...columns],moneyColumns:[9,10,13,14],
      values:data.lotes.map(item=>[item.lote,item.galpao,...detail(item)])
    },{
      title:'Resultado por galpão',
      columns:['Galpão','Dias-lote com coleta',...columns.slice(1)],moneyColumns:[8,9,12,13],
      values:data.galpoes.map(item=>[item.galpao,...detail(item)])
    },{
      title:'Vendas e margem após ração por linha',
      columns:['Linha','Receita entregue (R$)','Receita rastreada (R$)','Receita sem lote identificado (R$)',
        'Ovos vendidos rastreados','Ovos rastreados sem custo de ração','Margem após ração nas vendas rastreadas (R$)'],
      moneyColumns:[1,2,3,6],
      values:data.linhas.map(item=>[lineLabel(item.linha) || 'Linha não informada',item.receita_total,item.receita,
        item.receita_sem_lote,item.vendidos,item.ovos_sem_custo,item.margem_racao])
    }];
  }
  if (type === 'vendas') return [{
    title:'Vendas de ovos entregues por produto',
    columns:['Produto','Linha','Entregas','Embalagens','Ovos com contagem registrada','Receita (R$)'],
    moneyColumns:[5],
    values:data.registros.map(item=>[item.produto,lineLabel(item.linha),item.entregas,item.embalagens,item.ovos,item.receita])
  }];
  if (type === 'producao') return [{
    title:'Produção e mortalidade aprovadas por lote',
    columns:['Lote','Coletas','Ovos coletados','Ovos descartados','Ração consumida (kg)','Registros de mortalidade','Aves perdidas'],
    values:data.registros.map(item=>[item.lote,item.coletas,item.ovos,item.descartados,item.racao,item.ocorrencias,item.perdas])
  }];
  if (type === 'estoque') return [{
    title:'Estoque de ovos por linha',
    columns:['Linha','Ovos em estoque'],
    values:data.registros.map(item=>[lineLabel(item.linha),item.quantidade])
  },{
    title:'Plantel ativo por lote',
    columns:['Lote','Aves alojadas inicialmente','Perdas aprovadas','Aves atuais'],
    values:data.plantel.map(item=>[item.lote,item.quantidade_inicial,item.mortalidade_aprovada,item.quantidade_atual])
  }];
  return [{
    title:'DRE gerencial',
    columns:['Demonstrativo','Valor (R$)'],
    moneyColumns:[1],
    values:dreRows(data).map(([label,value])=>[label,value])
  },{
    title:'Custos por categoria',
    columns:['Categoria','Total (R$)'],
    moneyColumns:[1],
    values:data.categorias.map(item=>[item.categoria,item.total])
  },{
    title:'Fluxo de caixa registrado',
    columns:['Movimento','Valor (R$)'],
    moneyColumns:[1],
    values:[['Recebimentos confirmados',data.entradas],['Despesas pagas',-data.despesas_pagas],
      ['Comissões pagas',-data.comissoes_pagas],['Investimentos pagos',-data.investimentos_pagos],
      ['Saldo de caixa do período',data.caixa]]
  }];
}

function reportCsv(sections,period) {
  const quote = value => {
    if (value === null || value === undefined) return '""';
    const cell = typeof value === 'number' ? reportDecimals.format(value) : String(value).replace(/^(?=\s*[=+@-])/,"'");
    return '"' + cell.replaceAll('"','""') + '"';
  };
  const csvRow = values => values.map(quote).join(';');
  return [csvRow([period]),...sections.flatMap(section=>[
    '',csvRow([section.title]),csvRow(section.columns),...section.values.map(csvRow)
  ])].join('\r\n');
}

async function companyReports(view,version) {
  const form = el('form');
  form.className = 'company-month report-filters';
  const type = investmentField(form,'Relatório','relatorio','select');
  for (const [value,label] of Object.entries(reportTypes)) addOption(type,value,label);
  type.value = selectedCompanyReport;
  const month = investmentField(form,'Mês de referência','mes','month',financeMonth,true);
  month.max = today().slice(0,7);
  const monthLabel = month.parentElement;
  const output = el('section');
  output.setAttribute('aria-live','polite');
  form.append(el('button','Gerar relatório'));
  const paymentReports = el('div');
  for (const [key,label] of [['analitico','Pagamentos analíticos'],['consolidado','Pagamentos consolidados']]) {
    const button = el('button',label);
    button.onclick = () => {
      paymentReportMode = key;
      show('pagamentos');
    };
    paymentReports.append(button);
  }
  const receipts = el('button','Receitas por forma de pagamento');
  receipts.onclick = () => show('receitas_relatorio');
  paymentReports.append(receipts);
  view.append(paymentReports,form,output);
  let sequence = 0;
  const current = token => version === loadVersion && token === sequence;
  const load = async () => {
    const token = ++sequence;
    const selected = type.value;
    const reference = selected === 'estoque' ? today().slice(0,7) : month.value;
    output.textContent = 'Carregando relatório…';
    try {
      const params = {p_mes:reference+'-01'};
      const procedure = {financeiro:'ninho_painel_empresa',lotes:'ninho_resultados_lotes'}[selected];
      const response = procedure
        ? await db.rpc(procedure,params)
        : await db.rpc('ninho_relatorio_operacional',{...params,p_tipo:selected});
      if (!current(token)) return;
      output.replaceChildren();
      if (response.error || !response.data) {
        output.append(el('p',response.error?.code === 'PGRST202'
          ? selected === 'lotes' ? 'Aplique no Supabase a atualização Resultado por lote e galpão.'
            : 'Aplique no Supabase a atualização do relatório selecionado.'
          : response.error?.message || 'Não foi possível gerar o relatório.'));
        return;
      }
      const data = response.data;
      const period = selected === 'estoque' ? 'Posição atual em '+investmentDate(data.hoje)
        : 'Período de '+investmentDate(data.mes)+' a '+investmentDate(data.ate);
      output.append(el('h3',reportTypes[selected]),el('p',period));
      if (selected === 'vendas') {
        output.append(financialCards([
          ['Pedidos entregues',reportNumbers.format(data.resumo.entregas)],
          ['Embalagens entregues',reportNumbers.format(data.resumo.embalagens)],
          ['Receita de ovos',money(data.resumo.receita)]
        ]));
        if (data.resumo.vendas_sem_contagem) output.append(el('p',
          `${data.resumo.vendas_sem_contagem} venda(s) antiga(s) têm quantidade em embalagens, sem contagem histórica de ovos.`));
      }
      if (selected === 'producao') output.append(financialCards([
        ['Ovos coletados',reportNumbers.format(data.resumo.ovos)],
        ['Ovos descartados',reportNumbers.format(data.resumo.descartados)],
        ['Aves perdidas',reportNumbers.format(data.resumo.perdas)],
        ['Ração consumida',kilos(data.resumo.racao)]
      ]));
      if (selected === 'estoque') output.append(financialCards([
        ['Ovos em estoque',reportNumbers.format(data.resumo.ovos)],
        ['Aves no plantel ativo',reportNumbers.format(data.plantel.reduce((sum,item)=>sum+Number(item.quantidade_atual),0))]
      ]));
      if (selected === 'lotes') {
        output.append(el('p','Postura: ovos coletados em relação às aves vivas no início dos dias com coleta. Os lotes são agrupados pelo galpão cadastrado.'),
          el('p','A margem usa a receita entregue com origem identificada, descontando a ração atribuída aos ovos vendidos. Despesas gerais e demais custos ficam no DRE.'),
          el('p','Custos em branco indicam dados insuficientes. Para informar o valor por kg, abra Produção → Custo da ração na coleta aprovada.'));
      }
      const sections = reportSections(selected,data);
      for (const section of sections) {
        output.append(el('h3',section.title));
        if (!section.values.length) {
          output.append(el('p','Nenhum registro para exibir.'));
          continue;
        }
        const table = investmentTable(section.columns);
        for (const values of section.values) {
          const row = el('tr');
          values.forEach((value,index)=>row.append(el('td',value == null ? '—'
            : section.moneyColumns?.includes(index) ? money(value)
            : typeof value === 'number' ? reportNumbers.format(value) : value)));
          table.body.append(row);
        }
        output.append(table.wrapper);
      }
      if (selected === 'financeiro') output.append(financialReview(data));
      const download = el('button','Exportar CSV');
      download.onclick = () => {
        const link = el('a');
        link.download = 'ninho-'+selected+'-'+(selected==='estoque' ? data.hoje : reference)+'.csv';
        link.href = URL.createObjectURL(new Blob(['\ufeff',reportCsv(sections,period)],{type:'text/csv;charset=utf-8'}));
        link.click();
        URL.revokeObjectURL(link.href);
      };
      const print = el('button','Imprimir / salvar PDF');
      print.onclick = () => window.print();
      output.append(download,print);
    } catch (error) {
      if (current(token)) output.textContent = error.message;
    }
  };
  type.onchange = () => {
    monthLabel.hidden = type.value==='estoque';
    month.disabled = monthLabel.hidden;
  };
  form.onsubmit = event => {
    event.preventDefault();
    selectedCompanyReport = type.value;
    if (type.value!=='estoque') financeMonth = month.value;
    load();
  };
  await load();
}

function simulator(view) {
  if (profile.perfil !== 'administrador') return;

  const sections = [
    ['Plantel e produtividade', [
      ['aves_reserva', 'Galinhas Cage Free', 2000],
      ['aves_caipira', 'Galinhas Caipiras', 500],
      ['postura_pct', 'Taxa de postura (%)', 86],
      ['perdas_pct', 'Perdas na coleta (%)', 2],
      ['venda_pct', 'Venda dos ovos aptos (%)', 98]
    ]],
    ['Preços de venda', [
      ['preco_tradicional', 'Ovo Reserva Cage Free (R$)', 1.00],
      ['preco_premium', 'Ovo Caipira (R$)', 1.20]
    ]],
    ['Alimentação e embalagem', [
      ['racao_g_dia', 'Ração por ave (g/dia)', 110],
      ['racao_tradicional_kg', 'Ração Reserva (R$/kg)', 2.60],
      ['racao_premium_kg', 'Ração Caipira (R$/kg)', 3.20],
      ['embalagem_por_ovo', 'Embalagem (R$/ovo)', 0.06]
    ]],
    ['Despesas operacionais', [
      ['aluguel', 'Aluguel (R$/mês)', 8500],
      ['folha_encargos', 'Folha e encargos (R$/mês)', 8000],
      ['energia_agua', 'Energia e água (R$/mês)', 1500],
      ['transporte', 'Transporte (R$/mês)', 1500],
      ['sanidade', 'Sanidade (R$/mês)', 500],
      ['manutencao', 'Manutenção (R$/mês)', 500],
      ['outros', 'Outros custos (R$/mês)', 500]
    ]],
    ['Tributos e provisões', [
      ['impostos_pct', 'Impostos sobre receita (%)', 6],
      ['comissao_pct', 'Comissões sobre receita (%)', 3],
      ['reposicao_mensal', 'Reposição (R$/mês)', 1000],
      ['depreciacao', 'Depreciação (R$/mês)', 1000],
      ['juros', 'Juros (R$/mês)', 0]
    ]],
    ['Investimento e capital de giro', [
      ['capital_giro_dias', 'Capital de giro (dias)', 45],
      ['investimento', 'Investimento inicial (R$)', 231000]
    ]]
  ];
  const form = el('form');
  form.className = 'grid';
  for (const [title, fields] of sections) {
    const group = el('fieldset');
    group.append(el('legend', title));
    for (const [name, label, value] of fields) {
      const wrapper = el('label', label);
      const input = el('input');
      input.type = 'number';
      input.min = 0;
      input.step = name.startsWith('aves_') ? 1 : 'any';
      input.value = value;
      input.name = name;
      input.required = true;
      if (name.endsWith('_pct')) input.max = 100;
      wrapper.append(input);
      group.append(wrapper);
    }
    form.append(group);
  }

  const totalLabel = el('label', 'Total de galinhas');
  const totalInput = el('input');
  totalInput.type = 'text';
  totalInput.readOnly = true;
  totalLabel.append(totalInput);
  const reservaInput = form.elements.namedItem('aves_reserva');
  const caipiraInput = form.elements.namedItem('aves_caipira');
  caipiraInput.parentElement.after(totalLabel);

  const updateTotal = () => {
    const aves = Number(reservaInput.value) + Number(caipiraInput.value);
    totalInput.value = aves.toLocaleString('pt-BR');
    caipiraInput.setCustomValidity(aves > 2147483647 ? 'O total de galinhas excede o limite do simulador.' : '');
  };
  reservaInput.addEventListener('input', updateTotal);
  caipiraInput.addEventListener('input', updateTotal);
  updateTotal();

  const results = el('div');
  results.className = 'metrics';
  form.append(el('button', 'Calcular'));
  view.append(rearingFeedPlanner(), el('p', 'Projeção de 30 dias. Não altera a produção nem o financeiro real.'), form, results);
  form.onsubmit = event => {
    event.preventDefault();
    const p = Object.fromEntries([...new FormData(form)].map(([name, value]) => [name, Number(value)]));
    // Mantém nos novos cenários os campos usados pelas simulações anteriores.
    p.aves = p.aves_reserva + p.aves_caipira;
    p.premium_pct = p.aves ? (p.aves_caipira / p.aves) * 100 : 0;
    p.selecao_premium_pct = 100;

    const ovosPorAve = 30 * p.postura_pct / 100 * (1 - p.perdas_pct / 100) * p.venda_pct / 100;
    const reserva = p.aves_reserva * ovosPorAve;
    const caipira = p.aves_caipira * ovosPorAve;
    const ovos = reserva + caipira;
    const receita = reserva * p.preco_tradicional + caipira * p.preco_premium;
    const racao = (30 * p.racao_g_dia / 1000)
      * (p.aves_reserva * p.racao_tradicional_kg + p.aves_caipira * p.racao_premium_kg);
    const custos = racao + ovos * p.embalagem_por_ovo + p.aluguel + p.folha_encargos + p.energia_agua
      + p.transporte + p.sanidade + p.manutencao + p.outros
      + receita * (p.impostos_pct + p.comissao_pct) / 100
      + p.reposicao_mensal + p.depreciacao + p.juros;
    const lucro = receita - custos;
    const metas = [30000, 60000, 100000, 150000, 200000, 300000, 400000, 500000, 750000, 1000000];

    results.replaceChildren();
    for (const [label, value, metaAtingida] of [
      ['Ovos vendidos por dia', Math.round(ovos / 30)],
      ['Ovos vendidos por semana', Math.round(ovos / 30 * 7)],
      ['Ovos vendidos por mês', Math.round(ovos)],
      ['Ovos Caipira', Math.round(caipira)],
      ['Ovos Reserva', Math.round(reserva)],
      ['Ovos vendidos em 12 meses (ritmo constante)', Math.round(ovos * 12)],
      ['Receita', money(receita)],
      ['Ração', money(racao)],
      ['Custos totais', money(custos)],
      ['Lucro líquido estimado', money(lucro)],
      ['Margem líquida estimada', receita ? (lucro / receita * 100).toFixed(1) + '%' : '—'],
      ['Comissões estimadas', money(receita * p.comissao_pct / 100)],
      ['Lucro anualizado', money(lucro * 12)],
      ...metas.map(meta => {
        const metaAtingida = Math.round(lucro * 100) >= meta * 100;
        const status = metaAtingida ? 'Meta atingida' : 'Faltam ' + money(meta - lucro);
        return ['Meta de ' + money(meta), status, metaAtingida];
      }),
      ['Capital de giro estimado', money(custos * p.capital_giro_dias / 30)],
      ['Retorno simples', lucro > 0 ? (p.investimento / lucro).toFixed(1) + ' meses' : 'Sem retorno positivo']
    ]) {
      const metric = el('div', label);
      metric.className = 'metric';
      if (metaAtingida) metric.classList.add('meta-atingida');
      metric.append(el('h3', String(value)));
      results.append(metric);
    }

    const save = el('button', 'Salvar cenário');
    save.onclick = async () => {
      const result = await db.from('simulacoes').insert({
        nome: 'Cenário ' + new Date().toLocaleString('pt-BR'),
        quantidade_poedeiras: p.aves,
        parametros: p,
        resultados: { ovos, caipira, reserva, receita, racao, custos, lucro }
      });
      msg(result.error ? result.error.message : 'Cenário salvo.');
    };
    const print = el('button', 'Imprimir / salvar PDF');
    print.onclick = () => window.print();
    results.append(save, print);
  };
  form.requestSubmit();
}

function rearingFeedPlanner() {
  const phases = [
    ['Inicial 1', 21, 19],
    ['Inicial 2', 21, 32.5],
    ['Crescimento', 42, 56.17],
    ['Desenvolvimento', 21, 70.33],
    ['Pré-postura', 14, 77.5]
  ];
  const panel = el('details');
  panel.className = 'rearing-feed';
  const form = el('form');
  form.className = 'grid';
  const inputs = el('fieldset');
  inputs.append(el('legend', 'Lotes de pintainhas'));
  const numberInput = (parent, label, value, min = 0, step = 'any') => {
    const field = el('label', label);
    const input = el('input');
    input.type = 'number';
    input.min = min;
    input.step = step;
    input.value = value;
    input.required = value !== '';
    field.append(input);
    parent.append(field);
    return input;
  };
  const lotInputs = [];
  const addLotButton = el('button', 'Adicionar lote');
  const removeLotButton = el('button', 'Remover último lote');
  addLotButton.type = removeLotButton.type = 'button';
  const lotActions = el('div');
  lotActions.className = 'rearing-lot-actions';
  lotActions.append(addLotButton, removeLotButton);
  inputs.append(lotActions);
  const lotLabel = el('label', 'Lote para detalhar na tabela');
  const lotSelect = el('select');
  lotLabel.append(lotSelect);
  const addLot = birds => {
    const title = `Lote ${lotInputs.length + 1}`;
    const input = numberInput(inputs, `${title} (pintainhas)`, birds, 0, 1);
    lotActions.before(input.parentElement);
    lotInputs.push(input);
    const option = el('option', title);
    option.value = String(lotInputs.length - 1);
    lotSelect.append(option);
    removeLotButton.disabled = lotInputs.length === 1;
    return input;
  };
  for (const birds of [3500, 3500, 3500]) addLot(birds);
  lotSelect.value = '0';
  const source = el('a', 'Guia Hy-Line Brown');
  source.href = 'https://www.hyline.com/filesimages/Hy-Line-Products/Hy-Line-Product-PDFs/Brown/BRN%20STD%20ENG.pdf#page=4';
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  const reference = el('p', 'Estimativa inicial de 17 semanas. Ajuste os dias e o consumo conforme o manual da linhagem e o desenvolvimento do lote. Referência de consumo: ');
  reference.append(source, '.');
  reference.className = 'note';

  const phaseInputs = phases.map(([name, duration, dailyFeed]) => {
    const group = el('fieldset');
    group.append(el('legend', name));
    const days = numberInput(group, 'Dias na fase', duration, 0, 1);
    const grams = numberInput(group, 'Consumo por ave (g/dia)', dailyFeed);
    const price = numberInput(group, 'Preço da ração (R$/kg, opcional)', '');
    return { name, group, days, grams, price };
  });

  const summary = el('p');
  summary.setAttribute('role', 'status');
  const scroll = el('div');
  scroll.className = 'scroll';
  const table = el('table');
  const head = el('thead');
  const heading = el('tr');
  for (const title of ['Fase', 'Dias', 'g/ave/dia', 'g/ave na fase', 'kg/ave na fase', 'kg do lote selecionado', 'kg de todos os lotes', 'Custo do lote selecionado', 'Custo total']) {
    const cell = el('th', title);
    cell.scope = 'col';
    heading.append(cell);
  }
  head.append(heading);
  const body = el('tbody');
  const foot = el('tfoot');
  table.append(head, body, foot);
  scroll.append(table);

  const quantity = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 });
  const displayCost = amount => amount === null ? '—' : money(amount);
  const addRow = (section, label, values) => {
    const row = el('tr');
    const title = el('th', label);
    title.scope = 'row';
    row.append(title, ...values.map(value => el('td', value)));
    section.append(row);
  };
  const scope = el('p', 'A projeção usa a quantidade alojada em todas as fases. Preencha o preço de cada fase com consumo para calcular o custo total da ração.');
  scope.className = 'note';
  form.append(inputs, ...phaseInputs.map(phase => phase.group), lotLabel);
  panel.append(el('summary', 'Ração das pintainhas até a postura'), reference, form, summary, scroll, scope);
  const update = () => {
    scroll.hidden = !form.checkValidity();
    if (scroll.hidden) {
      summary.textContent = 'Confira os campos. A quantidade de pintainhas e os dias devem ser números inteiros a partir de zero.';
      return;
    }
    const selectedBirds = lotInputs[Number(lotSelect.value)].valueAsNumber;
    const allBirds = lotInputs.reduce((sum, input) => sum + input.valueAsNumber, 0);
    body.replaceChildren();
    foot.replaceChildren();
    let totalGrams = 0;
    let totalDays = 0;
    let costPerBird = 0;
    let hasAllPrices = true;
    for (const { name, days, grams, price } of phaseInputs) {
      const daysInPhase = days.valueAsNumber;
      const dailyGrams = grams.valueAsNumber;
      const gramsPerBird = daysInPhase * dailyGrams;
      const kilosPerBird = gramsPerBird / 1000;
      const costFor = birds => {
        const kilos = kilosPerBird * birds;
        if (kilos === 0) return 0;
        return price.value === '' ? null : kilos * price.valueAsNumber;
      };
      totalDays += daysInPhase;
      totalGrams += gramsPerBird;
      if (kilosPerBird > 0 && price.value === '') hasAllPrices = false;
      if (price.value !== '') costPerBird += kilosPerBird * price.valueAsNumber;
      addRow(body, name, [
        ...[daysInPhase, dailyGrams, gramsPerBird, kilosPerBird, kilosPerBird * selectedBirds, kilosPerBird * allBirds].map(value => quantity.format(value)),
        displayCost(costFor(selectedBirds)), displayCost(costFor(allBirds))
      ]);
    }
    const totalKilos = totalGrams / 1000 * allBirds;
    const totalCostFor = birds => displayCost(hasAllPrices || birds === 0 ? costPerBird * birds : null);
    addRow(foot, 'Total', [quantity.format(totalDays), '—', ...[totalGrams, totalGrams / 1000, totalGrams / 1000 * selectedBirds, totalKilos].map(value => quantity.format(value)),
      totalCostFor(selectedBirds), totalCostFor(allBirds)]);
    summary.textContent = `${quantity.format(allBirds)} pintainhas • ${quantity.format(totalKilos)} kg de ração no total`;
  };
  addLotButton.onclick = () => {
    const input = addLot(0);
    lotSelect.value = String(lotInputs.length - 1);
    update();
    input.focus();
  };
  removeLotButton.onclick = () => {
    lotInputs.pop().parentElement.remove();
    lotSelect.lastElementChild.remove();
    if (lotSelect.value === '') lotSelect.value = String(lotInputs.length - 1);
    removeLotButton.disabled = lotInputs.length === 1;
    update();
  };
  form.addEventListener('input', update);
  lotSelect.addEventListener('change', update);
  form.addEventListener('submit', event => event.preventDefault());
  update();
  return panel;
}

const companyFields={nome:'Nome exibido no ERP',nome_fantasia:'Nome fantasia',razao_social:'Razão social',cnpj:'CNPJ',inscricao_estadual:'Inscrição estadual',endereco:'Endereço',numero:'Número',bairro:'Bairro',complemento:'Complemento',cidade:'Cidade',uf:'UF',cep:'CEP',telefone:'Telefone / WhatsApp',email:'E-mail',site:'Site',responsavel:'Responsável',municipio_operacao:'Município da operação',regime_tributario:'Regime tributário',cnae_principal:'CNAE principal',responsavel_financeiro:'Responsável financeiro',email_financeiro:'E-mail financeiro',telefone_financeiro:'Telefone financeiro',registro_sanitario:'Registro sanitário',slogan:'Slogan'};
let company={};
async function loadCompany(){const r=await db.from('empresa_config').select('*').eq('id',1).maybeSingle();if(!r.error&&r.data){company=r.data;document.querySelector('header h1').textContent=(company.nome||'Ninho dos Quatro')+' | Cloud';document.title=(company.nome||'Ninho dos Quatro')+' ERP';if(company.logo&&/^data:image\/(png|jpeg|webp);base64,/.test(company.logo))document.querySelector('header img').src=company.logo;else document.querySelector('header img').src='logo.png';}}
const orderFields = ['produto_id', 'quantidade', 'preco_unitario', 'data_entrega', 'desconto_motivo'];

function canEditOwnOrder(row) {
  return profile.perfil === 'comercial' && row.status === 'pendente'
    && String(row.vendedor_id) === String(user.id);
}

function orderEditError(error) {
  const { code, message } = error;
  if (code === 'PGRST202' || /could not find the function .*ninho_editar_pedido_pendente/i.test(message ?? '')) {
    return 'A edição de pedidos ainda não está disponível. Peça ao administrador para instalar a atualização no Supabase.';
  }
  if (code === 'PGRST116' || code === '40001' || code === '40P01') {
    return 'Não foi possível salvar esta edição. Atualize a página e reabra o pedido.';
  }
  if (code === '42501') return 'Seu perfil não tem permissão para editar este pedido.';
  if (code === 'P0001' && message) return message;
  return 'Não foi possível salvar o pedido. Confira os dados e tente novamente.';
}

async function editRecord(key, row) {
  const admin = profile.perfil === 'administrador';
  const ownOrder = key === 'vendas' && canEditOwnOrder(row);
  if (!admin && !ownOrder) return;
  const version = loadVersion;
  let choices = {};
  if (key === 'vendas') {
    try {
      choices = await referenceChoices(key, ['produto_id']);
    } catch {
      if (version === loadVersion) msg('Não foi possível carregar os produtos. Tente novamente.');
      return;
    }
    if (version !== loadVersion) return;
  }
  const dialog = el('dialog');
  const form = el('form');
  form.className = 'grid';
  const title = key === 'vendas' ? 'Editar pedido #' + row.id
    : personRecords.has(key) ? 'Editar ' + (row.nome || defs[key][0]) : 'Editar ' + defs[key][0] + ' #' + row.id;
  dialog.append(el('h2', title), form);
  for (const spec of defs[key].slice(1)) {
    const [name, type] = spec.split(':');
    if (!(name in row) || key === 'vendas' && !orderFields.includes(name)) continue;
    const label = el('label', fieldLabel(key, name));
    const input = name === 'perfil' ? el('select') : moduleInput(key, name, type, choices[name]);
    if (name === 'perfil') {
      input.name = name;
      input.disabled = key === 'perfis' && String(row.id) === String(user.id);
      for (const [value, label] of Object.entries(teamRoles)) addOption(input, value, label);
    }
    input.required = input.required && row[name] !== null;
    if (name === 'produto_id' && !choices.produto_id.some(product => String(product.id) === String(row.produto_id))) {
      addOption(input, row.produto_id, 'Produto atual (#' + row.produto_id + ')');
    }
    if (name === 'linha') {
      const current = String(row[name] ?? '');
      if (![...input.options].some(option => option.value === current)) {
        addOption(input, current, lineLabel(current) || 'Sem linha');
      }
    }
    if (name === 'comissao_percentual') {
      input.max = 100;
      input.step = '0.01';
      input.required = true;
    }
    input.value = String(row[name] ?? '');
    label.append(input);
    form.append(label);
  }
  if (key === 'vendas') {
    const hint = el('p');
    hint.className = 'note price-note';
    form.append(hint);
    const products = choices.produto_id;
    const inputs = form.elements;
    const refreshPriceNotice = () => salePriceFeedback(form, products);
    inputs.produto_id.onchange = () => {
      const original = inputs.produto_id.value === String(row.produto_id);
      const selected = products.find(product => String(product.id) === inputs.produto_id.value);
      inputs.preco_unitario.value = String(original ? row.preco_unitario : selected?.preco ?? '');
      inputs.desconto_motivo.value = original ? row.desconto_motivo ?? '' : '';
      refreshPriceNotice();
    };
    inputs.preco_unitario.oninput = refreshPriceNotice;
    refreshPriceNotice();
  }
  if ('ativo' in row && key !== 'perfis') {
    const label = el('label', 'Situação');
    const select = el('select');
    select.name = 'ativo';
    addOption(select, 'true', 'Ativo');
    addOption(select, 'false', 'Inativo');
    select.value = String(row.ativo);
    label.append(select);
    form.append(label);
  }
  const status = el('p');
  status.className = 'editmsg';
  status.setAttribute('role', 'status');
  const cancel = el('button', 'Cancelar');
  cancel.type = 'button';
  cancel.onclick = () => dialog.close();
  const save = el('button', 'Salvar alterações');
  form.append(cancel, save);
  form.onsubmit = async event => {
    event.preventDefault();
    const data = {};
    for (const [name, value] of new FormData(form)) {
      const input = form.elements[name];
      data[name] = name === 'ativo' ? value === 'true'
        : value === '' ? null : input.type === 'number' ? Number(value) : value;
    }
    save.disabled = true;
    status.textContent = '';
    try {
      let result;
      if (key === 'vendas') {
        const expected = Object.fromEntries(orderFields.map(name => [name, row[name]]));
        result = await db.rpc('ninho_editar_pedido_pendente', {
          p_venda_id: row.id,
          p_produto_id: data.produto_id,
          p_quantidade: data.quantidade,
          p_preco_unitario: data.preco_unitario,
          p_data_entrega: data.data_entrega,
          p_motivo: data.desconto_motivo,
          p_esperado: expected
        });
      } else {
        if (!confirm('Confirmar alteração deste cadastro?')) return;
        result = await db.from(key).update(data).eq('id', row.id).select('id').single();
      }
      if (result.error) throw result.error;
      dialog.close();
      if (selectedModule === key) {
        await show(key);
        if (selectedModule === key) msg(key === 'vendas' ? 'Pedido atualizado.' : 'Cadastro atualizado.');
      }
    } catch (error) {
      status.textContent = key === 'vendas' ? orderEditError(error) : error.message;
    } finally {
      save.disabled = false;
    }
  };
  dialog.append(status);
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
}
async function settings(v){if(profile.perfil!=='administrador')return;const r=await db.from('empresa_config').select('*').eq('id',1).maybeSingle();if(r.error){v.append(el('p','Execute primeiro a migração SQL 3.1 no Supabase. '+r.error.message));return}const f=el('form');f.className='grid';let logo=r.data?.logo||null;for(const [k,label] of Object.entries(companyFields)){const l=el('label',label),i=el('input');i.name=k;i.value=r.data?.[k]||'';if(k==='nome')i.required=true;l.append(i);f.append(l)}const l=el('label','Logomarca (PNG, JPG ou WebP, até 1 MB)'),file=el('input'),preview=el('img');preview.className='logoPreview';preview.src=logo||'logo.png';file.type='file';file.accept='image/png,image/jpeg,image/webp';l.append(file,preview);f.append(l);file.onchange=()=>{const x=file.files[0];if(!x)return;if(x.size>1048576||!['image/png','image/jpeg','image/webp'].includes(x.type)){msg('Imagem inválida ou maior que 1 MB.');file.value='';return}const reader=new FileReader();reader.onload=()=>{logo=reader.result;preview.src=logo};reader.readAsDataURL(x)};const reset=el('button','Restaurar logo original');reset.type='button';reset.onclick=()=>{logo=null;preview.src='logo.png';file.value=''};f.append(reset,el('button','Salvar dados da empresa'));f.onsubmit=async e=>{e.preventDefault();const data=Object.fromEntries(new FormData(f));const res=await db.from('empresa_config').upsert({id:1,...data,logo}).select('id').single();if(res.error)return msg(res.error.message);await loadCompany();msg('Configurações salvas na nuvem.');};const costs=companyCostsPanel();v.append(el('h3','Dados da empresa'),f,costs.section,el('h3','Correção de cadastros'));await costs.load();for(const key of ['galpoes','lotes','clientes','produtos','funcionarios']){const b=el('button','Editar '+defs[key][0]);b.onclick=()=>show(key);v.append(b)}}
function syncAccountChange(event, session) {
  if (!['SIGNED_IN', 'SIGNED_OUT', 'TOKEN_REFRESHED'].includes(event)
      || !user || sessionReloading || session?.user.id === user.id) return;
  sessionReloading = true;
  $('app').hidden = true;
  window.location.reload();
}

if (db) {
  db.auth.onAuthStateChange(syncAccountChange);
  const opening = openingUrl.searchParams.get('ativar') === '1' ? activateTeamAccount(openingUrl) : start();
  opening.catch(error => msg(error.message));
} else {
  $('auth').querySelector('button').disabled = true;
  msg('Configure a URL e a chave pública do projeto de teste em config.js.');
}
