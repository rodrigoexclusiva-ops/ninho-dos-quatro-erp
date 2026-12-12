import {manualGroups} from './manual-erp.js';

const pilotSteps = [
  {
    title: 'Produção · registrar e aprovar a coleta',
    steps: [
      'Em Produção, selecione o lote e informe a data, o total coletado, os descartes e a quantidade da linha correspondente.',
      'O administrador localiza o lançamento na lista e toca em Aprovar lançamento. No exemplo Caipira, 100 coletados menos 4 descartados somam 96 ovos aptos.'
    ],
    image: 'producao',
    description: 'Tela Produção com o formulário da coleta e o botão Aprovar lançamento.'
  },
  {
    title: 'Estoque · conferir a entrada',
    steps: [
      'Confira o cartão da linha de ovos. Após aprovar a coleta do exemplo, o saldo deve aumentar em 96 ovos.',
      'Anote o saldo anterior e o saldo após a aprovação. Considere as demais movimentações dessa linha, pois o cartão soma os ovos da granja.'
    ],
    image: 'estoque',
    description: 'Tela Estoque com 96 ovos no cartão Caipira.'
  },
  {
    title: 'Vendas · registrar e aprovar o pedido',
    steps: [
      'Em Vendas → Ovos de galinha, informe cliente, produto, quantidade de bandejas, preço, data e forma de pagamento. Registre e anote o número da venda.',
      'O administrador toca em Aprovar venda. No exemplo, 6 bandejas de 10 ovos a R$ 12,00 somam R$ 72,00. Saem 60 ovos e sobram 36 da coleta piloto.'
    ],
    image: 'venda',
    description: 'Tela Vendas com o formulário do pedido e o botão Aprovar venda.'
  },
  {
    title: 'Entrega · vincular o lote e confirmar a saída',
    steps: [
      'Se a venda mostrar a ação Rastrear ovos, vincule os ovos vendidos ao lote da coleta.',
      'Na entrega, toque em Registrar entrega e confirme o status Entregue. O saldo deve permanecer igual ao saldo após a aprovação da venda.'
    ],
    image: 'venda-aprovada',
    description: 'Venda aprovada com a ação Registrar entrega.'
  },
  {
    title: 'Receitas · localizar a venda',
    steps: [
      'Em Receitas, procure o número da venda e o nome do cliente. Compare o total, o valor recebido e o saldo em aberto.',
      'No exemplo, antes do Pix, a venda tem R$ 72,00 a receber.'
    ],
    image: 'receitas',
    description: 'Tela Receitas exibindo a venda nº 17 com R$ 72,00 em aberto.'
  },
  {
    title: 'Pix · confirmar e fechar a conferência',
    steps: [
      'Compare o valor, a data e a referência do Pix com o extrato. Se já houver um recebimento pendente, toque em Confirmar recebimento e informe a data efetiva.',
      'Se ainda faltar o lançamento, use Registrar recebimento de venda e marque Recebido. Registre cada Pix uma única vez.',
      'No exemplo, confira R$ 72,00 recebidos, R$ 0,00 a receber e 36 ovos restantes da coleta. Em caso de diferença, anote o registro, o saldo esperado e o saldo encontrado.'
    ],
    image: 'pix',
    description: 'Janela Confirmar recebimento com o valor de R$ 72,00 e o campo de data efetiva.'
  }
];

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function pilotGuide() {
  const section = element('section', '', 'pilot-help');
  section.append(
    element('h3', 'Roteiro do galpão piloto'),
    element('p', 'Da coleta dos ovos à confirmação do Pix. Use este roteiro junto das abas do ERP.'),
    element('p', 'As imagens usam dados fictícios. No ERP oficial, faça o piloto com uma coleta, uma venda e um pagamento reais.', 'note')
  );

  const pdf = element('a', 'Baixar a ficha em PDF', 'pilot-help-pdf');
  pdf.href = './roteiro-galpao-piloto.pdf';
  pdf.download = 'Roteiro_Ilustrado_ERP_Galpao_Piloto.pdf';
  section.append(pdf);

  const steps = element('ol', '', 'pilot-help-steps');
  for (const step of pilotSteps) {
    const item = element('li');
    const screen = screenPhoto(step.image, step.description);

    item.append(element('h4', step.title));
    for (const instruction of step.steps) item.append(element('p', instruction));
    item.append(screen);
    steps.append(item);
  }

  section.append(steps);
  return section;
}

function screenPhoto(key, description) {
  const screen = element('details', '', 'pilot-help-screen');
  screen.append(element('summary', 'Ver foto da tela'));
  const imageUrl = './ajuda-' + key + '.jpg';
  const picture = element('img');
  picture.src = imageUrl;
  picture.alt = description;
  picture.loading = 'lazy';
  picture.decoding = 'async';

  const full = element('a', 'Abrir imagem em tamanho original');
  full.href = imageUrl;
  full.target = '_blank';
  full.rel = 'noopener noreferrer';
  screen.append(picture, full);
  return screen;
}

const normalize = value => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR');

export function renderPilotHelp(view) {
  const section = element('section', '', 'pilot-help');
  section.append(
    element('h3', 'Manual da equipe'),
    element('p', 'Consulte as instruções de cada módulo. As fotos usam dados fictícios. Os botões disponíveis dependem do seu perfil.')
  );
  const field = element('label', 'Buscar assunto no manual');
  const search = element('input');
  search.type = 'search';
  search.placeholder = 'Ex. Pix, mortalidade, custo por kg';
  field.append(search);
  section.append(field);

  const completePdf = element('a', 'Baixar o manual completo em PDF', 'pilot-help-pdf');
  completePdf.href = './manual-completo-erp.pdf';
  completePdf.download = 'Manual_Completo_ERP_Ninho_dos_Quatro.pdf';
  section.append(completePdf);

  const pilot = element('details', '', 'pilot-manual-guide');
  pilot.append(element('summary', 'Guia rápido · galpão piloto'), pilotGuide());
  section.append(pilot);

  const entries = [];
  const groups = manualGroups.map(([group, topics]) => {
    const block = element('section', '', 'pilot-manual-group');
    block.append(element('h4', group));
    const topicEntries = topics.map(([title, key, instructions, [question, answer]]) => {
      const chapter = element('details', '', 'pilot-manual-guide');
      chapter.append(element('summary', title));
      for (const instruction of instructions) chapter.append(element('p', instruction));

      const faq = element('div', '', 'pilot-manual-faq');
      faq.append(element('strong', question), element('p', answer));
      chapter.append(faq, screenPhoto(key, 'Tela de demonstração do ERP — ' + title));
      block.append(chapter);
      const record = {chapter, text: normalize([group, title, ...instructions, question, answer].join(' '))};
      entries.push(record);
      return record;
    });
    section.append(block);
    return {block, topicEntries};
  });

  const nothing = element('p', 'Nenhum assunto encontrado. Tente o nome de uma aba ou outro termo.');
  nothing.setAttribute('role', 'status');
  nothing.hidden = true;
  section.append(nothing);
  search.addEventListener('input', () => {
    const words = normalize(search.value.trim()).split(/\s+/).filter(Boolean);
    for (const entry of entries) entry.chapter.hidden = !words.every(word => entry.text.includes(word));
    for (const group of groups) group.block.hidden = group.topicEntries.every(entry => entry.chapter.hidden);
    pilot.hidden = words.length > 0;
    nothing.hidden = entries.some(entry => !entry.chapter.hidden);
  });
  view.append(section);
}
