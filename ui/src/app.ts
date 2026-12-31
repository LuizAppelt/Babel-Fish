import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';
import { BabelMascot, type MascotState } from './babel-mascot';

interface ImproveStructuredResult {
  original_prompt?: string;
  improved_prompt?: string;
  key_changes?: string[];
  open_questions?: string[];
  diagnosis?: string | null;
  model_used?: string;
  used_fallback?: boolean;
  style?: string;
  mode?: string;
  detail_level?: string;
  language?: string;
  context?: string;
  is_first_prompt?: boolean | null;
}

interface FilterOption {
  value: string;
  label: string;
  description: string;
}

const STYLE_OPTIONS: FilterOption[] = [
  {
    value: 'balanced',
    label: 'Equilibrado',
    description: 'Prompt claro e bem estruturado para uso geral ou técnico.',
  },
  {
    value: 'coding',
    label: 'Código',
    description: 'Foco em precisão técnica, stack, casos de borda, validação e entregáveis de código.',
  },
  {
    value: 'architecture',
    label: 'Arquitetura',
    description: 'Destaca fronteiras do sistema, trade-offs e requisitos não funcionais (latência, segurança).',
  },
  {
    value: 'debugging',
    label: 'Depuração',
    description: 'Organiza passos de reprodução, comportamento observado vs esperado e verificação da causa.',
  },
  {
    value: 'research',
    label: 'Pesquisa',
    description: 'Define escopo, critérios de comparação, evidências/fontes e síntese estruturada.',
  },
  {
    value: 'writing',
    label: 'Escrita',
    description: 'Reforça público-alvo, tom, estrutura, tamanho e pontos-chave do texto.',
  },
  {
    value: 'system-prompt',
    label: 'Prompt de sistema',
    description: 'Gera um system prompt direto com papel, regras de comportamento e limites explícitos.',
  },
  {
    value: 'concise',
    label: 'Conciso',
    description: 'Versão mais curta possível, mantendo só o essencial e sem enrolação.',
  },
];

const STAGE_OPTIONS: FilterOption[] = [
  {
    value: 'follow_up',
    label: 'Continuação',
    description: 'Vai direto ao pedido, sem "aja como..." nem repetir contexto já combinado.',
  },
  {
    value: 'first_prompt',
    label: 'Nova conversa',
    description: 'Prompt completo e autossuficiente, podendo definir papel/especialidade.',
  },
];

const MODE_OPTIONS: FilterOption[] = [
  {
    value: 'rewrite',
    label: 'Reescrever',
    description: 'Entrega o prompt pronto para uso com foco total na versão melhorada.',
  },
  {
    value: 'analyze',
    label: 'Analisar',
    description: 'Inclui um diagnóstico dos pontos fracos do rascunho antes da versão melhorada.',
  },
];

const DETAIL_OPTIONS: FilterOption[] = [
  {
    value: 'concise',
    label: 'Baixo',
    description: 'Direto ao ponto, com instruções enxutas.',
  },
  {
    value: 'balanced',
    label: 'Médio',
    description: 'Detalhamento intermediário: completo sem ficar longo demais.',
  },
  {
    value: 'detailed',
    label: 'Alto',
    description: 'Mais contexto, etapas explícitas e critérios de saída bem definidos.',
  },
];

const LANGUAGE_OPTIONS: FilterOption[] = [
  {
    value: 'auto',
    label: 'Auto',
    description: 'Mantém o mesmo idioma do seu rascunho original.',
  },
  {
    value: 'pt-BR',
    label: 'PT-BR',
    description: 'Força a resposta e o prompt melhorado em Português do Brasil.',
  },
  {
    value: 'en',
    label: 'Inglês',
    description: 'Traduz e estrutura o prompt melhorado em inglês.',
  },
];

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const mascotMount = $<HTMLDivElement>('mascot-mount');
const mascot = new BabelMascot(mascotMount);
(window as unknown as { __setBabelState?: (s: MascotState) => void }).__setBabelState = (s) =>
  mascot.forceState(s);

const promptInput = $<HTMLTextAreaElement>('prompt-input');
const filterToggle = $<HTMLDivElement>('filter-toggle');
const filterToggleLabel = $<HTMLSpanElement>('filter-toggle-label');
const filterSummary = $<HTMLSpanElement>('filter-summary');
const filtersPanel = $<HTMLDivElement>('filters-panel');
const contextInput = $<HTMLTextAreaElement>('context-input');
const improveBtn = $<HTMLButtonElement>('improve-btn');
const improveBtnLabel = $<HTMLSpanElement>('improve-btn-label');
const statusEl = $<HTMLDivElement>('status-bar');
const errorBox = $<HTMLDivElement>('error-box');
const resultSection = $<HTMLDivElement>('result-section');
const diagnosisBox = $<HTMLDivElement>('diagnosis-box');
const diagnosisText = $<HTMLParagraphElement>('diagnosis-text');
const improvedOutput = $<HTMLTextAreaElement>('improved-output');
const changesBox = $<HTMLDivElement>('changes-box');
const changesList = $<HTMLUListElement>('changes-list');
const questionsBox = $<HTMLDivElement>('questions-box');
const questionsList = $<HTMLUListElement>('questions-list');
const modelBadge = $<HTMLSpanElement>('model-badge');
const sendBtn = $<HTMLButtonElement>('send-btn');
const contextBtn = $<HTMLButtonElement>('context-btn');
const copyBtn = $<HTMLButtonElement>('copy-btn');
const copyBtnLabel = $<HTMLSpanElement>('copy-btn-label');

interface ChipGroupController {
  getValue: () => string;
  getLabel: () => string;
  setValue: (val: string) => void;
}

function createChipGroup(
  containerId: string,
  descId: string,
  options: FilterOption[],
  initialValue: string,
  onChange: () => void,
): ChipGroupController {
  const container = $<HTMLDivElement>(containerId);
  const descEl = $<HTMLDivElement>(descId);
  let selected = options.some((o) => o.value === initialValue)
    ? initialValue
    : options[0].value;

  const buttons = new Map<string, HTMLButtonElement>();

  function getOption(val: string): FilterOption {
    return options.find((o) => o.value === val) || options[0];
  }

  function showDesc(val: string, isPreview = false) {
    descEl.textContent = getOption(val).description;
    descEl.classList.toggle('is-preview', isPreview && val !== selected);
  }

  function syncActive() {
    for (const [val, btn] of buttons.entries()) {
      const isActive = val === selected;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    }
    showDesc(selected, false);
  }

  container.innerHTML = '';
  for (const opt of options) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = container.classList.contains('segmented-group') ? 'seg-btn' : 'chip';
    btn.textContent = opt.label;
    btn.dataset.value = opt.value;

    btn.addEventListener('mouseenter', () => showDesc(opt.value, true));
    btn.addEventListener('focus', () => showDesc(opt.value, true));
    btn.addEventListener('mouseleave', () => showDesc(selected, false));
    btn.addEventListener('blur', () => showDesc(selected, false));
    btn.addEventListener('click', () => {
      selected = opt.value;
      syncActive();
      onChange();
    });

    buttons.set(opt.value, btn);
    container.appendChild(btn);
  }

  syncActive();

  return {
    getValue: () => selected,
    getLabel: () => getOption(selected).label,
    setValue: (val: string) => {
      if (buttons.has(val)) {
        selected = val;
        syncActive();
      }
    },
  };
}

let styleGroup!: ChipGroupController;
let stageGroup!: ChipGroupController;
let modeGroup!: ChipGroupController;
let detailGroup!: ChipGroupController;
let languageGroup!: ChipGroupController;

function updateFilterSummary() {
  if (!styleGroup) return;
  const styleLabel = styleGroup.getValue() === 'system-prompt'
    ? 'Sistema'
    : styleGroup.getLabel();
  const tags: Array<{ text: string; tone: string }> = [
    { text: styleLabel, tone: 'blue' },
    { text: modeGroup.getLabel(), tone: 'green' },
    { text: detailGroup.getLabel(), tone: 'amber' },
  ];
  if (languageGroup.getValue() !== 'auto') {
    tags.push({ text: languageGroup.getLabel(), tone: 'coral' });
  } else if (stageGroup.getValue() === 'first_prompt') {
    tags.push({ text: 'Nova', tone: 'coral' });
  }
  if (contextInput.value.trim()) {
    tags.push({ text: '+ctx', tone: 'coral' });
  }

  filterSummary.innerHTML = '';
  for (const tag of tags) {
    const span = document.createElement('span');
    span.className = `summary-tag tag-${tag.tone}`;
    span.textContent = tag.text;
    filterSummary.appendChild(span);
  }
}

function onFilterSelected() {
  updateFilterSummary();
  mascot.notifyFiltering(true);
}

styleGroup = createChipGroup('style-chips', 'style-desc', STYLE_OPTIONS, 'balanced', onFilterSelected);
stageGroup = createChipGroup('stage-chips', 'stage-desc', STAGE_OPTIONS, 'follow_up', onFilterSelected);
modeGroup = createChipGroup('mode-chips', 'mode-desc', MODE_OPTIONS, 'rewrite', onFilterSelected);
detailGroup = createChipGroup('detail-chips', 'detail-desc', DETAIL_OPTIONS, 'balanced', onFilterSelected);
languageGroup = createChipGroup('language-chips', 'language-desc', LANGUAGE_OPTIONS, 'auto', onFilterSelected);
updateFilterSummary();

function toggleFilters(forceOpen?: boolean) {
  const isOpen = forceOpen ?? !filtersPanel.classList.contains('open');
  filtersPanel.classList.toggle('open', isOpen);
  filterToggle.classList.toggle('is-open', isOpen);
  filterToggle.setAttribute('aria-expanded', String(isOpen));
  filterToggleLabel.textContent = isOpen ? 'Fechar filtros' : 'Ajustar filtros';
  if (isOpen) {
    mascot.notifyFiltering(false);
  } else {
    mascot.clearFiltering();
  }
}

filterToggle.addEventListener('click', () => toggleFilters());
filterToggle.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    toggleFilters();
  }
});
promptInput.addEventListener('input', () => mascot.notifyTyping());
contextInput.addEventListener('input', () => {
  updateFilterSummary();
  mascot.notifyTyping();
});

const app = new App({ name: 'Babel', version: '0.1.0' }, {});

let canSendMessage = false;
let canUpdateContext = false;

function setLoading(loading: boolean, message = '') {
  improveBtn.disabled = loading;
  improveBtnLabel.textContent = loading ? 'Melhorando...' : 'Melhorar prompt';
  statusEl.textContent = message;
  statusEl.style.display = message ? 'block' : 'none';
  mascot.setLoading(loading);
}

function showError(msg: string | null) {
  if (!msg) {
    errorBox.style.display = 'none';
    errorBox.textContent = '';
    return;
  }
  errorBox.textContent = msg;
  errorBox.style.display = 'block';
  mascot.notifyError();
}

function populateInputs(args: Record<string, unknown> | undefined) {
  if (!args) return;
  if (typeof args.prompt === 'string' && args.prompt.trim()) {
    promptInput.value = args.prompt;
  }
  if (typeof args.context === 'string') {
    contextInput.value = args.context;
  }
  if (typeof args.style === 'string' && args.style.trim()) {
    styleGroup.setValue(args.style);
  }
  if (typeof args.mode === 'string' && args.mode.trim()) {
    modeGroup.setValue(args.mode);
  }
  if (typeof args.detail_level === 'string' && args.detail_level.trim()) {
    detailGroup.setValue(args.detail_level);
  }
  if (typeof args.language === 'string' && args.language.trim()) {
    languageGroup.setValue(args.language);
  }
  if (typeof args.is_first_prompt === 'boolean') {
    stageGroup.setValue(args.is_first_prompt ? 'first_prompt' : 'follow_up');
  }
  updateFilterSummary();
}

function renderList(container: HTMLElement, list: HTMLUListElement, items?: string[]) {
  list.innerHTML = '';
  const valid = (items || []).map((s) => s.trim()).filter(Boolean);
  if (valid.length === 0) {
    container.style.display = 'none';
    return;
  }
  for (const item of valid) {
    const li = document.createElement('li');
    li.textContent = item;
    list.appendChild(li);
  }
  container.style.display = 'block';
}

function renderResult(data: ImproveStructuredResult | undefined) {
  if (!data) return;

  if (data.original_prompt && !promptInput.value.trim()) {
    promptInput.value = data.original_prompt;
  }
  if (typeof data.is_first_prompt === 'boolean') {
    stageGroup.setValue(data.is_first_prompt ? 'first_prompt' : 'follow_up');
  }
  if (data.context && !contextInput.value.trim()) {
    contextInput.value = data.context;
  }
  if (data.style) styleGroup.setValue(data.style);
  if (data.mode) modeGroup.setValue(data.mode);
  if (data.detail_level) detailGroup.setValue(data.detail_level);
  if (data.language) languageGroup.setValue(data.language);
  updateFilterSummary();

  if (!data.improved_prompt) return;

  improvedOutput.value = data.improved_prompt;

  if (data.diagnosis && data.diagnosis.trim()) {
    diagnosisText.textContent = data.diagnosis.trim();
    diagnosisBox.style.display = 'block';
  } else {
    diagnosisBox.style.display = 'none';
  }

  renderList(changesBox, changesList, data.key_changes);
  renderList(questionsBox, questionsList, data.open_questions);

  if (data.model_used) {
    modelBadge.textContent = data.used_fallback
      ? `${data.model_used} (fallback)`
      : data.model_used;
    modelBadge.style.display = 'inline-flex';
  }

  resultSection.style.display = 'flex';
  showError(null);
  mascot.notifySuccess();
}

function syncActionButtons() {
  sendBtn.style.display = canSendMessage ? 'inline-flex' : 'none';
  contextBtn.style.display = canUpdateContext ? 'inline-flex' : 'none';
}

// Register handlers BEFORE connect()
app.ontoolinput = ({ arguments: args }) => {
  populateInputs(args as Record<string, unknown> | undefined);
  if (args && typeof (args as Record<string, unknown>).prompt === 'string') {
    setLoading(true, 'Gerando versão melhorada...');
  }
};

app.ontoolresult = (result) => {
  setLoading(false);
  if (result.isError) {
    const text = result.content?.[0] && 'text' in result.content[0]
      ? String(result.content[0].text)
      : 'Erro ao melhorar o prompt.';
    showError(text);
    return;
  }
  const sc = result.structuredContent as ImproveStructuredResult | undefined;
  if (sc) {
    renderResult(sc);
  }
};

app.ontoolcancelled = () => {
  setLoading(false, 'Operação cancelada.');
};

app.onhostcontextchanged = (ctx) => {
  if (ctx.theme) applyDocumentTheme(ctx.theme);
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
};

async function runImprove() {
  const prompt = promptInput.value.trim();
  if (!prompt) {
    showError('Digite ou cole um prompt antes de melhorar.');
    promptInput.focus();
    return;
  }

  showError(null);
  setLoading(true, 'Chamando Gemini via Babel...');

  try {
    const args: Record<string, unknown> = {
      prompt,
      style: styleGroup.getValue(),
      mode: modeGroup.getValue(),
      detail_level: detailGroup.getValue(),
      language: languageGroup.getValue(),
      is_first_prompt: stageGroup.getValue() === 'first_prompt',
    };
    const ctx = contextInput.value.trim();
    if (ctx) args.context = ctx;

    const res = await app.callServerTool({
      name: 'improve_prompt',
      arguments: args,
    });

    if (res.isError) {
      const msg = res.content?.[0] && 'text' in res.content[0]
        ? String(res.content[0].text)
        : 'Falha ao melhorar o prompt.';
      showError(msg);
      return;
    }

    const sc = res.structuredContent as ImproveStructuredResult | undefined;
    if (sc && sc.improved_prompt) {
      renderResult(sc);
    } else if (res.content?.[0] && 'text' in res.content[0]) {
      renderResult({ improved_prompt: String(res.content[0].text) });
    }
  } catch (err) {
    showError(`Erro na chamada: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    setLoading(false);
  }
}

improveBtn.addEventListener('click', () => {
  void runImprove();
});
improveBtn.addEventListener('mouseenter', () => mascot.setReady(true));
improveBtn.addEventListener('focus', () => mascot.setReady(true));
improveBtn.addEventListener('mouseleave', () => mascot.setReady(false));
improveBtn.addEventListener('blur', () => mascot.setReady(false));

promptInput.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault();
    void runImprove();
  }
});

copyBtn.addEventListener('click', async () => {
  const text = improvedOutput.value.trim();
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    improvedOutput.select();
    document.execCommand('copy');
  }
  copyBtnLabel.textContent = 'Copiado!';
  mascot.notifyCelebrate();
  setTimeout(() => {
    copyBtnLabel.textContent = 'Copiar';
  }, 1500);
});

sendBtn.addEventListener('click', async () => {
  const text = improvedOutput.value.trim();
  if (!text || !canSendMessage) return;
  sendBtn.disabled = true;
  try {
    await app.sendMessage({
      role: 'user',
      content: [{ type: 'text', text }],
    });
    const prev = sendBtn.textContent;
    sendBtn.textContent = 'Enviado!';
    mascot.notifyCelebrate();
    setTimeout(() => {
      sendBtn.textContent = prev || 'Aprovar e enviar';
      sendBtn.disabled = false;
    }, 1500);
  } catch (err) {
    sendBtn.disabled = false;
    showError(`Não foi possível enviar para o chat: ${err instanceof Error ? err.message : String(err)}`);
  }
});

contextBtn.addEventListener('click', async () => {
  const text = improvedOutput.value.trim();
  if (!text || !canUpdateContext) return;
  try {
    await app.updateModelContext({
      content: [{ type: 'text', text }],
    });
    const prev = contextBtn.textContent;
    contextBtn.textContent = 'Anexado!';
    setTimeout(() => {
      contextBtn.textContent = prev || 'Usar como contexto';
    }, 1500);
  } catch (err) {
    showError(`Não foi possível anexar contexto: ${err instanceof Error ? err.message : String(err)}`);
  }
});

async function init() {
  try {
    await app.connect();
    const ctx = app.getHostContext();
    if (ctx?.theme) applyDocumentTheme(ctx.theme);
    if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);

    const caps = app.getHostCapabilities() as Record<string, unknown> | undefined;
    canSendMessage = Boolean(caps?.message);
    canUpdateContext = Boolean(caps?.updateModelContext);
    syncActionButtons();
  } catch (err) {
    showError(`Falha ao conectar com o Antigravity: ${err instanceof Error ? err.message : String(err)}`);
  }
}

void init();
