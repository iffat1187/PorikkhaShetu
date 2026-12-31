import type { Text } from "@/i18n/en";
import { fill, formatTime } from "@/i18n/format";
import type { PaperWithCentre } from "@/server/papers";
import { arriveAction } from "../../actions";
import { ArriveForm } from "./arrive-form";

/** Lets the student tell one chosen person that they arrived. The message is only shown, never sent. */
export function ArrivalNotice({ paper, studentName, text }: { paper: PaperWithCentre; studentName: string; text: Text }) {
  const words = text.paperTools;
  return (
    <section aria-labelledby="arrive" className="panel space-y-4">
      <h2 id="arrive" className="text-xl">{words.arriveTitle}</h2>
      {paper.studentArrivedAt ? (
        <>
          <p className="font-semibold">{fill(words.smsLabel, { contact: paper.familyContact ?? "" })}</p>
          <p className="rounded-lg bg-surface p-4">{fill(words.sms, { name: studentName, centre: paper.centre.name, time: formatTime(paper.studentArrivedAt, text.dates) })}</p>
        </>
      ) : (
        <>
          <p>{words.arriveIntro}</p>
          <ArriveForm action={arriveAction.bind(null, paper.id)} text={words} formText={text.form} />
        </>
      )}
    </section>
  );
}
