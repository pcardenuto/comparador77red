import type { SlangOrLoreItem, RpgRuleItem, TocSection } from '../types';

export const COREBOOK_TOC: TocSection[] = [
  {
    id: 'intro',
    titleEn: 'Introduction — A Word From The Management',
    titlePt: 'Introdução — Uma Palavra da Gerência (Mike Pondsmith)',
    pdfPage: 5,
    bookPage: 4,
    kind: 'lore',
  },
  {
    id: 'never_fade_away',
    titleEn: 'Never Fade Away (Short Story — 2013)',
    titlePt: 'Never Fade Away (Conto: Johnny, Alt, Rogue & Soulkiller)',
    pdfPage: 6,
    bookPage: 5,
    kind: 'story',
    children: [
      { titleEn: 'The Alley Ambush', titlePt: 'Emboscada no Beco (Hammer)', pdfPage: 6, bookPage: 5 },
      { titleEn: 'Trauma Ward', titlePt: 'Clínica de Rua & Trauma Team', pdfPage: 7, bookPage: 6 },
      { titleEn: 'The Naming of Names', titlePt: 'Lyle Thompson & O Nome dos Envolvidos', pdfPage: 8, bookPage: 7 },
      { titleEn: 'Rogue and Santiago', titlePt: 'Rogue e Santiago no Atlantis', pdfPage: 10, bookPage: 9 },
      { titleEn: 'Alt & Soulkiller', titlePt: 'Alt Cunningham & Soulkiller', pdfPage: 12, bookPage: 11 },
      { titleEn: 'War Party & Arasaka Tower', titlePt: 'Invasão à Torre Arasaka', pdfPage: 14, bookPage: 13 },
    ],
  },
  {
    id: 'view_from_edge',
    titleEn: 'View from the Edge',
    titlePt: 'Visão do Limite (Introdução ao Universo & Streetslang)',
    pdfPage: 18,
    bookPage: 17,
    kind: 'lore',
    children: [
      { titleEn: 'The 4th Corporate War', titlePt: 'A 4ª Guerra Corporativa', pdfPage: 20, bookPage: 19 },
      { titleEn: 'A Tabletop RPG Primer', titlePt: 'Guia Básico de RPG de Mesa', pdfPage: 23, bookPage: 22 },
      { titleEn: 'Streetslang Dictionary', titlePt: 'Dicionário Oficial de Streetslang', pdfPage: 25, bookPage: 24 },
    ],
  },
  {
    id: 'soul_new_machine',
    titleEn: 'Soul and the New Machine (The Roles)',
    titlePt: 'A Alma e a Nova Máquina (Regras de Ouro & Roles)',
    pdfPage: 28,
    bookPage: 27,
    kind: 'rules',
    children: [
      { titleEn: 'New Time, Bad Time, Red Time', titlePt: 'As 4 Regras do Cyberpunk', pdfPage: 29, bookPage: 28 },
      { titleEn: 'Rockerboy', titlePt: 'Rockerboy (Roqueiro Rebelde)', pdfPage: 31, bookPage: 30 },
      { titleEn: 'Solo', titlePt: 'Solo (Mercenário de Combate)', pdfPage: 32, bookPage: 31 },
      { titleEn: 'Netrunner', titlePt: 'Netrunner (Hacker Cibernético)', pdfPage: 33, bookPage: 32 },
      { titleEn: 'Tech', titlePt: 'Tech (Engenheiro / Inventor)', pdfPage: 34, bookPage: 33 },
      { titleEn: 'Medtech', titlePt: 'Medtech (Médico de Rua / Ripperdoc)', pdfPage: 35, bookPage: 34 },
      { titleEn: 'Media', titlePt: 'Media (Repórter Investigativo)', pdfPage: 36, bookPage: 35 },
      { titleEn: 'Exec', titlePt: 'Exec (Executivo Corporativo)', pdfPage: 37, bookPage: 36 },
      { titleEn: 'Lawman', titlePt: 'Lawman (Agente da Lei)', pdfPage: 38, bookPage: 37 },
      { titleEn: 'Fixer', titlePt: 'Fixer (Negociador / Atravessador)', pdfPage: 39, bookPage: 38 },
      { titleEn: 'Nomad', titlePt: 'Nomad (Nômade das Estradas)', pdfPage: 40, bookPage: 39 },
      { titleEn: '3 Character Creation Methods', titlePt: 'Os 3 Métodos de Criação de Personagem', pdfPage: 41, bookPage: 40 },
    ],
  },
  {
    id: 'tales_street',
    titleEn: 'Tales from the Street (Lifepath)',
    titlePt: 'Contos da Rua (Trilha de Vida / Lifepath)',
    pdfPage: 44,
    bookPage: 43,
    kind: 'rules',
    children: [
      { titleEn: 'Cultural Origins & Personality', titlePt: 'Origens Culturais, Estilo e Personalidade', pdfPage: 45, bookPage: 44 },
      { titleEn: 'Family, Friends & Tragic Love', titlePt: 'Família, Amigos, Inimigos e Amores Trágicos', pdfPage: 50, bookPage: 49 },
      { titleEn: 'Role-Based Lifepaths', titlePt: 'Lifepath Específico de cada Role', pdfPage: 54, bookPage: 53 },
    ],
  },
  {
    id: 'fitted_future',
    titleEn: 'Fitted for the Future (STATs, Skills & Gear)',
    titlePt: 'Equipado para o Futuro (Atributos, Perícias & Equipamentos)',
    pdfPage: 72,
    bookPage: 71,
    kind: 'rules',
    children: [
      { titleEn: 'STATs & Derived Statistics', titlePt: 'STATs (Atributos) e Pontos de Vida / Humanidade', pdfPage: 73, bookPage: 72 },
      { titleEn: 'Skills List', titlePt: 'Lista Completa de Skills (Perícias)', pdfPage: 82, bookPage: 81 },
      { titleEn: 'Weapons & Armor', titlePt: 'Armas e Armaduras Iniciais', pdfPage: 92, bookPage: 91 },
      { titleEn: 'Outfit, Gear & Lifestyle', titlePt: 'Roupas, Equipamentos e Estilo de Vida', pdfPage: 100, bookPage: 99 },
    ],
  },
  {
    id: 'cyber_punk',
    titleEn: 'Putting the Cyber into the Punk',
    titlePt: 'Colocando o Cyber no Punk (Cyberware & Ciberpsicose)',
    pdfPage: 108,
    bookPage: 107,
    kind: 'gear',
    children: [
      { titleEn: 'Cyberpsychosis & Humanity', titlePt: 'Ciberpsicose e Perda de Humanidade', pdfPage: 109, bookPage: 108 },
      { titleEn: 'Cyberware Catalog', titlePt: 'Catálogo de Cyberware por Parte do Corpo', pdfPage: 111, bookPage: 110 },
    ],
  },
  {
    id: 'fall_towers',
    titleEn: 'The Fall of the Towers (Short Story — 2023)',
    titlePt: 'A Queda das Torres (Conto: O Holocausto de Night City)',
    pdfPage: 122,
    bookPage: 121,
    kind: 'story',
  },
  {
    id: 'getting_done',
    titleEn: 'Getting It Done (Core Mechanics & Role Abilities)',
    titlePt: 'Fazendo Acontecer (Resolução de Testes, DVs & Habilidades de Role)',
    pdfPage: 126,
    bookPage: 125,
    kind: 'rules',
    children: [
      { titleEn: 'Resolving Actions & DVs', titlePt: 'Testes de Perícia e Valores de Dificuldade (DV)', pdfPage: 128, bookPage: 127 },
      { titleEn: 'Skill Descriptions', titlePt: 'Descrição Detalhada de Todas as Perícias', pdfPage: 130, bookPage: 129 },
      { titleEn: 'Role Abilities in Detail', titlePt: 'Regras Completas das Habilidades de Role', pdfPage: 143, bookPage: 142 },
    ],
  },
  {
    id: 'fnff',
    titleEn: 'Friday Night Firefight (Combat)',
    titlePt: 'Friday Night Firefight (Sistema Completo de Combate)',
    pdfPage: 168,
    bookPage: 167,
    kind: 'rules',
    children: [
      { titleEn: 'Initiative & Actions', titlePt: 'Iniciativa, Turnos e Ações em Combate', pdfPage: 169, bookPage: 168 },
      { titleEn: 'Ranged Combat & Range DVs', titlePt: 'Combate à Distância e Tabela de DVs por Alcance', pdfPage: 173, bookPage: 172 },
      { titleEn: 'Melee, Brawling & Martial Arts', titlePt: 'Combate Corpo a Corpo e Artes Marciais', pdfPage: 176, bookPage: 175 },
      { titleEn: 'Damage, Armor SP & Critical Injuries', titlePt: 'Dano, Ablação de Armadura (SP) e Lesões Críticas', pdfPage: 184, bookPage: 183 },
      { titleEn: 'Vehicle Combat', titlePt: 'Combate Veicular', pdfPage: 190, bookPage: 189 },
    ],
  },
  {
    id: 'netrunning',
    titleEn: 'Netrunning',
    titlePt: 'Netrunning (Arquiteturas NET, Programas & Black ICE)',
    pdfPage: 196,
    bookPage: 195,
    kind: 'rules',
    children: [
      { titleEn: 'Interface Abilities', titlePt: 'Habilidades de Interface (Scanner, Backdoor, Zap...)', pdfPage: 199, bookPage: 198 },
      { titleEn: 'Programs & Black ICE', titlePt: 'Programas de Cyberdeck e Gelo Negro (Black ICE)', pdfPage: 204, bookPage: 203 },
      { titleEn: 'Designing NET Architectures', titlePt: 'Construindo Arquiteturas NET', pdfPage: 210, bookPage: 209 },
    ],
  },
  {
    id: 'trauma_team',
    titleEn: 'Trauma Team (Healing, Drugs & Therapy)',
    titlePt: 'Trauma Team (Cura, Estabilização, Drogas e Terapia)',
    pdfPage: 220,
    bookPage: 219,
    kind: 'rules',
  },
  {
    id: 'dark_future',
    titleEn: 'Welcome to the Dark Future (History 1990–2023)',
    titlePt: 'Bem-vindo ao Futuro Sombrio (Linha do Tempo & MegaCorps)',
    pdfPage: 234,
    bookPage: 233,
    kind: 'lore',
  },
  {
    id: 'time_of_red',
    titleEn: 'The Time of the Red (World in 2045)',
    titlePt: 'O Tempo do Vermelho (Geopolítica e Sociedade em 2045)',
    pdfPage: 258,
    bookPage: 257,
    kind: 'lore',
  },
  {
    id: 'night_city',
    titleEn: 'Welcome to Night City',
    titlePt: 'Bem-vindo a Night City (Distritos, Gangues & Pessoas)',
    pdfPage: 284,
    bookPage: 283,
    kind: 'lore',
  },
  {
    id: 'everyday_life',
    titleEn: 'Everyday Life (Agents, Data Pool, Media & Food)',
    titlePt: 'Vida Cotidiana em 2045 (Agents, Data Pool, Kibble & Cultura)',
    pdfPage: 316,
    bookPage: 315,
    kind: 'lore',
  },
  {
    id: 'street_economy',
    titleEn: 'The New Street Economy & Night Markets',
    titlePt: 'A Nova Economia de Rua & Catálogo Geral (Night Markets)',
    pdfPage: 334,
    bookPage: 333,
    kind: 'gear',
    children: [
      { titleEn: 'Night Markets & Scarcity', titlePt: 'Mercados Noturnos e Escassez', pdfPage: 338, bookPage: 337 },
      { titleEn: 'Master Weapons, Armor & Gear Lists', titlePt: 'Tabelas Mestras de Armas, Armaduras e Itens', pdfPage: 341, bookPage: 340 },
      { titleEn: 'Master Cyberware List', titlePt: 'Tabela Mestra Completa de Cyberware', pdfPage: 359, bookPage: 358 },
      { titleEn: 'Housing & Making Eurobucks', titlePt: 'Moradia, Aluguel e Ganhando Eurobucks (eb)', pdfPage: 378, bookPage: 377 },
    ],
  },
  {
    id: 'running_cyberpunk',
    titleEn: 'Running Cyberpunk (GM Guide, Beat Charts & Mooks)',
    titlePt: 'Mestrando Cyberpunk (Beat Charts, XP, Inimigos & Screamsheets)',
    pdfPage: 388,
    bookPage: 387,
    kind: 'gm',
    children: [
      { titleEn: 'Beat Charts', titlePt: 'Beat Charts (Estruturando Aventuras)', pdfPage: 396, bookPage: 395 },
      { titleEn: 'Improvement Points (IP)', titlePt: 'Pontos de Melhoria (Evolução de Personagem)', pdfPage: 409, bookPage: 408 },
      { titleEn: 'Mooks, Grunts & Encounters', titlePt: 'Fichas de Inimigos (Mooks) e Encontros', pdfPage: 413, bookPage: 412 },
      { titleEn: 'Screamsheets', titlePt: 'Screamsheets (Aventuras Prontas)', pdfPage: 426, bookPage: 425 },
    ],
  },
  {
    id: 'black_dog',
    titleEn: 'Black Dog (Short Story — 2045)',
    titlePt: 'Black Dog (Conto: A Carga Secreta no Tempo do Vermelho)',
    pdfPage: 436,
    bookPage: 435,
    kind: 'story',
  },
  {
    id: 'index_sheet',
    titleEn: 'Character Sheet & Master Index',
    titlePt: 'Ficha de Personagem & Índice Remissivo',
    pdfPage: 451,
    bookPage: 450,
    kind: 'reference',
  },
];

export const BASE_STREETSLANG_DICTIONARY: SlangOrLoreItem[] = [
  {
    term: 'Choomba',
    category: 'Streetslang',
    equivalentPt: 'Mano / Parceiro / Amigo próximo',
    explanation: 'Gíria neo-afro-americana de Night City (também "Choom" ou "Chombatta") usada para amigos íntimos, aliados de equipe ou familiares.',
  },
  {
    term: 'Input',
    category: 'Streetslang',
    equivalentPt: 'Namorada / Parceira romântica (ou parceiro)',
    explanation: 'Metáfora de hardware para namorado(a) — no conto Never Fade Away, Thompson usa "your input" referindo-se à Alt Cunningham.',
  },
  {
    term: 'Output',
    category: 'Streetslang',
    equivalentPt: 'Namorado / Parceiro romântico',
    explanation: 'Par complementar de "Input" no Streetslang para se referir ao parceiro afetivo/sexual.',
  },
  {
    term: 'Zero / Zeroed',
    category: 'Streetslang',
    equivalentPt: 'Apagar / Matar / Eliminar',
    explanation: 'Reduzir os sinais vitais de alguém a zero; assassinar ou neutralizar permanentemente um alvo.',
  },
  {
    term: 'Flatline',
    category: 'Streetslang',
    equivalentPt: 'Morrer / Matar (linha reta no monitor cardíaco)',
    explanation: 'Vem do som e linha reta do monitor médico quando o coração para — muito comum para mortes por Black ICE ou tiroteio.',
  },
  {
    term: 'Klep',
    category: 'Streetslang',
    equivalentPt: 'Roubar / Furtar / Surrupiar',
    explanation: 'Derivado de "kleptomaniac" (cleptomaníaco). Na Rua, qualquer furto rápido ou desvio de carga corporativa.',
  },
  {
    term: 'Preem',
    category: 'Streetslang',
    equivalentPt: 'De primeira / Foda / Excelente',
    explanation: 'Contração de "premium" ou "supreme". Algo de altíssima qualidade, estiloso ou bem executado.',
  },
  {
    term: 'Gonk',
    category: 'Streetslang',
    equivalentPt: 'Idiota / Otário / Sem noção',
    explanation: 'Alguém imprudente ou burro o suficiente para arrumar briga errada em Night City.',
  },
  {
    term: 'Delta',
    category: 'Streetslang',
    equivalentPt: 'Vazar / Dar o fora / Sair rápido',
    explanation: 'Verbo de ação ("Let\'s delta!") para abandonar a cena imediatamente antes da chegada da lei ou reforços.',
  },
  {
    term: 'Chrome',
    category: 'Cyberware & Tech',
    equivalentPt: 'Cromo / Implantes Cibernéticos (Cyberware)',
    explanation: 'Qualquer prótese ou implante cibernético visível ou interno.',
  },
  {
    term: 'Meatspace',
    category: 'Streetslang',
    equivalentPt: 'Mundo físico ("espaço da carne")',
    explanation: 'O mundo material fora da Arquitetura NET, onde o corpo vulnerável do Netrunner permanece.',
  },
  {
    term: 'Edgerunner',
    category: 'Streetslang',
    equivalentPt: 'Mercenário cyberpunk (quem vive no limite)',
    explanation: 'Termo clássico para os protagonistas de Cyberpunk RED: operadores autônomos que aceitam trabalhos perigosos à margem das MegaCorps.',
  },
  {
    term: 'Ripperdoc',
    category: 'Cyberware & Tech',
    equivalentPt: 'Médico clandestino de Cyberware',
    explanation: 'Cirurgião de rua especializado em instalar, reparar ou remover implantes cibernéticos sem perguntas.',
  },
  {
    term: 'CHOOH2',
    category: 'Lore & Facções',
    equivalentPt: 'Combustível sintético à base de álcool ("Choo-Two")',
    explanation: 'Combustível padrão dos veículos na era Cyberpunk, desenvolvido pela Biotechnica e licenciado pela Petrochem.',
  },
  {
    term: 'Trauma Team',
    category: 'Lore & Facções',
    equivalentPt: 'Corporação paramédica fortemente armada',
    explanation: 'Serviço médico de resgate aerotransportado em AV-4 que extrai assinantes sob fogo pesado em minutos.',
  },
  {
    term: 'Soulkiller',
    category: 'Lore & Facções',
    equivalentPt: 'Programa letal de extração de consciência digital',
    explanation: 'IA/programa criado por Alt Cunningham e sequestrado pela Arasaka, capaz de copiar a mente de um Netrunner matando seu corpo físico.',
  },
  {
    term: 'Time of the Red',
    category: 'Lore & Facções',
    equivalentPt: 'Tempo do Vermelho (décadas de 2020–2040)',
    explanation: 'Período pós-4ª Guerra Corporativa e detonação nuclear da Torre Arasaka (2023), marcado pela poeira atmosférica avermelhada.',
  },
  {
    term: 'Eurobuck',
    category: 'Streetslang',
    equivalentPt: 'Eurodólar ("eb" / "eddie")',
    explanation: 'Moeda internacional dominante em Night City, abreviada nas tabelas do livro como "eb".',
  },
  {
    term: 'Screamsheet',
    category: 'Lore & Facções',
    equivalentPt: 'Jornal sensacionalista impresso sob demanda / Gancho de missão',
    explanation: 'Boletins noticiosos rápidos transmitidos via Data Pool; no jogo, funcionam como ganchos prontos de aventura.',
  },
  {
    term: 'Black ICE',
    category: 'Cyberware & Tech',
    equivalentPt: 'Gelo Negro (programa defensivo letal na NET)',
    explanation: 'Intrusion Countermeasures Electronics letais que atacam diretamente o cérebro ou o cyberdeck do Netrunner invasor.',
  },
];

export const BASE_RPG_RULES: RpgRuleItem[] = [
  {
    acronymOrTerm: 'DV (Difficulty Value)',
    namePt: 'Valor de Dificuldade',
    mechanicsExplanation: 'Número-alvo que a soma de STAT + Skill + 1d10 precisa superar (maior que o DV, não apenas igualar!) para ter sucesso na ação.',
  },
  {
    acronymOrTerm: 'SP (Stopping Power)',
    namePt: 'Poder de Parada da Armadura',
    mechanicsExplanation: 'Quantidade de dano absorvida pela armadura. Sempre que um ataque supera o SP, a armadura sofre ablação (perde 1 ponto de SP).',
  },
  {
    acronymOrTerm: 'ROF (Rate of Fire)',
    namePt: 'Cadência de Tiro / Ataques por Turno',
    mechanicsExplanation: 'Quantos ataques aquela arma pode realizar usando uma única Ação de Ataque no turno (ex.: ROF 2 permite dois disparos no mesmo turno).',
  },
  {
    acronymOrTerm: 'HUM / EMP',
    namePt: 'Humanidade (Humanity) & Empatia (Empathy)',
    mechanicsExplanation: 'Instalar Cyberware custa pontos de Humanidade (HL). A cada dezena perdida, seu atributo EMP efetivo cai, aproximando o personagem da Ciberpsicose.',
  },
  {
    acronymOrTerm: 'SDP (Structural Damage Points)',
    namePt: 'Pontos de Dano Estrutural',
    mechanicsExplanation: 'Equivalente aos Pontos de Vida (HP) para veículos, coberturas físicas, drones e próteses cibernéticas.',
  },
];

export function findChapterForPdfPage(pdfPage: number): { chapter: TocSection; sub?: { titleEn: string; titlePt: string } } {
  let bestChapter = COREBOOK_TOC[0];
  for (const ch of COREBOOK_TOC) {
    if (ch.pdfPage <= pdfPage) {
      bestChapter = ch;
    } else {
      break;
    }
  }
  let bestSub: { titleEn: string; titlePt: string } | undefined;
  if (bestChapter.children) {
    for (const sub of bestChapter.children) {
      if (sub.pdfPage <= pdfPage) {
        bestSub = { titleEn: sub.titleEn, titlePt: sub.titlePt };
      }
    }
  }
  return { chapter: bestChapter, sub: bestSub };
}
