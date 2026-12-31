"use client";

import { useActionState, useState } from "react";
import { ErrorSummary, SelectField, SubmitButton } from "@/components/form";
import { Notice } from "@/components/notice";
import type { Text } from "@/i18n/en";
import { fill } from "@/i18n/format";
import type { Flags } from "@/server/flags";
import type { NominateFormState } from "../../actions";

type Kind = "MAIN" | "STANDBY";
type Scribe = { id: string; label: string; flags: Flags };
type Words = { kinds: Text["kinds"]; flags: Text["flags"]; nominations: Text["nominations"]; form: Text["form"] };
type Props = {
  action: (state: NominateFormState, form: FormData) => Promise<NominateFormState>;
  places: Kind[];
  scribes: Scribe[];
  text: Words;
};

export function NominateForm({ action, places, scribes, text }: Props) {
  const [state, submit] = useActionState(action, { tries: 0, values: {}, errors: [], fields: {} });
  return (
    <div className="space-y-5">
      <ErrorSummary title={text.form.errorTitle} errors={state.errors} />
      <form action={submit} className="space-y-6">
        {places.map((kind) => (
          <Place key={`${kind} ${state.tries}`} {...{ kind, scribes, text }} initial={state.values[kind] ?? ""} error={state.fields[kind]} />
        ))}
        <SubmitButton pendingLabel={text.form.sending}>{text.nominations.submit}</SubmitButton>
      </form>
    </div>
  );
}

/** One list, with the advice about the chosen scribe below it. The advice is read out when the choice changes. */
function Place({ kind, scribes, text, initial, error }: { kind: Kind; scribes: Scribe[]; text: Words; initial: string; error?: string }) {
  const [chosen, setChosen] = useState(initial);
  const scribe = scribes.find(({ id }) => id === chosen);
  return (
    <div className="space-y-3">
      <SelectField
        name={kind}
        label={text.kinds[kind]}
        options={[{ value: "", label: text.nominations.notFound }, ...scribes.map(({ id, label }) => ({ value: id, label }))]}
        defaultValue={initial}
        onChange={(event) => setChosen(event.target.value)}
        error={error}
      />
      <div aria-live="polite" className="space-y-2">
        {scribe && <FlagNotices flags={scribe.flags} text={text.flags} beforeSubmit />}
      </div>
    </div>
  );
}

/** Class and clash advice in words. It never says what the scribe's other commitment is. */
export function FlagNotices({ flags, text, beforeSubmit = false }: { flags: Flags; text: Text["flags"]; beforeSubmit?: boolean }) {
  const above = flags.classFlag === "ABOVE_LIMIT";
  const classText = fill(text[flags.classFlag], { class: flags.scribeClass ?? "", limit: flags.sscClassLimit });
  return (
    <>
      {(above || beforeSubmit) && <Notice kind={above ? "warning" : "info"}>{classText}</Notice>}
      {(flags.clash || beforeSubmit) && <Notice kind={flags.clash ? "warning" : "info"}>{flags.clash ? text.clash : text.noClash}</Notice>}
      {beforeSubmit && (above || flags.clash) && <p>{text.canContinue}</p>}
    </>
  );
}
