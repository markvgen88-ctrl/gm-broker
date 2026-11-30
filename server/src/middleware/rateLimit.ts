import rateLimit from "express-rate-limit";

/**
 * Ограничивает количество заявок с одного IP, чтобы защититься
 * от спама и случайных повторных отправок формы.
 */
export const submitRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 минут
  limit: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Слишком много заявок с вашего IP. Попробуйте позже.",
  },
});

/** Лимит на предварительную проверку перед согласием (кнопка «Согласен»): 20 проверок за 10 минут с одного IP. */
export const checkRepeatRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Слишком много проверок с вашего IP. Попробуйте позже.",
  },
});

/** Лимит на заявки на услуги (заморозка, банкротство и др.): не больше 5 за 10 минут с одного IP. */
export const serviceRequestRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Слишком много заявок с вашего IP. Попробуйте позже.",
  },
});

/**
 * Отдельный, более строгий лимит на попытки входа в CRM — единственный
 * пароль защищает персональные данные клиентов (ФИО, телефоны, доходы),
 * поэтому подбор пароля должен быть максимально затруднён.
 */
export const adminLoginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 минут
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Слишком много попыток входа. Попробуйте позже.",
  },
});

/** Письма клиентам из CRM: не больше 20 за 10 минут (защита от случайных повторов и подбора). */
export const adminMessageRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Слишком много писем за короткое время. Подождите несколько минут.",
  },
});

/** Лимит на сообщения о фильтре-отказе (счётчик в CRM): 10 за 10 минут с одного IP. */
export const screeningDeclineRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false },
});
