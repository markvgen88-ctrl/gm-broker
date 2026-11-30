import { Router } from "express";
import type { Request, Response } from "express";
import { z } from "zod";
import { isDatabaseConfigured } from "../db/pool.js";
import { recordScreeningDecline } from "../db/screeningDeclines.js";
import { screeningDeclineRateLimiter } from "../middleware/rateLimit.js";

export const screeningDeclineRouter = Router();

const bodySchema = z.object({
  visitorId: z.string().trim().max(64).optional(),
  stopFactors: z.array(z.string().trim().min(1).max(200)).min(1).max(10),
  reasons: z.array(z.string().trim().min(1).max(300)).max(10),
});

/**
 * Сайт сообщает, что клиент получил отказ фильтра перед отправкой анкеты.
 * Персональных данных нет. Ошибки базы клиенту не показываем: отказ уже показан,
 * счётчик — второстепенная вещь.
 */
screeningDeclineRouter.post("/screening-decline", screeningDeclineRateLimiter, async (req: Request, res: Response) => {
  const parsed = bodySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false });
  }
  if (!isDatabaseConfigured()) {
    return res.status(200).json({ success: true });
  }
  try {
    await recordScreeningDecline({
      visitorId: parsed.data.visitorId || null,
      stopFactors: parsed.data.stopFactors,
      reasons: parsed.data.reasons,
    });
  } catch (err) {
    console.error("[screening-decline] Не удалось записать отказ:", err instanceof Error ? err.message : err);
  }
  return res.status(200).json({ success: true });
});
