export const manualGroups = [
  ['Primeiros passos', [
    ['Acesso, convite e instalação', 'acesso', [
      'Abra ninhodosquatro.com.br/gestao. Na tela Acesso individual, informe o e-mail e a senha da sua conta do ERP.',
      'Para o primeiro acesso, abra o convite enviado pelo administrador e conclua a ativação. Se precisar trocar a senha, peça ao administrador um novo link e defina a senha na tela de recuperação.',
      'No Android, abra a tela do ERP no Chrome e use o menu de instalação. No iPhone, abra no Safari e use Compartilhar → Adicionar à Tela de Início. Abra o ícone Ninho Gestão quando quiser voltar.'
    ], ['Aparece perfil não autorizado?', 'Peça ao administrador para conferir se o cadastro está ativo e vinculado ao mesmo e-mail do convite. Cada perfil vê os módulos permitidos.']],
    ['Equipe e comissões', 'perfis', [
      'Em Equipe e comissões, cadastre o nome completo, o e-mail de acesso, o perfil e a comissão percentual, quando aplicável. Escolha a opção de convite disponível e encaminhe o link ao profissional.',
      'Use Editar para revisar os dados, Desativar acesso quando a pessoa sair e Redefinir senha para preparar um novo acesso. Em Comissão (%), informe o percentual do vendedor, como 3 para 3%.'
    ], ['O usuário entrou e uma aba não aparece?', 'Confira o perfil e se a atualização que disponibiliza a aba foi instalada. A aba Ajuda está disponível para contas ativas.']]
  ]],
  ['Cadastros e produção', [
    ['Configurações administrativas', 'configuracoes', [
      'Em Dados da empresa, preencha nome exibido, nome fantasia, razão social, documentos e endereço conforme o cadastro da granja. Envie a logomarca, se desejar, em PNG, JPEG ou WebP até 1 MB.',
      'Salve os dados da empresa. Use os atalhos de correção de cadastros quando precisar revisar um registro. Nos custos da empresa, informe a competência correta antes de consultar.'
    ], ['Alterar a logo aqui muda o ícone do celular?', 'O cadastro muda a marca exibida dentro do ERP. O ícone instalado usa a configuração própria do aplicativo.']],
    ['Galpões', 'galpoes', [
      'Cadastre um nome que identifique o local. Informe comprimento e largura em metros e capacidade em número de aves, de acordo com o cadastro operacional do galpão.',
      'Nas telas de lote ou ração, selecione o galpão correspondente ao local onde ocorreu a operação.'
    ], ['O galpão não aparece no lote?', 'Confira se ele foi criado e está ativo.']],
    ['Lotes de poedeiras', 'lotes', [
      'Em Lotes, escolha Galinhas poedeiras e indique galpão, identificação, raça ou linhagem, quantidade inicial e linha de produção. Use a data em que as aves entraram na granja e, se souber, a data de nascimento.',
      'Informe custo por ave e, se disponíveis, fornecedor, fase na entrada, início previsto da postura e observações. Confira o plantel exibido depois do cadastro.'
    ], ['O que entra em quantidade inicial?', 'O total de aves alojadas na entrada do lote. Confira as alterações do plantel pelos lançamentos vinculados.']],
    ['Produção de ovos', 'producao', [
      'Registre o lote, a data da coleta, o total coletado, os descartes, os ovos Caipira, a ração consumida em kg e observações relevantes. O total coletado inclui os descartes.',
      'Em Ovos Caipira, informe somente os ovos aptos dessa linha. O ERP distribui o restante apto para Reserva Cage Free. O administrador confere e aprova a coleta para refletir no estoque.'
    ], ['O cadastro aparece, mas o saldo não mudou?', 'Confira se a coleta foi aprovada, em qual data ela foi registrada e se o saldo consultado corresponde à linha do lançamento.']],
    ['Mortalidade', 'mortalidade', [
      'Selecione lote e data, informe a quantidade de aves perdidas e o motivo. Use o registro observado pela equipe e atualize o motivo quando houver informação complementar.',
      'O administrador aprova o lançamento. Consulte Plantel por lote para conferir a diferença entre aves iniciais, perdas aprovadas e aves atuais.'
    ], ['Digitei a quantidade errada?', 'Avise o administrador para conferir o registro e usar a correção ou o cancelamento disponível antes de lançar novamente.']],
    ['Frangos de corte', 'frangos-corte', [
      'Em Lotes → Frangos de corte, identifique o lote, selecione o galpão e informe datas, aves alojadas, raça ou linhagem, fornecedor e custos disponíveis.',
      'Abra o lote para registrar os eventos disponíveis, como pesagem, consumo de ração, mortalidade e venda. Informe as unidades indicadas na tela. Confira o saldo antes de registrar uma saída.'
    ], ['Onde começa uma venda?', 'Em Vendas → Frangos de corte. A tela pede um lote ativo com aves disponíveis e um cliente cadastrado.']],
    ['Vacas leiteiras', 'vacas-leiteiras', [
      'Em Lotes → Vacas leiteiras, use Cadastrar animal. Identifique pelo brinco e preencha nome, raça, lote de manejo, local, origem, datas e situação conforme o cadastro físico.',
      'Abra a ficha do animal para usar os registros disponíveis. Informe litros nas produções de leite, data em cada evento e retorno quando houver acompanhamento agendado.'
    ], ['Onde vejo o próximo acompanhamento?', 'Confira os retornos previstos e o histórico na ficha do animal.']],
    ['Codornas', 'codornas', [
      'Em Lotes → Codornas, cadastre identificação, raça ou linhagem, galpão, entrada, nascimento quando conhecido, aves alojadas e custo por ave.',
      'Abra o lote para registrar coleta e descarte, consumo de ração e demais eventos da ficha. Confira ovos disponíveis antes de vender.'
    ], ['Por que o lote não aparece em Vendas?', 'A venda de ovos de codorna exige um lote com saldo de ovos e um cliente ativo.']]
  ]],
  ['Estoque, ração e rastreabilidade', [
    ['Estoque de ovos, rótulos e vacinas', 'estoque', [
      'No cartão de Estoque, confira o saldo por linha. Para uma movimentação manual, selecione a embalagem, o tipo de entrada, saída ou perda, a quantidade de embalagens e as observações.',
      'Em Rótulos, selecione linha e embalagem e registre a movimentação pela quantidade de rótulos. Em Vacinas, cadastre nome, lote e validade, depois lance a entrada das doses. Para cada movimento, indique o motivo.'
    ], ['Registro a coleta também em Estoque?', 'A coleta aprovada e a venda aprovada já atualizam o saldo. Movimente manualmente quando houver um ajuste com motivo próprio.']],
    ['Vacinas e rótulos · lançamento em detalhe', 'estoque-insumos', [
      'Em Estoque → Vacinas, abra Novo lote de vacina, preencha nome, lote e validade e toque em Cadastrar lote. Em Movimentar vacinas, selecione o lote cadastrado, Entrada e o total de doses. Informe o motivo e confira o saldo.',
      'Em Estoque → Rótulos, selecione o item da linha e da embalagem corretas. Use Entrada no recebimento, Saída no uso e Perda para descarte, com a quantidade de rótulos e o motivo.'
    ], ['Cadastrei a vacina e o saldo está zerado?', 'O cadastro identifica o lote. Registre a entrada das doses para aumentar o saldo.']],
    ['Rastreabilidade de ovos', 'rastreabilidade', [
      'Em Rastreabilidade → Novo lote de ovos embalados, escolha uma coleta aprovada, indique a identificação, a quantidade e a validade conforme o registro do lote.',
      'Em Vendas, use Rastrear ovos quando a ação aparecer e registre a quantidade retirada de cada lote. Pesquise o código em Rastreabilidade para conferir os compradores e o saldo rastreável.'
    ], ['O saldo rastreável é o estoque geral?', 'O saldo rastreável é o que resta naquele lote embalado. O cartão de estoque soma os ovos por linha.']],
    ['Ração pronta', 'racao', [
      'Registre a compra de ração pronta com o tipo de ração, fornecedor quando disponível, quantidade em kg e custo por kg. Vincule o galpão na operação quando a tela pedir.',
      'Confira a unidade da nota. Se a compra vier em sacos, converta o peso para kg e divida o custo pelo total de kg para informar o custo unitário.'
    ], ['O que muda quando a ração é feita na granja?', 'Use Fábrica de ração para os ingredientes, receitas e fabricação própria.']],
    ['Fábrica de ração', 'fabrica-racao', [
      'Cadastre um tipo de ração. Em Ingredientes, cadastre o insumo e registre as entradas com quantidade e custo. Em Formulações, cadastre a receita e confira os ingredientes e as quantidades.',
      'Em Produção, registre a fabricação, selecionando a ração e a receita quando aplicável. Em Vendas ou Consumo próprio, informe a quantidade em kg e os dados da saída. Confira o saldo por tipo de ração.'
    ], ['A receita foi cadastrada, mas ainda não há ração pronta?', 'Cadastre a fabricação. A fórmula descreve a composição e o lançamento de produção registra o lote feito.']],
    ['Ingredientes e formulações', 'ingredientes', [
      'Na Fábrica de ração, abra Ingredientes. Cadastre cada insumo pelo nome e registre quantidade recebida em kg, valor total da entrada, data e fornecedor ou referência. Consulte o histórico para conferir o custo do lote.',
      'Em Formulações, selecione o tipo de ração e a fase. Cadastre os ingredientes e as quantidades na unidade indicada. Confira a composição e a versão aprovada da receita antes de fabricar.',
      'Em Produção, informe o peso do lote e selecione a receita. Revise a baixa prevista, o saldo atual e a falta por ingrediente antes de gravar.'
    ], ['O ERP indicou ingrediente insuficiente?', 'Confira o peso, a receita e o estoque do ingrediente. Se houver entrada física ainda sem registro, lance-a antes da fabricação.']]
  ]],
  ['Clientes, vendas e entregas', [
    ['Clientes', 'clientes', [
      'Selecione pessoa física ou jurídica. Digite nome ou razão social e o documento correspondente. Preencha contato, endereço, local de entrega e dados de faturamento quando os campos estiverem disponíveis.',
      'Escolha a modalidade de compra conforme o cliente, como simples, recorrente ou assinatura. Use a busca antes de cadastrar para evitar duplicidade.'
    ], ['Cadastrar um cliente recorrente já cria pedidos?', 'A modalidade identifica o cadastro. Configure o pedido recorrente na agenda de Entregas e recorrências.']],
    ['Produtos', 'produtos', [
      'Digite o nome do produto, selecione Caipira ou Reserva Cage Free e informe os ovos por embalagem. Preencha o preço de venda da embalagem e o preço mínimo aplicável.',
      'Confira se o nome informa a quantidade, como Caipira – 10 ovos, para ajudar a equipe a selecionar a embalagem certa.'
    ], ['Digito o preço por ovo?', 'Em Produtos e Vendas de ovos, use o preço da embalagem. Para conferir, multiplique o preço por ovo pela quantidade de ovos da embalagem.']],
    ['Vendas de ovos de galinha', 'venda', [
      'Selecione cliente e produto, informe a quantidade de embalagens, o preço por embalagem, a data combinada e a forma de pagamento. Confira o total antes de registrar.',
      'Informe o motivo quando houver desconto que exige autorização. A venda fica pendente até a aprovação. A aprovação baixa o estoque. Após aprovar, confira a entrega e o recebimento pelas ações correspondentes.'
    ], ['Seis bandejas de dez ovos, o que digito em quantidade?', 'Digite 6. Confira se o produto escolhido tem 10 ovos por embalagem. A baixa esperada é de 60 ovos.']],
    ['Vendas de frango e ovos de codorna', 'vendas-aves', [
      'Em Vendas, escolha Frango de corte ou Ovos de codorna. Selecione cliente e lote, confira o saldo e preencha quantidade, preço e forma de pagamento nos campos da atividade.',
      'Após registrar, confira o saldo do lote e acompanhe o recebimento pela seção de vendas de frango e ovos de codorna em Receitas, quando habilitada.'
    ], ['Por que não encontro o lote?', 'Confira se o lote de corte está ativo e com aves disponíveis ou se o lote de codornas tem ovos em estoque.']],
    ['Entregas e recorrências', 'entregas', [
      'Filtre De e Até para consultar a agenda. Programe a entrega da venda e registre as etapas de saída e recebimento conforme as ações disponíveis.',
      'Em Pedidos recorrentes, informe cliente, produto, quantidade, preço, frequência e próxima entrega. Use Gerar pedidos até a data final e confira os pedidos pendentes gerados.'
    ], ['Gerar a recorrência aprova a venda?', 'Os pedidos são gerados pendentes. Confira e aprove cada venda pelo fluxo normal.']]
  ]],
  ['Financeiro, relatórios e conferência', [
    ['Receitas e recebimentos', 'receitas', [
      'Em Receitas, confira Vendas e recebimentos. Localize o pedido aprovado ou entregue pelo número e pelo cliente. Confira a forma de pagamento cadastrada na venda.',
      'Compare cada entrada com o extrato. Confirme um recebimento já pendente ou registre uma nova parcela como Recebido. Informe valor e data efetiva. Confira o saldo a receber após cada parcela.',
      'Use Receitas confirmadas por mês para consultar entradas já confirmadas e a área específica para vendas de frango e ovos de codorna.'
    ], ['O Pix já entrou. Faço dois lançamentos?', 'Confirme a parcela pendente se ela existir. Registre um novo recebimento somente quando ainda não houver lançamento daquele pagamento.']],
    ['Despesas e pagamentos', 'despesas', [
      'Cadastre a descrição, categoria, classificação, valor, competência e vencimento. Use favorecido, referência e vínculo com funcionário quando aplicáveis. Para compromissos regulares, revise a regra de recorrência.',
      'Ao pagar, use a ação de pagamento do lançamento que já existe e preencha valor, data e forma. Consulte a aba de pagamentos ou o relatório consolidado para conferir.'
    ], ['Competência é a data do Pix?', 'Use a competência para indicar o período a que o gasto se refere. Use a data do pagamento para indicar quando o dinheiro saiu.']],
    ['Pagamentos e consultas de caixa', 'pagamentos', [
      'Em Despesas, abra Pagamentos, ou use o atalho correspondente em Relatórios. Selecione o mês e escolha visão analítica ou consolidada.',
      'Na visão analítica, confira cada pagamento pelo lançamento, data, forma e valor. No consolidado, compare os totais com os comprovantes e o extrato do período.'
    ], ['Onde registro um pagamento de uma despesa existente?', 'Abra o lançamento original em Despesas e use a ação de pagamento. Use o relatório para consultar o que já foi pago.']],
    ['Comissões', 'comissoes', [
      'O administrador configura o percentual por vendedor. Consulte situação, vendedor e mês da venda para conferir as comissões. A comissão considera o percentual da venda na aprovação e é liberada conforme os recebimentos confirmados.',
      'Quando houver pagamento ao vendedor, use Registrar pagamento na comissão e informe o valor e a data.'
    ], ['Alterar o percentual recalcula vendas anteriores?', 'O percentual atualizado vale para novas aprovações. Confira o percentual aplicado que já está registrado na venda anterior.']],
    ['Funcionários', 'funcionarios', [
      'Cadastre nome, cargo, setor, vínculo, admissão, telefone e e-mail. Use os campos de salário, encargos e benefícios em reais conforme o cadastro interno.',
      'Use Lançar despesa na ficha quando precisar vincular um custo ao funcionário. Para dar acesso ao ERP, use o cadastro de equipe e o convite.'
    ], ['Cadastrar o funcionário já dá acesso ao ERP?', 'O cadastro de funcionário e o usuário com login são registros distintos.']],
    ['Investimentos', 'investimentos', [
      'Em Novo investimento, preencha a descrição, a categoria, o projeto, o fornecedor, o valor previsto e a data ou vencimento aplicável. Informe prioridade, referência e observações quando disponíveis.',
      'Registre o pagamento pelo investimento correspondente. Compare previsto, pago e saldo. Use Ver detalhes para consultar o histórico.'
    ], ['Como lanço a aquisição da propriedade?', 'Use a categoria de investimento aplicável à compra do imóvel. Confira separadamente os pagamentos realizados e as despesas correntes da granja.']],
    ['Visão geral', 'painel', [
      'Selecione o Mês de referência e toque em Consultar mês. Confira receitas, custos, resultado, produção, estoque e pedidos a entregar.',
      'Para analisar o ponto de equilíbrio, confira as despesas classificadas e a margem usada no período. A produção por lote e galpão ajuda a localizar diferenças.'
    ], ['Por que aparecem traços no ponto de equilíbrio?', 'Confira se há receita, margem de contribuição positiva e custos classificados no período.']],
    ['DRE', 'dre', [
      'Selecione o mês de referência. Confira as receitas, custos, despesas e resultado na sequência apresentada na tela. Revise lançamentos cancelados, competências e classificações se houver divergência.',
      'Compare o caixa com os recebimentos e pagamentos confirmados. Um Pix que liquida uma venda existente deve entrar no caixa uma vez.'
    ], ['DRE e saldo bancário precisam ser iguais?', 'O DRE acompanha o resultado por competência. O banco mostra a entrada e a saída de dinheiro nas datas efetivas.']],
    ['Relatórios', 'relatorios', [
      'Escolha o tipo de relatório, como Vendas de ovos, Produção e mortalidade, Resultado por lote e galpão, Estoque e plantel ou Financeiro e DRE. Informe o período quando solicitado.',
      'Para conferir uma divergência, use a mesma linha e o mesmo período das telas de origem. Use a exportação ou impressão disponível e identifique o mês consultado.'
    ], ['Por que o estoque muda quando comparo datas?', 'O relatório de estoque exibe a posição atual. Consulte as movimentações e as datas dos registros para reconstruir o saldo de outro dia.']],
    ['Simulador financeiro', 'simulador', [
      'Informe quantidades de galinhas Cage Free e Caipiras, taxas de postura, perdas e venda de ovos aptos. Use preço por ovo, consumo em gramas por ave ao dia e custo da ração por kg nos campos indicados.',
      'Revise custos mensais, tributos, comissões, provisões, investimento e capital de giro antes de calcular. Confira a projeção de 30 dias e o planejador de ração por lote.'
    ], ['Calcular a simulação altera o caixa?', 'A simulação trabalha com as premissas informadas e não lança produção, vendas ou despesas reais.']],
    ['Auditoria, cancelamentos e divergências', 'auditoria', [
      'Em Auditoria, localize o módulo, a operação e quem registrou, quando constar. Use o número do lançamento e o horário para relacionar a auditoria com a tela de origem.',
      'Se encontrar erro, anote o valor esperado e o encontrado. O administrador confere vínculos e usa o cancelamento ou estorno disponível. Confira novamente estoque, recebimentos e relatórios depois da correção.'
    ], ['A tela está vazia ou mostra erro?', 'Confirme o perfil, os filtros e as datas. Se continuar, encaminhe ao administrador o nome da aba, a mensagem e o número do registro, sem enviar senhas.']]
  ]]
];
