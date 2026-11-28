/**
 * Типы для графа анкеты "Проверка шансов на кредит".
 * Граф построен на основе логической карты (XMind) со сценарием,
 * предоставленным клиентом. Каждый узел — это один шаг мастера.
 * Переходы между узлами зависят от выбранного варианта ответа (choice)
 * либо являются линейными (input). Узлы с kind "decline" — это тупиковые
 * (терминальные) экраны отказа: анкета на них не отправляется, шаг просто
 * сообщает клиенту, что сейчас помочь не можем, и предлагает начать заново.
 * Узел с kind "agreement" — экран-соглашение «Как проходит работа с
 * брокером», показывается один раз перед формой контактов в каждой ветке.
 */

export type FieldKey =
  | "clientType"
  | "age"
  | "hasBankruptcy"
  | "brokerAgreementConfirmed"
  | "bankruptcyTermPassed"
  | "registrationCity"
  | "actualAddress"
  | "bankCards"
  | "bankAccounts"
  | "taxDebt"
  | "block115"
  | "bailiffBlock"
  | "mainSpendingBank"
  | "incomeType"
  | "activityType"
  | "hasCurrentOverdue"
  | "overdueAmount"
  | "hadOverdue12m"
  | "isEmployed"
  | "officialIncome"
  | "hasUnofficialIncome"
  | "unofficialIncome"
  | "usesMFO"
  | "hasActiveLoans"
  | "loanBalance"
  | "monthlyPayments"
  | "biggestPaidLoan"
  | "hasProperty"
  | "isSoleOwner"
  | "isPledged"
  | "hasMinorOwners"
  | "hasArrest"
  | "arrestAmount"
  | "closeRelativesPledgeConsent"
  | "hasCar"
  | "loanAmount"
  | "loanPurpose"
  | "ipOpenDate"
  | "ipConsentToIndividual"
  | "ipTurnover"
  | "netProfit"
  | "inn"
  | "llcOpenDate"
  | "llcConsentToCollateral"
  | "orgTurnover"
  | "name"
  | "phone"
  | "contactInfo"
  | "telegram";

export type AnswerValue = string | number;

export type AnswersState = Partial<Record<FieldKey, AnswerValue>>;

export interface ChoiceOption {
  label: string;
  value: string;
  next: string;
}

interface BaseNode {
  id: string;
  /** Основной текст вопроса, отображается как заголовок шага. */
  question: string;
  /** Дополнительное пояснение под заголовком (необязательно). */
  hint?: string;
  field: FieldKey;
}

export interface ChoiceNode extends BaseNode {
  kind: "choice";
  options: ChoiceOption[];
}

export interface InputNode extends BaseNode {
  kind: "input";
  inputType: "number" | "text" | "date";
  placeholder?: string;
  suffix?: string;
  min?: number;
  max?: number;
  /**
   * Мягкая нижняя граница для числовых вопросов: если введено значение меньше
   * value, ответ принимается, но анкета переходит на next (обычно экран отказа),
   * а не показывает ошибку под полем.
   */
  belowMin?: {
    /** Значение по умолчанию; при заданном setting подменяется настройкой из CRM. */
    value: number;
    /** Название настройки опроса из CRM (lib/surveySettings.ts), от которой зависит граница. */
    setting?: "minLoanAmount";
    next: string;
  };
  /**
   * Проверка анкеты физлица перед отправкой (lib/individualScreening.ts). Ставится на
   * последний вопрос цепочки: после ответа анализируются все ответы, и при стоп-факторах
   * вместо next открывается экран отказа declineNext с описанием причины.
   */
  screening?: {
    declineNext: string;
  };
  /** Следующий узел в обычном сценарии. */
  next: string;
  /**
   * Условное ветвление по дате (используется для "Укажите дату открытия
   * ИП/ООО"). Если с указанной даты прошло МЕНЬШЕ minMonths полных месяцев —
   * переход на belowNext вместо next.
   */
  dateBranch?: {
    minMonths: number;
    belowNext: string;
  };
}

export interface FinalNode extends BaseNode {
  kind: "final";
}

/**
 * Экран-соглашение «Как проходит работа с брокером» — показывается перед
 * формой контактов. Клиент должен отметить чекбокс, чтобы кнопка
 * продолжения стала активной; сама анкета на этом шаге не отправляется.
 */
export interface AgreementNode extends BaseNode {
  kind: "agreement";
  /** Абзацы текста соглашения. */
  body: string[];
  /** Текст рядом с чекбоксом подтверждения. */
  checkboxLabel: string;
  /** Текст кнопки продолжения. */
  buttonLabel?: string;
  next: string;
}

/** Терминальный экран отказа — без поля и без перехода дальше. */
export interface DeclineNode {
  id: string;
  kind: "decline";
  /** Сообщение об отказе. */
  message: string;
  /** Рекомендация клиенту (необязательно). */
  hint?: string;
  /** Показывать ссылку «Если нужна юридическая помощь…» (по умолчанию да). */
  showLegalLink?: boolean;
}

export type QuestionNode = ChoiceNode | InputNode | FinalNode | AgreementNode | DeclineNode;

export type QuestionnaireGraph = Record<string, QuestionNode>;
