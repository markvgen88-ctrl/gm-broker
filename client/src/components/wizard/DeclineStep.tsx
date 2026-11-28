import { motion } from "framer-motion";
import { HiArrowLeft, HiOutlineInformationCircle } from "react-icons/hi";
import { useSectionNavigate } from "@/hooks/useSectionNavigate";
import { Button } from "@/components/ui/Button";
import type { DeclineNode } from "@/types/questionnaire";

interface DeclineStepProps {
  node: DeclineNode;
  onBack: () => void;
  onReset: () => void;
  canGoBack: boolean;
  /** Вступление перед списком причин (необязательно). */
  reasonsIntro?: string;
  /** Причины отказа списком — формируются из ответов клиента (lib/individualScreening.ts). */
  reasons?: string[];
}

export function DeclineStep({ node, onBack, onReset, canGoBack, reasonsIntro, reasons }: DeclineStepProps) {
  const goToSection = useSectionNavigate();
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="flex flex-col items-center py-4 text-center"
    >
      <div className="mb-6 grid h-16 w-16 place-items-center rounded-full bg-white/5 text-metal">
        <HiOutlineInformationCircle size={36} />
      </div>
      <h3 className="font-display text-xl font-semibold leading-snug text-silver md:text-2xl">
        {node.message}
      </h3>
      {reasons && reasons.length > 0 && (
        <div className="mt-5 max-w-md text-left">
          {reasonsIntro && <p className="text-sm leading-relaxed text-silver md:text-base">{reasonsIntro}</p>}
          <ul className="mt-3 flex flex-col gap-2 text-sm leading-relaxed text-metal md:text-base">
            {reasons.map((r) => (
              <li key={r} className="flex gap-3">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                {r.charAt(0).toUpperCase() + r.slice(1)}
              </li>
            ))}
          </ul>
        </div>
      )}
      {node.hint && (
        <p className="mt-4 max-w-md text-sm leading-relaxed text-metal md:text-base">{node.hint}</p>
      )}

      <div className="mt-8 flex items-center gap-4">
        {canGoBack && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm font-medium text-metal transition-colors hover:text-gold"
          >
            <HiArrowLeft /> Назад
          </button>
        )}
        <Button variant="secondary" onClick={onReset}>
          Пройти опрос заново
        </Button>
      </div>
      {node.showLegalLink !== false && (
        <button
          type="button"
          onClick={() => goToSection("debts")}
          className="mt-6 text-sm font-medium text-silver underline underline-offset-4 hover:text-gold"
        >
          Если нужна юридическая помощь, смотрите раздел ниже
        </button>
      )}
    </motion.div>
  );
}
