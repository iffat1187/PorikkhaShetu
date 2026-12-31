import type { PaperStatus, StatusResult } from "@/domain/status";
import type { Text } from "@/i18n/en";
import { Icon, type IconName } from "./icon";

type Props = { result: StatusResult; text: Text["status"] };

/** Colours and shape for each status. The word always says the same thing. */
export const STATUS_LOOK: Record<PaperStatus, { tone: string; border: string; icon: IconName }> = {
  READY: { tone: "bg-ready-bg text-ready", border: "border-ready", icon: "check" },
  AT_RISK: { tone: "bg-risk-bg text-risk", border: "border-risk", icon: "alert" },
  NO_SCRIBE: { tone: "bg-danger-bg text-danger", border: "border-danger", icon: "cross" },
};

/** The status in one word, for the corner of a card. Put StatusSteps in the same card. */
export function StatusPill({ status, text }: { status: PaperStatus; text: Text["status"] }) {
  const { tone, icon } = STATUS_LOOK[status];
  return (
    <p className={`inline-flex items-center gap-2 rounded-full px-3 py-1 font-bold ${tone}`}>
      <Icon name={icon} />
      <span>{text[status]}</span>
    </p>
  );
}

/** Every missing step and who must take it, most urgent first. */
export function StatusSteps({ result, text }: Props) {
  if (result.steps.length === 0 && !result.noBackup) return null;
  return (
    <div className="space-y-2">
      {result.noBackup && <p className="font-semibold">{text.noBackup}</p>}
      {result.steps.length > 0 && (
        <ol className="space-y-2">
          {result.steps.map(({ code, actor }, index) => (
            <li key={code} className="flex items-start gap-3">
              <Icon name={index === 0 ? "right" : "hourglass"} className="mt-1 size-5" />
              <span>
                <span className="sr-only">{index === 0 ? text.next : text.also}: </span>
                <span className={index === 0 ? "font-semibold" : ""}>{text.steps[code]}</span>{" "}
                <span className="text-base">
                  {text.who}: {text.actors[actor]}
                </span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** The large version for the top of a paper's own page. */
export function StatusLabel({ result, text }: Props) {
  const { tone, border, icon } = STATUS_LOOK[result.status];
  return (
    <div className={`space-y-3 rounded-xl border-2 p-5 ${tone} ${border}`}>
      <p className="flex items-center gap-3 text-2xl font-bold">
        <Icon name={icon} className="size-8" />
        <span>{text[result.status]}</span>
      </p>
      <div className="text-ink">
        <StatusSteps result={result} text={text} />
      </div>
    </div>
  );
}
